import { describe, expect, it } from "vitest";
import { devGame, devStates } from "@/components/crowd-sourced/fx/devGames";
import { fitPlay, playFor, PLAY_MARGIN_MS } from "@/components/crowd-sourced/fx/plays";
import { calloutFor, POP_TYPING_MS, TIP_OFF_SAID_MS, type Callout } from "@/lib/crowdSourced/callouts";
import { openMoments, hearMoments } from "@/lib/crowdSourced/moments";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { hideSeats } from "@/lib/crowdSourced/safety";
import { seatNow } from "@/lib/crowdSourced/seat";
import type { Phase } from "@/lib/crowdSourced/types";
import { publicView, type PublicView } from "@/lib/crowdSourced/view";
import { announcement, stageGroups, wordsFor, type GameNow } from "@/lib/crowdSourced/words";
import { playGame } from "./helpers/crowdSourcedSim";

// The banners (docs/crowd-sourced-phone-clarity-plan.md Phase 5): which one is on, for whom, and what it says.

interface Seen { view: PublicView; game: GameNow; callout: Callout | null; seatId: string }

/** Every state of real games, from every seat. */
const seen: Seen[] = [];
for (let seed = 1; seed <= 25; seed += 1) {
  playGame({
    seed, sizes: [1 + (seed % 3), 1 + ((seed * 2) % 3)], chaos: seed % 3 === 0,
    onState: (state) => {
      const view = publicView(state);
      const people = Object.fromEntries(view.seats.map((s) => [s.id, { name: s.id.toUpperCase() }]));
      for (const { id } of view.seats) {
        const game = { view, people, me: seatNow(view, id, [], null) };
        seen.push({ view, game, callout: calloutFor(game), seatId: id });
      }
    },
  });
}
const on = (phase: Phase) => seen.filter((s) => s.view.phase === phase && s.view.board && !s.view.closing);
const thieves = ({ view, game }: Seen) => view.board?.holder !== game.me?.team;

describe("which banner is on", () => {
  it("the third miss and the Steal's result: a banner for everybody", () => {
    const third = on("turn_result").filter((s) => s.view.board!.misses >= RULES.missesPerBoard);
    expect(third.length).toBeGreaterThan(20);
    for (const { callout, view } of third) {
      expect(callout).toMatchObject({ form: "banner", misses: 3 });
      // In the colour of the team whose moment it is: the one that may steal.
      expect(callout?.tone).not.toBe(view.board!.holder);
    }
    const results = on("swing_result");
    expect(results.length).toBeGreaterThan(20);
    for (const { callout, view } of results) expect(callout).toMatchObject({ form: "banner", tone: view.board!.paid!.team });
  });

  it("the team waiting has its panel for the whole Steal, a retry and the check included; the team stealing never does", () => {
    const steal = [...on("swing"), ...on("judging").filter((s) => (s.view.board?.misses ?? 0) >= RULES.missesPerBoard)];
    expect(steal.some((s) => s.view.phase === "judging")).toBe(true);
    expect(steal.some((s) => s.view.board?.retry)).toBe(true);
    for (const s of steal) {
      if (thieves(s)) expect(s.callout).toBeNull();
      else expect(s.callout).toMatchObject({ form: "panel" });
    }
  });

  it("never over a box: nobody who can type has one that stays", () => {
    for (const { game, callout } of seen) if (game.me?.canSubmit || game.me?.suggestionsLeft) expect(callout?.form === "banner" || callout?.form === "panel").toBe(false);
  });

  it("over somebody who can type: only Your turn!, and only for as long as a pop may be", () => {
    const typing = seen.filter((s) => s.game.me?.canSubmit && s.callout);
    expect(typing.length).toBeGreaterThan(20);
    for (const { callout, view } of typing) {
      expect(view.phase).toBe("turn");
      expect(callout).toMatchObject({ form: "pop", title: "Your turn!", popMs: POP_TYPING_MS });
    }
    for (const { game, callout } of on("turn")) {
      expect(callout !== null).toBe(Boolean(game.me?.canSubmit) && !game.view.board!.retry);
    }
  });

  it("a right answer pops with its points and goes to its own row", () => {
    const hits = on("turn_result").filter((s) => s.view.board!.turnResult?.outcome === "hit");
    expect(hits.length).toBeGreaterThan(20);
    for (const { callout, view, game } of hits) {
      const row = stageGroups(view).find((g) => `label-${g.key}` === callout?.to)!;
      expect(callout).toMatchObject({ form: "pop", title: `${row.label}!`, body: wordsFor(game)!.headline });
    }
  });

  it("the first and second miss: the lamps, and what comes of it; over before the phase is", () => {
    const misses = on("turn_result").filter((s) => s.view.board!.turnResult?.outcome !== "hit" && s.view.board!.misses < RULES.missesPerBoard);
    expect(misses.length).toBeGreaterThan(20);
    for (const { callout, view } of misses) {
      expect(callout).toMatchObject({ form: "pop", tone: "miss", misses: view.board!.misses });
      // What was said is in it: the banner covers the line under it, and without a TV nothing else shows what was tried.
      const { outcome, text } = view.board!.turnResult!;
      const ahead = "\\d (more )?miss(es)? and (your|the other) team can steal";
      expect(callout!.body).toMatch(new RegExp(outcome === "timeout" ? `^That’s a miss\\. ${ahead}` : text ? `^“.+” · ${ahead}` : `^${ahead}`));
      if (outcome !== "timeout" && text) expect(callout!.body).toContain(`“${text}”`);
      expect(callout!.popMs).toBeLessThanOrEqual(RULES.ms.turnResult - PLAY_MARGIN_MS);
    }
  });

  it("a miss whose words weren't sent has no empty quote", () => {
    const miss = devStates().miss;
    const board = miss.view.board!;
    const hidden = { ...miss, view: { ...miss.view, board: { ...board, turnResult: { ...board.turnResult!, text: null } } } };
    expect(calloutFor(miss)!.body).toContain(`“${board.turnResult!.text}” · `);
    expect(calloutFor(hidden)!.body).toMatch(/^\d/);
  });

  it("the Tip-Off's winner is told only once both answers are out", () => {
    const told = on("tip_off_reveal").filter((s) => s.view.board!.tipOffResult?.winner);
    expect(told.length).toBeGreaterThan(20);
    for (const { callout, view } of told) expect(callout).toMatchObject({ form: "pop", atMs: TIP_OFF_SAID_MS, tone: view.board!.tipOffResult!.winner });
  });

  it("a round worth more says so as it starts; Closing Time explains itself over the whole screen, once", () => {
    for (const { callout, view } of on("board_intro")) {
      expect(callout?.title ?? null).toBe(view.board!.multiplier === 1 ? null : view.board!.multiplier === 2 ? "Double points!" : "Triple points!");
    }
    const intros = seen.filter((s) => s.view.phase === "closing_intro");
    expect(intros.some((s) => s.view.closing!.number > 1)).toBe(true);
    for (const { callout, view } of intros) {
      if (view.closing!.number === 1) expect(callout).toMatchObject({ form: "banner", full: true, body: "3 last questions. Everyone answers. Double points." });
      else expect(callout).toBeNull();
    }
  });
});

describe("what a banner says", () => {
  it("is what the screen and a screen reader say, once", () => {
    for (const { game, callout } of seen) {
      if (!callout) continue;
      expect(callout.title).not.toBe("");
      // A pop or the first Closing Time has its own few words; the line under it goes on in full.
      if (callout.form === "pop" || callout.full) continue;
      const words = wordsFor(game)!;
      expect([callout.title, callout.body]).toEqual([words.headline, words.sub]);
      const read = announcement(game);
      expect(read.split(callout.title)).toHaveLength(2);
      expect(read).not.toMatch(/[!?…]\./);
    }
  });

  it("never names a team, even one that named itself", () => {
    const names = { regulars: "Quiz Pro Quo", walk_ins: "Tuesday Crew" };
    for (const { game, callout } of seen) {
      if (!callout) continue;
      const named = calloutFor({ ...game, view: { ...game.view, teamNames: names } })!;
      expect(`${named.title} ${named.body}`).not.toMatch(/Quiz Pro Quo|Tuesday Crew|Regulars|Walk-Ins/);
    }
  });

  it("a player this phone hid has no name on it (D154)", () => {
    const states = devStates();
    for (const [state, seat, name] of [["third-miss-teammate", "r2", "Jess"], ["steal-waiting", "w2", "Tony"]] as const) {
      const said = (game: GameNow) => { const c = calloutFor(game)!; return `${c.title} ${c.body} ${announcement(game)}`; };
      expect(said(states[state])).toContain(name);
      const hidden = said(hideSeats(states[state], [seat]));
      expect(hidden).not.toContain(name);
      expect(hidden).toContain("Player");
    }
  });
});

describe("how a banner plays", () => {
  const third = devStates()["third-miss-ours"];

  it("lands once: only for the phone that has just heard, never for a repeat or a late one", () => {
    const before = devGame({ phase: "judging", board: { ...third.view.board!, misses: 2, turnResult: null } }).view;
    const start = third.view.phaseStartedAt;
    const heard = hearMoments(openMoments(before), third.view, start + 100);
    const slams = (now: readonly string[]) => (playFor(before, third, now)?.dom ?? []).filter((c) => c.target === "callout").length;
    expect(slams(heard.now)).toBe(1);
    expect(hearMoments(heard, { ...third.view, version: third.view.version + 1 }, start + 200)).toBe(heard);
    expect(slams(hearMoments(openMoments(before), third.view, start + 10_000).now)).toBe(0);
    expect(slams(openMoments(third.view).now)).toBe(0);
  });

  it("fits what's left of the phase", () => {
    const whole = playFor(null, third, [third.view.moment])!;
    const short = fitPlay(whole, 1_200)!;
    for (const cue of short.dom) expect(cue.at + cue.over).toBeLessThanOrEqual(1_200 - PLAY_MARGIN_MS + 0.01);
    expect(fitPlay(whole, RULES.ms.thirdMiss)).toBe(whole);
  });

  it("the waiting team's panel settles after the third miss, and not again after a retry", () => {
    const steal = devStates()["steal-waiting"];
    expect(playFor(third.view, steal, [steal.view.moment])?.dom).toEqual([expect.objectContaining({ target: "panel", effect: "settle" })]);
    const checking = devStates()["steal-checking"].view;
    expect(playFor(checking, steal, [steal.view.moment])).toBeNull();
  });
});
