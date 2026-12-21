# /info redesign: Phase 1 handoff (2026-12-21)

## For Andrew
Your wording is now locked by a test, and your approved new text is saved. Nothing on the site changed and nothing
was pushed. Your existing typos ("desginate", "winnners", "the days matchups") are locked too; say if you want them fixed.

## For the next agent

**Next: Phase 2 (pictures).** Sonnet 5.5 / high. Scope: Crowd Sourced, Prizes and Share to social screenshots, plus
`scripts/capture-info-shots.cjs`. Out of scope: any page layout (Phase 3+), the Snatchphrase picture (Phase 5).

**State:** branch `feat/info-fire-tv-mention`, commits local and unpushed (Fire TV band `f4398365`, plan `8a97d584`,
then Phase 1). No data, migration or env changes. `data/crowd-sourced/boards.json` is untracked, predates this plan
and is not ours: leave it.

**Decisions:** D1–D12 in the plan. D12: Andrew approved the draft copy as written (2026-12-21).

**Files:**
- `tests/info-wording-contract.test.ts`: `FROZEN` list, searched across `app/info/**` and `components/info/**`
  (as written, and with JSX tags removed). Header comment lists what the redesign drops.
- `components/info/infoContent.ts`: `SNATCHPHRASE_COPY`, `PARTNER_TOOLS_COPY`. Nothing imports it yet; Phase 3
  moves the page's data arrays into it, Phases 5 and 6 render these.
- `CLAUDE.md` Feature rules row and an `AGENTS.md` note.

**Facts checked:** Snatchphrase scoring `10 + 1 per hidden letter` (`lib/snatchphraseScoring.ts`), one guess per
puzzle (`lib/snatchphraseHowToPlay.ts`); prize kinds `menu_item` / `gift_card` (`types/index.ts`); Share to social makes
Post, Story, Reel (`ShareToSocialSheet.tsx`). "Guests see how close they are" describes points-target prizes, not
winner-takes-it prizes.

**Traps:**
- The freeze test can't tell a short label ("Games", "Prizes") from the same word elsewhere, and it does not prove the
  words are rendered. Phases 5 and 6 should check that they render the two constants.
- `tests/prizes-wording-contract.test.ts` allows two `/info` sentences by file path (`app/info/page.tsx`). Phase 3
  must update the path when the arrays move.
- `tests/info-partner-login-contract.test.ts` reads only `page.tsx`; Phase 3 must point it at the new files.

**Verify:** `npm run test`, `npm run lint`, `npx tsc --noEmit`.

**First steps:** read the plan's "Phase 2: pictures"; capture from a scratchpad clone with no `.env.local` and mocked
routes. Never drive the real game.
