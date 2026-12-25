import { describe, expect, it } from "vitest";
import { POP_TYPING_MS } from "@/lib/crowdSourced/callouts";
import { createCrowd, NO_BEATS, type Beats, type Figure } from "@/components/crowd-sourced/fx/crowd";
import { framesFor } from "@/components/crowd-sourced/fx/dom";
import { CONFETTI_MS } from "@/components/crowd-sourced/fx/draw";
import { CROWD, GROUP_SCALE, seedOf, spotsFor, stageScale, type Scene, type StageSize } from "@/components/crowd-sourced/fx/layout";
import { fitPlay, PLAY_LEAST_MS, PLAY_MARGIN_MS, playFor, rateFor, sceneOf, TAKEOVER, type Play } from "@/components/crowd-sourced/fx/plays";
import { backingScale, createQuality, HOLD_MS, idleGapMs } from "@/components/crowd-sourced/fx/quality";
import { hearMoments, openMoments } from "@/lib/crowdSourced/moments";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { isOpenPhase, seatNow } from "@/lib/crowdSourced/seat";
import { publicView, type PublicView } from "@/lib/crowdSourced/view";
import type { GameNow } from "@/lib/crowdSourced/words";
import { playGame } from "./helpers/crowdSourcedSim";

// The crowd engine's pure half (docs/crowd-sourced-plan.md Phase 8). The canvas and the hook are in
// tests/components.crowd-sourced-fx.test.ts; how it looks was checked in browsers.

const ORDER = Array.from({ length: CROWD }, (_, i) => i);
const box = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });
const SIZE: StageSize = {
  w: 358, h: 470, roomy: true,
  boxes: [box(4, 28, 173, 118), box(181, 28, 173, 118), box(4, 146, 173, 118), box(181, 146, 173, 118), box(4, 264, 350, 118)],
};
const scene = (over: Partial<Scene> = {}): Scene => ({ id: "board:1:Q", seed: 7, crowd: "home", groups: [], lean: null, ...over });
const A = { key: "1", points: 29 };
const B = { key: "3", points: 17 };
const beats = (over: Partial<Beats>): Beats => ({ ...NO_BEATS, ...over });
const copy = (figures: readonly Figure[]): Figure[] => figures.map((f) => ({ ...f }));
const tints = (figures: readonly Figure[]): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const f of figures) out[f.tint] = (out[f.tint] ?? 0) + 1;
  return out;
};
const pictures = (figures: readonly Figure[]): string[] => figures.map((f) => [f.x, f.up, f.scale, f.alpha, f.turn].map((n) => n.toFixed(6)).join());

describe("where the crowd stands", () => {
  it.each([[289, 250], [350, 300], [358, 470], [448, 600]])("everyone is on the stage, %i by %i, in every scene", (w, h) => {
    const k = stageScale(w);
    const size: StageSize = {
      w, h, roomy: true,
      boxes: SIZE.boxes.map((b) => box((b.x * w) / 358, 28 + ((b.y - 28) * (h - 116)) / 354, (b.w * w) / 358, (b.h * (h - 116)) / 354)),
    };
    const five = [[40, 30, 20, 9, 1], [96, 1, 1, 1, 1], [1, 1, 1, 1, 96], [20, 20, 20, 20, 20]];
    const scenes = [
      ...(["home", "mingle", "split", "regulars", "walk_ins"] as const).map((crowd) => scene({ crowd })),
      ...five.map((points) => scene({ groups: points.map((p, i) => ({ key: String(i + 1), points: p })) })),
    ];
    for (const s of scenes) {
      const spots = spotsFor(s, size, ORDER);
      expect(spots).toHaveLength(CROWD);
      for (const spot of spots) {
        expect(spot.x).toBeGreaterThan(0);
        expect(spot.x).toBeLessThan(w);
        expect(spot.up).toBeGreaterThanOrEqual(0);
        expect(spot.up + 10 * spot.scale).toBeLessThanOrEqual(h);
        expect(spot.scale).toBeGreaterThan(0.2 * k);
        expect(spot.scale).toBeLessThanOrEqual(GROUP_SCALE * k + 1e-9);
      }
    }
  });

  it("an answer's group stands over its own name", () => {
    const spots = spotsFor(scene({ groups: [A, B] }), SIZE, ORDER);
    expect(spots.filter((s) => s.group === 0)).toHaveLength(29);
    expect(spots.filter((s) => s.group === 1)).toHaveLength(17);
    for (const s of spots.filter((x) => x.group >= 0)) {
      const b = SIZE.boxes[s.group];
      expect(s.x - 3.4 * s.scale).toBeGreaterThanOrEqual(b.x);
      expect(s.x + 3.4 * s.scale).toBeLessThanOrEqual(b.x + b.w);
      const feet = SIZE.h - s.up;
      expect(feet).toBeLessThanOrEqual(b.y + b.h - 18);
      expect(feet - 12 * s.scale).toBeGreaterThanOrEqual(b.y - 1);
    }
  });

  it("nobody moves when another answer joins", () => {
    const one = spotsFor(scene({ groups: [A] }), SIZE, ORDER);
    const two = spotsFor(scene({ groups: [A, B] }), SIZE, ORDER);
    one.forEach((spot, i) => { if (two[i].group !== 1) expect(two[i]).toEqual(spot); });
  });

  it("a short stage lights people where they stand", () => {
    const short = { ...SIZE, roomy: false };
    const before = spotsFor(scene(), short, ORDER);
    const after = spotsFor(scene({ groups: [A] }), short, ORDER);
    expect(after.map(({ x, up }) => [x, up])).toEqual(before.map(({ x, up }) => [x, up]));
    expect(after.filter((s) => s.group === 0)).toHaveLength(29);
  });

  it("a stage that changes height leaves everyone's feet on its floor", () => {
    expect(spotsFor(scene(), { ...SIZE, h: 300 }, ORDER)).toEqual(spotsFor(scene(), SIZE, ORDER));
  });
});

describe("how the crowd moves", () => {
  const JOIN = beats({ joins: { 1: { at: 100, over: 1_000 } }, cheer: { who: "latest", at: 1_100, over: 600 } });

  it("is the same on every phone, whatever its frame rate", () => {
    const run = (step: number): string[] => {
      const crowd = createCrowd();
      crowd.go(scene(), SIZE, null, 0, false);
      crowd.go(scene({ groups: [A] }), SIZE, JOIN, 1_000, false);
      for (let t = 1_000; t < 1_700; t += step) crowd.at(t, true);
      return pictures(crowd.at(1_700, true));
    };
    expect(run(7)).toEqual(run(50));
    expect(run(16)).toEqual(run(700));
  });

  it("another question sends other people", () => {
    const who = (seed: number): number[] => {
      const crowd = createCrowd();
      crowd.go(scene({ seed, groups: [A] }), SIZE, null, 0, false);
      return crowd.at(0, false).flatMap((f, i) => (f.tint === "new" ? [i] : []));
    };
    expect(who(1)).toHaveLength(29);
    expect(who(1)).toEqual(who(1));
    expect(who(1)).not.toEqual(who(2));
    expect(seedOf("a")).not.toBe(seedOf("b"));
  });

  it("a group sets off together, all arrive, and then cheer; the rest stay put", () => {
    const crowd = createCrowd();
    crowd.go(scene(), SIZE, null, 0, false);
    const home = copy(crowd.at(0, false));
    crowd.go(scene({ groups: [A] }), SIZE, JOIN, 0, false);
    expect(tints(crowd.at(50, false))).toEqual({ crowd: 100 });
    const midway = copy(crowd.at(600, false));
    expect(tints(midway)).toEqual({ new: 29, crowd: 71 });
    midway.forEach((f, i) => { if (f.tint === "crowd") expect(f).toEqual(home[i]); });
    expect(crowd.busy(600)).toBe(true);
    const there = spotsFor(scene({ groups: [A] }), SIZE, ORDER).filter((s) => s.group === 0).map((s) => `${s.x},${s.up}`).sort();
    expect(crowd.at(1_701, false).filter((f) => f.tint === "new").map((f) => `${f.x},${f.up}`).sort()).toEqual(there);
    expect(crowd.at(1_300, false).filter((f) => f.pose === "up")).toHaveLength(29);
    expect(crowd.busy(1_701)).toBe(false);
    expect(crowd.at(1_701, false).every((f) => f.pose === "stand")).toBe(true);
  });

  it("the last to join stands out, and stops when the next one does", () => {
    const crowd = createCrowd();
    crowd.go(scene({ groups: [A] }), SIZE, null, 0, false);
    crowd.go(scene({ groups: [A, B] }), SIZE, beats({ joins: { 3: { at: 300, over: 500 } } }), 0, false);
    expect(tints(crowd.at(200, false))).toEqual({ new: 29, crowd: 71 });
    expect(tints(crowd.at(301, false))).toEqual({ lit: 29, new: 17, crowd: 54 });
  });

  it("with no beats everyone is simply there: a return or a resync replays nothing", () => {
    const crowd = createCrowd();
    crowd.go(scene(), SIZE, null, 0, false);
    crowd.go(scene({ groups: [A, B], lean: "walk_ins" }), SIZE, null, 500, false);
    expect(crowd.busy(500)).toBe(false);
    expect(tints(crowd.at(500, false))).toEqual({ lit: 29, new: 17, crowd: 54 });
  });

  it("a miss: only those still in the crowd shrug", () => {
    const crowd = createCrowd();
    crowd.go(scene({ groups: [A] }), SIZE, null, 0, false);
    crowd.go(scene({ groups: [A] }), SIZE, beats({ shrug: { at: 100, over: 400 } }), 0, false);
    expect(crowd.at(50, false).filter((f) => f.pose === "shrug")).toHaveLength(0);
    expect(crowd.at(300, false).filter((f) => f.pose === "shrug").map((f) => f.tint)).toEqual(Array(71).fill("crowd"));
    expect(crowd.at(500, false).filter((f) => f.pose === "shrug")).toHaveLength(0);
  });

  it("they brace as the stage gives way, towards the team that has the Swing", () => {
    const turn = (lean: "regulars" | "walk_ins", t: number): number => {
      const crowd = createCrowd();
      crowd.go(scene(), SIZE, null, 0, false);
      crowd.go(scene({ lean }), SIZE, beats({ lean: { at: 1_000, over: 500 } }), 0, false);
      return crowd.at(t, false)[0].turn;
    };
    expect(turn("walk_ins", 900)).toBe(0);
    expect(turn("walk_ins", 1_600)).toBeLessThan(0);
    expect(turn("regulars", 1_600)).toBeGreaterThan(0);
  });

  it("a takeover brings them in from both sides", () => {
    const crowd = createCrowd();
    crowd.go(scene(), SIZE, beats({ enter: true, move: { at: 0, over: 800 } }), 0, false);
    const xs = crowd.at(0, false).map((f) => f.x);
    expect(xs.filter((x) => x < 0)).toHaveLength(50);
    expect(xs.filter((x) => x > SIZE.w)).toHaveLength(50);
    expect(crowd.at(801, false).every((f) => f.x > 0 && f.x < SIZE.w)).toBe(true);
  });

  it("the finish is in the winners' colour, half and half when level", () => {
    const end = (crowd: Scene["crowd"]) => {
      const model = createCrowd();
      model.go(scene({ crowd }), SIZE, null, 0, false);
      return tints(model.at(0, false));
    };
    expect(end("regulars")).toEqual({ regulars: 100 });
    expect(end("walk_ins")).toEqual({ walk_ins: 100 });
    expect(end("split")).toEqual({ regulars: 50, walk_ins: 50 });
  });

  it("a tap ends it at once", () => {
    const crowd = createCrowd();
    crowd.go(scene(), SIZE, null, 0, false);
    crowd.go(scene({ groups: [A], lean: "regulars" }), SIZE, { ...JOIN, lean: { at: 900, over: 400 } }, 0, false);
    crowd.settle(50);
    expect(crowd.busy(50)).toBe(false);
    const settled = copy(crowd.at(50, false));
    const there = createCrowd();
    there.go(scene({ groups: [A], lean: "regulars" }), SIZE, null, 50, false);
    expect(settled).toEqual(there.at(50, false));
  });

  it("a stage that changes shape mid-run changes where they end up, not when", () => {
    const crowd = createCrowd();
    crowd.go(scene(), SIZE, null, 0, false);
    crowd.go(scene({ groups: [A] }), SIZE, JOIN, 0, false);
    const bigger = { ...SIZE, h: 520, boxes: SIZE.boxes.map((b) => ({ ...b, h: b.h + 12 })) };
    crowd.resize(bigger);
    expect(crowd.busy(1_000)).toBe(true);
    const there = createCrowd();
    there.go(scene({ groups: [A] }), bigger, null, 0, false);
    expect(pictures(crowd.at(1_750, false))).toEqual(pictures(there.at(1_750, false)));
  });

  it("Reduce Motion: nobody travels, hops or bobs; they fade from one place to the other", () => {
    const crowd = createCrowd();
    crowd.go(scene(), SIZE, null, 0, true);
    const from = new Set(pictures(crowd.at(0, false)).map((p) => p.split(",").slice(0, 2).join()));
    crowd.go(scene({ groups: [A] }), SIZE, { ...JOIN, hop: { at: 0, over: 500 } }, 0, true);
    const to = new Set(spotsFor(scene({ groups: [A] }), SIZE, ORDER).map((s) => `${s.x.toFixed(6)},${s.up.toFixed(6)}`));
    let faded = false;
    for (let t = 0; t < 1_900; t += 23) {
      for (const f of crowd.at(t, false)) {
        const at = `${f.x.toFixed(6)},${f.up.toFixed(6)}`;
        expect(from.has(at) || to.has(at)).toBe(true);
        expect(f.turn).toBe(0);
        faded ||= f.alpha < 0.5;
      }
    }
    expect(faded).toBe(true);
    expect(crowd.at(1_900, false).every((f) => f.alpha === 1)).toBe(true);
    for (const effect of ["rise", "fade", "left", "right", "pop", "bump"] as const) {
      expect(JSON.stringify(framesFor(effect, true)) ?? "").not.toContain("transform");
    }
  });
});

describe("how much is drawn", () => {
  it("steps down when a second of a moment runs under 50 frames a second, one step at a time, and never to nothing", () => {
    const quality = createQuality();
    let t = 0;
    const run = (frameMs: number, forMs: number) => { for (const end = t + forMs; t < end; t += frameMs) quality.frame(frameMs, t); };
    run(16.7, 5_000);
    expect(quality.tier()).toBe("full");
    run(30, 1_200);
    expect(quality.tier()).toBe("lite");
    run(30, HOLD_MS - 200);
    expect(quality.tier()).toBe("lite");
    run(30, 20_000);
    expect(quality.tier()).toBe("low");
  });

  it("a pause isn't slowness", () => {
    const quality = createQuality();
    for (let t = 0; t < 10_000; t += 400) quality.frame(400, t);
    expect(quality.tier()).toBe("full");
  });

  it("draws less, and less finely, at each step", () => {
    expect([backingScale(3, "full"), backingScale(3, "lite"), backingScale(3, "low"), backingScale(1, "low")]).toEqual([2, 1.5, 1.25, 1]);
    expect(idleGapMs("full")).toBeLessThan(idleGapMs("lite"));
    expect(idleGapMs("low")).toBe(Infinity);
  });
});

interface Heard { game: GameNow; prev: PublicView | null; play: Play; phaseMs: number | null }

/** Everything one phone would play in a whole game. */
const playsOf = (seed: number, sizes: [number, number], seatId = "r1"): Heard[] => {
  const out: Heard[] = [];
  let prev: PublicView | null = null;
  let log: ReturnType<typeof openMoments> | null = null;
  playGame({
    seed, sizes,
    onState: (state) => {
      const view = publicView(state);
      log = log ? hearMoments(log, view, view.phaseStartedAt) : openMoments(view);
      const game: GameNow = { view, people: {}, me: seatNow(view, seatId, [], null) };
      const started = prev?.phaseKey !== view.phaseKey;
      const play = started ? playFor(prev, game, log.now) : null;
      if (play) out.push({ game, prev, play, phaseMs: view.deadlineAt === null ? null : view.deadlineAt - view.phaseStartedAt });
      prev = view;
    },
  });
  return out;
};

const ends = (play: Play): number[] => [
  ...Object.values(play.beats.joins).map((s) => s.at + s.over),
  ...[play.beats.move, play.beats.shrug, play.beats.cheer, play.beats.hop, play.beats.lean].flatMap((s) => (s ? [s.at + s.over] : [])),
  ...play.dom.map((c) => c.at + c.over),
  ...(play.confetti ? [play.confetti.at + CONFETTI_MS] : []),
];

describe("what plays", () => {
  const heard = Array.from({ length: 25 }, (_, i) => playsOf(i + 1, [1 + (i % 3), 1 + ((i * 2) % 3)])).flat();
  const named = (name: Play["name"]) => heard.filter((h) => h.play.name === name);

  it("every moment in the plan comes up in real games", () => {
    for (const name of ["question", "your_turn", "tip_off_reveal", "hit", "miss", "third_miss", "swing", "swing_hit", "swing_miss", "reveal", "halftime", "lights_down", "next_question", "closing_reveal"] as const) {
      expect(named(name).length, name).toBeGreaterThan(0);
    }
    expect(heard.filter((h) => ["win", "lose", "tie"].includes(h.play.name))).toHaveLength(25);
  });

  it("is over before the phase is, every part of it, so nothing moves once the next answer is asked for", () => {
    for (const { play, phaseMs, game } of heard) {
      expect(Math.max(0, ...ends(play)), play.name).toBeLessThanOrEqual(play.lengthMs + 0.01);
      if (phaseMs !== null) expect(play.lengthMs, `${play.name} in ${game.view.phase}`).toBeLessThanOrEqual(phaseMs - PLAY_MARGIN_MS);
    }
  });

  it("nothing moves over a question that is waiting for an answer", () => {
    const open = heard.filter((h) => isOpenPhase(h.game.view.phase) && h.play.name !== "swing_waiting");
    expect(open.length).toBeGreaterThan(0);
    // The team waiting out a Steal has no box: only their own panel may settle.
    for (const { play, game } of named("swing_waiting")) {
      expect(game.me?.canSubmit).toBe(false);
      expect(play.dom.map((c) => c.target)).toEqual(["panel"]);
      expect(play.beats).toEqual(NO_BEATS);
    }
    for (const { play, game } of open) {
      expect(play.beats).toEqual(NO_BEATS);
      // "Your turn!" alone: a short pop over the middle, gone before long, and nothing under it shakes.
      expect(play.dom.map((c) => c.target).filter((t) => !t.startsWith("callout"))).toEqual([]);
      for (const cue of play.dom) expect(cue.at + cue.over).toBeLessThanOrEqual(POP_TYPING_MS);
      expect(game.me?.canSubmit).toBe(true);
      expect(play.haptic).toBe("commit");
    }
  });

  it("each new answer runs on once and counts to its points; hidden ones come least popular first", () => {
    for (const { play, game, prev } of heard) {
      const same = prev && sceneOf({ ...game, view: prev }).id === sceneOf(game).id;
      const before = new Set(same ? sceneOf({ ...game, view: prev }).groups.map((g) => g.key) : []);
      const news = sceneOf(game).groups.filter((g) => !before.has(g.key));
      if (isOpenPhase(game.view.phase)) continue;
      expect(Object.keys(play.beats.joins).sort(), play.name).toEqual(news.map((g) => g.key).sort());
      // The Tip-Off's two cards say both answers and their points; there's no list behind them to count in.
      if (play.name !== "tip_off_reveal") for (const g of news) expect(play.dom).toContainEqual(expect.objectContaining({ kind: "count", target: `count-${g.key}`, from: 0, to: g.points }));
    }
    for (const { play, game } of [...named("reveal"), ...named("closing_reveal")]) {
      const order = Object.entries(play.beats.joins).sort((a, b) => a[1].at - b[1].at).map(([key]) => Number(key));
      expect(order).toEqual([...order].sort((a, b) => b - a));
      expect(sceneOf(game).groups.every((g) => game.view.phase !== "board_reveal" || g.points > 0)).toBe(true);
    }
  });

  it("a pot flies once, to the team it was paid to, and the score counts up as it lands", () => {
    let flown = 0;
    for (const { play, game, prev } of heard) {
      const flights = play.dom.filter((c) => c.kind === "fly");
      const paid = game.view.board?.paid;
      const now = paid && paid.points > 0 && !(prev?.board?.number === game.view.board?.number && prev?.board?.paid);
      expect(flights, play.name).toHaveLength(now && game.view.phase.endsWith("_result") ? 1 : 0);
      if (!flights.length || !paid) continue;
      flown += 1;
      expect(flights[0]).toMatchObject({ target: "pot-chip", to: `score-${paid.team}` });
      const count = play.dom.find((c) => c.kind === "count" && c.target === `score-${paid.team}`);
      expect(count).toMatchObject({ from: prev?.scores[paid.team], to: game.view.scores[paid.team] });
      expect(count?.at ?? 0).toBeGreaterThan(flights[0].at);
    }
    expect(flown).toBeGreaterThan(10);
  });

  it("a pot of nothing doesn't fly", () => {
    const { prev, game } = named("swing_miss").find((h) => h.play.dom.some((c) => c.kind === "fly")) as Heard;
    const empty = { ...game, view: { ...game.view, board: game.view.board && { ...game.view.board, paid: { team: "regulars" as const, points: 0 } } } };
    expect(playFor(prev, empty, [game.view.moment])?.dom.some((c) => c.kind === "fly")).toBe(false);
  });

  it("the third miss tips the stage, after its light is out and before the Swing is asked", () => {
    for (const { play, game } of named("third_miss")) {
      expect(play.beats.lean?.at).toBeGreaterThan(300);
      expect(sceneOf(game).lean).not.toBeNull();
    }
    for (const { game } of named("miss")) expect(sceneOf(game).lean).toBeNull();
  });

  it("buzzes for this phone's side only", () => {
    for (const { play, game } of [...named("hit"), ...named("miss"), ...named("third_miss")]) {
      const mine = game.view.board?.turnResult?.team === game.me?.team;
      expect(play.haptic).toBe(!mine ? null : play.name === "hit" ? "success" : "warning");
    }
    for (const { play } of named("lose")) expect([play.haptic, play.confetti]).toEqual([null, null]);
    for (const { play } of named("win")) expect(play.haptic).toBe("success");
  });

  it("plays only a moment that was just heard", () => {
    const { prev, game } = named("hit")[0];
    expect(playFor(prev, game, [])).toBeNull();
    expect(playFor(prev, game, ["board:1:answer:1"])).toBeNull();
    expect(playFor(prev, game, [game.view.moment])?.name).toBe("hit");
  });

  it("the game opens with the takeover, and only the game does", () => {
    const { prev, game } = heard.find((h) => h.play.name === "question") as Heard;
    const first: GameNow = { ...game, view: { ...game.view, board: game.view.board && { ...game.view.board, number: 1 } } };
    expect(playFor(null, first, [game.view.moment])?.name).toBe("takeover");
    expect(playFor(prev, game, [game.view.moment])?.name).toBe("question");
    expect(playFor(null, game, [game.view.moment])?.name).toBe("question");
    expect(TAKEOVER.gone).toBeLessThan(TAKEOVER.whole);
    expect(TAKEOVER.whole).toBeLessThanOrEqual(RULES.ms.boardIntro - PLAY_MARGIN_MS);
  });
});

describe("a moment heard late", () => {
  const whole = playsOf(1, [2, 2]).map((h) => h.play).filter((p) => p.name === "reveal" && Object.keys(p.beats.joins).length > 1)[0];

  it("plays faster, so it still ends in time", () => {
    const play = fitPlay(whole, 2_000) as Play;
    expect(Math.max(...ends(play))).toBeLessThanOrEqual(2_000 - PLAY_MARGIN_MS + 0.01);
    expect(Object.keys(play.beats.joins)).toEqual(Object.keys(whole.beats.joins));
    const by = (2_000 - PLAY_MARGIN_MS) / whole.lengthMs;
    expect(by).toBeLessThan(0.8);
    const times = (p: Play, k = 1) => [
      ...Object.values(p.beats.joins), ...p.dom, ...p.sounds, p.beats.cheer, p.beats.lean,
    ].map((x) => [((x?.at ?? 0) * k).toFixed(3), ((x?.over ?? 0) * k).toFixed(3)]);
    expect(times(play)).toEqual(times(whole, by));
  });

  it("isn't played with no time left, and is left alone with plenty", () => {
    expect(fitPlay(whole, PLAY_MARGIN_MS + PLAY_LEAST_MS - 1)).toBeNull();
    expect(fitPlay(whole, 60_000)).toBe(whole);
    expect(rateFor(3_000, Infinity)).toBe(1);
  });
});
