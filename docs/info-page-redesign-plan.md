# /info page redesign: sleek, simple, every product in its place (plan)

**Status (2026-12-21):** **All phases done.** Phases 1–4, 6, 7, CR1, CR1.1 and 8 LIVE (PR #109, squash `74f482f0`);
Phase 5 (Snatchphrase card + picture) ships in its own PR after the rename went live (#110). Handoff:
`docs/info-page-redesign-plan_PHASE_5_HANDOFF.md`. No phases remain. Since then: the Crowd Sourced picture shows gameplay (D17, 2026-12-22).

## Summary for Andrew

Today `/info` is a long dark page where almost everything sits inside closed "Show more" boxes. The two game lists have
the same "Games" label, the top of the page has four buttons in four colors, Partner Login appears three times, and
"Turn slow nights into game nights" appears twice. Fire TV and the player apps sit in separate places.

This plan rearranges the page so a bar owner reads it as a simple story:
**what it is → it's on your TVs → the games → how it works → tools that bring guests back → why bars love it → price →
questions → get in touch.** Your sentences stay word for word. Only repeats are dropped (you OK'd that), and the three
new products get new text that you approve first.

The biggest change is the games: one **Games** section with a **Bar Trivia & Party Games / Sports Prediction Games**
switch, a tidy grid of game cards (screenshot, name, your description), and a tap on a card opens that game's full
screenshot with its numbered callouts. On a phone the cards stack in one column, and the detail opens full screen.

Cost: none to run. It's a static page with a few new pictures, and it gets lighter, because most of it stops being
phone-side JavaScript.

## Decisions (do not re-ask)

| # | Decision | Source |
|---|---|---|
| D1 | **Your wording is frozen.** Every sentence, heading, callout and button label on today's page stays word for word. Allowed: moving it, restyling it, and dropping a repeat (D5). Any new text is drafted, then OK'd by Andrew before it goes live. A contract test pins this (Phase 1). | Andrew, 2026-12-21 |
| D2 | **Crowd Sourced shows on /info when the game goes live**, through its existing switch (`isCrowdSourcedEnabled()`, Crowd Sourced D64). Nothing to turn on here. **Its screenshot must be redone** from the current game (it has changed since D66), still the tutorial's practice question so no survey result is made up. | Andrew, 2026-12-21 |
| D3 | **Add Snatchphrase** (always "Snatchphrase", never the old name; the rename is under way in `docs/snatchphrase-rename-plan.md`, branch `feat/snatchphrase-rename`) under Bar Trivia & Party Games, and **Prizes** and **Share to social** as partner tools. Not added: Super Bowl Squares / March Madness Bracket, POS. | Andrew, 2026-12-21 |
| D4 | **Game cards.** One Games section with a two-way switch (Bar Trivia & Party Games / Sports Prediction Games). Each game is a card: screenshot, name, description. A tap opens the game's detail: full screenshot(s) with numbered markers and the numbered callouts. | Andrew, 2026-12-21 |
| D5 | **Drop repeats.** Each sentence appears once. Top of page: one main button (**Get Your Venue Started**) and **See the Games**. **Play Hightop Challenge** and **Partner Login** live in the top bar (and the phone menu). The quote band ("Turn slow nights into game nights with Hightop Challenge.") goes; the hero says it. Social icons stay in the footer only. | Andrew, 2026-12-21 |
| D6 | **One accent.** Cyan (`cyan-400`) is the only button and highlight color; the cyan-to-indigo gradient stays only on the gradient words (`htm-grad` today). Indigo, amber and white buttons go. Dark slate-950 page, Nunito, cards `rounded-2xl border-white/8 bg-white/3` (design system "north star"). | Plan (CLAUDE.md "one focal point, one accent") |
| D7 | **The Fire TV band** ("Now available on Amazon Fire TV!") is OK'd as it looks and committed on `feat/info-fire-tv-mention`. It **goes live with the redesign**, not on its own (O1). Amazon badge rules (`public/brand/stores/README.md`) and the footer trademark line stay. | Andrew, 2026-12-21 |
| D8 | **Card descriptions may be clipped to 3 lines on the card**; the full text is always in the detail view, so no words are lost. | Plan (follows D1, D4) |
| D9 | **Snatchphrase description (final):** "A race to fill in the word or phrase. A new letter appears every few seconds and the first player to type the whole answer wins the puzzle." Frozen like D1. | Andrew, 2026-12-21 |
| D10 | **Keep "No hardware required"** (feature card) as is, next to the Fire TV band (O2). | Andrew, 2026-12-21 |
| D11 | **Customer-facing descriptions are simple**: they make sense to someone with no context (everyday words, short sentences, no internal names or mechanics). Now a rule in CLAUDE.md and AGENTS.md. All new copy here follows it. | Andrew, 2026-12-21 |
| D12 | **Draft copy approved as written**: Snatchphrase callouts, Partner Tools (Prizes, Share to social). Frozen like D1. It lives in `components/info/infoContent.ts`. | Andrew, 2026-12-21 |
| D13 | **Three typos fixed** on the page and in the wording lock: "designate", "winners", "the day's matchups". Nothing else changes (D1). | Andrew, 2026-12-21 |
| D14 | **Prizes picture: the partner creating a prize** (`prizes-setup.webp`), O4's default. | Andrew ("your defaults are fine"), 2026-12-21 |
| D15 | **Games catalog details (Phase 4):** the section's heading is the existing word "Games" (eyebrow style); the switch is the big element, so no new heading. Prev/next stay inside the open list and wrap around, and show the neighbor's name. The picture switcher's dots are named by each picture's existing alt text. The only new words are screen-reader-only: "Close" on the detail's close button. | Plan (follows D1, D4); Andrew OK'd defaults 2026-12-21 |
| D16 | **Phase 6 details:** the FAQ has no visible heading (a heading would be new wording); its section is named "Questions" for screen readers only. The footer Games list is built from the catalog (`footerGames()`), so Crowd Sourced shows only while live and Snatchphrase joins with Phase 5. The Prizes picture is cropped to its top in the 4:5 frame; `prizes-player.webp` is deleted. For players and Contact are unchanged. | Plan (follows D1, D14) |
| D17 | **The Crowd Sourced picture is a real turn, not the tutorial card** (`crowd-sourced-v4.webp`; replaces the picture half of D2). The question stays the tutorial's made-up practice one, because a real round's answers must not be published. Callout words unchanged; "Cards teach the rules" points at the "?" button, which opens those cards. Redo it with `scripts/capture-info-shots.cjs --only crowd-sourced`. | Andrew, 2026-12-22 |

## The new page, top to bottom

Use `white/[0.08]` and `white/[0.03]`, not `white/8` / `white/3`: Tailwind 3 has no such step and they render nothing
(Phase 3). Widths checked: 360 and 390 px (phones), 768 px (tablet), 1024 and 1440 px (computers). Content max width `max-w-6xl`,
side padding 20 px on phones. Every section has the same pattern: small cyan eyebrow, one heading, then content.
No "Show more" boxes except the FAQ.

| # | Section (id) | Content (all existing wording unless marked NEW) | Phone | Computer |
|---|---|---|---|---|
| 1 | Top bar (sticky) | Logo · Games · How It Works · Pricing · Contact · **Play Hightop Challenge** (text link) · Partner Login (outline) · **Sign Up** (cyan) | Logo · Partner Login · menu button; the menu lists the same links plus "Get Your Venue Started" | One row |
| 2 | Hero | Eyebrow "Venue Entertainment Platform"; "Turn Slow Nights Into **Game Nights**"; "Digital games that can only be accessed at your bar, played on your guests' phones."; buttons **Get Your Venue Started** (cyan) + **See the Games** (outline); video background; "Explore what you can do with Hightop Challenge" ↓ | ~90 % of the screen tall; buttons full width, stacked | Centered; buttons side by side |
| 3 | Intro (`#overview`) | "What is Hightop Challenge?" + "Hightop Challenge is a digital gaming and prizes platform designed to drive repeat visits and increase business at our partner venues." Open, one centered block | Stacked | Centered, `max-w-3xl` |
| 4 | Fire TV (`#fire-tv`) | D7's band: heading, sentence, Amazon badge, TV picture | Words, badge, then picture | Words left, picture right |
| 5 | Games (`#games`) | Switch: **Bar Trivia & Party Games** (Live Trivia, Speed Trivia, Category Blitz, Snatchphrase NEW, Crowd Sourced when live) / **Sports Prediction Games** (Prop Bingo, Pick'Em, Fantasy Sports, "More coming soon"). Each tab shows its existing subtitle. Cards open the detail view | 1 column of compact cards: small screenshot on the left, name and 3-line description on the right | 3-column grid of tall cards, screenshot in a phone frame on top |
| 6 | How It Works (`#how-it-works`) | "Up and running instantly." + the 4 numbered steps | Vertical list | 4 columns, one per step |
| 7 | Partner tools (`#tools`) NEW heading | **Prizes** and **Share to social**: NEW copy (below), one picture each | Stacked cards | 2 cards side by side |
| 8 | Why bars love it (`#features`) | "Why Bars Love Hightop Challenge" / "Designed to help grow your business." + the 6 feature cards; emoji swapped for simple line icons (lucide) | 1 column | 3 columns |
| 9 | Pricing (`#pricing`) | Unchanged content; one cyan button | Full width | Centered card |
| 10 | FAQ (`#faq`) | The 4 Overview questions ("Why should I sign up?" …) as an accordion; first one open | Accordion | Accordion, `max-w-3xl` |
| 11 | For players (`#app`) | Existing `AppStoreDownloadSection` (store badges, Play in your browser, QR on computers) | Stacked | One row |
| 12 | Contact (`#contact`) | Unchanged | — | — |
| 13 | Footer | Unchanged, plus Snatchphrase (and Crowd Sourced when live) in the Games list; Amazon trademark line | 2 columns | 4 columns |

**Game detail view** (one shared view for every game): opens as a full-screen sheet on phones and a centered
window on computers (the browser's own `<dialog>`, so Esc, focus and the back button behave). Left/top: the screenshot
with numbered dots (1, 2, 3) at each callout's `x`/`y`; right/below: the game name, full description and the numbered
callouts (label in bold, description under it). Games with two pictures (Live Trivia; Prop Bingo's landscape board,
with its "Turn your phone for the full board" heading and blurb) get a two-dot picture switcher. Prev/next arrows move
to the neighboring game without closing. This replaces today's connector lines (`components/info/AnnotatedScreenshot.tsx`),
which need room on both sides and don't fit phones well.

**Deep links:** `/info#live-trivia`, `#prop-bingo` etc. (footer links, old shares) switch to the right tab and scroll to
the card. Card ids keep today's slugs (`game.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")`).

## New copy (approved, D12; facts checked in Phase 1)

Written to be clear to someone with no context (D11).

**Snatchphrase** (Bar Trivia & Party Games)
- Description (Andrew's final text, D9): "A race to fill in the word or phrase. A new letter appears every few seconds
  and the first player to type the whole answer wins the puzzle."
- Callouts: **"Everyone sees the same letters"**: "A new letter appears on every phone at the same time." ·
  **"Solve it early, score more"**: "The fewer letters showing, the more points you win." · **"One guess per puzzle"**:
  "Guess wrong and you sit out until the next puzzle."
- Facts to check: scoring (10 + 1 per hidden letter), one strike per puzzle (`SNATCHPHRASE_RULES`, `docs/snatchphrase-plan.md`),
  names after the rename.

**Partner tools** (eyebrow "Partner Tools", heading "Keep guests coming back. Offer a prize.")
- **Prizes**: "Set a challenge and a prize, like a menu item discount or a gift card. Guests see how close they are
  every time they play, and we keep track of the winners."
- **Share to social**: "Turn any game night or prize into a ready-to-post picture, Story or Reel for Instagram and
  Facebook."
- Facts to check: prize types in `lib/rewardDefinitions.ts`; what the Share to social sheet makes
  (`lib/promo/promoTemplates.ts`); "Prize", never "Reward" (`tests/prizes-wording-contract.test.ts`).

## Phases

| Phase | What | Model / effort | Why |
|---|---|---|---|
| 1 | Wording freeze test, fact check of the draft copy, Andrew's OK on copy, CLAUDE.md row | Sonnet 5.5 / medium | Tests and copy, well specified |
| 2 | New pictures: Crowd Sourced (current game), Prizes, Share to social | Sonnet 5.5 / high | Mocked Playwright captures are fiddly but touch no data; high effort to get real-looking states |
| 3 | Page frame: server page + small client parts, top bar, hero, section order, intro, How It Works, Fire TV band, no `<style>` block | Opus 5.5 / high | Restructures a 926-line page into several files; contract tests and SEO depend on it |
| 4 | Games: switch, cards, detail view, deep links, Crowd Sourced switch | Opus 5.5 / high | New shared component with dialog accessibility, two layouts and flag-gated content |
| 5 | Snatchphrase card + picture (waits for the rename on `main`). **Done 2026-12-21** | Sonnet 5.5 / medium | One card entry, one capture, following Phase 4's pattern |
| 6 | Partner tools, features icons, pricing, FAQ, For players, contact, footer | Sonnet 5.5 / medium | Well-specified layout work on existing pieces |
| 7 | Look-and-feel pass: every width, keyboard, reduced motion, Lighthouse, text floor; screenshots for Andrew | Sonnet 5.5 / medium | Checking and small fixes |
| CR1 | Code review of Phases 3–7 (done 2026-12-21; findings below) | Opus 5.5 / high | Review of a whole-page rewrite |
| CR1.1 | Old `/info#sports-games` links open the sports list again (F1). **Done locally 2026-12-21** | Sonnet 5.5 / medium | One small function and one test in a component Phase 4 already tests |
| 8 | Ship after Andrew's OK: one PR, CI, merge, live check. **Done 2026-12-21** (without Snatchphrase) | Sonnet 5.5 / low | Mechanical |

Phase 5 can run any time after Phase 4 once the rename's Phase 2 (`/snatchphrase` route and flag) is on `main`. If the
rename isn't merged by the time Phase 7 is done, ship without Snatchphrase and do Phase 5 as its own small PR.

### Phase 1: wording freeze and copy

1. Write `tests/info-wording-contract.test.ts`: a list of every visible sentence, heading, callout label/description
   and button label in today's `app/info/page.tsx` (the version on this branch, including the Fire TV band), and the
   files they may end up in (`app/info/**`, `components/info/**`). Test: each appears **verbatim** somewhere in those
   files, except an explicit `DROPPED` list (D5: the quote band; the hero's Play Hightop Challenge and Partner Login
   buttons and the nav social icons are kept elsewhere, so they stay in the main list). Data arrays (`TRIVIA_SHOWCASES`
   etc.) may move to `components/info/infoContent.ts`; the test reads that too.
2. Check each fact in "Draft copy" against code; correct the drafts; show them to Andrew; record his final text in a
   decision row. D9's Snatchphrase description is already final: add it to the frozen list.
3. Add a CLAUDE.md "Feature rules" row: `/info` page → this doc → "Andrew's wording is frozen
   (`tests/info-wording-contract.test.ts`); one accent; games are one catalog".
4. The Fire TV band is already committed (D7); commit Phase 1 on top of it.

### Phase 2: pictures

- Capture from a **scratchpad clone with no `.env.local` and mocked API routes** (CLAUDE.md "Manual Testing"; dev and
  live share one database, so never drive the real game). iPhone-size viewport 375×742 at 2× (matches today's
  750×1484 shots).
- **Crowd Sourced:** (now a turn in a round: D17) tutorial card 1 with its practice question, marked Practice (Crowd Sourced D66), as the game looks
  today. Re-measure the three callout `x`/`y` positions. If a callout's text is no longer true of the game, propose new
  wording to Andrew instead of editing it (D1).
- **Prizes:** the partner prize wizard's summary step or a player's prize progress card (pick whichever reads clearer;
  show Andrew both). **Share to social:** one finished Post picture for a Live Trivia night.
- Save as WebP under `public/info/` with **new file names** (e.g. `crowd-sourced-v2.webp`); never overwrite a served
  picture. Add the commands to a script (`scripts/capture-info-shots.cjs`) so the next refresh is one command.

### Phase 3: page frame

- Make `app/info/page.tsx` a **server component**. Client parts only where needed: `components/info/InfoTopBar.tsx`
  (phone menu), `components/info/HeroVideo.tsx` (autoplay nudge), `components/info/Reveal.tsx` (scroll fade-in) and,
  in Phase 4, the games catalog. `ContactForm` and `AppStoreDownloadSection` are already client components.
- Move the page's data arrays to `components/info/infoContent.ts`.
- Replace the inline `<style>` block (against CLAUDE.md "Tailwind only") with Tailwind utilities: `bg-clip-text
  text-transparent bg-gradient-to-br from-cyan-400 to-indigo-400` for gradient words, `backdrop-blur-md` for the top bar,
  `motion-safe:` transitions for the fade-in. The video-controls CSS isn't needed (the video has no `controls`).
- Build sections 1–4, 6 and the order of the table above, with stub sections for 5 and 7–13 that keep today's content.
- Keep `CollapsibleSection` only if the FAQ uses it; delete it otherwise.
- Update tests that open the page: `tests/info-partner-login-contract.test.ts` (phone top-bar Partner Login stays,
  `min-h-11`), `tests/crowd-sourced-wiring-contract.test.ts` (its `info()` helper clicks a button named "Bar Trivia &
  Party Games"; the Phase 4 tab keeps that accessible name), `tests/legal-pages-contract.test.ts`,
  `tests/category-blitz-six-categories-contract.test.ts`, `tests/prizes-wording-contract.test.ts` (it lists two
  `/info` sentences by text; they must still exist), `tests/text-size-floor-contract.test.ts`.

### Phase 4: games catalog

- `components/info/GameCatalog.tsx` (client): tabs (`role="tablist"`, arrow keys), card grid, detail `<dialog>`.
  `components/info/GameDetail.tsx`: picture with numbered dots and the callout list, picture switcher, prev/next.
- Card ids and `#hash` handling as in "Deep links". Opening the detail adds nothing to history; Esc and the close
  button close it; focus returns to the card.
- Crowd Sourced stays behind `isCrowdSourcedEnabled()`; both its contract tests (off: no mention; on: mention) must pass.
- Delete `components/info/AnnotatedScreenshot.tsx` once nothing imports it (check with grep).

### Phase 5: Snatchphrase

- Needs the rename's Phase 2 on `main` (`NEXT_PUBLIC_SNATCHPHRASE_ENABLED`, `/snatchphrase`). Card shown only while
  the game's switch is on, read through the rename's flag helper (never a new reader).
- Capture a mid-puzzle practice/fixture state (made-up phrase, never a real puzzle: real puzzles live only in the
  private writer repo), using Phase 2's script.
- Test: the game's old name never appears on `/info` (already pinned repo-wide by `tests/snatchphrase-name-contract.test.ts`).

### Phase 6: the rest of the page

Partner tools with the OK'd copy; feature cards with lucide icons (e.g. `MapPin`, `Trophy`, `Beer`, `Smartphone`,
`CalendarClock`, `Megaphone`); pricing with one cyan button; FAQ accordion; For players; contact; footer Games list
(adds Snatchphrase and, when live, Crowd Sourced).

### Phase 7: look-and-feel pass

Check 360, 390, 768, 1024 and 1440 px; keyboard only; `prefers-reduced-motion`; no text under 12 px; Lighthouse
(performance, accessibility, SEO) before vs after. Send Andrew screenshots at 390 and 1440 px and the dev-server URL.
Fix what he asks.

### CR1 and Phase 8

`/code-review` of the branch; findings become CR1.x phases (CLAUDE.md rule). Then one PR, `gh pr checks <n> --watch`,
merge after Andrew's OK, check `hightopchallenge.com/info` on a phone-size and a desktop window.

### CR1 findings (2026-12-21, Opus 5.5 / high; `/code-review high` of `origin/main..feat/info-fire-tv-mention` plus a manual pass)

No security, data, points or picks issue (the page reads no data and writes none). One finding worth fixing.

| # | Finding | file:line | Introduced / pre-existing / nit | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | No element has id `sports-games` any more (the tab panel is `sports-games-panel`), and `reveal()` only knows game slugs, so a group id is ignored | `components/info/GameCatalog.tsx:88-100` | Introduced (Phase 4) | Medium | Someone opens an old link, bookmark or ad to `hightopchallenge.com/info#sports-games` (the old top bar's "Sports" link and section id). The page stays at the hero with Bar Trivia selected. On `main` it jumps to the Sports Prediction Games section | `reveal()` also maps each group id to its tab, then scrolls to `#games` | CR1.1 |
| F2 | The footer year (`new Date().getFullYear()`) is now fixed at build time (the page became a server component, prerendered) | `app/info/page.tsx:52` | Nit (introduced, Phase 3) | Low | After 2027-01-01 the footer says "© 2026" until the next deploy. Deploys happen most weeks, so it corrects itself | None (not worth a phase; recorded only) | — |

Checked and fine: dialog open/close, focus return and Esc; prev/next wrap; `#hash` for games already in the address bar;
Crowd Sourced only behind `isCrowdSourcedEnabled()`; one accent; no text under 12 px; no `slate-500` text; `/info#app` still
has a target (`AppStoreDownloadSection`, `id="app"`); `/info#live-trivia`, `#prop-bingo`, `#fantasy-sports` keep their
slugs; Partner Login and sign-up stay relative (apex). The phone-menu button has no `!border-0` (globals.css gives it a
thin border), but it is the same as on `main`, so it is not a finding.

#### Phase CR1.1: old `#sports-games` links open the sports list (F1)

**Model / effort:** Sonnet 5.5 / medium. **Waits on:** Andrew's OK. **Branch:** `feat/info-fire-tv-mention` (commit
locally; ships in the Phase 8 PR, no separate push).

1. **Test first** (must fail before the fix), in `tests/info-game-catalog-contract.test.ts`, next to the existing
   deep-link tests: set `window.history.replaceState(null, "", "/info#sports-games")`, render with `show()`, `await
   nextFrame()`, then expect the "Sports Prediction Games" tab to have `aria-selected="true"`. Add the same for
   `#bar-games` after switching to sports first (or a `hashchange` to `#bar-games` while sports is selected), so both
   group ids work. Run `npx vitest run tests/info-game-catalog-contract.test.ts` and see the new test fail.
2. **Fix** in `components/info/GameCatalog.tsx` `reveal()`: after decoding the slug, if it equals a `groups[i].id`,
   `flushSync` to `setOpenIndex(null); setTab(i)`, then `document.getElementById("games")?.scrollIntoView({ block:
   "start" })` and return. Otherwise keep the game-slug path as it is. Build the group-id lookup in the same `useMemo`
   (or a second one); don't hard-code the two ids in the component (they come from `app/info/page.tsx`).
3. Don't add an element with `id="sports-games"`: the tab is `sports-games-tab` and the panel `sports-games-panel`; a
   third id would duplicate the panel's job and the `#games` section already has `scroll-mt-16`.
4. Proof: the catalog test passes; `npm run test`, `npm run lint`, `npx tsc --noEmit` (not at the same time as a build).
   Optional browser check from a scratchpad clone (no `.env.local`): open `/info#sports-games` at 390 and 1440 px and see
   the sports list at the top of the screen.
5. Commit `/info redesign CR1.1: old #sports-games links open the sports list`; short handoff
   `docs/info-page-redesign-plan_PHASE_CR1.1_HANDOFF.md`; update this plan's status line.

## Open questions

| # | Question | Default if no answer |
|---|---|---|
| O1 | ~~Ship the Fire TV band alone or with the redesign?~~ | **Answered: with the redesign (D7)** |
| O2 | ~~Keep "No hardware required"?~~ | **Answered: keep (D10)** |
| O3 | ~~Draft copy for Snatchphrase callouts, Prizes, Share to social~~ | **Answered: approved (D12)** |
| O4 | ~~Prizes picture: partner creating a prize or a guest's Prizes tab?~~ | **Answered: partner creating a prize (D14)** |

## Standing rules

- Andrew's wording on `/info` is frozen: move, restyle or drop a repeat, never reword (`tests/info-wording-contract.test.ts`).
- New `/info` wording needs Andrew's OK before it ships, and must make sense to someone with no context (D11).
- One accent (cyan); one main button per section.
- Games are one catalog; a new game is one entry in `components/info/infoContent.ts`, gated by its own switch.
  The catalog (`components/info/GameCatalog.tsx`, `GameDetail.tsx`) is pinned by `tests/info-game-catalog-contract.test.ts`.
- Card ids are `gameSlug(name)` and never change: old shares and the footer link to them (`/info#live-trivia`).
- Buttons on `/info` need `!` on border, corners and weight (`!border-0 !rounded-full !font-black`): `app/globals.css`
  styles every bare button with more specificity than one Tailwind class.
- `/info` pictures get new file names when they change (they are cached).
- Amazon badge: unchanged file, ≥ 40 px high, ≥ 12 px clear, links only to `FIRE_TV_APPSTORE_URL`; "Fire TV Stick",
  never "Firestick"; trademark line in the footer.
- The game is "Snatchphrase" on every public surface.
