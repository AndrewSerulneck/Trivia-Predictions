// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CrowdSourcedGame } from "@/components/crowd-sourced/CrowdSourcedGame";
import { CrowdStage } from "@/components/crowd-sourced/CrowdStage";
import { DevMoments } from "@/components/crowd-sourced/fx/DevMoments";
import { devMoments, devStates } from "@/components/crowd-sourced/fx/devGames";
import { createRunner } from "@/components/crowd-sourced/fx/dom";
import type { Scene, StageSize } from "@/components/crowd-sourced/fx/layout";
import { handedOver, playFor, TAKEOVER } from "@/components/crowd-sourced/fx/plays";
import { createCrowdSound, crowdSound, SOUNDS, type SoundId } from "@/components/crowd-sourced/fx/sound";
import { StageCountdown } from "@/components/crowd-sourced/fx/StageCountdown";
import { createStageEngine } from "@/components/crowd-sourced/fx/stage";
import { GameRoom } from "@/components/crowd-sourced/GameRoom";
import { createGame, reduce } from "@/lib/crowdSourced/engine";
import type { Phase } from "@/lib/crowdSourced/types";
import { publicView } from "@/lib/crowdSourced/view";
import type { GameNow } from "@/lib/crowdSourced/words";
import { haptic } from "@/lib/haptics";
import { NO_BEATS } from "@/components/crowd-sourced/fx/crowd";
import { openTable, type Phone, type Table } from "./helpers/crowdSourcedPhones";

// The crowd's canvas, its loop and the hook that plays moments (docs/crowd-sourced-plan.md Phase 8), on a canvas that only
// counts. createElement, not JSX (*.test.ts glob). How it looks was checked in browsers.

vi.mock("@/lib/supabase", async () => ({ supabase: (await import("./helpers/crowdSourcedPhones")).fakeSupabase }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/crowd-sourced" }));
vi.mock("@/lib/haptics", () => ({ haptic: vi.fn() }));

let pictures = 0;
let reduced = false;
let animations: { target: string; frames: Keyframe[]; options: KeyframeAnimationOptions; cancelled: boolean }[] = [];
let canvasWorks = true;
let letGo: (() => void)[] = [];

const paper = () => {
  const c = { canvas: null as unknown, globalAlpha: 1, fillStyle: "", strokeStyle: "", lineCap: "", lineWidth: 1 } as Record<string, unknown>;
  for (const name of ["setTransform", "clearRect", "beginPath", "arc", "fill", "moveTo", "lineTo", "quadraticCurveTo", "closePath", "stroke", "fillRect"]) c[name] = () => undefined;
  c.drawImage = () => { pictures += 1; };
  return c;
};

const wait = async (ms: number): Promise<void> => {
  for (let left = ms; left > 0; left -= 50) await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(50, left)); });
};
const setHidden = async (hidden: boolean): Promise<void> => {
  Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
  Object.defineProperty(document, "visibilityState", { configurable: true, value: hidden ? "hidden" : "visible" });
  await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
};
/** Pictures drawn in a second. */
const drawn = async (ms = 1_000): Promise<number> => {
  const before = pictures;
  await wait(ms);
  return pictures - before;
};

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-11-30T20:00:00Z") });
  pictures = 0;
  reduced = false;
  animations = [];
  canvasWorks = true;
  HTMLCanvasElement.prototype.getContext = (() => (canvasWorks ? paper() : null)) as unknown as HTMLCanvasElement["getContext"];
  Element.prototype.animate = function animate(this: Element, frames, options) {
    const record = { target: this.getAttribute("data-fx") ?? "", frames: frames as Keyframe[], options: options as KeyframeAnimationOptions, cancelled: false };
    animations.push(record);
    return { cancel: () => { record.cancelled = true; } } as unknown as Animation;
  };
  window.matchMedia = ((query: string) => ({ matches: query.includes("reduced-motion") ? reduced : true, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
});

afterEach(async () => {
  cleanup();
  letGo.splice(0).forEach((go) => go());
  await setHidden(false);
  if (crowdSound.isOn()) crowdSound.toggle();
  vi.useRealTimers();
});

const SIZE: StageSize = { w: 358, h: 470, boxes: [{ x: 4, y: 28, w: 173, h: 118 }], roomy: true };
const SCENE: Scene = { id: "q", seed: 1, crowd: "home", groups: [], lean: null };
const JOINED: Scene = { ...SCENE, groups: [{ key: "1", points: 29 }] };
const RUN = { beats: { ...NO_BEATS, joins: { 1: { at: 0, over: 1_000 } } }, confetti: null };

describe("the stage", () => {
  const open = () => {
    const stage = createStageEngine();
    const canvas = document.createElement("canvas");
    const detach = stage.attach(canvas, () => SIZE);
    letGo.push(detach);
    return { stage, canvas, detach };
  };

  it("draws a hundred people, at the phone's fineness", () => {
    const { stage, canvas } = open();
    expect(pictures).toBe(0);
    stage.show(SCENE, null);
    expect(pictures).toBe(100);
    expect([canvas.width, canvas.height]).toEqual([358, 470]);
  });

  it("draws every frame while something happens, and a few times a second when nothing does", async () => {
    const { stage } = open();
    stage.show(SCENE, null);
    const idle = await drawn();
    stage.show(JOINED, RUN);
    const busy = await drawn();
    expect(busy).toBeGreaterThan(idle * 2);
    expect(idle / 100).toBeLessThanOrEqual(25);
    expect(await drawn()).toBeLessThanOrEqual(idle + 200);
  });

  it("stops when the page is hidden, and is up to date on return", async () => {
    const { stage } = open();
    stage.show(SCENE, null);
    await setHidden(true);
    expect(stage.inspect().running).toBe(false);
    stage.show(JOINED, RUN);
    expect(await drawn(3_000)).toBe(0);
    await setHidden(false);
    expect(stage.inspect().running).toBe(true);
    expect(stage.inspect().figures.filter((f) => f.tint === "new")).toHaveLength(29);
  });

  it("stops for good when it's let go", async () => {
    const { stage, detach } = open();
    stage.show(SCENE, RUN);
    detach();
    expect(stage.inspect()).toMatchObject({ running: false, attached: false });
    stage.show(JOINED, RUN);
    stage.settle();
    stage.resize();
    await setHidden(true);
    await setHidden(false);
    expect(await drawn()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("starts from where the game is when the stage comes back (the keyboard was up)", () => {
    const { stage, detach } = open();
    stage.show(SCENE, null);
    detach();
    stage.show(JOINED, RUN);
    letGo.push(stage.attach(document.createElement("canvas"), () => SIZE));
    expect(stage.inspect().figures.filter((f) => f.tint === "new")).toHaveLength(29);
  });

  it("Reduce Motion: it draws a change and then rests", async () => {
    reduced = true;
    const { stage } = open();
    stage.show(SCENE, null);
    await wait(100);
    expect(await drawn()).toBe(0);
    stage.show(JOINED, RUN);
    expect(await drawn()).toBeGreaterThan(0);
    expect(await drawn()).toBe(0);
    expect(stage.inspect().running).toBe(false);
  });

  it("a phone that can't draw plays on", () => {
    canvasWorks = false;
    const { stage } = open();
    expect(() => { stage.show(JOINED, RUN); stage.settle(); stage.resize(); }).not.toThrow();
    expect(stage.inspect().running).toBe(false);
  });

  it("the strip's crowd parts for the clock, and closes up when it goes", async () => {
    const stage = createStageEngine();
    let size: StageSize = { w: 361, h: 88, boxes: [], roomy: false, gap: 0 };
    letGo.push(stage.attach(document.createElement("canvas"), () => size));
    stage.show(SCENE, null);
    const inTheMiddle = () => stage.inspect().figures.filter((f) => Math.abs(f.x - 180.5) < 40).length;
    expect(inTheMiddle()).toBeGreaterThan(10);
    size = { ...size, gap: 88 };
    stage.show(SCENE, null);
    // They walk; they don't jump.
    expect(inTheMiddle()).toBeGreaterThan(10);
    await wait(700);
    expect(inTheMiddle()).toBe(0);
    size = { ...size, gap: 0 };
    stage.show(SCENE, null);
    await wait(700);
    expect(inTheMiddle()).toBeGreaterThan(10);
  });

  it("the start screen's crowd stands about by itself, and lets go", async () => {
    const view = render(createElement(CrowdStage, {}));
    expect(await drawn()).toBeGreaterThan(0);
    view.unmount();
    expect(await drawn()).toBe(0);
  });
});

describe("the words", () => {
  const root = () => {
    const el = document.createElement("div");
    el.innerHTML = '<p data-fx="headline"></p><b data-fx="score-regulars">80</b><i data-fx="pot">Pot 30</i><u data-fx="pot-chip">+30</u>';
    el.querySelector("u")!.getBoundingClientRect = () => new DOMRect(0, 0, 50, 20);
    return el;
  };
  const count = { kind: "count", target: "score-regulars", from: 50, to: 80, at: 0, over: 1_000 } as const;
  beforeEach(() => {
    globalThis.DOMRect ??= class { constructor(public left = 0, public top = 0, public width = 0, public height = 0) {} } as unknown as typeof DOMRect;
  });

  it("count up to the number that was already there, and no further", async () => {
    const el = root();
    const runner = createRunner();
    runner.run(el, [count], false);
    const score = el.querySelector("b")!;
    expect(score.textContent).toBe("50");
    await wait(300);
    expect(Number(score.textContent)).toBeGreaterThan(50);
    await wait(1_000);
    expect(score.textContent).toBe("80");
    runner.cancel();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stopped midway they say what's true, unless the screen has moved on", async () => {
    const el = root();
    const score = el.querySelector("b")!;
    const runner = createRunner();
    runner.run(el, [count], false);
    await wait(200);
    runner.cancel();
    expect(score.textContent).toBe("80");
    expect(vi.getTimerCount()).toBe(0);
    runner.run(el, [count], false);
    await wait(200);
    score.textContent = "95";
    runner.cancel();
    expect(score.textContent).toBe("95");
  });

  it("Reduce Motion: they fade, the number changes once, and the pot doesn't fly", async () => {
    const el = root();
    const runner = createRunner();
    runner.run(el, [
      { kind: "enter", target: "headline", effect: "left", at: 0, over: 200 }, { kind: "enter", target: "headline", effect: "bump", at: 0, over: 200 },
      { ...count, at: 300 }, { kind: "fly", target: "pot-chip", from: "pot", to: "score-regulars", at: 0, over: 800 },
    ], true);
    expect(animations).toHaveLength(2);
    expect(animations[0].frames).toEqual([{ opacity: 0 }, { opacity: 1 }]);
    expect(new Set(animations[1].frames.map((f) => f.transform)).size).toBe(1);
    const seen = new Set<string | null>();
    for (let i = 0; i < 20; i += 1) { seen.add(el.querySelector("b")!.textContent); await wait(50); }
    expect([...seen]).toEqual(["50", "80"]);
  });

  it("the pot flies from the pot to the score", () => {
    const runner = createRunner();
    runner.run(root(), [{ kind: "fly", target: "pot-chip", from: "pot", to: "score-regulars", at: 10, over: 800 }], false);
    expect(animations[0]).toMatchObject({ target: "pot-chip", options: { delay: 10, duration: 800, fill: "backwards" } });
    runner.cancel();
    expect(animations[0].cancelled).toBe(true);
  });
});

let t: Table;
const open = (phone: Phone) => render(createElement(GameRoom, {
  api: phone.api, initial: t.payload(phone.seatId), notice: null, onGone: vi.fn(), onPresenceFailure: vi.fn(), onRematch: vi.fn(async () => null),
}));
const until = async (phase: Phase): Promise<void> => {
  for (let i = 0; i < 1_200 && t.state.phase !== phase; i += 1) await wait(100);
  expect(t.state.phase).toBe(phase);
  await wait(100);
};
const answer = async (el: HTMLElement, words: string): Promise<void> => {
  fireEvent.change(el.querySelector("form input") as HTMLInputElement, { target: { value: words } });
  fireEvent.submit(el.querySelector("form") as HTMLFormElement);
  await wait(100);
};
const begins = (target: string): number => animations.filter((a) => a.target === target).length;

describe("a game", () => {
  beforeEach(() => { t = openTable({ sizes: [2, 2] }); });

  it("plays the Tip-Off's answers once, however often the same screen arrives", async () => {
    const [r1, , w1] = t.phones.map((p) => p.seatId);
    const el = open(t.phones.find((p) => p.seatId === r1)!).container;
    const other = open(t.phones.find((p) => p.seatId === w1)!).container;
    await until("tip_off");
    animations = [];
    await answer(el, "HIDDEN b1 3");
    await answer(other, "HIDDEN b1 1");
    await until("tip_off_reveal");
    // Two cards on each of two phones.
    expect(begins("card-answer")).toBe(4);
    expect(begins("card-won")).toBe(2);
    for (let i = 0; i < 3; i += 1) await act(async () => { window.dispatchEvent(new Event("online")); await vi.advanceTimersByTimeAsync(200); });
    expect(begins("card-answer")).toBe(4);
    expect(begins("card-won")).toBe(2);
    expect(animations.some((a) => a.cancelled)).toBe(false);
    const played = [...animations];
    await until("turn");
    expect(begins("card-answer")).toBe(4);
    expect(played.every((a) => a.cancelled)).toBe(true);
  });

  it("a phone opened mid-way plays nothing it missed, and shows all of it", async () => {
    await wait(100);
    t.state.deadlineAt = t.now();
    t.send({ type: "deadline", phaseKey: publicView(t.state).phaseKey });
    expect(t.state.phase).toBe("tip_off");
    t.say("r1", "HIDDEN b1 3");
    t.say("w1", "wrong");
    await wait(600);
    expect(t.state.phase).toBe("tip_off_reveal");
    animations = [];
    vi.mocked(haptic).mockClear();
    const el = open(t.phones[0]).container;
    await wait(300);
    expect(animations).toEqual([]);
    expect(haptic).not.toHaveBeenCalled();
    expect(el.querySelector('[data-fx="card-answer"]')?.textContent).toBe("HIDDEN b1 3");
  });

  it("buzzes the player who is up, and nobody else", async () => {
    open(t.phones[1]);
    await wait(100);
    vi.mocked(haptic).mockClear();
    await until("tip_off");
    expect(haptic).not.toHaveBeenCalled();
    t.say("r1", "HIDDEN b1 3");
    t.say("w1", "wrong");
    await until("tip_off_reveal");
    expect(vi.mocked(haptic).mock.calls).toEqual([["success"]]);
    await until("turn");
    expect(vi.mocked(haptic).mock.calls).toEqual([["success"], ["commit"]]);
  });

  describe("taking over from a player who leaves (CR1.2, F6)", () => {
    const pops = (): number => animations.filter((a) => a.target === "callout").length;
    const again = async (): Promise<void> => {
      for (let i = 0; i < 3; i += 1) await act(async () => { window.dispatchEvent(new Event("online")); await vi.advanceTimersByTimeAsync(200); });
    };
    const leaves = async (seatId: string): Promise<void> => {
      // Long after the moment itself was fresh.
      await wait(5_000);
      animations = [];
      vi.mocked(haptic).mockClear();
      t.send({ type: "leave", seatId });
      await wait(200);
    };
    const toTurn = async (): Promise<void> => {
      await until("tip_off");
      t.say("r1", "HIDDEN b1 3");
      t.say("w1", "wrong");
      await until("turn");
    };
    const upNow = (): string => publicView(t.state).board!.activeSeatId!;

    beforeEach(() => { t = openTable({ sizes: [3, 3] }); });

    it("a turn: \"Your turn!\", the buzz, once, however often the screen arrives", async () => {
      open(t.phones.find((p) => p.seatId === "r3")!);
      await toTurn();
      expect(upNow()).toBe("r2");
      await leaves("r2");
      expect([t.state.phase, upNow()]).toEqual(["turn", "r3"]);
      expect(vi.mocked(haptic).mock.calls).toEqual([["commit"]]);
      expect(pops()).toBe(1);
      await again();
      expect(vi.mocked(haptic).mock.calls).toEqual([["commit"]]);
      expect(pops()).toBe(1);
    });

    it.each(["r1", "w1"])("nothing on %s's phone", async (seatId) => {
      open(t.phones.find((p) => p.seatId === seatId)!);
      await toTurn();
      await leaves("r2");
      await again();
      expect(haptic).not.toHaveBeenCalled();
      expect(pops()).toBe(0);
    });

    it("a Tip-Off: the buzz, and no pop", async () => {
      open(t.phones.find((p) => p.seatId === "r2")!);
      await until("tip_off");
      await leaves("r1");
      await again();
      expect(publicView(t.state).board!.openers.regulars).toBe("r2");
      expect(vi.mocked(haptic).mock.calls).toEqual([["commit"]]);
      expect(pops()).toBe(0);
    });

    it("a Steal: the buzz, and no pop", async () => {
      for (const p of t.phones.filter((x) => x.seatId[0] === "w")) open(p);
      await toTurn();
      for (let i = 0; i < 3; i += 1) {
        t.say(upNow(), `wrong ${i}`);
        await until("turn_result");
        await until(i < 2 ? "turn" : "swing");
      }
      const thief = upNow();
      await leaves(thief);
      await again();
      expect(t.state.phase).toBe("swing");
      expect(upNow()).not.toBe(thief);
      expect(vi.mocked(haptic).mock.calls).toEqual([["commit"]]);
      expect(pops()).toBe(0);
    });

    it("Closing Time, where everybody answers: nothing more when somebody leaves", () => {
      const game = devStates()["closing-answering"];
      expect(game.me?.canSubmit).toBe(true);
      expect(handedOver(game.view, game)).toBeNull();
    });
  });

  it("a tap ends the moment, and still does what it would have done", async () => {
    const el = open(t.phones[0]).container;
    open(t.phones[2]);
    await until("tip_off");
    t.say("r1", "HIDDEN b1 3");
    t.say("w1", "wrong");
    await until("turn");
    t.say("r2", "HIDDEN b1 1");
    await until("turn_result");
    const score = () => el.querySelector('[data-fx="count-1"]')?.textContent;
    expect(score()).not.toBe("40");
    fireEvent.pointerDown(el.querySelector("[data-stage]")!);
    expect(score()).toBe("40");
    expect(animations.filter((a) => a.target === "label-1").some((a) => a.cancelled)).toBe(true);
    fireEvent.click(within(el).getByRole("button", { name: "Back" }));
    expect(within(document.body).getByText("Stay")).toBeTruthy();
  });

  it("the next question is asked on time, whatever is playing", async () => {
    const el = open(t.phones[0]).container;
    open(t.phones[2]);
    const started = t.now();
    await until("tip_off");
    expect(t.now() - started).toBeLessThan(4_600);
    expect(el.querySelector("form input")).toBeTruthy();
  });

  it("the crowd itself runs, on every frame", async () => {
    open(t.phones[0]);
    await until("tip_off");
    await wait(500);
    const idle = await drawn(500);
    t.say("r1", "HIDDEN b1 3");
    t.say("w1", "wrong");
    await until("tip_off_reveal");
    await wait(900);
    expect(await drawn(500)).toBeGreaterThan(idle * 1.5);
  });

  it("leaves nothing running when it closes mid-moment", async () => {
    const a = open(t.phones[0]);
    await until("tip_off");
    t.say("r1", "HIDDEN b1 3");
    t.say("w1", "wrong");
    await until("tip_off_reveal");
    const playing = animations.filter((x) => x.target === "card-won");
    expect(playing).toHaveLength(1);
    a.unmount();
    expect(playing[0].cancelled).toBe(true);
    expect(await drawn()).toBe(0);
  });
});

describe("where the plays aim", () => {
  const noop = async () => null;
  const show = (game: GameNow) => render(createElement(CrowdSourcedGame, {
    game, offsetMs: 0, offline: false, message: null, moments: [], onBack: () => undefined, onSubmit: noop, onSuggest: noop, onRematch: noop, onLobby: () => undefined,
  })).container;

  it.each(devMoments().map((m) => [m.name, m] as const))("%s: everything it moves is on screen", (_, { before, after }) => {
    const play = playFor(before.view.phase === "lobby" ? null : before.view, after, [after.view.moment]);
    const el = show(after);
    const targets = (play?.dom ?? []).flatMap((cue) => (cue.kind === "fly" ? [cue.target, cue.from, cue.to] : [cue.target]));
    for (const target of targets) expect(el.querySelector(`[data-fx="${target}"]`), target).toBeTruthy();
    // And each only once, so a number never counts in two places. The two cards share their parts' names.
    for (const target of new Set(targets)) if (!target.startsWith("card-")) expect(el.querySelectorAll(`[data-fx="${target}"]`), target).toHaveLength(1);
  });
});

describe("the takeover", () => {
  /** A lobby on screen when the host starts. */
  const start = async () => {
    t = openTable({ sizes: [1, 1] });
    const started = t.state;
    let lobby = createGame({ seed: 7, nowMs: t.now() });
    for (const [seatId, team] of [["r1", "regulars"], ["w1", "walk_ins"]] as const) lobby = reduce(lobby, { type: "join", seatId, team }, t.now()).state;
    const live = t.payload("r1");
    const initial = { ...live, view: { ...publicView(lobby), version: 0 }, channels: { ...live.channels, team: null } };
    const view = render(createElement(GameRoom, { api: t.phones[0].api, initial, notice: null, onGone: vi.fn(), onPresenceFailure: vi.fn(), onRematch: vi.fn(async () => null) }));
    expect(view.container.querySelector("[data-takeover]")).toBeNull();
    expect(started.phase).toBe("board_intro");
    await wait(200);
    return view.container;
  };

  it("opens the game with both sides, then gets out of the way", async () => {
    const el = await start();
    const over = el.querySelector("[data-takeover]");
    expect(over?.textContent).toBe("RegularsYouWalk-InsW1");
    expect(over?.getAttribute("aria-hidden")).toBe("true");
    await wait(TAKEOVER.gone);
    expect(el.querySelector("[data-takeover]")).toBeNull();
    expect(t.state.phase).toBe("board_intro");
  });

  it("a tap ends it", async () => {
    const el = await start();
    fireEvent.pointerDown(el.querySelector("[data-takeover]")!);
    expect(el.querySelector("[data-takeover]")).toBeNull();
    await wait(300);
    expect(el.querySelector("[data-takeover]")).toBeNull();
  });

  it("Reduce Motion: it fades", async () => {
    reduced = true;
    const el = await start();
    expect(el.querySelector("[data-takeover]")).toBeTruthy();
    expect(JSON.stringify(animations.map((a) => a.frames))).not.toContain("translateX");
  });
});

describe("sound", () => {
  class FakeAudio {
    static made = 0;
    static started = 0;
    state = "suspended";
    currentTime = 0;
    sampleRate = 8_000;
    destination = {};
    constructor() { FakeAudio.made += 1; }
    resume = async () => { this.state = "running"; };
    suspend = async () => { this.state = "suspended"; };
    createBuffer = (_: number, n: number) => ({ getChannelData: () => new Float32Array(n) });
    node = () => {
      const param = { value: 0, setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined, setTargetAtTime: () => undefined };
      const self = { gain: param, frequency: param, Q: param, type: "", buffer: null, loop: false, connect: (x: unknown) => x, disconnect: () => undefined, start: () => { FakeAudio.started += 1; }, stop: () => undefined };
      return self;
    };
    createGain = this.node;
    createOscillator = this.node;
    createBufferSource = this.node;
    createBiquadFilter = this.node;
  }
  const cue = (id: SoundId) => ({ id, at: 0, level: 29, over: 1_000 });
  beforeEach(() => {
    FakeAudio.made = 0;
    FakeAudio.started = 0;
    (window as unknown as { AudioContext: unknown }).AudioContext = FakeAudio;
  });

  it("is off, and makes nothing at all, until it's asked for", () => {
    const sound = createCrowdSound();
    sound.play([cue("win")]);
    expect([sound.isOn(), FakeAudio.made, FakeAudio.started]).toEqual([false, 0, 0]);
  });

  it("one tap on, one tap off", () => {
    const sound = createCrowdSound();
    sound.toggle();
    expect(sound.isOn()).toBe(true);
    const before = FakeAudio.started;
    sound.play([cue("join")]);
    expect(FakeAudio.started).toBeGreaterThan(before);
    sound.toggle();
    const after = FakeAudio.started;
    sound.play([cue("join")]);
    expect([FakeAudio.started, FakeAudio.made]).toEqual([after, 1]);
  });

  it("every sound can be made", () => {
    const sound = createCrowdSound();
    sound.toggle();
    for (const id of Object.keys(SOUNDS) as SoundId[]) {
      const before = FakeAudio.started;
      sound.play([cue(id)]);
      expect(FakeAudio.started, id).toBeGreaterThan(before);
    }
  });

  it("a phone that refuses to make sound plays on", () => {
    (window as unknown as { AudioContext: unknown }).AudioContext = class { constructor() { throw new Error("no"); } };
    const sound = createCrowdSound();
    expect(() => { sound.toggle(); sound.play([cue("win")]); }).not.toThrow();
  });

  it("a phone with no sound plays on", () => {
    (window as unknown as { AudioContext: unknown }).AudioContext = undefined;
    const sound = createCrowdSound();
    expect(() => { sound.toggle(); sound.play([cue("win")]); sound.rest(); sound.toggle(); }).not.toThrow();
  });

  it("the toggle says what it is, on the game and at the end of it", async () => {
    t = openTable({ sizes: [1, 1] });
    const el = open(t.phones[0]).container;
    await wait(100);
    const button = within(el).getByRole("button", { name: "Sound" });
    expect(button.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(button);
    expect(within(el).getByRole("button", { name: "Sound" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("the dev panel", () => {
  it("plays every moment in the plan", async () => {
    const played = devMoments().map((m) => m.name);
    expect(played.length).toBeGreaterThanOrEqual(18);
    for (const name of played) {
      const { container: el, unmount } = render(createElement(DevMoments));
      animations = [];
      pictures = 0;
      fireEvent.click(within(el).getByRole("button", { name }));
      await wait(700);
      expect(pictures, name).toBeGreaterThan(100);
      if (!name.startsWith("Your turn")) expect(animations.length, name).toBeGreaterThan(0);
      await wait(2_000);
      unmount();
    }
  });

  it("the countdown says three, two, one on the server's clock", async () => {
    const { container: el } = render(createElement(DevMoments));
    fireEvent.click(within(el).getByRole("button", { name: "Closing Time" }));
    const seen = new Set<string>();
    for (let i = 0; i < 90; i += 1) { seen.add(el.querySelector("[data-countdown]")?.textContent ?? ""); await wait(50); }
    expect([...seen].filter(Boolean)).toEqual(["3", "2", "1"]);
  });

  it("and is right on a phone whose clock is wrong", async () => {
    const { container: el } = render(createElement(StageCountdown, { deadlineAt: Date.now() + 30_000 + 1_900, offsetMs: 30_000 }));
    await wait(150);
    expect(el.textContent).toBe("2");
  });
});
