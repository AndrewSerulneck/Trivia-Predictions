# /info redesign: Phase 2 handoff (2026-12-21)

## For Andrew
New pictures are saved, and your three typos are fixed. Nothing is pushed or live. One choice for you: the Prizes
picture. `public/info/prizes-setup.webp` (the partner creating a prize, my pick) or `public/info/prizes-player.webp`
(a guest's Prizes tab with a progress bar). Share to social: `public/info/share-to-social.webp`.

## For the next agent

**Next: Phase 3 (page frame).** Opus 5.5 / high. Read the plan's "Phase 3" and the Phase 1 handoff's traps
(tests that read `app/info/page.tsx` by path).

**Changed:**
- `scripts/capture-info-shots.cjs`: retakes all four pictures from a secret-free build (commands in its header).
- `public/info/`: `crowd-sourced-v2.webp` (750×1484), `prizes-setup.webp`, `prizes-player.webp` (750×1484),
  `share-to-social.webp` (1080×1350, 4:5, not a phone shape). `crowd-sourced.png` removed.
- `app/info/page.tsx`: Crowd Sourced points at the new picture, dots at (74,41), (50,48), (50,70); typos fixed (D13).

**For Phase 6:** render the Prizes picture Andrew picked (default `prizes-setup.webp`) and delete the other. Show
`share-to-social.webp` at 4:5 without a phone frame. Both need short alt text.

**Verified:** 10,375 tests passed (13 skipped), lint, typecheck; `/info` built without secrets and checked at 1280
and 390 px: new picture loads, no typos, no errors. The pictures use made-up data for the demo bar "General Saloon".
No data, migration or env changes.

**State:** branch `feat/info-fire-tv-mention`, commits local and unpushed. `data/crowd-sourced/boards.json` is
untracked and not ours: leave it.
