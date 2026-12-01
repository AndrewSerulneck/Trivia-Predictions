import { seededRandom, seededShuffle } from "@/lib/crowdSourced/random";

/**
 * Who plays whom in the next round of a game night (docs/crowd-sourced-plan.md §9). Teams choose nothing here. Pure: the
 * seed is passed in, so the same night always comes out the same.
 *
 * Two teams to a game, so an odd number of teams can't all play exactly three (3 × an odd number is odd). Whoever is left
 * over sits the round out and is first in line for the next; once the rest are done, one of them plays an extra game
 * that counts only for the team that still needed it.
 */
export interface PairingTeam {
  id: string;
  /** Games it still has to play. 0: here, and free to play an extra one. */
  owed: number;
  byes: number;
  /** Sat out the round before this one. */
  satOut: boolean;
  /** Its points so far. */
  total: number;
  /** Teams it has played, once for each time. */
  opponents: readonly string[];
}

export interface Pair {
  teams: [string, string];
  extraFor: string | null;
}

export interface Round {
  pairs: Pair[];
  /** Here, owed a game, and not playing. */
  sitsOut: string[];
}

/**
 * How many ways of finishing the night are tried before a round is settled. Without looking ahead, one night in seven with
 * five teams had two of them meet twice for nothing; from one try up, none did (600 nights). Four is margin.
 */
const LOOKAHEAD = 4;
/** Each extra meeting of the same two teams costs more than the one before. */
const repeatCost = (a: PairingTeam, b: PairingTeam): number => a.opponents.filter((id) => id === b.id).length ** 2;

interface Plan {
  pairs: Pair[];
  sitsOut: string[];
  cost: number;
}

/** The cheapest way to pair up an even number of teams; the first found wins, and the teams come shuffled. */
const match = (teams: readonly PairingTeam[]): { pairs: [PairingTeam, PairingTeam][]; cost: number } => {
  const full = 2 ** teams.length;
  const best = new Array<number>(full).fill(Number.POSITIVE_INFINITY);
  const chosen = new Array<[number, number] | null>(full).fill(null);
  best[0] = 0;
  for (let done = 0; done < full; done += 1) {
    if (best[done] === Number.POSITIVE_INFINITY) continue;
    const a = teams.findIndex((_, i) => !(done & (1 << i)));
    if (a < 0) continue;
    for (let b = a + 1; b < teams.length; b += 1) {
      if (done & (1 << b)) continue;
      const next = done | (1 << a) | (1 << b);
      const cost = best[done] + repeatCost(teams[a], teams[b]);
      if (cost < best[next]) {
        best[next] = cost;
        chosen[next] = [a, b];
      }
    }
  }
  const pairs: [PairingTeam, PairingTeam][] = [];
  for (let at = full - 1; at > 0; ) {
    const step = chosen[at];
    if (!step) break;
    pairs.push([teams[step[0]], teams[step[1]]]);
    at ^= (1 << step[0]) | (1 << step[1]);
  }
  return { pairs, cost: best[full - 1] };
};

/** Everything this round could be: who sits out, or who plays an extra game. */
const plans = (teams: readonly PairingTeam[]): Plan[] => {
  const owed = teams.filter((t) => t.owed > 0);
  if (owed.length === 0) return [];
  const planOf = (playing: PairingTeam[], sitsOut: string[], extra: PairingTeam | null, weight: number): Plan => {
    const { pairs, cost } = match(playing);
    return {
      pairs: pairs.map(([a, b]) => ({ teams: [a.id, b.id], extraFor: extra && (a === extra || b === extra) ? extra.id : null })),
      sitsOut,
      cost: cost + weight,
    };
  };
  if (owed.length % 2 === 0) return [planOf(owed, [], null, 0)];

  const free = teams.filter((t) => t.owed === 0);
  if (free.length) {
    // Between two that would repeat as little, the one that is ahead: it has the least reason to let its opponent score.
    const lead = Math.max(...free.map((t) => t.total));
    return free.map((extra) => planOf([...owed, extra], [], extra, extra.total === lead ? 0 : 0.5));
  }
  if (owed.length === 1) return [];
  // Never the same team twice running. Then whoever has sat out least, then whoever has fewest games left to fit in.
  const could = owed.filter((t) => !t.satOut);
  const byes = Math.min(...could.map((t) => t.byes));
  const fewest = Math.min(...could.filter((t) => t.byes === byes).map((t) => t.owed));
  return could
    .filter((t) => t.byes === byes && t.owed === fewest)
    .map((out) => planOf(owed.filter((t) => t !== out), [out.id], null, 0));
};

const after = (teams: readonly PairingTeam[], plan: Plan): PairingTeam[] =>
  teams.map((team) => {
    const pair = plan.pairs.find((p) => p.teams.includes(team.id));
    if (!pair) return plan.sitsOut.includes(team.id) ? { ...team, byes: team.byes + 1, satOut: true } : team;
    const [a, b] = pair.teams;
    return {
      ...team,
      satOut: false,
      opponents: [...team.opponents, a === team.id ? b : a],
      owed: pair.extraFor === team.id ? team.owed : team.owed - 1,
    };
  });

const cheapest = (options: readonly Plan[]): Plan => options.reduce((best, plan) => (plan.cost < best.cost ? plan : best));

/** What the rest of the night would cost, played out greedily. */
const restOfNight = (teams: readonly PairingTeam[], random: () => number): number => {
  let left = seededShuffle(teams, random);
  let cost = 0;
  for (;;) {
    const options = plans(left);
    if (!options.length) return cost;
    const plan = cheapest(options);
    cost += plan.cost;
    left = seededShuffle(after(left, plan), random);
  }
};

/** `teams`: the ones here now. Null when there is nobody to play, or nothing left to play. */
export const pairRound = (teams: readonly PairingTeam[], seed: number): Round | null => {
  const random = seededRandom(seed);
  // By id first, so the order the teams come in decides nothing.
  const sorted = [...teams].sort((a, b) => (a.id < b.id ? -1 : 1));
  const tries = Array.from({ length: LOOKAHEAD }, () => seededShuffle(sorted, random));
  let best: { plan: Plan; cost: number } | null = null;
  for (const order of tries) {
    const options = plans(order);
    if (!options.length) return null;
    for (const plan of options) {
      const cost = plan.cost + restOfNight(after(order, plan), random);
      if (!best || cost < best.cost) best = { plan, cost };
    }
  }
  if (!best) return null;
  // Which side a team plays on comes from the shuffle too.
  return { pairs: best.plan.pairs, sitsOut: best.plan.sitsOut };
};
