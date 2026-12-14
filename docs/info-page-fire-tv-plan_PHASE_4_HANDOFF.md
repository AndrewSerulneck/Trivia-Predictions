# /info Fire TV plan — Phase 4 handoff (metadata and structured data)

## For Andrew (plain English)

The search and link-preview text for `/info` now says the page is about bar trivia and sports games on TVs with
Amazon Fire TV, with guests on their phones. Search results, iMessage and Facebook previews pick this up. Nothing is
live yet; this is local only. Nothing needs you before Phase 5.

## What changed

- `app/info/layout.tsx`
  - `title`: "Bar Trivia & Sports Games on Your TVs | Hightop Challenge" (57 characters).
  - `description` (search): "Bar trivia and sports games on your TVs with Amazon Fire TV. Guests play on their phones at
    bars and restaurants." (113 characters).
  - `openGraph` and `twitter` title (same as above) and description: "Trivia and sports games on your bar's TVs with
    Amazon Fire TV. Guests play on their phones."
  - `WebApplication` JSON-LD `featureList`: "Browser-based play with no app download" replaced by "Guests play on
    their phones, no download required"; "Venue TV display on Amazon Fire TV" added.
  - New `FIRE_TV_APP_JSON_LD` (`SoftwareApplication`, name `FIRE_TV_APP_NAME`, `operatingSystem: "Fire OS, Vega OS"`,
    `url: FIRE_TV_APPSTORE_URL`), rendered as a second `application/ld+json` script. No `offers` (price not confirmed
    free; Phase 3 handoff decision).
  - Imports `FIRE_TV_APPSTORE_URL`, `FIRE_TV_APP_NAME` from `@/lib/tvApp`.
- `tests/info-fire-tv-contract.test.ts`: new describe block "plan Phase 4". Checks title ≤ 60 and description ≤ 155,
  "Fire TV"/"phones" in all three descriptions, no "browser-based"; renders `InfoLayout`, `JSON.parse`s each JSON-LD
  block, checks the feature list, the app name and URL, and that `offers` is absent.
- `docs/info-page-fire-tv-plan.md`: status line updated.

Not changed: `og:image` stays `/brand/share/hightop-link-preview-v1.png`; page copy (`app/info/page.tsx`) untouched.

## Verified

- `npx vitest run tests/info-fire-tv-contract.test.ts`: 24 passed.
- `tests/info-partner-login-contract.test.ts`, `prizes-wording-contract.test.ts`, `brand-logo-assets-contract.test.ts`,
  `legal-pages-contract.test.ts`: 17 passed.
- `npx eslint app/info/layout.tsx tests/info-fire-tv-contract.test.ts`: clean.
- `npx tsc --noEmit`: exit 0.
- Full `npm run test` in the worktree: 2 failures in `tests/lib.sportsBingo.nfl-settlement.test.ts` ("derives
  kicking_points as 3×FGM + XPM") on the first run. Re-run of that file alone: 25/25 passed. Not related to this phase
  (no sports code touched); looks like a timing flake under full-suite load. Phase 5 should re-run the full suite and
  note whether it recurs.

## Starting state and git

- Worktree: `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/info-fire-tv`, branch
  `feat/info-fire-tv`. Commits so far are local only, not pushed (Phases 1–3 from the Phase 3 handoff, plus this
  Phase 4 commit).
- No database, env, deploy, or store changes.

## For the next agent (Phase 5 — Sonnet 5.5 / medium)

1. Follow plan §Phase 5 exactly: `npm run test`, `npm run lint`, `npx tsc --noEmit` (separately from `npm run build`),
   then `npm run build`.
2. Playwright screenshots of `/info` at 390×844 and 1440×900 from a scratchpad clone with no `.env.local`, as the plan
   says. Check the Amazon link, badge, crossfade under reduced motion, and console errors.
3. Record transferred bytes before (production) and after; the TV images should add ≤ 350 KB, loaded only on scroll.
4. Read-only baseline for Phase 6 (28 days of partner sign-ups and contact-form submissions), using
   `node --env-file=.env.local` with the service client. Record the queries.
5. Push `feat/info-fire-tv`, one PR with the plan and handoffs, `gh pr checks <n> --watch` once, merge, confirm
   `https://hightopchallenge.com/info`.
6. Add the CLAUDE.md "Feature rules" row. CLAUDE.md has uncommitted edits by someone else on the main checkout, so
   add only that row in this branch and say so.

Open question still unanswered by Andrew: is Hightop Challenge TV free (the default is to omit `offers`, which is
what Phase 4 did).
