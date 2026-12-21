# /info page: lead with Fire TV — plan

**REVERTED 2026-12-21 (Andrew: "it makes less sense now than it did before").** `/info` is back to the page from before
PR #80 (only the later Category Blitz "six categories, one minute" wording kept). Removed: `components/info/TvShowcase.tsx`,
`tests/info-fire-tv-contract.test.ts`, this plan's CLAUDE.md row. Kept, unused: `public/info/tv/*.webp`,
`public/brand/stores/amazon-appstore.png`, `scripts/build-info-tv-images.cjs`, `FIRE_TV_APP_NAME` in `lib/tvApp.ts`.
Phase 6 (sign-up compare) is cancelled. The rest of this doc is history.

**Status:** Plan written 2026-12-06. Andrew answered the four setup questions (D1–D4) and OK'd the draft copy
(2026-12-06). **Phase 1 done** (`..._PHASE_1_HANDOFF.md`). **Phase 2 done 2026-12-06** — new hero, `TvShowcase`, contract test
(`..._PHASE_2_HANDOFF.md`); both **Phase 3 done 2026-12-06** — consistency pass; header link row now from 1280 px (`..._PHASE_3_HANDOFF.md`). **Phase 4 done 2026-12-06** — metadata and JSON-LD (`..._PHASE_4_HANDOFF.md`). All committed locally on `feat/info-fire-tv`, not pushed. **Phase 5 done 2026-12-06** — verified, shipped (`..._PHASE_5_HANDOFF.md`). **Next: Phase 6** (~2027-01-03). Handoff notes go
next to this file as `docs/info-page-fire-tv-plan_PHASE_<N>_HANDOFF.md`.

## Summary for Andrew

Today `/info` sells Hightop Challenge as "games on your guests' phones" and even says **"No hardware required."** It
never mentions TVs or Fire TV, which is now the product's biggest selling point: a bar plugs in an Amazon Fire TV
Stick, opens **Hightop Challenge TV**, and its TVs host trivia and sports games while guests play on their phones.

This plan makes that the first thing a bar owner sees:

1. **Phase 1** — prepare the TV pictures (from the Amazon store screenshots) and the Amazon Appstore link and badge.
2. **Phase 2** — new hero ("your TVs + their phones") and a new **"On your TVs"** section right under it.
3. **Phase 3** — fix every line that now contradicts it ("No hardware required", How It Works, pricing, FAQ, menu).
4. **Phase 4** — search and link-preview text (Google, iMessage, Facebook) say "Fire TV" too.
5. **Phase 5** — check on phone and desktop, one PR, put it live.
6. **Phase 6** — about four weeks later, compare sign-ups and contact-form leads with the four weeks before.

Nothing here costs money to run: a few small pictures, no new servers, no tracking scripts. Phases 1–5 ship as **one**
PR (one CI run, one production build).

**What I need from you before Phase 1:** read "Draft copy" below and say OK or change it. Three small questions are
under "Open questions"; each has a default, so nothing is blocked if you don't answer.

## Decisions

| # | Decision | Source |
|---|---|---|
| D1 | Rewrite the hero around TVs + phones, add a dedicated TV section under it, and update features, How It Works, pricing and SEO to match. The games sections stay. | Andrew, 2026-12-06 |
| D2 | The venue buys its own Fire TV Stick. The page says it's needed; we don't sell or ship one. | Andrew, 2026-12-06 |
| D3 | Pictures: the seven 1920×1080 Amazon store screenshots, shown inside a drawn TV frame next to a phone. Real bar photos can replace them later (reserved phase R1). | Andrew, 2026-12-06 |
| D4 | Fire TV leads. One short line says any TV with a web browser also works (the Display URL). | Andrew, 2026-12-06 |
| D5 | Don't print a Fire TV Stick price (it changes and goes stale). Say "sold separately" or nothing. | Planner default; Andrew may override |
| D6 | Only claim what the TV shows **today** (see "What the TV shows" below). Category Blitz, Squares, March Madness and Bingo screens are switched off on the TV (Fire TV plan D21, reserved R2) — don't advertise them as TV screens. | Planner, from `docs/fire-tv-app-plan.md` |

## Phases, model and effort

Run in order, one branch, one PR at the end of Phase 5 (CLAUDE.md §Batch pushes).

| Phase | What | Who | Model / effort | Reason |
|---|---|---|---|---|
| 1 | TV pictures (webp in `public/info/tv/`), Amazon Appstore URL + official badge, one constants file | Agent (+ Andrew for the listing URL if the agent can't find it) | Sonnet 5.5 / medium | Well-specified asset prep; badge rules need care but no judgment calls. |
| 2 | New hero + "On your TVs" section (`components/info/TvShowcase.tsx`) + contract test | Agent | Sonnet 5.5 / high | Well-specified UI, but it's the most-seen block on the site: layout at 350 px, LCP weight and the Square-badge rules must all hold. |
| 3 | Consistency pass: features, How It Works, Overview Q&A, pricing bullets, nav, footer | Agent | Sonnet 5.5 / medium | Copy edits from the approved draft; must respect D6 and the minimal-copy rule. |
| 4 | Metadata, Open Graph / Twitter text, JSON-LD | Agent | Haiku 5.5 / low | Mechanical text changes in one file. |
| 5 | Verify on phone + desktop, one PR, CI, merge, check live; record a baseline | Agent | Sonnet 5.5 / medium | Browser checks and a read-only baseline query; no risky code. |
| 6 | ~4 weeks after launch: compare sign-ups and contact-form leads with the baseline | Agent | Haiku 5.5 / low | One read-only comparison and a short note. |
| R1 | **Reserved:** swap screenshots for real bar photos/video when Andrew has them | Agent | Sonnet 5.5 / medium | Asset swap in one component. |
| R2 | **Reserved:** when Fire TV plan R2 turns on more TV screens, add them to the TV section | Agent | Haiku 5.5 / low | Add images + one list entry. |

## What the TV shows today (source: `docs/fire-tv-app-plan.md` "Summary for Andrew")

- **Live Trivia** on the big screen: question, answer reveal, round breaks with the leaderboard, the winner.
- **Pre-game:** for the hour before Live Trivia, a big "LIVE TRIVIA" countdown with a QR code.
- **Between games:** a rotating carousel — next Live Trivia, a **Pick 'Em live board** of the games that matter at that
  bar, the bar's **all-time leaderboard**, **prizes up for grabs**, "Get the app" — with a live **score ticker**.
- A **QR code on almost every screen**, so people watching scan in and play.
- **Setup:** plug in the stick, open Hightop Challenge TV, scan the QR on the TV with the partner phone and tap
  Connect (or type the 4-character display code). It reconnects by itself after power cuts and never sleeps.
- Runs on **both** kinds of Fire TV Stick (Fire OS 1.0.1 and Vega OS 1.0.0, both live in the Amazon Appstore,
  device-tested 2026-12-06).

## Draft copy (for Andrew's OK — Phase 2 and 3 use it verbatim unless he changes it)

Kept short on purpose (CLAUDE.md: product copy must be minimal).

**Hero**
- Eyebrow: `On your TVs. On their phones.`
- H1: `Turn Your TVs Into` / `Game Night` (gradient on "Game Night", as today)
- Sub: `Trivia and sports games on your bar's TVs. Guests play on their phones — only at your bar.`
- Under the buttons: Amazon Appstore badge + `Works with Amazon Fire TV.` (the Square badge stays, with its 40 px
  clear space).
- Second hero button: `See It on TV` (jumps to `#tv`), replacing `See the Games`. ("See the Games" stays in the menu.)

**"On your TVs" section** (`id="tv"`, always open — not a collapsible)
- Eyebrow `Fire TV` · H2 `Your TV hosts. Their phones play.`
- Picture: TV frame cycling question → leaderboard → pre-game → venue home, with a phone beside it.
- Three points, one line each:
  - `Live Trivia on the big screen` — `Questions, answers and the leaderboard, for the whole room.`
  - `Sports between games` — `Pick 'Em board, live scores, leaderboard and prizes on rotation.`
  - `Every screen recruits` — `A QR code on screen turns watchers into players.`
- Setup in three steps: `1 Plug in a Fire TV Stick` · `2 Open Hightop Challenge TV` · `3 Scan to connect`
- Small line: `Fire TV Stick sold separately. No Fire TV? Any TV with a web browser works.`

**Phase 3 replacements**
- Feature `📱 No hardware required` → `📺 Just a Fire TV Stick` — `Your TVs run the show. Guests use their own phones.`
- How It Works becomes: `1 Plug in Fire TV` (Open Hightop Challenge TV and scan to connect.) · `2 Guests scan the QR`
  (On the TV, tables or bar. No download needed.) · `3 They compete on their phones` (unchanged body, trimmed) ·
  `4 Prizes bring them back` (unchanged).
- Overview Q&A "How does it work?" → `Games run on your TVs through Amazon Fire TV. Guests join on their phones by
  scanning the QR code on screen. Play only works at your venue.`
- Pricing bullets: replace `Players use their own phones — no hardware required` with `Runs on your TVs with Amazon
  Fire TV — guests play on their phones`.
- Nav (desktop + phone menu) and footer "Platform": add `On TV` → `#tv`, first in the list.
- Quote callout stays ("Turn slow nights into game nights").

## Open questions for Andrew (each has a default)

1. **Hero buttons.** The hero has four buttons (Play, Get Your Venue Started, See the Games, Partner Login). Marketing
   best practice is one or two. **Default: keep all four, swap "See the Games" for "See It on TV".** Say if you'd
   rather drop "Play Hightop Challenge" or the hero "Partner Login" (it's also in the header).
2. **Is Hightop Challenge TV free to download?** Default: yes, and the page says nothing about its price.
3. **Amazon Appstore link.** Default: the Phase 1 agent finds the public listing URL (amazon.com search for
   "Hightop Challenge TV"). If it can't, it asks you to copy it from the Appstore listing.

---

## Phase details (for the agent doing each phase)

### Ground rules for every phase

- Read `SYSTEM_CONTEXT.md` and `CLAUDE.md` first. Branch: **`feat/info-fire-tv`, cut from an up-to-date `main`**
  (not from `feat/fire-tv-vega`, which carries unrelated uncommitted work). Commit after each phase locally; don't
  push until Phase 5.
- Files: `app/info/page.tsx` (872 lines, `"use client"`), `app/info/layout.tsx` (metadata + JSON-LD),
  `components/info/*`.
- **Styling:** Tailwind only. `page.tsx` already has a `<style>` block and one `style={{ backgroundImage }}` in the
  hero — pre-existing; don't add more, don't expand them. Reuse the existing `htm-reveal` / `data-reveal` classes for
  scroll-in.
- **Text ≥ 12 px** (`tests/text-size-floor-contract.test.ts`). Nunito only. One accent: cyan, as the page uses now.
- **Trademark wording:** "Amazon Fire TV", "Fire TV Stick", "Amazon Appstore" — never "Firestick" or "FireStick".
  The app's name is **Hightop Challenge TV**. Players and partners see "Prize", never "Reward".
- **D6:** only advertise TV screens listed under "What the TV shows today".
- `/info` is the home page; "home" links target `/info`. Partner links stay plain `<a href="/owner/...">`
  (`tests/info-partner-login-contract.test.ts`).
- Tests that read `/info`: `tests/info-partner-login-contract.test.ts`, `tests/prizes-wording-contract.test.ts`,
  `tests/brand-logo-assets-contract.test.ts`, `tests/legal-pages-contract.test.ts`. Keep them green.
- Proof per phase: `npm run test`, `npm run lint`, `npx tsc --noEmit` (not at the same time as a build). Never use
  Andrew's dev server on :3000; browser-check from a scratchpad clone with no `.env.local`.

### Phase 1 — Assets and the Amazon link (Sonnet 5.5 / medium)

1. **TV pictures.** Source: `docs/fire-tv-store/screenshots/` (`01-question`, `03-champion`, `05-pregame`,
   `06-venue-home`, each 1920×1080 JPG, 210–275 KB). Convert to webp at 1280×720 and 960×540 into `public/info/tv/`
   (`tv-question.webp`, `tv-leaderboard.webp`, `tv-pregame.webp`, `tv-venue-home.webp`). Target ≤ 80 KB each. Use
   `sharp` (already a Next dependency) in a small script under `scripts/` or a one-off from the scratchpad; commit
   only the outputs. Look at each image first: no real player names or venue data that shouldn't be public (the
   store screenshots used demo data; confirm).
2. **Phone picture** for beside the TV: reuse `public/info/live-trivia-question.png` (already on the page).
3. **(As built: the URL and a new `FIRE_TV_APP_NAME` live in the existing `lib/tvApp.ts`; no second file.)** Find the public amazon.com listing for "Hightop Challenge TV" (one listing covers
   Fire OS and Vega). If it can't be found, stop and ask Andrew. Store it in a new `lib/tvApp.ts`:
   `export const FIRE_TV_APPSTORE_URL = "…"` and `export const FIRE_TV_APP_NAME = "Hightop Challenge TV"`. Pure, no
   env var.
4. **Badge.** Download Amazon's official "Available at Amazon Appstore" badge from the Amazon Appstore developer
   marketing/brand guidelines page; save the source under `assets/partner-src/` and a web copy under
   `public/brand/stores/` (keep < 30 KB). Write the badge rules you find (clear space, minimum size, no alteration,
   required trademark line) into `public/brand/stores/README.md` next to the Apple/Google rules already there. If no
   official badge is available, use a plain text link "Get it on the Amazon Appstore" and say so in the handoff.
5. Handoff: file list, sizes, the URL, the badge rules.

### Phase 2 — New hero + "On your TVs" section (Sonnet 5.5 / high)

1. **Hero** (`app/info/page.tsx`, `── HERO ──`): apply the draft copy. Keep the background video and overlay. Keep
   the Square badge with `my-10`. Add the Amazon badge (linked to `FIRE_TV_APPSTORE_URL`, `target="_blank"`
   `rel="noopener noreferrer"`) and "Works with Amazon Fire TV." The bottom "Explore…" link should point at `#tv`.
   Hero must still fit a 390×844 phone without the CTAs falling below the fold more than today — compare before/after
   screenshots.
2. **`components/info/TvShowcase.tsx`** (new, arrow-function component, `@/` imports): a TV drawn with Tailwind
   (rounded dark bezel, 16:9 `aspect-video`, small stand) holding `next/image` screenshots that crossfade every ~4 s
   (opacity classes toggled by state; stop when `prefers-reduced-motion`; pause when the tab is hidden). A phone frame
   overlaps the TV's lower-right on `md+`, sits below it on phones. Images `loading="lazy"` with `sizes`; nothing
   here may become the page's LCP element.
3. Insert the section right after the hero, `id="tv"`, always expanded, with the three points, the three setup steps
   and the small "sold separately / any browser" line. Link "any TV with a web browser" nowhere (the Display URL is
   for partners after sign-up).
4. **New test** `tests/info-fire-tv-contract.test.ts`: `/info` contains `id="tv"`; the Amazon link uses
   `FIRE_TV_APPSTORE_URL`; no "Firestick"/"FireStick"; no "No hardware required"; the hero no longer contains
   "Turn Slow Nights Into" (quote callout may); the TV section names only D6-allowed screens (no "Bingo",
   "Category Blitz", "Squares", "March Madness" inside `TvShowcase.tsx`). Write it first and watch it fail.
   *(As built: the "no No hardware required" assertion is an `it.todo` until Phase 3 removes those lines; the Amazon
   badge is `h-14`, not 48 px, because the root font is 13 px on small phones.)*
5. Check at 289, 350, 390, 768, 1440 px widths.

### Phase 3 — Consistency pass (Sonnet 5.5 / medium)

First turn the `it.todo` in `tests/info-fire-tv-contract.test.ts` into a real "No hardware required appears nowhere"
assertion. Also check the header nav at 768–1024 px: it already wraps there and "On TV" makes it tighter (Phase 2 handoff §5).
Apply "Phase 3 replacements" from the draft copy to `FEATURES`, `HOW_IT_WORKS`, `SEMANTIC_QA`, the pricing bullet
list, the desktop nav, the phone menu and the footer "Platform" column. Then read the whole page top to bottom for any
other line that says or implies "phones only" and list each one in the handoff with what you did. Don't touch the
game showcase blocks except to fix a contradiction (Prop Bingo's "the game on your TVs" refers to sports broadcasts —
fine as is). Review every new or edited line against the minimal-copy rule.

### Phase 4 — Metadata and structured data (Haiku 5.5 / low)

In `app/info/layout.tsx`:
- `title`: `Bar Trivia & Sports Games on Your TVs | Hightop Challenge` (≤ 60 chars; adjust if over).
- `description` and OG/Twitter descriptions: mention Amazon Fire TV, phones, trivia, sports, bars and restaurants,
  ≤ 155 chars. Drop "browser-based" as the lead.
- JSON-LD `WebApplication`: `featureList` gains `"Venue TV display on Amazon Fire TV"`; replace
  `"Browser-based play with no app download"` with `"Guests play on their phones, no download required"`.
- Add a second JSON-LD object, `SoftwareApplication`: name `Hightop Challenge TV`, `operatingSystem: "Fire OS, Vega
  OS"`, `applicationCategory: "EntertainmentApplication"`, `url: FIRE_TV_APPSTORE_URL`, `offers` price `0` (only if
  Andrew confirmed the app is free; otherwise omit `offers`).
- OG image stays `/brand/share/hightop-link-preview-v1.png` (a TV version is a possible later phase, not now).
- Validate the JSON-LD output with a quick `JSON.parse` in a test assertion added to `tests/info-fire-tv-contract.test.ts`.

### Phase 5 — Verify and ship (Sonnet 5.5 / medium)

1. `npm run test`, `npm run lint`, `npx tsc --noEmit`, then `npm run build` (separately).
2. From a scratchpad clone (no `.env.local`), run the build and Playwright screenshots of `/info` at 390×844 and
   1440×900: hero, TV section, How It Works, pricing. Check the Amazon link opens the listing, the badge isn't
   distorted, crossfade stops with reduced motion, no console errors.
3. Page weight: record transferred bytes for a full scroll before (production now) and after; the TV images should
   add ≤ 350 KB and only on scroll. Cost: negligible (static images from the CDN; at 1,000 visits/month ≈ 0.35 GB).
4. **Baseline (read-only)** for Phase 6: count partner sign-ups (pending signups / new paid venues) and contact-form
   submissions for the 28 days before launch. Find the tables from `lib/pendingSignup.ts` and the contact-form API
   route under `app/api/`; query with `node --env-file=.env.local` and the service client. Record the numbers and the
   exact queries in the handoff.
5. Push `feat/info-fire-tv`, open one PR (plan + handoffs included), `gh pr checks <n> --watch` once, merge when
   green (Andrew's standing OK), then confirm `https://hightopchallenge.com/info` shows the new hero and TV section.
6. Add a row to CLAUDE.md "Feature rules" pointing at this plan's Standing rules (if CLAUDE.md has someone else's
   uncommitted edits, add only that row and say so in the handoff).

### Phase 6 — Results (Haiku 5.5 / low), about 4 weeks after launch

Re-run the Phase 5 baseline queries for the 28 days after launch; write the before/after in a short handoff. Note
anything else that changed in that window (other launches, season) so the comparison isn't over-read.

---

## Standing rules (moved from CLAUDE.md, 2026-11-03)

- The `/info` TV section advertises only TV screens that are switched on in production (D6). When Fire TV plan R2
  turns more on, run R2 here. **2026-12-10:** Fire TV R2a turned Category Blitz on (fire-tv D44); adding it here is
  allowed now but waits on Andrew ("Let everything else wait").
- Write "Amazon Fire TV", "Fire TV Stick", "Amazon Appstore", "Hightop Challenge TV". Never "Firestick".
- Amazon's badge is shown whole and unaltered, per `public/brand/stores/README.md` (at least 40 px high on every phone,
  so `h-14`; the root font is 13 px on small phones); the Square badge keeps its 40 px clear space.
- The Appstore URL lives only in `lib/tvApp.ts`.
- No Fire TV Stick price on the page (D5).
- Pinned by `tests/info-fire-tv-contract.test.ts`.
