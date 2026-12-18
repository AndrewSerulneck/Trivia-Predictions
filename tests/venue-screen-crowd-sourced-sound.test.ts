// @vitest-environment jsdom
// Crowd Sourced's sounds on the bar's TV (docs/crowd-sourced-tv-display-plan.md Phase 6, D10): which moment plays which
// cue, once; four short synthesized sounds; a TV that won't make sound plays silently; the partner's switch.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeKit } from "@/lib/crowdSourced/synth";
import { createGame, phaseKey, reduce } from "@/lib/crowdSourced/engine";
import { endGraceMs } from "@/lib/crowdSourced/rules";
import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import type { GameEvent, GameState, TeamId, Verdict } from "@/lib/crowdSourced/types";
import { tvView, type TvView } from "@/lib/crowdSourced/view";
import { CARD_DOWN_AT, tvPlay } from "@/lib/venueScreenCrowdSourcedRound";
import { fitTvCsCues, tvCsSound, WIN_CUE_AT, type TvCsSoundId } from "@/lib/venueScreenCrowdSourcedSound";
import { makeBoard } from "@/tests/helpers/crowdSourcedSim";

const mocks = vi.hoisted(() => ({ claims: [] as string[], decide: (() => "play") as (key: string) => string, played: [] as unknown[] }));
vi.mock("@/components/venue-screen/fx/useFx", async (actual) => ({
  ...(await actual<object>()),
  useFx: () => FX,
}));
const FX = {
  moment: (key: string) => {
    mocks.claims.push(key);
    return mocks.decide(key);
  },
};

const PEOPLE = [40, 25, 15, 10];
const BOARDS = ["b1", "b2", "b3", "b4", "b5"].map((id) => makeBoard(id, PEOPLE));
const CLOSING = ["b6", "b7", "b8", "b9"].map((id) => makeBoard(id, PEOPLE));
const SEATS = [["r1", "regulars"], ["w1", "walk_ins"], ["r2", "regulars"], ["w2", "walk_ins"]] as const;

/** Drives the engine like the server would, everyone present. */
class Game {
  now = 1_000_000;
  state: GameState = createGame({ seed: 1, nowMs: 1_000_000 });
  n = 0;

  constructor() {
    for (const [seatId, team] of SEATS) this.send({ type: "join", seatId, team });
  }
  send(event: GameEvent): this {
    const seen = Object.fromEntries(this.state.seats.map((s) => [s.id, this.now]));
    this.state = reduce(this.state, { seen, ...event }, this.now).state;
    return this;
  }
  start(): this {
    return this.send({ type: "start", seatId: this.state.hostSeatId ?? "", boards: BOARDS, closingBoards: CLOSING });
  }
  next(): this {
    this.now = Math.max(this.now, (this.state.deadlineAt ?? this.now) + endGraceMs(this.state.phase));
    return this.send({ type: "deadline", phaseKey: phaseKey(this.state) });
  }
  until(phase: GameState["phase"]): this {
    for (let guard = 0; this.state.phase !== phase; guard += 1) {
      if (guard > 200) throw new Error(`never reached ${phase}`);
      this.next();
    }
    return this;
  }
  submit(seatId: string, text?: string): this {
    this.n += 1;
    return this.send({ type: "submit", seatId, phaseKey: phaseKey(this.state), submissionId: `s${this.n}`, text: text ?? `word ${this.n}` });
  }
  judge(...ranks: (number | null)[]): this {
    const j = this.state.judging!;
    const verdicts: Record<string, Verdict> = {};
    j.submissions.forEach((s, i) => {
      const r = ranks[i] ?? null;
      verdicts[s.id] = r === null ? { kind: "none" } : { kind: "match", answerId: `${j.boardId}-a${r}` };
    });
    return this.send({ type: "verdict", judgingId: j.id, verdicts });
  }
  turn(rank: number | null): this {
    const b = this.state.board!;
    return this.submit((b.swing ?? b.turn)!.seatId).judge(rank);
  }
  tipOff(regulars: number | null, walkIns: number | null): this {
    const { openers } = this.state.board!;
    return this.submit(openers.regulars).submit(openers.walk_ins).judge(regulars, walkIns);
  }
  get view(): TvView {
    return tvView(this.state);
  }
  get tv(): CrowdSourcedTvGame {
    const people = Object.fromEntries(SEATS.map(([id]) => [id, { name: `Name ${id}` }]));
    return { kind: "game", gameId: "g", channel: "c", joinCode: null, view: this.view, people, serverNowMs: this.now };
  }
}

const onATurn = (): Game => new Game().start().next().tipOff(2, null).next();
const swinging = (): Game => onATurn().turn(null).next().turn(null).next().turn(null).next();
const over = (winners: TeamId[], reason: "played" | "forfeit" = "played"): Game => {
  const g = new Game().start().until("complete");
  g.state.result = { reason, winners };
  return g;
};
const ids = (view: TvView): TvCsSoundId[] => tvCsSound(view)?.cues.map((c) => c.id) ?? [];

describe("which moment sounds", () => {
  it("a hit whooshes and a miss thuds, as the card lands", () => {
    const hit = onATurn().turn(1).view;
    expect(tvCsSound(hit)).toEqual({ key: `sound:${hit.moment}`, lengthMs: tvPlay(hit)!.lengthMs, cues: [{ id: "hit", at: CARD_DOWN_AT }] });
    const miss = onATurn().turn(null).view;
    expect(tvCsSound(miss)?.cues).toEqual([{ id: "miss", at: CARD_DOWN_AT }]);
    const after = onATurn().turn(null).next().turn(null).view;
    expect(tvCsSound(after)?.key).not.toBe(tvCsSound(miss)?.key);
  });

  it("the Swing rises once per board, and its result sounds like any guess", () => {
    const g = swinging();
    expect(g.state.phase).toBe("swing");
    expect(tvCsSound(g.view)).toEqual({ key: "sound:swing:1", lengthMs: 0, cues: [{ id: "swing", at: 0 }] });
    expect(ids(g.turn(1).view)).toEqual(["hit"]);
    expect(ids(swinging().turn(null).view)).toEqual(["miss"]);
  });

  it("the winner gets a fanfare with the headline; a tie too; a forfeit none", () => {
    expect(tvCsSound(over(["regulars"]).view)?.cues).toEqual([{ id: "win", at: WIN_CUE_AT }]);
    expect(tvCsSound(over(["regulars"]).view)?.key).toBe("sound:win");
    expect(ids(over(["regulars", "walk_ins"]).view)).toEqual(["win"]);
    expect(tvCsSound(over(["regulars"], "forfeit").view)).toBeNull();
  });

  it("everything else is quiet", () => {
    const g = new Game();
    expect(tvCsSound(g.view)).toBeNull();
    g.start();
    expect(tvCsSound(g.view)).toBeNull();
    expect(tvCsSound(onATurn().view)).toBeNull();
    expect(tvCsSound(new Game().start().until("halftime").view)).toBeNull();
  });

  it("a hurried play hurries its cue; no room, no sound", () => {
    const sound = tvCsSound(onATurn().turn(1).view)!;
    expect(fitTvCsCues(sound, Infinity)).toEqual(sound.cues);
    const half = fitTvCsCues(sound, sound.lengthMs / 2 + 250);
    expect(half[0].at).toBeLessThan(CARD_DOWN_AT);
    expect(fitTvCsCues(sound, 300)).toEqual([]);
    expect(fitTvCsCues({ key: "k", lengthMs: 0, cues: [{ id: "swing", at: 0 }] }, 0)).toEqual([]);
  });
});

/** A Web Audio stand-in that records when each sound stops. */
class FakeAudio {
  static made = 0;
  static started = 0;
  static stops: number[] = [];
  static running = true;
  static resume: () => Promise<void> = async () => undefined;
  state = FakeAudio.running ? "running" : "suspended";
  currentTime = 0;
  sampleRate = 8_000;
  destination = {};
  constructor() {
    FakeAudio.made += 1;
  }
  resume = () => FakeAudio.resume();
  createBuffer = (_: number, n: number) => ({ getChannelData: () => new Float32Array(n) });
  node = () => {
    const param = { value: 0, setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined, setTargetAtTime: () => undefined };
    return {
      gain: param, frequency: param, Q: param, type: "", buffer: null, loop: false,
      connect: (x: unknown) => x, disconnect: () => undefined,
      start: () => { FakeAudio.started += 1; },
      stop: (t: number) => { FakeAudio.stops.push(t); },
    };
  };
  createGain = this.node;
  createOscillator = this.node;
  createBufferSource = this.node;
  createBiquadFilter = this.node;
}

beforeEach(() => {
  FakeAudio.made = 0;
  FakeAudio.started = 0;
  FakeAudio.stops = [];
  FakeAudio.running = true;
  FakeAudio.resume = async () => undefined;
  (window as unknown as { AudioContext: unknown }).AudioContext = FakeAudio;
  mocks.claims = [];
  mocks.decide = () => "play";
  vi.resetModules();
});
afterEach(cleanup);

describe("the sounds", () => {
  it("are made, not downloaded, and each is under 2 s", async () => {
    const { TV_SOUNDS, TV_SOUND_MAX_S } = await import("@/components/venue-screen/crowdSourced/tvSound");
    const context = new FakeAudio() as unknown as AudioContext;
    for (const id of Object.keys(TV_SOUNDS) as TvCsSoundId[]) {
      FakeAudio.stops = [];
      TV_SOUNDS[id](makeKit(context, context.destination), 0);
      expect(FakeAudio.stops.length).toBeGreaterThan(0);
      expect(Math.max(...FakeAudio.stops)).toBeLessThan(TV_SOUND_MAX_S);
    }
    const source = readFileSync("components/venue-screen/crowdSourced/tvSound.ts", "utf8");
    expect(source).not.toMatch(/\.(mp3|ogg|wav|m4a)\b|new Audio\(|fetch\(/);
  });

  it("play on a TV that allows sound", async () => {
    const { createTvSound } = await import("@/components/venue-screen/crowdSourced/tvSound");
    createTvSound().play([{ id: "hit", at: 0 }]);
    expect(FakeAudio.started).toBeGreaterThan(0);
  });

  it("a TV that wants a tap first stays silent for good, and never asks", async () => {
    vi.useFakeTimers();
    try {
      FakeAudio.running = false;
      FakeAudio.resume = () => new Promise(() => undefined);
      const { createTvSound } = await import("@/components/venue-screen/crowdSourced/tvSound");
      const sound = createTvSound();
      sound.play([{ id: "hit", at: 0 }]);
      await vi.advanceTimersByTimeAsync(400);
      FakeAudio.running = true;
      sound.play([{ id: "win", at: 0 }]);
      expect([FakeAudio.made, FakeAudio.started]).toEqual([1, 0]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a refused start is silent too", async () => {
    FakeAudio.running = false;
    FakeAudio.resume = () => Promise.reject(new Error("NotAllowedError"));
    const { createTvSound } = await import("@/components/venue-screen/crowdSourced/tvSound");
    const sound = createTvSound();
    sound.play([{ id: "hit", at: 0 }]);
    await Promise.resolve();
    await Promise.resolve();
    sound.play([{ id: "hit", at: 0 }]);
    expect(FakeAudio.started).toBe(0);
  });

  it("a TV with no Web Audio plays on", async () => {
    (window as unknown as { AudioContext: unknown }).AudioContext = undefined;
    const { createTvSound } = await import("@/components/venue-screen/crowdSourced/tvSound");
    expect(() => createTvSound().play([{ id: "win", at: 0 }])).not.toThrow();
  });
});

describe("on the TV", () => {
  const mount = async (tv: CrowdSourcedTvGame, on: boolean) => {
    const sound = await import("@/components/venue-screen/crowdSourced/tvSound");
    const play = vi.spyOn(sound.tvSound, "play").mockImplementation((cues) => {
      mocks.played.push(cues);
    });
    const { useTvCsSound } = await import("@/components/venue-screen/crowdSourced/useTvCsSound");
    const Probe = ({ tv: t, on: o }: { tv: CrowdSourcedTvGame; on: boolean }) => {
      useTvCsSound(t, o);
      return null;
    };
    const view = render(createElement(Probe, { tv, on }));
    return { play, rerender: (t: CrowdSourcedTvGame, o: boolean) => view.rerender(createElement(Probe, { tv: t, on: o })) };
  };

  it("plays a moment once, and a poll of the same moment plays nothing", async () => {
    mocks.played = [];
    const seen = new Set<string>();
    mocks.decide = (key) => (seen.has(key) ? "duplicate" : (seen.add(key), "play"));
    const g = onATurn().turn(1);
    const { play, rerender } = await mount(g.tv, true);
    expect(play).toHaveBeenCalledTimes(1);
    expect(mocks.claims).toEqual([`cs:g:sound:${g.view.moment}`]);
    rerender({ ...g.tv, serverNowMs: g.now + 2_000 }, true);
    expect(play).toHaveBeenCalledTimes(1);
  });

  it("with sound off, claims the moment and plays nothing, so turning it on never plays a moment gone by", async () => {
    const seen = new Set<string>();
    mocks.decide = (key) => (seen.has(key) ? "duplicate" : (seen.add(key), "play"));
    const g = onATurn().turn(null);
    const { play, rerender } = await mount(g.tv, false);
    expect(mocks.claims).toHaveLength(1);
    rerender(g.tv, true);
    expect(play).not.toHaveBeenCalled();
  });

  it("a moment already on screen at a reload stays quiet (the gate swallows it)", async () => {
    mocks.decide = () => "swallow";
    const { play } = await mount(swinging().tv, true);
    expect(play).not.toHaveBeenCalled();
  });
});

describe("the partner's switch", () => {
  it("only a real display makes sound: never the dashboard's thumbnail", () => {
    const client = readFileSync("components/venue-screen/VenueScreenClient.tsx", "utf8");
    expect(client).toContain("sound={!thumbnail && state.venue.screenSound === true}");
  });

  it("is read with the venue's other screen settings, so it costs no request", () => {
    const screen = readFileSync("lib/venueScreen.ts", "utf8");
    expect(screen).toMatch(/select\("screen_enabled,[^"]*screen_sound_enabled"\)/);
  });

  it("is off unless the partner turns it on (one migration, default false)", () => {
    const sql = readFileSync("supabase/migrations/20261214132910_crowd_sourced_tv_sound.sql", "utf8");
    expect(sql).toMatch(/screen_sound_enabled boolean not null default false/);
  });

  it("checks the venue is the partner's before it saves", () => {
    const route = readFileSync("app/api/owner/venues/sound/route.ts", "utf8");
    expect(route.indexOf("auth.venueIds.includes(venueId)")).toBeGreaterThan(-1);
    expect(route.indexOf("auth.venueIds.includes(venueId)")).toBeLessThan(route.indexOf(".update("));
  });
});
