#!/usr/bin/env node
/**
 * Crowd Sourced: the daily round update, by hand (docs/crowd-sourced-plan.md D152). The site does it every day by itself.
 *
 *   npm run crowd-sourced:refresh               what would change, and the new answers waiting for a person (reads only)
 *   npm run crowd-sourced:refresh -- --write    update the rounds now (production; the AI judge, under a cent)
 */
const { updateRounds } = require("@/lib/crowdSourced/server/refresh");

const list = (ids) => (ids.length ? ids.join(", ") : "none");

const main = async () => {
  const args = process.argv.slice(2);
  const unknown = args.filter((a) => a !== "--write");
  if (unknown.length) throw new Error(`Unknown option: ${unknown.join(" ")}`);
  const write = args.includes("--write");
  const r = await updateRounds({ write });
  for (const [id, waiting] of Object.entries(r.toReview)) {
    console.log(`${id} waiting: ${waiting.map((w) => (w.people > 1 ? `${w.text} (${w.people})` : w.text)).join("; ")}`);
  }
  console.log(`changed: ${list(r.changed)}\njoined: ${list(r.joined)}`);
  if (r.reworded.length) console.log(`reworded in the admin, not updated until the next import: ${list(r.reworded)}`);
  if (write) console.log(`new wordings: ${r.matched} matched, ${r.waiting} waiting, ${r.unjudged} not checked.`);
  else console.log(`${r.unjudged} new wording(s) not checked yet. Dry run. Add --write to update the rounds.`);
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
