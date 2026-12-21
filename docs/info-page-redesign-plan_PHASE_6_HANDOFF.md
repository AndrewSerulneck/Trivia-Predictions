# /info redesign: Phase 6 handoff (2026-12-21)

## For Andrew
The rest of the page is in. A new **Partner Tools** section ("Bring them back.") shows Prizes and Share to social, each with
its picture and your approved text. The six "Why Bars Love It" cards now have simple line icons instead of emoji. The
four questions are an accordion with the first one open. The footer Games list now follows the games on the page
(Crowd Sourced appears only while it's live). Pricing, For players and Contact were already right and are unchanged.
Nothing is pushed or live. Nothing needs you; the FAQ has no heading because that would be new wording.

## For the next agent
**Next:** Phase 7 (look-and-feel pass), Sonnet 5.5 / medium. Phase 5 (Snatchphrase card) still waits for the rename on `main`.
Out of scope for Phase 7: new copy, Snatchphrase.

**State:** branch `feat/info-fire-tv-mention`, local, unpushed; Phase 6 is the newest commit. No data, migration, env or
native changes. `data/crowd-sourced/boards.json` is untracked and not ours.

**Decisions:** D16 (see plan).

**Files:** `app/info/page.tsx` (`#tools` section, `FEATURE_ICONS` lucide map, `TOOL_PICTURES`, `<details>` FAQ,
`footerGames()`); `components/info/infoContent.ts` (`FeatureIcon` keys replace emoji, `footerGames()` replaces
`FOOTER_GAMES`); new `tests/info-page-rest-contract.test.ts` (4 tests); deleted `public/info/prizes-player.webp`.

**Traps:** the screenshot of a section shows the sticky bar over it (artifact). Both tool pictures sit in a 4:5 frame
(`aspect-[4/5] object-cover`); the Prizes shot is cropped to its top, so it ends mid-"On shared pictures".
Scratchpad clone: `rsync` with anchored `--exclude /native`, symlink `node_modules`, no `.env*`.

**Verified:** `npx tsc --noEmit` and `npm run lint` clean; 9 info/related test files (52 tests) plus the new one pass;
browser (scratchpad dev on :3462, Crowd Sourced on) at 390 and 1440 px: no console errors, no sideways scroll, FAQ opens a
second item, footer lists Crowd Sourced. Screenshots of Tools (1440) and Features (390) checked by eye. Full
`npm run test` not run for this phase (only /info-related files). **Unverified:** real phone, Lighthouse, keyboard pass (Phase 7).

**Open questions:** none.

**First steps for Phase 7:** run `npm run test`; check 360/390/768/1024/1440 px, keyboard (FAQ summaries, tabs, dialog),
`prefers-reduced-motion`, Lighthouse before vs after; send Andrew screenshots at 390 and 1440 px.
