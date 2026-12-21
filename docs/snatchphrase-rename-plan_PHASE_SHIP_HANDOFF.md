# Snatchphrase rename — Ship handoff

**For Andrew:** the rename goes live in one PR from `feat/snatchphrase-rename`: every screen says Snatchphrase, the
address is `/snatchphrase`, and old `/catchphrase` links redirect. The database part was already live. Nothing for the
phone or TV apps (website only). **Needs you after Cleanup C1 (≥ 2026-12-23):** remove `NEXT_PUBLIC_CATCHPHRASE_ENABLED`
from Vercel (Production and the `feat/catchphrase` Preview) — agents may not remove Vercel settings. It has no line in
`.env.local`. Also still yours (O2): posts, Canva designs, ads and print that show the old name.

**Done in Ship (2026-12-21, Opus 5.5):**
- O1 treated as cleared: Andrew's own instruction "Execute Phase 2 of the Snatchphrase rename plan (merge to main)".
- `vercel env add NEXT_PUBLIC_SNATCHPHRASE_ENABLED production` with value `true` (the game is live, so the old flag is
  truthy; the reader is `truthy(NEW ?? OLD)` in `lib/snatchphraseShared.ts`). Appended `NEXT_PUBLIC_SNATCHPHRASE_ENABLED=true`
  to `.env.local` with `>>`. No Preview value added (no preview needed).
- Merged `origin/main` (`74f482f0`, the /info redesign) into the branch (`bd8b063b`). Conflicts: `CLAUDE.md` Feature
  rules (kept the Snatchphrase row and the new `/info` row) and `AGENTS.md` (kept the `/info redesign` section and
  the Snatchphrase section). The old-name tripwire then caught old names in `docs/info-page-redesign-plan.md` and its
  Phase 1 handoff; reworded to the new file/constant names.
- `components/info/infoContent.ts` `SNATCHPHRASE_COPY.name` now reads `SNATCHPHRASE_NAME` (the game's D10 rule: the
  name is written once, `tests/snatchphrase-contract.test.ts`); `tests/info-wording-contract.test.ts` no longer lists
  the bare name.

**Verified locally:** `npx tsc --noEmit` clean; `npm run lint` clean; `npm run test` — all pass except the one D10
failure fixed above (re-run of the affected files: 15/15).
**Merged:** PR #110 (merge commit `7019ce5b`, CI green on `e68e704b`), Vercel production deploy succeeded.
**Production checks (2026-12-21, read-only):**
- `play.hightopchallenge.com/catchphrase` → 308 `/snatchphrase` (query kept); apex `/snatchphrase` → 308 `play.`.
- `/snatchphrase` with no sign-in → 307 to the sign-in page (the normal cookie gate).
- `POST /api/catchphrase/guess` with an empty body reaches the new handler ("venueId, puzzleId and guess are
  required.", 400), same as `/api/snatchphrase/guess`: the rewrite works and nothing was written.
- `snatchphrase:sync --dry-run` against production (env from the main checkout's `.env.local`): 690 valid, unchanged
  690, would upsert 0 — the renamed `snatchphrase_bank` reads fine.
- Not checked live in a browser (would need a signed-in player at a venue): venue-home tile, TV display, Prizes wizard,
  Share to social. They are covered by the contract tests that passed in CI.

**Next:** C1 (Opus 5.5 / medium) on or after 2026-12-23: drop the DB shims and old CHECK value, drop the flag
fallback, shrink the tripwire allowlist (plan §C1). Then R (Haiku 5.5 / low) ~2027-01-22.
