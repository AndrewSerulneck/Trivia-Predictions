# /info redesign: Phase 3 handoff (2026-12-21)

## For Andrew
The page has its new frame: a cleaner top bar, a hero with two buttons (Get Your Venue Started, See the Games), and
the sections in the new order. Play Hightop Challenge and Partner Login now sit in the top bar. The quote band, the
top-bar social icons and the indigo, amber and white buttons are gone. Your wording is unchanged. Nothing is pushed
or live. The games lists still use today's "Show more" boxes until Phase 4. One small find: the page's faint card
borders and backgrounds never actually showed (a style setting that didn't exist), which is why the top bar had a
bright white line. Fixed.

## For the next agent

**Next: Phase 4 (games catalog).** Opus 5.5 / high. Read the plan's "Phase 4" and "Game detail view".

**State:** branch `feat/info-fire-tv-mention`, commits local and unpushed (Fire TV band `f4398365`, plan `8a97d584`,
Phase 1 `62d3c493`, Phase 2 `d129b413`, then Phase 3). No data, migration or env changes. `data/crowd-sourced/boards.json`
is untracked and not ours: leave it.

**Files:**
- `app/info/page.tsx`: now a **server component** (no `"use client"`). Sections in plan order with ids `overview`,
  `fire-tv`, `games`, `how-it-works`, (`tools` slot, comment only), `features`, `pricing`, `faq`, `<AppStoreDownloadSection />`
  (`#app`), `contact`, then the footer. Built here: hero, intro, Fire TV band, How It Works (1 col → 2 at `sm` → 4 at `lg`).
  Stubs with today's content: games, features (emoji), pricing, FAQ (open cards, **no heading**), contact, footer.
- `components/info/infoContent.ts`: all data moved here. `Callout` / `ShowcaseShot` / `GameShowcase` types,
  `gameSlug()`, `JOIN_HREF`, `SIGNUP_HREF`, `NAV_LINKS`, `barGames()` (reads `isCrowdSourcedEnabled()` per call; tests
  flip the flag), `SPORTS_SHOWCASES`, `FEATURES`, `HOW_IT_WORKS`, `PRICING_POINTS`, `FOOTER_GAMES`, `FOOTER_PLATFORM`,
  `FAQ`, plus Phase 1's `SNATCHPHRASE_COPY`, `PARTNER_TOOLS_COPY`.
- `components/info/InfoTopBar.tsx` (client): one row at `lg` and up; below `lg` logo, Partner Login (`min-h-11`,
  `lg:hidden`) and a menu button (`aria-expanded`, `aria-controls="info-menu"`, Esc closes). Breakpoint is `lg`, not
  `md`: the full row doesn't fit at 768 px.
- `components/info/HeroVideo.tsx` (client): poster, video, autoplay nudge, overlay.
- `components/info/Reveal.tsx` (client): fade-up on first view, `motion-safe:` only, so reduced motion shows content at once.
- `components/info/SectionHeading.tsx`: `SectionHeading` (eyebrow, h2, subtitle) and `GradientText` (the only gradient).
- `components/info/CollapsibleSection.tsx` (client): **temporary**, used only by the games stub. Phase 4 deletes it
  (Phase 6's FAQ accordion should be a new, simpler component, or reuse it only if it fits).
- `components/info/AnnotatedScreenshot.tsx`: types now imported from `infoContent.ts`; `htm-` classes removed. Phase 4 deletes it.
- `components/info/ContactForm.tsx`: `htm-btn-glow` → `hover:bg-cyan-300`.
- Tests: new `tests/info-page-frame-contract.test.ts` (server page; no `<style>`, inline style or `htm-`; no `/3` or `/8`
  opacity; one accent; section order; hero buttons; no quote band or top-bar socials). `tests/info-partner-login-contract.test.ts`
  reads all `/info` files and checks the phone anchor in `InfoTopBar.tsx` for `lg:hidden`. `tests/prizes-wording-contract.test.ts`
  and `tests/category-blitz-six-categories-contract.test.ts` now point at `components/info/infoContent.ts`.

**Traps:**
- **Tailwind 3 has no `/3` or `/8` opacity step.** `border-white/8`, `bg-white/3`, `bg-cyan-400/8` silently produce no CSS
  (the plan's "north star" classes). Use `white/[0.08]`, `white/[0.03]`. The frame test fails on `/3` or `/8`.
- `tests/crowd-sourced-wiring-contract.test.ts` renders the page and clicks a button named /Bar Trivia & Party Games/.
  Phase 4's tab must keep that accessible name, and the off/on checks must still pass.
- `tests/legal-pages-contract.test.ts` needs `LEGAL_LINKS` in `app/info/page.tsx` (footer is still there).
- The FAQ section has no heading: any new heading ("Questions"?) is new wording and needs Andrew's OK (D1). Phase 6.
- Footer `© {year}` is computed at build time now (static page); it updates on the next deploy.
- The menu button picks up a faint border from global button CSS; Phase 7 can check it.

**Verified:** `npm run test` 10,381 passed (13 skipped), `npm run lint`, `npx tsc --noEmit`. Built a secret-free copy
(scratchpad, no `.env*`, `NEXT_PUBLIC_CROWD_SOURCED_ENABLED=true npx next build --webpack`, `/info` static) and checked
it with Playwright at 390, 768 and 1440 px (reduced motion): no console errors, no sideways scroll, phone menu opens and
Esc closes it. Not checked yet: 360 / 1024 px, keyboard-only pass, Lighthouse (Phase 7).

**Open for Andrew:** O4 (Prizes picture), unchanged.

**First steps for Phase 4:** build `components/info/GameCatalog.tsx` + `GameDetail.tsx` per the plan, swap the
`#games` stub in `app/info/page.tsx` for it (data: `barGames()`, `SPORTS_SHOWCASES`, `gameSlug()`), then delete
`CollapsibleSection.tsx` and `AnnotatedScreenshot.tsx` (grep first).
