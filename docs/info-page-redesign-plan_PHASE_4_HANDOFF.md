# /info redesign: Phase 4 handoff (2026-12-21)

## For Andrew
The two "Show more" game boxes are gone. The page now has one Games section with a switch, **Bar Trivia & Party
Games / Sports Prediction Games**. Under it, each game is a card with its screenshot, name and the start of your
description. Tap a card and the game opens: full screen on a phone, a window on a computer. It shows the full
description, the screenshot with numbered dots, and the numbered points under it. Arrows at the bottom go to the
next game, and Live Trivia and Prop Bingo have two dots to switch pictures. Links like `/info#prop-bingo` jump
straight to the game. Your wording is unchanged. The only new word is "Close", which only screen readers hear. Your
OK on defaults settled the Prizes picture: the partner creating a prize (D14). Nothing is pushed or live.

## For the next agent

**Next:** Phase 6 (the rest of the page). Sonnet 5.5 / medium. Phase 5 (Snatchphrase card) is still blocked: the
rename (`feat/snatchphrase-rename`) is not on `main` (checked 2026-12-21 with `git log main | grep -i snatch`).

**Scope done:** plan "Phase 4" in full. Not done (other phases): Snatchphrase card (5), Partner Tools, feature icons,
FAQ accordion, footer Games list (6), Lighthouse / keyboard pass at every width (7).

**State:** branch `feat/info-fire-tv-mention`, all local and unpushed. Commits: `f4398365` (Fire TV band), `8a97d584`
(plan), `62d3c493` (Phase 1), `d129b413` (Phase 2), `69d64c67` (Phase 3), then this Phase 4 commit. No data,
migration, env or native changes. `data/crowd-sourced/boards.json` is untracked and not ours: leave it.

**Decisions:** D14 (O4 answered by default: partner creating a prize, `prizes-setup.webp`), D15 (catalog details:
the heading is the existing word "Games", prev/next wrap within the open list and show the neighbor's name, picture
dots are named by each picture's alt text, "Close" is the only new, screen-reader-only word).

**Files:**
- `components/info/GameCatalog.tsx` (client): `GameCatalog({ groups })` with `GameGroup { id, label, subtitle, games,
  moreComingSoon? }`. Tabs follow the WAI-ARIA pattern (`role="tablist"`, roving `tabIndex`, Left/Right/Home/End).
  **Both panels are server-rendered**; the inactive one is `hidden` (all games in the HTML for SEO and deep links).
  `GameCard` is an `<li id={gameSlug(name)}>`: the `<h3>`'s button covers the card (`after:absolute after:inset-0`).
  Phones: 80×128 thumbnail + 3-line clamp. `md`: tall card with the screen's top in a phone frame. Grid 1 / 2 (`md`) / 3 (`lg`).
  Deep links: `reveal(hash)` uses `flushSync` to show the right list, then `scrollIntoView`. It runs on the first
  frame after mount, on `hashchange`, and on a click on a link to the hash already in the address bar.
  `close()` returns focus to the card of the game last shown.
- `components/info/GameDetail.tsx` (client): the one shared `<dialog>` (`showModal`). It opens and closes from the
  `index` prop. Esc, the close button and a backdrop click all close it through the native `close` event. While it's
  open, `overflow-hidden` goes on `<html>`. `DetailBody` is keyed by game, so the picture choice and scroll reset.
  Dots: an SVG with **no viewBox**, circles at `cx="{x}%"`, so dots stay 26 px at any size without inline styles.
  Portrait shots: the picture on the left at `md` (280 px), with the name, description and callouts on the right.
  Wide shots (Prop Bingo's board): stacked, with the shot's heading and blurb, then the callouts in 3 columns.
  Callouts are numbered top to bottom (portrait) or left to right (wide).
- `app/info/page.tsx`: the `#games` section renders `<GameCatalog groups=[…] />` with `barGames()` (Crowd Sourced
  switch, read at render) and `SPORTS_SHOWCASES` (`moreComingSoon`).
- Deleted: `components/info/AnnotatedScreenshot.tsx`, `components/info/CollapsibleSection.tsx` (nothing imports them).
  Phase 6's FAQ accordion must be new (a `<details>` list is simplest and needs no client code).
- Tests: new `tests/info-game-catalog-contract.test.ts` (7 tests: tabs + keys, every slug in the page, detail
  open/prev-next/close-returns-focus, picture switcher with Prop Bingo's heading, two deep-link cases, old files gone).
  `tests/crowd-sourced-wiring-contract.test.ts`: `opened()` takes a role; `/info` clicks the **tab** named
  "Bar Trivia & Party Games". Off and on both pass.
- `docs/info-page-redesign-plan.md`: status line, D14, D15, O4 answered, three new standing rules.

**Traps:**
- **`app/globals.css` styles every bare `<button>`** (1px border, 12 px corners, weight 600) through
  `button:not(:disabled):where(…)`, which beats one Tailwind class. Buttons here use `!border-0`, `!rounded-full`,
  `!font-black`. On phones ≤ 380 px it also forces `padding-inline: 0.5rem !important`. The card title button
  undoes that with `max-[380px]:-ml-2`.
- jsdom has no `HTMLDialogElement.showModal/close` or `scrollIntoView`: the code calls `showModal?.()`, and the test
  stubs all three.
- Don't set `display` (flex, grid) on the `<dialog>` itself: it would show while closed. The flex column is the inner div.
- The `react-hooks` lint rules forbid setState inside effects. The first deep-link check runs in a
  `requestAnimationFrame` callback.
- Scratchpad clones: `rsync --exclude native` also drops `components/native`. Use anchored `--exclude /native`.

**How verified:** `npm run test` 10,388 passed (13 skipped); `npm run lint` clean; `npx tsc --noEmit` clean.
Browser: a secret-free scratchpad copy (no `.env*`), `NEXT_PUBLIC_CROWD_SOURCED_ENABLED=true npx next dev --webpack -p 3461`,
and a Playwright script (`reducedMotion: reduce`) at 360, 390, 768, 1024 and 1440 px. At every width: no console
errors, no sideways scroll; the detail is full screen on phones and centered (704–896 px wide) from 768 px up; Esc
closes and focus returns to the card; Live Trivia's 2nd picture and Prop Bingo's landscape board switch;
`/info#fantasy-sports` opens the sports list with the card just under the top bar. Screenshots were checked by eye.
**Not verified:** a real iPhone or Android (back gesture closing the dialog, `overflow-hidden` scroll lock on iOS
Safari), a screen reader pass, Lighthouse (Phase 7).

**Open questions for Andrew:** none.

**First steps for Phase 6:** read the plan's "Phase 6" and D12/D14. Add `#tools` (Partner Tools, `PARTNER_TOOLS_COPY`,
picture `public/info/prizes-setup.webp`) at the `{/* 7 ── PARTNER TOOLS */}` comment in `app/info/page.tsx`. Then
the lucide feature icons, the FAQ accordion (`<details>`, first open; a heading would be new wording, so ask), and
the footer Games list (`FOOTER_GAMES`: add Crowd Sourced only when `isCrowdSourcedEnabled()`; Snatchphrase in Phase 5).
