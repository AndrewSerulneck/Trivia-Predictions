import { describe, expect, it } from "vitest";
import { seededRandom } from "@/lib/crowdSourced/random";
import { playGame, playThroughCutOff } from "@/tests/helpers/crowdSourcedSim";

const sizesFor = (n: number): [number, number] => [1 + (n % 5), 1 + (Math.floor(n / 5) % 5)];
const at = (sorted: number[], q: number): number => sorted[Math.floor(sorted.length * q)];

// 10,000 games (plan Phase 3): 8,000 ordinary and 2,000 with people leaving, dropping and everything arriving twice.
// Every game checks itself: it ends, each pot is paid once and in full, scores are whole numbers and never fall, the
// version rises by exactly one, and nothing hidden reaches a view.
describe("Crowd Sourced simulation", () => {
  it("plays 8,000 ordinary games to the end", { timeout: 120_000 }, () => {
    const minutes: number[] = [];
    const problems: string[] = [];
    let comebacks = 0;
    let decided = 0;
    let blowouts = 0;
    let ties = 0;
    for (let n = 0; n < 8000; n += 1) {
      const random = seededRandom(n + 1);
      const game = playGame({ seed: n + 1, sizes: sizesFor(n), skill: [0.3 + 0.4 * random(), 0.3 + 0.4 * random()] });
      problems.push(...game.problems.map((p) => `game ${n + 1}: ${p}`));
      if (problems.length > 20) break;
      const { scores, result } = game.final;
      const before = game.beforeClosing;
      minutes.push(game.minutes);
      if (!before || !result) {
        problems.push(`game ${n + 1}: no Closing Time`);
        continue;
      }
      const lead = Math.sign(before.regulars - before.walk_ins);
      const end = Math.sign(scores.regulars - scores.walk_ins);
      if (lead !== end) decided += 1;
      if (lead !== 0 && end === -lead) comebacks += 1;
      if (Math.max(scores.regulars, scores.walk_ins) >= 2 * Math.min(scores.regulars, scores.walk_ins)) blowouts += 1;
      if (end === 0) ties += 1;
    }
    expect(problems).toEqual([]);
    minutes.sort((a, b) => a - b);
    const share = (x: number): string => `${((100 * x) / minutes.length).toFixed(1)}%`;
    if (process.env.CROWD_SOURCED_SIM_REPORT) {
      console.log(
        `minutes median ${at(minutes, 0.5).toFixed(1)}, p10 ${at(minutes, 0.1).toFixed(1)}, p90 ${at(minutes, 0.9).toFixed(1)}; ` +
          `Closing Time decided ${share(decided)}; comebacks ${share(comebacks)}; blowouts ${share(blowouts)}; ties ${share(ties)}`,
      );
    }
    expect(minutes).toHaveLength(8000);
  });

  it("survives 2,000 games of leaving, dropping, crashed judges and repeated events", { timeout: 120_000 }, () => {
    const problems: string[] = [];
    const endings = { played: 0, forfeit: 0, abandoned: 0 };
    for (let n = 0; n < 2000 && problems.length <= 20; n += 1) {
      const game = playGame({ seed: 50_000 + n, sizes: sizesFor(n), chaos: true });
      problems.push(...game.problems.map((p) => `game ${50_000 + n}: ${p}`));
      endings[game.final.phase === "abandoned" ? "abandoned" : (game.final.result?.reason ?? "abandoned")] += 1;
    }
    expect(problems).toEqual([]);
    expect(endings.played).toBeGreaterThan(0);
    expect(endings.forfeit).toBeGreaterThan(0);
    if (process.env.CROWD_SOURCED_SIM_REPORT) console.log(JSON.stringify(endings));
  });

  it("shows nothing hidden to any seat after any event", { timeout: 120_000 }, () => {
    const problems: string[] = [];
    for (let n = 0; n < 300 && problems.length <= 20; n += 1) {
      problems.push(...playGame({ seed: 90_000 + n, sizes: sizesFor(n), chaos: n % 2 === 0, checkAllViews: true }).problems);
    }
    expect(problems).toEqual([]);
  });

  it("never lets a cut-off of the whole bar decide a game, at any moment of it", { timeout: 60_000 }, () => {
    const endings: string[] = [];
    for (const teamSize of [1, 2, 3]) {
      for (const seconds of [10, 20, 45, 60, 90, 110]) {
        for (let seed = 1; seed <= 50; seed += 1) {
          const end = playThroughCutOff(seed, teamSize, seconds * 1_000);
          if (end !== "playing") endings.push(`${teamSize} a side, ${seconds} s, seed ${seed}: ${end}`);
        }
      }
    }
    expect(endings).toEqual([]);
  });

  // CR1.5 (F13): a cut-off that starts early in a question is covered by the question's own clock, so the first phone
  // back found the others missing and won. 1v1 used to lose 4–8 games of 600 at 25–33 s. At most 2 of 600 a row now.
  it("rarely gives the game to the first phone back after a cut-off of 22–40 s", { timeout: 240_000 }, () => {
    const rows: string[] = [];
    const counts: Record<string, number> = {};
    for (const teamSize of [1, 2, 3]) {
      for (const seconds of [22, 25, 28, 30, 33, 36, 40]) {
        let forfeits = 0;
        for (let seed = 1; seed <= 600; seed += 1) {
          if (playThroughCutOff(seed, teamSize, seconds * 1_000) !== "playing") forfeits += 1;
        }
        counts[`${teamSize}v${teamSize} ${seconds} s`] = forfeits;
        if (forfeits > 2) rows.push(`${teamSize} a side, ${seconds} s: ${forfeits} of 600`);
      }
    }
    if (process.env.CROWD_SOURCED_SIM_REPORT) console.log(JSON.stringify(counts));
    expect(rows).toEqual([]);
  });

  it("is deterministic", () => {
    const options = { seed: 7, sizes: [3, 2] as [number, number], chaos: true };
    expect(playGame(options)).toEqual(playGame(options));
  });
});
