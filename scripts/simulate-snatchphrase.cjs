#!/usr/bin/env node
// A bar full of phones playing Snatchphrase, in made-up time: how many requests and broadcasts a match really costs
// (docs/snatchphrase-plan.md Phase 6; feeds the "Cost estimate" section). No network; never touches Supabase.
//
//   npm run snatchphrase:simulate                          8 phones and a TV, 3 matches
//   npm run snatchphrase:simulate -- --phones 30           a kick storm
//   … --matches 1 --reveals 7 --guesses 4 --latency 40-200 --server-ms 60 --seed 1 --json
//
// Real: the server code (lib/snatchphrase.ts, lib/snatchphraseGuess.ts) on the real SQL in PGlite, and the phones' own
// merge and kick-timing rules (lib/snatchphraseLive.ts). Made up: the network, the players, and the database stand-in.
// The phone's scheduling below mirrors lib/snatchphraseRealtime.ts (kick at each boundary, two retries, 20 s poll).
//
// Run through npm (it needs `--conditions=react-server --import tsx`).
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const VENUE = "v1";
const T0 = Date.parse("2026-12-07T20:00:00Z");

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] !== undefined ? args[at + 1] : fallback;
};
const config = {
  phones: Number(option("phones", 8)),
  matches: Number(option("matches", 3)),
  /** Letters usually showing when someone gets it. */
  reveals: Number(option("reveals", 7)),
  /** Guesses per puzzle, the winning one included. */
  guesses: Number(option("guesses", 4)),
  latency: String(option("latency", "40-200")).split("-").map(Number),
  serverMs: Number(option("server-ms", 60)),
  seed: Number(option("seed", 1)),
};

let seed = config.seed >>> 0;
const random = () => {
  // mulberry32: the same seed gives the same bar.
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const latency = () => config.latency[0] + random() * (config.latency[1] - config.latency[0]);
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** The server's two outside needs, stood in before its modules load. */
const standIn = (file, exports) => {
  const filename = path.join(ROOT, file);
  require.cache[filename] = { id: filename, filename, loaded: true, exports };
};

async function simulate() {
  const { PGlite } = require("@electric-sql/pglite");
  const { setup } = require("./test-snatchphrase-sql.cjs");
  const db = new PGlite();
  const sent = [];
  const databaseCalls = { n: 0 };
  standIn("lib/supabaseAdmin.ts", {
    supabaseAdmin: {
      rpc: async (name, params) => {
        databaseCalls.n += 1;
        const plain = JSON.parse(JSON.stringify(params));
        const keys = Object.keys(plain);
        try {
          const { rows } = await db.query(
            `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`,
            Object.values(plain)
          );
          return { data: JSON.parse(JSON.stringify(rows[0].r)), error: null };
        } catch (error) {
          return { data: null, error: { message: String(error) } };
        }
      },
      channel: () => ({
        send: async ({ event, payload }) => {
          sent.push({ event, payload: JSON.parse(JSON.stringify(payload)) });
          return "ok";
        },
      }),
    },
  });
  standIn("lib/challengeCampaigns.ts", { applyChallengeCampaignPoints: async ({ basePoints }) => ({ finalPoints: basePoints }) });

  const { driveSnatchphrase, peekSnatchphrase, serverNowMs } = require("@/lib/snatchphrase");
  const { submitSnatchphraseGuess } = require("@/lib/snatchphraseGuess");
  const { toPublicState } = require("@/lib/snatchphrasePublic");
  const live = require("@/lib/snatchphraseLive");
  const { puzzleListOf, validateSnatchphrasePuzzles } = require("@/lib/snatchphrasePuzzleRules");
  const { SNATCHPHRASE_TV_POLL_MS } = require("@/lib/venueScreenTiming");

  await setup(db);
  await db.query(`insert into venues values ($1)`, [VENUE]);
  for (let n = 1; n <= config.phones; n += 1) {
    await db.query(`insert into users (id, venue_id, username) values ($1, $2, $3)`, [uid(n), VENUE, `player${n}`]);
  }
  const fixtures = JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fixtures/snatchphrase-puzzles.json"), "utf8"));
  for (const p of validateSnatchphrasePuzzles(puzzleListOf(fixtures)).puzzles) {
    await db.query(
      `insert into snatchphrase_bank (slug, category, phrase, answer_normalized, letter_count, word_count, layout, source)
       values ($1, $2, $3, $4, $5, $6, $7, 'fixture')`,
      [p.slug, p.category, p.phrase, p.answer_normalized, p.letter_count, p.word_count, JSON.stringify(p.layout)]
    );
  }
  await db.query(`select setseed($1)`, [(config.seed % 100) / 100]);

  // ── Made-up time ───────────────────────────────────────────────────────────────────────────────────────────────
  let now = T0;
  const realNow = Date.now;
  Date.now = () => Math.round(now);
  const queue = [];
  let order = 0;
  const at = (when, run) => {
    order += 1;
    queue.push({ when, order, run });
  };

  const counts = { load: 0, kick: 0, guess: 0, tvPoll: 0 };
  const kicksPerBoundary = new Map();
  const sendsPerStep = new Map();
  const letterLagMs = [];
  const bump = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);
  let matchesStarted = 0;
  let broadcasts = 0;
  let done = false;

  const phones = Array.from({ length: config.phones }, (_, i) => ({
    n: i + 1,
    state: null,
    key: "",
    generation: 0,
    seen: new Set(),
  }));

  /** When a phone first shows a letter count, how long after that letter's moment. */
  const noteLag = (phone) => {
    const puzzle = phone.state?.puzzle;
    if (!puzzle || puzzle.status !== "open" || puzzle.step === 0) return;
    const key = `${puzzle.id}:${puzzle.step}`;
    if (phone.seen.has(key)) return;
    phone.seen.add(key);
    letterLagMs.push(now - (puzzle.startedAtMs + puzzle.step * puzzle.revealIntervalMs));
  };

  /** lib/snatchphraseRealtime.ts: any change to what the room is waiting for cancels the old kick and sets the next. */
  const reschedule = (phone) => {
    noteLag(phone);
    const state = phone.state;
    const key = `${state?.phaseEndsAtMs}|${state?.phase}|${state?.puzzle?.id}`;
    if (key === phone.key) return;
    phone.key = key;
    phone.generation += 1;
    if (state?.phaseEndsAtMs == null) return;
    scheduleKick(phone, phone.generation, 0, state.phaseEndsAtMs, live.kickDelayMs(state.phaseEndsAtMs, 0, now, random()));
  };

  const take = (phone, state) => {
    phone.state = live.mergeSnatchphraseState(phone.state, state);
    reschedule(phone);
  };

  /** Sends a request: the server does it after the trip there, the reply and broadcasts arrive after the trip back. */
  const request = (serve, onReply) => {
    at(now + latency(), async () => {
      await db.query(`update test_clock set at = $1`, [new Date(now).toISOString()]);
      sent.length = 0;
      const reply = await serve();
      const leaves = now + config.serverMs;
      for (const message of sent.splice(0)) deliver(message, leaves);
      if (onReply) at(leaves + latency(), () => onReply(reply));
    });
  };

  const drive = async (userId) => {
    const driven = await driveSnatchphrase(VENUE, userId);
    return toPublicState(driven.read.snapshot, { roomId: VENUE, viewerUserId: userId, serverNowMs: serverNowMs(driven.read) });
  };

  const scheduleKick = (phone, generation, tries, boundary, delay) => {
    at(now + delay, () => {
      if (generation !== phone.generation) return;
      counts.kick += 1;
      bump(kicksPerBoundary, `${phone.state.puzzle?.id}:${boundary}`);
      request(
        () => drive(uid(phone.n)),
        (state) => {
          take(phone, state);
          if (generation === phone.generation && tries < live.KICK_RETRY_MS.length) {
            scheduleKick(phone, generation, tries + 1, boundary, live.KICK_RETRY_MS[tries]);
          }
        }
      );
    });
  };

  const load = (phone) => {
    counts.load += 1;
    request(() => drive(uid(phone.n)), (state) => take(phone, state));
  };

  const poll = (phone) => {
    at(now + live.SAFETY_POLL_MS, () => {
      load(phone);
      poll(phone);
    });
  };

  const tv = () => {
    at(now + SNATCHPHRASE_TV_POLL_MS, () => {
      counts.tvPoll += 1;
      request(() => peekSnatchphrase(VENUE, null));
      tv();
    });
  };

  /** The players: someone gets it after about `reveals` letters; a few others guess wrong before that. */
  const planGuesses = async (puzzleId) => {
    const { rows } = await db.query(
      `select p.letter_count, s.answer_normalized from snatchphrase_puzzles p
       join snatchphrase_puzzle_secrets s on s.puzzle_id = p.id where p.id = $1`,
      [puzzleId]
    );
    const { letter_count: letters, answer_normalized: answer } = rows[0];
    const shown = Math.max(1, config.reveals - 3 + Math.floor(random() * 7));
    const solveAfter = Math.min(shown, letters) * 10_000 + random() * 8_000;
    const winner = Math.floor(random() * phones.length);
    const wrong = answer.replace(/./g, (c) => (c === "Z" ? "Y" : "Z"));
    const send = (phone, text, delay) =>
      at(now + delay, () => {
        // A phone only guesses at the puzzle it can see.
        if (phone.state?.puzzle?.id !== puzzleId || phone.state.puzzle.status !== "open" || phone.state.viewer?.eliminated) return;
        counts.guess += 1;
        request(
          () => submitSnatchphraseGuess({ venueId: VENUE, userId: uid(phone.n), puzzleId, guess: text }),
          (result) => take(phone, result.state)
        );
      });
    if (shown < letters) send(phones[winner], answer, solveAfter);
    for (let i = 1; i < Math.min(config.guesses, phones.length); i += 1) {
      send(phones[(winner + i) % phones.length], wrong, 3_000 + random() * Math.max(0, solveAfter - 4_000));
    }
  };

  const started = [];
  function deliver(message, leaves) {
    const { event, payload } = message;
    const puzzleId = payload.puzzleId ?? payload.puzzle?.id ?? payload.matchId;
    if (event === "puzzle_started") {
      if (payload.puzzle.index === 1) matchesStarted += 1;
      if (matchesStarted > config.matches) {
        done = true;
        return;
      }
      started.push(puzzleId);
    }
    broadcasts += 1;
    bump(sendsPerStep, `${event}:${puzzleId}:${payload.step ?? ""}`);
    for (const phone of phones) {
      at(leaves + latency(), () => {
        phone.state = live.applySnatchphraseEvent(phone.state, event, payload);
        reschedule(phone);
      });
    }
  }

  const info = console.info;
  console.info = () => {};
  try {
    for (const phone of phones) {
      at(T0 + random() * 3_000, () => {
        load(phone);
        poll(phone);
      });
    }
    tv();
    const deadline = T0 + config.matches * 20 * 60_000;
    while (!done) {
      queue.sort((a, b) => a.when - b.when || a.order - b.order);
      const next = queue.shift();
      if (!next || next.when > deadline) throw new Error("the simulated bar stalled: no new match");
      now = next.when;
      await next.run();
      while (started.length > 0) await planGuesses(started.shift());
    }
  } finally {
    console.info = info;
    Date.now = realNow;
    await db.close();
  }

  const stats = (values) => {
    const sorted = [...values].sort((a, b) => a - b);
    const pick = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
    const mean = sorted.reduce((sum, v) => sum + v, 0) / (sorted.length || 1);
    return { mean: Number(mean.toFixed(2)), median: Math.round(pick(0.5)), p95: Math.round(pick(0.95)), max: Math.round(pick(1)) };
  };
  const reveals = [...sendsPerStep].filter(([key]) => key.startsWith("letters_revealed:"));
  const hours = (now - T0) / 3_600_000;
  const requests = counts.load + counts.kick + counts.guess + counts.tvPoll;
  return {
    config,
    matches: config.matches,
    minutesPerMatch: Number(((hours * 60) / config.matches).toFixed(1)),
    revealStepsBroadcast: reveals.length,
    broadcastsPerStep: stats([...sendsPerStep.values()]),
    kicksPerBoundary: stats([...kicksPerBoundary.values()]),
    letterArrivalMs: stats(letterLagMs),
    perMatch: {
      kicks: Math.round(counts.kick / config.matches),
      pageReads: Math.round(counts.load / config.matches),
      guesses: Math.round(counts.guess / config.matches),
      tvPolls: Math.round(counts.tvPoll / config.matches),
      broadcasts: Math.round(broadcasts / config.matches),
    },
    perVenueHour: {
      requests: Math.round(requests / hours),
      databaseCalls: Math.round(databaseCalls.n / hours),
      realtimeMessages: Math.round((broadcasts * (config.phones + 1)) / hours),
    },
  };
}

simulate().then(
  (result) => {
    if (args.includes("--json")) {
      console.log(JSON.stringify(result));
      return;
    }
    const { perMatch: m, perVenueHour: h } = result;
    console.log(`${result.config.phones} phones + 1 TV, ${result.matches} matches (${result.minutesPerMatch} min each)`);
    console.log(`broadcasts per step: ${result.broadcastsPerStep.mean} average, ${result.broadcastsPerStep.max} at most`);
    console.log(`kicks per boundary:  ${result.kicksPerBoundary.mean} average, ${result.kicksPerBoundary.max} at most`);
    console.log(`a letter reaches a phone: ${result.letterArrivalMs.median} ms after its moment (95%: ${result.letterArrivalMs.p95} ms)`);
    console.log(`per match: ${m.kicks} kicks, ${m.pageReads} page reads, ${m.guesses} guesses, ${m.tvPolls} TV polls, ${m.broadcasts} broadcasts`);
    console.log(`per venue-hour: ${h.requests} requests, ${h.databaseCalls} database calls, ${h.realtimeMessages} Realtime messages`);
  },
  (error) => {
    console.error(error);
    process.exit(1);
  }
);
