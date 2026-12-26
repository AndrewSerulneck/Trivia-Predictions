# Technical System Context (Single Source of Truth)

**Native Phase 7 prepared locally, 2026-10-25:** player store section/sign-in pointer, Android banner and
Apple Smart App Banner support behind `NEXT_PUBLIC_APP_STORE_LINKS_ENABLED` (default off) plus both live
URLs in `lib/appDownloadLink.ts` (still empty). Uncommitted/not deployed/not enabled. Old PWA install
promotion removed in working tree; manifest/standalone behavior retained. Activation/Safari device
verification wait for store availability. Handoff `docs/native-app-store-plan_PHASE_7_HANDOFF.md`.

- **Project Name:** Hightop Challenge
- **Project Essence:**
  - A mobile-first, venue-based social gaming platform where users join a specific physical venue and compete in game experiences: Live Trivia, Speed Trivia, Sports Bingo, Pick'em, and Fantasy Sports.
  - Core value loop: shared, location-scoped competition → leaderboard progression → challenge wins → prizes (venue discounts/coupons) → users return to earn more → larger audience → higher ad revenue.
  - Venue Home third panel is **Rewards** (campaign-style progression toward venue-offered prizes), while legacy **head-to-head user challenges** remain a separate subsystem.

## 0. Strategic Direction (Next Few Weeks — READ FIRST)
> This section describes where the product is deliberately heading. When making routing, navigation, or IA decisions, align with this direction even if the current code does not yet reflect it. The step-by-step build is tracked in **`docs/partner-dashboard-plan.md`** (canonical plan).

- **`/info` IS the home page.** It is the marketing site we want Google to index and the page a first-time visitor sees. **Every internal control that means "go to the home page" — a Back button, a nav logo, a marketing link — must target `/info`, never `/`.** The apex DNS flip is not done yet: until `NEXT_PUBLIC_DOMAIN_SPLIT_ENABLED` is on, `hightopchallenge.com/` still serves the player game login (`/` → `JoinFlow`), so a "home" link pointed at `/` silently strands partners and first-time visitors on a *player sign-in* screen. Build home links with `marketingHref("/info")` (`lib/domainSplit.ts`) so they stay relative today and become absolute apex URLs after the split. Regression fixed 2026-09-05: `/owner/login`'s "Back to Home Page" and the `/info` nav logo both pointed at `/`.
- **The player game login relocates to `play.hightopchallenge.com`.** (This is the change that finally frees apex `/`.) The current apex login (`/` → `JoinFlow`) and all venue/game routes move under the `play.` subdomain. Apex host → marketing (`/info`); `play.` host → the game. This is enforced at the edge in **`proxy.ts`** (the live Next.js 16 edge gate — the framework renamed `middleware.ts` → `proxy.ts`; do **not** add a `middleware.ts`, it's a build error) via `lib/domainSplit.ts`, **shipped behind `NEXT_PUBLIC_DOMAIN_SPLIT_ENABLED` (off = today's single origin, fully inert).** To flip it live without downtime, follow the exact runbook: **`docs/phase-6-domain-split-runbook.md`** (DNS + envs + smoke tests; reversal is one flag). The split layers in front of `proxy.ts`'s existing (live) cookie auth-gate without changing it.
- **The old "payments page" is becoming the mobile-first Partner Dashboard.** The `/owner/*` surface (currently owner auth + subscription/billing, reached via the "Partner Login" button on `/info`) is being expanded into a mobile-first **Partner Dashboard** for subscriber venues. A subscriber venue is a venue that pays for our geofenced platform so their guests can play. From their phone, a partner will be able to:
  1. **Schedule group games** their whole venue plays together at the same time (Live Trivia, Category Blitz, and future group games). Scheduling is currently **admin-only** (`requireAdminAuth`); it must become **owner-scoped** so partners can self-serve for their own venue(s).
  2. **Put the display/TV URL on their venue's screens (Direct URL only, 2026-11-14).** Partners open the **Display URL** `hightopchallenge.com/tv/<display_code>` (4-char code per venue, `venues.display_code`, `lib/displayCode.ts`) in a TV browser or screen-mirror it; the old "Link a TV" pairing code was removed. **Hightop Challenge TV app (Fire OS 1.0.1 and Vega 1.0.0 live in the Amazon Appstore; plan closed 2026-12-10, `docs/fire-tv-app-plan.md`):** its start page `/tv-app` (public, neutral host, display path) connects a TV by a phone scan of a 10-minute QR (`/owner/display/connect`, table `tv_device_pairings`, `lib/tvConnect.ts`) or by typing the display code; a connection grants a venue id only; `lib/tvApp.ts` is the only reader of the `HightopChallengeTV/` user-agent token. Plan: `docs/live-trivia-pregame-and-display-cleanup-plan.md`. The public venue screen already exists at `/venue/[venueId]/screen` (a "follow-along" display for guests not playing on their phone). The dashboard will surface this URL/QR for the partner to open on a smart TV or TV-app (Amazon/Google/Apple TV apps do not exist yet — we are browser-only today; those are a future native build).
  3. **Submit payment / manage subscription.** Billing runs on **Stripe** (`lib/stripe.ts` + the webhook at `/api/webhooks/stripe`); the Partner Dashboard is the surface for subscribe / update card / invoices.
  4. **Order "join merch"** (built 2026-10-01, look-only): QR-code coasters, table tents and table cards that guests scan to join and play, from a white store sheet behind the menu row **Order Join Merch** (`?sheet=store`, `components/owner/store/`, catalog `lib/merchCatalog.ts`, pricing `lib/merchPricing.ts`, per-venue cart `lib/useVenueMerchCart.ts`). The final button reads "Ordering opens soon": nothing is saved, charged or sent, and there is no server work. The store also offers a free join-QR PNG/SVG download; the QR's URL `https://play.hightopchallenge.com` is **permanent** (printed on merch), single source `lib/joinQr.ts`, files in `public/store/qr/` generated by `npm run store:qr`. Product photos: sources in `assets/store-src/` (not served), optimized WebPs in `public/store/web/` (`npm run store:images`). Real orders/payment and a 3PL (warehouse/shipping) integration are future, unscheduled phases. Plan: **`docs/join-merch-store-plan.md`**; phone pass: `docs/join-merch-store-device-checklist.md`.
- **Partner self-serve signup ends the admin-activation prerequisite.** A partner can subscribe end-to-end without an admin pre-creating their venue: the full-screen wizard at `/owner/signup` collects name → email → password → address → geofence → review, creates a hidden `venues` row + owner account, and hands off to Stripe Checkout; the webhook unhides the venue on first paid activation. Flag-gated behind `NEXT_PUBLIC_SELF_SERVE_SIGNUP_ENABLED` (`isSelfServeSignupEnabled()` in `lib/selfServeSignup.ts`) — off = `/owner/register`'s venue-lookup flow, fully inert; on = `/owner/register` redirects to `/owner/signup` and the `/info` partner CTAs point there. **Admin Activate-a-Venue (`components/admin/mobile/ActivateVenueFlow.tsx`) survives** for ops: offline-billed venues, a second venue for an existing owner (self-serve is one venue per email), and support fixes. Plan + as-built: `docs/partner-self-serve-signup-plan.md`; ops cutover + the `GOOGLE_MAPS_API_KEY` referrer restriction: `docs/self-serve-signup-runbook.md`. **Status (2026-09-08):** built, `/code-review`'d, and all 15 findings fixed across `docs/self-serve-signup-review-fixes-plan.md` Phases 1–7 (claim-path privilege escalation, atomic Postgres rate limiter, fail-closed public Maps key, reveal reconciler, and the "delete the second copy" cleanups). The flag is **not yet flipped** — what gates it is Phase 8's ops sequence: set `GOOGLE_MAPS_BROWSER_KEY`, re-verify admin + player Maps, re-run `/code-review`, redeploy, then close the device checklist.
- **Terminology:** prefer **"Partner Dashboard"** and **"subscriber venue" / "partner"** in new UI copy. "Owner" persists in code/table names (`venue_owners`, `venue_owner_venues`, `/owner/*`, `requireOwnerAuth`) — do not rename those without a deliberate migration.
- **Group Games glossary (2026-10-24, complete/live):** **Group Games** is the umbrella for shared-room, simultaneous play, currently **Live Trivia** and **Category Blitz**. Those game names and timing statuses such as **Live now** stay. Dashboard lists say **Active Group Games** and **Active Prizes**; the schedule sheet says **Group Games** and creation says **Schedule a group game**. Existing upcoming-schedule / active-prize selection and continuous Category Blitz behavior stay unchanged. Internal `live*` identifiers, routes, schema/RPC/channel names and push category `games` remain stable. Plan: `docs/group-games-terminology-plan.md`; Phases 1–4 complete. Andrew explicitly requested publication with `/info` copy and three trivia additions. Application `e095b546b264fb02350666b430337b3a4df0a767`, READY `dpl_963x3ij1uoLwvUYdT9zETpcrjAkF`, both domains/exact source verified 2026-10-24. Release/data/undo facts: `docs/copy-and-trivia-publication-2026-10-24.md`; handoff: `docs/group-games-terminology-plan_PHASE_4_HANDOFF.md`. No pending publication approval; preserve unrelated dirty work and do not repair/reimport the historical bank.

## 1. Project Essence
- Website type:
  - Location-aware, geofenced-style gaming web app for bars/venues.
  - Users create a global account (username + PIN or passkey), then bind to one or more venues and play short-session competitive games.
- Product pillars:
  - Venue identity + community competition.
  - Fast mobile gameplay loops.
  - Persistent user points, standings, and prize incentives.
  - Ad-supported monetization with controlled frequency/placement logic.
  - Challenge-based prize delivery: users win venue discounts/coupons by meeting challenge goals.

## 2. Key User Flows
- Landing -> Account Creation -> Venue Selection (auth-first):
  - Entry starts at `/` using `JoinFlow`. The canonical panel order is: "How do you want to continue?" (Face ID/Touch ID, Username/PIN, or Create Account) -> username -> PIN/passkey -> **only then** the venue list.
  - User creates or logs into a **global account** via `/api/join/account` (username + PIN, or passkey via WebAuthn). The `accounts` table holds global identity; points/leaderboards are venue-specific.
  - **Geolocation runs only after authentication succeeds, never before.** The venue list is built exactly once post-auth (`buildVenueListAfterAuth` in `JoinFlow.tsx`): God Mode accounts (`accounts.god_mode`) see ALL venues with zero geolocation calls; every other account gets a single geolocation check and sees only in-range venues. There is no unauthenticated god-mode lookup — see `CLAUDE.md`'s "Join/Login Flow (Auth-First)" section and `docs/join-flow-location-error-plan.md` for the full rationale.
  - **God Mode venue entry is server-authoritative.** `/api/join/profile` reads `accounts.god_mode`; browser geolocation, `locationVerified`, and localStorage flags must never be able to block Andrew, marc, Rick, or any future God Mode account from joining any venue.
  - User chooses/arrives with venue context (`venueId`), profile is ensured via API (`/api/join/profile`, `/api/join/ensure-venue`).
- Venue Selection -> Home Screen:
  - User lands at `/venue/[venueId]` (rendered by `VenueHubClient`), which is the venue home hub.
  - Home includes game cards, user status, badges, leaderboard, and a Rewards panel with progress-gauge cards toward venue-offered prizes.
- Home Screen -> Game Entry (Live Trivia / Speed Trivia / Bingo / Pick'Em / Fantasy):
  - Selecting a game card triggers an app-like transition (`runVenueGameOpenTransition`).
  - Game routes use `GameLandingExperience` as an intermediate rules/entry surface before full play state.
  - Inside game experience, Back to Venue uses coordinated return transitions (`runVenueGameReturnTransition`).
- Resume behavior:
  - `GameLandingExperience` checks resumable sessions (`hasResumableSession`) and can auto-resume into active gameplay.
- Prize flow (Rewards system, `docs/rewards-system-plan.md`):
  - Users win prizes by crossing a point threshold in a Reward (progress mode only —
    leaderboard mode is retired from creation). Each Reward has a `winner_quota`: up to that
    many users win per cycle, enforced atomically via the `award_cycle_winner` RPC against the
    `challenge_cycle_winners` ledger.
  - When a user wins, their Rewards card flips to a "check your Redeem Prizes page" state and
    they receive an in-app notification routed to `/redeem-prizes`.
  - Non-winners see a "quota exhausted, congrats to `<winners>`" message once the cycle's quota
    fills.
  - Prize delivery is an in-app coupon (Plan C, `docs/pos-rewards-integration-plan.md`, adds
    POS delivery behind `NEXT_PUBLIC_POS_INTEGRATIONS_ENABLED`, off by default: at a
    Square-connected venue a **gift-card** coupon can become a real Square gift card — Phase 2,
    `lib/pos/squareGiftCards.ts`; menu-item coupons are unchanged): the coupon (menu item discount or gift card)
    renders on `/redeem-prizes` (`components/prizes/PrizeWalletPanel.tsx`) until it is
    redeemed or expires. The guest taps **Redeem**, shows the coupon to staff, then taps
    **Confirm Redemption** themselves (no staff PIN/scan — Andrew, 2026-10-03).
  - **The coupon shown to staff is LIVE** (`components/prizes/LiveCouponFrame.tsx`, inside
    `RedeemModal` only; the wallet list stays still), because a web page can't block
    screenshots: a never-stopping shimmer band, a ticking clock + date on the **server's** time
    (the wallet `GET /api/challenge-campaigns/redeem` returns `serverNowMs` + `venueName`; offset
    math in `lib/liveCouponClock.ts`), the guest's username + venue name, a tap → sparkle burst +
    border flash, and a screen wake lock. Staff are told on the coupon to tap it and check the
    clock. Reduce Motion drops the band/sparkle travel but keeps the clock and the flash.
    Plan: `docs/reward-live-redemption-plan.md`.
  - **Redeeming is once-only and session-bound.** Every prize route binds the claimed `userId`
    to the signed `tp_sess` cookie (`resolveRequestUserId`; forged → 403). The redeem itself is
    one call to the service-role-only `redeem_challenge_prize` RPC (conditional UPDATE, names the
    exact coupon by `redemptionId`); a second confirm gets 409 `already_redeemed`, and the
    wallet closes the live coupon and refreshes. Missing RPC → 503, never a plain UPDATE.

## 3. Component Architecture (UI Layering Model)
- Root shell (`app/layout.tsx`):
  - Global app container with decorative background layers.
  - Self-hosted Nunito throughout via `next/font/google`, exposed as `--ht-font-display` / `--ht-font-body` on `<html>`. See §10.
  - Global systems mounted once: auth guards and scroll recovery on every route; the five **player-only** runtimes (transition overlay, popup ads, mobile adhesion ads, animation overlay, analytics) behind `components/ui/PlayerRuntime.tsx`, which `next/dynamic`-loads them (`ssr: false`) only on player paths — so `/owner/*` and `/admin` never download them. The predicate is `isPlayerRuntimePath` in `lib/playerRuntimePaths.ts`; it matches on a path segment and **fails open to the player**.
- Loading screen (one, app-wide):
  - `components/ui/HightopLoader.tsx` is the only loading screen for players and partners alike (the orange `BouncingBallLoader` was deleted 2026-10-01). CSS keyframes in `tailwind.config.ts`, not framer-motion, so it can paint before a page's JavaScript runs; Reduce Motion gets a fade pulse. `lib/useLoaderVisible.ts` holds the show-delay / minimum-visible timing and is driven by the calling page. `app/owner/loading.tsx` keeps partner route transitions off the player-styled root loader.
- Page shell (`PageShell`):
  - Standardized screen scaffold with compact top nav/header, safe-area handling, and `tp-page-main` content surface.
- Venue home:
  - `VenueHubClient` provides multi-screen/swipeable home behavior, game cards, leaderboard, and venue-specific states.
- Game layer:
  - `GameLandingExperience` wraps game routes with background layer, rule card stage, play-state stage, and back-to-venue controls.
- Overlay layer:
  - `GlobalTransitionOverlay` for cross-route visual continuity.
  - `PopupAds` for modal ad interruptions.
  - `MobileAdhesionAd` for bottom-fixed banner experience.
  - Challenges rules modal (`VenueHubClient`) is rendered above home content but below `GlobalTransitionOverlay`.
- Scroll/lock infrastructure:
  - `scrollLock` utilities and rescue sentinels prevent stuck mobile viewport states after transitions/popups.

### Navigation controls (unified 2026-09-05 — `docs/navigation-unification-plan.md`)
Before this, Back had 10 implementations across 5 visual treatments, Next had 2, and Sign Out had 5 partial implementations that never fully tore down a session. Phases 0-7 collapsed all of it into four primitives in `components/navigation/`. **Do not add a fifth, and do not re-implement their behavior inline.**

- **`ExitBackButton`** - THE Back ("leave this screen for its parent"). A neutral dark-slate 34px circle with a Lucide `ChevronLeft`; exactly one per screen, pinned top-left in the sticky header. Never inline in content, never at the bottom of a screen, never in a wizard footer. `tone="light"` is the same button/position/behavior on the admin and `/owner/*` white-card surfaces.
- **`StepBackButton` + `NextButton`, composed by `WizardFooter`** - step progression inside a multi-step flow (JoinFlow, `CreateRewardWizard`, `/owner/register`, `ActivateVenueFlow`). These two are rendered only by `WizardFooter.tsx`.
- **`SignOutButton`** - "leave your account." `variant: "player" | "partner" | "admin"`, each wired to a real teardown. Lives as the LAST item of an account drawer / sidebar footer, below a divider, so it can never sit adjacent to Back; it never renders an arrow.
- **`components/navigation/exitNavigation.ts`** holds Back's *behavior*, separate from its markup: `useExitNavigation` owns the precedence order (`onExit` -> `venueHomeFallback` -> history), the installed-PWA hardening (`history.length <= 1` -> internal referrer -> `href`), the 150ms post-`history.back()` fallthrough, `triggerBackHaptic()`, and the venue-game return transition (`runVenueGameReturnTransition` / `navigateBackToVenue`).
- **Host shells own the Back slot, not the pages.** Player content pages pass `PageShell backTo={...}`; `/owner/*` pages pass `OwnerShell backTo={...}`; the four `GameAppBar` games inherit it from `components/venue/AppBar.tsx`'s defaulted `leading` slot. `components/navigation/AccountMenuList.tsx` is the one shared account-drawer list behind both `AccountMenu` and `VenueHubClient`'s drawer.
- **Player sign-out is now complete.** `POST /api/join/logout` (added in Phase 3) is the only thing that can expire the HttpOnly 90-day `tp_sess` cookie; `performSignOut("player")` runs it (`keepalive`, capped wait) then `hardClearAuthAndCache()` then Supabase `signOut()`. "Leave Venue" on venue home was renamed **Sign Out** and actually signs out.
- **Deleted, do not resurrect:** `components/navigation/BackButton.tsx`, `components/predictions/BackToVenueButton.tsx`, the extensionless `components/animations/LiveTriviaIntermissionLeaderboardReveal`, `.tp-exit-pill` / `.ht-btn-exit` / the `--ht-exit-*` vars in `app/globals.css`, and the `ht.color.exit` scale in `tailwind.config.ts`.
- **Tripwire:** `tests/navigation-controls-contract.test.ts` (7 static assertions), runs under plain `npm run test`.

## 4. Game Descriptions

### Live Trivia (canonical name: "Live Trivia" or "Live Trivia Showdown" — never "Live Showdown")
- Host-run, scheduled game. All users at the venue play simultaneously and their gameplay is synchronized.
- Live Trivia rounds are category-pure: each round draws all of its questions from one category. For example, Round 1 may be Science & Tech and Round 2 may be History, but a single round must not mix Science, History, Sports, etc. Question freshness logic must preserve this category-separated round structure.
- Players write in open-ended answers (no multiple choice). Questions must pass a rigorous validation to ensure answers are "rigid identifiers" (proper nouns, specific facts) — this narrows the acceptable answer field and eases grading burden.
- **Easier than Speed Trivia (Andrew, 2026-11-16):** players must recall the answer with no options, so the fact itself must be widely known, not just the subject. Live's bar for "too obscure" is higher than Speed's.
- Two question pools exist: `live_showdown` (for Live Trivia) and `anytime_blitz` (legacy name for Speed Trivia pool — do not use this name in UI or docs). The pools differ because answer formats and difficulty standards are entirely different.
- Nightly question generation: `scripts/generate-live-trivia-nightly.cjs` → calls `generate-live-trivia-questions.cjs`.
- Internal lib: `lib/liveShowdown*.ts` (engine, grading, submission, emcee, comments, closest-guess, admin). These files are named "liveShowdown" internally but always surface to users as "Live Trivia."

### Speed Trivia (formerly called "Anytime Blitz" — do not use that name anywhere)

**Manual-review reliability COMPLETE/LIVE, 2026-10-14:** All three phases complete. PR #9 merged at 2026-10-14T17:06:19Z; application main `dd45c62d5053ac53eb399344c9e26096704ff9fb`, READY `dpl_FoVD4MvfNVAWZT4hSbKN4noYF1Wa`, both domains/exact source verified 2026-10-14T17:08:42Z. Progress, row-specific repeat/hold reasons, unfinished-only explicit Continue and one shared $0.50 cap are live. Free hosted preview and both live diagnostics pass; Chromium live first record 189 ms, maximum gap 5,834 ms, clean 45,177 ms finish, 483 bytes, zero question/provider operations. Auth/no-cache refusals pass. 4,300 release tests / 13 skips, typecheck/lint/203-page build, SQL 26/16 and final CI 38603010097 / 38603020617 / 38603107780 pass; two existing test waits fixed, no related application change. Plan `docs/speed-trivia-review-reliability-plan.md`; final handoff `docs/speed-trivia-review-reliability-plan_PHASE_3_HANDOFF.md`. No paid audit/pilot, question mutation, migration, cap increase or root deployment. Real paid user-run timing/cost and physical-device observations are optional monitoring. Preserve dirty root future queue/schema work; publishing permission is resolved.

**Manual Speed approval update, 2026-10-14:** Andrew declined a $225 backlog audit and chose manual review. “Approve Selected” now checks only already-approved active Speed questions for unchanged pending→active approval; new generation/edits/imports retain full-bank pending/deleted/history repeat protection and signed admission. Batch results preserve actual saved IDs across rejection/failure. No migration, paid audit or normal-cap change. Release/handoff: `docs/speed-trivia-manual-approval-2026-10-14.md`. Root workspace has separate unpublished subject-variety work: do not deploy it before its own approved schema cutover.
- Solo game, available at any time, no host required.
- Multiple choice questions, any topic or difficulty. **Can be much harder than Live Trivia (Andrew, 2026-11-16):** the answer is on screen, so players can recognize it or guess. It must still be knowable for the average American: a recognizable subject and a fairly common fact, never specialist-only or an obscure subject.
- Nightly question generation: `scripts/generate-trivia-nightly.cjs` → calls `generate-trivia-questions.cjs`.

Speed Trivia uniqueness **is complete/live (2026-10-13)**. Reviewed retirement of 2,534
versions (862 active / 1,672 pending) preserves 990 approved keepers, all content/IDs and history.
Each of the six reported repeated facts has one active version. Ambiguous cases remain explicitly
held; bounded audit is not a universal semantic guarantee. Final bank **13,894 / revision 2550**:
**4,274 active / 7,084 pending / 2,536 deleted**. Both authorized pilots added 16 checked pending
questions; no implicit approvals. Approved-Speed export PR #5 verified, open/unmerged, 4,274 rows /
9 Speed files / no Live changes. DB cleanup is live independently of PR merge.

Final application SHA **`0b1f5e819971673ed617b2c1ef98f239c57e2096`**, pushed/deployed to Vercel
READY **`dpl_Aw67UdWUXWbWcEWtaQP9ytc8UhrM`**; both domains/exact source verified. Nightly
**264911476 active**, restored/read back **2026-10-13T19:23:18.329Z**, original **02:15 UTC** schedule
and **$0.50** operation cap unchanged. The first pilot failed closed after 2 admissions; the explicitly
approved additional pilot admitted 14 and exposed a global-deadline abort classification race.
Strict local label/deadline fixes are deployed, 4,237 tests pass / 13 environment skips, zero unhandled
errors, typecheck/lint/build/isolated SQL gates pass. Raw failed/cutoff reports preserved. No third
pilot authorized. Audit $2.1268289 under Andrew's separate $4 cap; audit + pilots $2.4519286
conservatively. Recurring cap at most $15/30 scheduled runs, admin additional; actual total bills
unmeasured, no shared monthly counter. Measured ~11.7 MB Supabase reception per pilot versus
10–11 MB estimate; one whole-bank load plus bounded deltas, ~350 MB/30 runs, ~3.5 GB at 10x bank.

Read `docs/speed-trivia-uniqueness-plan.md`, `docs/speed-trivia-uniqueness-plan_PHASE_5_HANDOFF.md`
and `docs/speed-trivia-uniqueness-phase-5-release-record.md`. Migration `20261013120000` remains
applied, original derived features backfilled, key/caps unchanged. Frozen fact core/provider/policy
unchanged; no schema/provider switch or weakened gate. Preserve signed admission/retired fact
memory/history; never reapply/down-migrate SQL or restore unchecked writers. Andrew deferred
editorial 4.1–4.4; different facts about one artist remain valid. Seven scheduled-run observations are
optional operational follow-up, not another phase. Additional paid work or future migrations require
their own concrete authorization.

### Category Blitz (formerly called "Scategories")
- Scattergories-style word game. Each round draws one **set** of 12 categories and one shared **letter**; players race to name an answer for each category that starts with that letter. Unique answers score points (`lib/categoryBlitz.ts`).
- **Answer grading:** Claude Haiku is the sole judge of whether a player's answer fits a category (`validateAnswersWithLLM` in `lib/categoryBlitz.ts`). This is why category quality matters so much — the category must be objective enough for an LLM to grade fairly.
- **Category design is governed by `data/category-blitz/CATEGORY_TEST.md` (canonical).** Every category must pass BOTH gates: (1) **Is-A** — "[Answer] IS A(N) [Category]" is objectively/definitionally true, never situational or opinion-based; (2) **Letter-Coverage** — broad enough to have common answers for ~10+ of the 18 game letters (`ABCDEFGHILMNOPRSTW`; Q/U/V/X/Y/Z/J/K excluded as too hard). Reject only genuinely closed rosters (a baseball position, a planet). Always use that file's prompt — do not re-derive the rules.
- **Content pipeline (pool → build → sets):**
  - `data/category-blitz/category-pool.json` is the canonical library. To add categories, append them here (only ADD — keep existing good categories; rounds are always mixed, never themed; the `theme` tag is just an internal mixing aid).
  - `data/category-blitz/category-sets.json` is **generated, never hand-edited.** Run `npm run category-blitz:build` (`scripts/build-category-blitz-sets.cjs`) to compose mixed sets of 12 and compute each set's derived `allowedLetters`.
  - Since one letter applies to all 12 categories in a set, each set stores an `allowedLetters` array; the round only draws from it (`pickLetterForSet`). It is model-derived, cached in `data/category-blitz/letter-cache.json` (so only new categories are billed — this is what makes scaling to thousands cheap). Never hand-write it.
  - Generation/analysis model: Claude Opus 4.8 (rejects the deprecated `temperature` param). Scripts run via `node --env-file=.env.local` and accept `ANTHROPIC_USERNAME_MODERATOR_API_KEY` locally.

### Crowd Sourced (built, switched off — `docs/crowd-sourced-plan.md`)
- Two teams of 1–5 at one bar guess the most popular answers to survey questions. Phones only, any time, no host or schedule; about 15 minutes. Andrew collects the survey answers; agents never write them.
- Pure engine in `lib/crowdSourced/`; the server is the only authority (compare-and-swap commits, private Realtime channels, no cron of its own; typed text is erased by one call in the hourly `signup-sweep`). Answers are matched by our own rules, then stored verdicts, then OpenAI under a daily cap.
- Pays venue points only (`pay_crowd_sourced_points`); never feeds a prize. Admin panel: `/admin/crowd-sourced`.
- Everything public follows `NEXT_PUBLIC_CROWD_SOURCED_ENABLED` (off). Rules: the plan's "Standing rules".

### Sports Bingo

**Reliability plan complete and developer-accepted (2026-09-19).** Andrew confirmed authenticated
Prop Bingo works after the atomic migration. Current plan:
`docs/bingo-pickem-reliability-plan.md`; maintenance starts at
`docs/bingo-pickem-reliability-plan_PHASE_7_HANDOFF.md` and the dated release record.
Andrew intentionally skipped Phase 6 historical reconciliation. The Brunswick Grove/game
1392216 board still replays 25/25 with a winning third column, but its stored lost result,
points and rewards remain unchanged by product decision.
Application release commit `62f027cd46528d771e154ccb5cc75df24f6d8173` is pushed to
`origin/main`; linked schema migration `20260914010000` is applied. Hosting deployment status was
not independently checked after the push.

- Supported leagues remain NBA, WNBA, MLB and NFL. Create Board shows a league only when
  it has a boardable game on the player's current local date before kickoff. Existing
  36-hour upstream lookahead remains. `lib/sportsBingoAvailability.ts` shares this rule
  across creation hosts/routes; season guesses and old NFL activation flags do not govern
  this local implementation. Empty leagues do not block existing board viewing/history.
- `lib/sportsBingoQuality.ts` makes selection and availability share the same quality floor:
  24 supported non-free cells, unique player-stat ideas, no player above two cells, and at
  least three NFL early-progress opportunities. Rich NFL boards preserve 10 core / 6 special /
  8 props with six subjects and both teams; thin boards never exceed six specials.
- `lib/sportsBingoCapabilities.ts` filters base/enriched catalogs and final selection.
  37 typed kinds including FREE are admitted: shared score rules; NBA/WNBA cumulative
  player milestones and three team totals; NFL verified player, score/quarter and box-score
  families; MLB verified player props and box-score-derived events. New named-player
  squares require provider IDs. NFL plays/first-TD, extra basketball achievement/period/
  lineup families and MLB quick-outs are legacy-only. The matrix gives exact parameters:
  `docs/bingo-grading-capability-matrix.md`. Odds alone never prove grading capability.
- `lib/sportsBingo.ts:evaluateResolver` checks evidence before arithmetic. Failed or
  truncated pagination is unavailable; explicit zero, sparse null and absent fields differ.
  NFL missing participants require exact completed-game designation plus reconciled offenses.
  NBA/WNBA minutes are normalized correctly; MLB pitching innings are outs notation.
- Stored `nfl` and `nba` keys are normalized by `lib/sportsBingoIdentity.ts` at read/query/
  dispatch boundaries. Shared SQL canonicalization stays unchanged.
- Webhooks (NBA/WNBA/MLB) and cron wake the same snapshot grading sweep. Incremental MLB
  `currentCount` and isolated NBA event payloads no longer directly finalize squares.
  NFL has no corresponding webhook path and remains on the existing one-minute cron.
  Live-stat animation broadcasts remain, alongside awaited `bingo-game:<id>/card_updated`.
- `lib/sportsBingoSettlement.ts` keeps incomplete final evidence pending, confirms final
  for at least 60 seconds, allows 2 hours for delayed final data, and caps no-final recovery
  at 48 hours from kickoff. All provisional statuses are revisited; a winning line alone
  does not finalize a board with pending evidence. Void reasons persist in grading_state.
  Terminal won/lost correction requires explicit reviewed repair, not ordinary refresh.
- Migration `20260914010000_bingo_atomic_grading.sql` adds grading_state and a
  service-role-only RPC for locked/versioned whole-board updates plus notification. Points
  remain in the existing reward-claim path. It was applied to linked Supabase project
  `pkmxupsayzshvpirkaav` at 2026-09-19T23:48Z and its column/RPC were verified through
  PostgREST; the application is not deployed. Row/resolver/version guards reject partial/stale observations.
- Client cards refresh on broadcast, subscription/reconnection, focus/online/visibility
  and every 30 seconds while visible. History trusts server status; no six-hour fake loss.
- Final local gates pass: NFL 288 tests, MLB 142, full Vitest 2,620 pass / 13
  environment-gated skip / zero fail, PWA 20, typecheck/lint and a 179-page build. A
  read-only 16-game 2026 Week 1 provider replay reproduced every final score/quarter sum
  and parsed every first-TD scorer. Physical-device review and real NFL plus webhook-driven
  provider-to-client timing remain useful operational monitoring, but Andrew accepted them as
  non-blocking and closed the plan.

Maintain square support by updating the matrix, captured-provider/boundary/correction
fixtures and capability gate before the generator; replay all four leagues and the
original incident. Calibrate variety/win rates separately from grading correctness.

### Pick'Em
- Users select the winner from a list of that day's games across one or more sports.
- Regular Pick ’Em discovery (`/pickem`, `/api/pickem/sports`, `PickEmGameList` and the
  alternate sport selector) excludes football. Legacy regular `/pickem/nfl` entry redirects
  to `/nfl-pickem`. The dedicated NFL game remains fully supported with week navigation,
  existing picks/history, spread locking, points, rewards and settlement. Its week chooser
  uses the shared accessible `components/ui/Dropdown.tsx`; it is not a regular sport tab.
- Pick outcomes are settled via `lib/pickem.ts`.
- **Settlement latency goal: as close to instant as possible after a game ends.**
  - Primary fast path: BallDontLie sends a game-final webhook event → `/api/webhooks/balldontlie` detects `isGameFinal` (via event type or game status) → immediately calls `settlePendingPickEmPicks()`. This fires the moment the data provider registers the game as over.
  - Fallback: `/api/cron/pickem-settle` runs every 1 minute to catch anything the webhook missed.
- **Note:** Pick'em does NOT use Polymarket. The old `/api/predictions` route and `lib/userPredictions.ts` use Polymarket for legacy prediction enrichment only. That system is deprecated and not user-facing.

### Fantasy Sports (Daily)
- Users draft a fresh roster each day from players whose teams are playing that sport that day.
- One roster per sport per day (NBA, WNBA, MLB; NFL support coming when season starts).
- Once a player's real-life game is in progress, they can no longer be drafted.
- **NBA / WNBA:** Standard daily roster rules.
- **MLB:** Being simplified — users draft 3 hitters and 3 pitchers.
- **NFL:** Planned for the upcoming NFL season; rules TBD.

**Real-time update pipeline (latency goal: near-instant):**
- The time between a player doing something on live TV and a user seeing their Fantasy score update should be as close to instant as possible. The same applies to Bingo.
- BallDontLie sends stat webhooks to `/api/webhooks/balldontlie` as plays happen in real time. This is the primary live update trigger.
- The webhook handler (`lib/webhooks/balldontlie.ts`) processes incoming stat events, upserts `live_player_stats`, and immediately triggers fantasy progress refresh and bingo square resolution for affected games.
- Backup cron jobs run every 1 minute as a safety net: `/api/cron/fantasy-live-sync` (live stat polling) and `/api/cron/fantasy-progress` (score refresh). These are fallbacks — the webhook path is the fast path.
- `/api/cron/bingo-progress` also runs every 1 minute as a bingo fallback.

**Scoring models (computed in `lib/webhooks/balldontlie.ts`):**
- **NBA / WNBA:** `pts + (reb × 1.2) + (ast × 1.5) + (stl × 3) + (blk × 3) − tov`
- **MLB batters:** `(singles × 10) + (doubles × 20) + (triples × 30) + (HR × 50) + (runs × 10) + (RBI × 10) + (SB × 15) − (strikeouts × 5)` (floor: 0)
- **MLB pitchers:** `(K × 10) + (outs × 5) − (earned runs × 15) − ((walks + hits allowed) × 5)` (floor: 0)
- **NFL:** TBD when season starts.

**Data providers:**
- **Live stats:** BallDontLie API (`lib/balldontlie.ts`) — NBA, WNBA, MLB real-time box scores and play-by-play events delivered via webhook.
- **Player headshots:** TheSportsDB (`lib/thesportsdb.ts`) — fetched and synced via nightly scripts (`scripts/sync-nba-headshots.cjs`, `sync-wnba-headshots.cjs`, `sync-mlb-headshots.cjs`). Stored in Cloudinary.
- **Game schedules / draftable player lists:** BallDontLie API, queried at draft time to show only players on teams playing that day whose games haven't started yet.

## 5. Ad System Logic
- **Ads never appear on display paths** (`/venue/<id>/screen`, `/tv`, `/tv/<code>`): `isVenueDisplayPath` in `lib/playerRuntimePaths.ts` keeps the whole player runtime (ads, adhesion, animation overlay, transition overlay, analytics) off them; both ad components also bail. Pinned by `tests/venue-display-no-ads-contract.test.ts`.
- Core model: deterministic, frequency-aware ad rotation.
- Deterministic queue behavior:
  - Client increments local counters (`lib/adFrequency.ts`) per slot/context key.
  - Counter is passed to `/api/ads/slot` as `clientCounter`.
  - Server picks ad deterministically using modulo selection (`chooseAdByCounter` in `lib/ads.ts`), producing stable round-robin rotation for competing ads.
- Ad types + slots:
  - Banner: primarily `mobile-adhesion` (bottom-fixed mobile unit).
  - Pop-up: `popup-on-entry` and `popup-on-scroll` slots (plus round-end flow in popup orchestration).
  - Inline: content slot patterns (for example leaderboard or pick 'em inline placements).
- Triggers:
  - On-load: initial ad fetch on route/surface load; used for popup-on-entry and default banner/inline fetch paths.
  - On-scroll: activated after thresholded scroll depth; used by popup-on-scroll and fallback banner delivery.
  - Round-end: popup orchestration supports trivia round-end ad checks.
- Gating and priority controls:
  - Transition gate blocks disruptive ads during venue/game transitions.
  - Ad tier arbitration (`adPriority`) prevents competing overlays from stacking.
  - Cooldowns (`popupCooldownSeconds`) and dismiss timing (`dismissDelaySeconds`) enforce UX constraints.
- Targeting:
  - Venue, multi-venue, and geo targeting (city/ZIP/county/state/region) in `lib/ads.ts`.
  - Active ad page keys are `join`, `venue`, `trivia`, `sports-bingo`, `pickem`, and `fantasy`.

## 6. Analytics System
- Purpose: dual audience — (1) operator/advertiser data (ad performance, slot pricing) and (2) internal user engagement and retention.
- Client-side event tracking (`lib/analytics.ts`):
  - Queued event emission with batched flush every 10s and heartbeat every 60s.
  - Tracks: site sessions, game sessions, ad interactions (view/click/convert), geo data.
  - Uses `navigator.sendBeacon` for session-close flushing.
  - Consent-gated via `tp:analytics-consent` localStorage key.
  - Game types tracked: `trivia`, `bingo`, `pickem`, `fantasy`, `speed-trivia`, `live-trivia`.
- Server-side analytics (`lib/adminAnalytics.ts`, `lib/analyticsQueries.ts`):
  - Short cache TTL (15 min), hard query windows (90 day max), row caps (50k) to keep reads cheap.
  - Geographic grouping via `lib/geographicHierarchy.ts`.
- Admin dashboard: `/admin/user-analytics`.
- Analytics runtime component: `components/analytics/AnalyticsRuntime.tsx`.

## 7. Notifications
- Two canonical notification types:
  1. **Points earned:** Brief and specific. Format: `"[Event]. +[N] points."` e.g. `"Knicks won. +10 points."` Never wordy.
  2. **Prize won:** Notifies user they won a challenge prize and routes them to `/redeem-prizes`.
- The clickable challenge badge on a won challenge also routes to `/redeem-prizes`.
- Lib: `lib/notifications.ts`, API: `/api/notifications`.

## 8. Prizes (Rewards system — built)

> **Naming:** on screen it is **Prize** everywhere (renamed 2026-10-18, `docs/rewards-to-prizes-rename-plan.md`). Code, routes, DB and
> the older text below keep `reward`. Sheet URL is `?sheet=prizes` (old `?sheet=rewards` still accepted). Guard: `tests/prizes-wording-contract.test.ts`.
- Central to the monetization loop: venues offer prizes (menu-item discounts, gift cards) to attract more players → more players → higher ad revenue.
- Venues don't author prizes free-form — they run the **Create Reward wizard**
  (`components/rewards/CreateRewardWizard.tsx`, shared by admin and the Partner Dashboard)
  which picks a **reward definition** (registry: `lib/rewardDefinitions.ts`; today, the Live
  Trivia Challenge), a cadence gated on the venue's existing Live Trivia schedule, a prize
  (menu item + dollar/percent discount, or gift card), and a winner quantity per cycle.
- Backend reuses `challenge_campaigns` (progress mode only) with Rewards-specific columns
  (`winner_quota`, `reward_definition_id`, `prize_kind`, etc. — see the plan §3a) and a
  count-guarded, atomically-capped multi-winner ledger (`challenge_cycle_winners` +
  `award_cycle_winner` RPC — see the plan §3b).
- Prize delivery is an **in-app digital gift card** (live coupon): winners see every prize as one
  midnight-navy gift card on `/redeem-prizes` (`components/prizes/PrizeWalletPanel.tsx` →
  `PrizeCard`, faces from `lib/prizeCardFace.ts`; `docs/prize-gift-card-redesign-plan.md`). Tapping
  the card flips it to its details (won / for / terms / expires, a "Redeemed {date, time}" stamp)
  and the Redeem button, which opens the live sheet; staff check the live coupon (tap → sparkle,
  clock matches now) and the guest confirms, once-only via `redeem_challenge_prize` — see §2
  "Prize flow". POS redemption is Plan C (`docs/pos-rewards-integration-plan.md`): Square
  gift cards built in Phase 2 (flag-gated off); Clover is Phase 3.
- Multi-winner Rewards is live unconditionally — `NEXT_PUBLIC_REWARDS_ENABLED` /
  `lib/rewardsFlags.ts` were deleted in commit 9abbb1b (2026-07-22).
- `/redeem-prizes` page is accessible from the hamburger menu.

## 9. Admin Panel
- Route: `/admin` and `/admin/[section]`.
- Current sections:
  - **Players** — find any player (All venues = every account; a venue = its players with points); edit, God Mode, reset points, delete.
  - **User Analytics** — engagement/retention dashboard (planned expansion).
  - **Venue Profiles** — venue configuration.
  - **Trivia Questions** — question bank management, create question, question review.
  - **Advertising** — manage ads, create ad, placement builder, ad analytics.
  - **Rewards & Events** — Rewards manager (Create Reward wizard + list), Live Trivia schedules.
  - **Operations** — Pick'em settlement.
- **Navigation (Phase 6 of the nav unification):** `AdminShell.tsx` / `AdminMobileShell.tsx` and the 3 "← Back to list" section links (`ChallengesSection`, `SchedulesSection` ×2) use `SignOutButton variant="admin"` and `ExitBackButton tone="light"`. Admin is deliberately a light-themed, non-player surface: it adopts the **positions and behavior** of the unified controls but not the dark-native circle styling. One bespoke light exit button remains by choice — `components/admin/mobile/ActivateVenueFlow.tsx` (optional cleanup, `docs/navigation-unification-plan.md` §13e).
- Venue-operator-facing dashboard: **now in active development** as the **Partner Dashboard** (`/owner/*`, reached via "Partner Login" on `/info`). See §0 Strategic Direction and `docs/partner-dashboard-plan.md`. Distinct from `/admin` (internal staff): the Partner Dashboard is owner-scoped (`requireOwnerAuth`, `venue_owner_venues`) and mobile-first, letting subscriber venues self-serve scheduling, the TV display URL, and billing for only their own venue(s).

### Partner / Owner surface (current state)
- **Venue Location accepted locally (2026-11-05):** `docs/venue-location-usability-plan.md` Phases 0–3 complete,
  including the locked configured-circle preview, compact copy/venue selector/header, “Saved.”, branded Close
  with retained drafts, and explicit signed address relocation. Ordinary pin-only saves retain the 1 km cap;
  radius intent remains explicit. Merged to `main` and deployed to production on 2026-11-09. Final review/handoff:
  `docs/venue-location-usability-plan_PHASE_3_HANDOFF.md`; real-device/Google observations remain unperformed.
- **Auth:** `venue_owners` + `venue_owner_venues` tables; guarded by `lib/requireOwnerAuth.ts`. Pages: `/owner/login`, `/owner/register`, `/owner/signup`, `/owner/forgot-password`, `/owner/reset-password`, `/owner/dashboard`, `/owner/billing`, `/owner/billing/setup`. Shared shell: `components/owner/OwnerShell.tsx` — **except `/owner/signup`**, which is a full-bleed takeover on its own `components/signup/SignupShell.tsx` (progress rail + `ExitBackButton` + `WizardFooter`, no OwnerShell card) and is listed in `AppShell`'s `FULLSCREEN_PATHS`. `/owner/register` is a server component that redirects to `/owner/signup` when `NEXT_PUBLIC_SELF_SERVE_SIGNUP_ENABLED` is on, else renders the legacy `components/owner/OwnerRegisterForm.tsx`.
- **Navigation (redesigned 2026-09-30, `docs/partner-dashboard-app-redesign-plan.md`):** the dashboard (`/owner/dashboard`) is the root screen and has **no Back**; its top-left is the **logo menu button**, which opens a left drawer (`OwnerMenuDrawer`: Game Results, Order Join Merch, Message Your Players, Billing, Point of Sale, Game Settings, Account Settings, a small Partner Manual link, then **Sign Out last** — `SignOutButton variant="partner"`, hosted by `components/owner/OwnerAppBar.tsx`). Every other dark `/owner/*` page gets the compact bar with `ExitBackButton` top-left (via `OwnerShell backTo`) and **no Sign Out** — it is one tap away after Back. The light variant (auth pages, `/owner/billing/setup`) keeps the big logo; `showAccountMenu`/`OwnerAccountMenu` survive only for the orphan `/owner/category-blitz` page. Pages must not add their own back link. Scheduling and rewards are **slide-up sheets on the dashboard** (`?sheet=schedule|rewards`), not pages (plus a third, white `?sheet=store` for the Order Join Merch store, a menu row, hosted by `MerchStoreHost` outside `DashboardBody` so it opens with no venue too. See `docs/join-merch-store-plan.md`); `/owner/schedule` and `/owner/competitions` are redirects into them. **`/owner/login`'s "Back to Home Page" targets `marketingHref("/info")`** — see §0; pointing it at `/` sends partners to the *player* sign-in.
- **Dashboard first load — one round trip (2026-10-01, `docs/partner-dashboard-merch-button-loader-speed-plan.md`):** `GET /api/owner/dashboard` returns the venue list **and** both section lists behind a single `requireOwnerAuth` (previously 3 calls / 3 auth checks / ~9 queries). Each list carries its own `ok`/`error`, so one failure still shows the other section. `lib/ownerVenueList.ts` is the shared venue-list query. The per-list routes (`/api/owner/venues`, `/api/owner/schedule`, `/api/owner/competitions`) remain live and serve Retry, venue switches, post-save refetches and the sheets. The payload is a **single-use seed**: the page clears it once `DashboardBody` reports ready, or switching venue away and back would re-adopt a stale session-start payload and suppress both refetches.
- **Dashboard app bar trailing slot (2026-12-25, `docs/partner-dashboard-cleanup-plan.md`):** the **Alerts bell** (contest won, prize won, prize redeemed, payment problem; all the partner's venues), which opens `?sheet=alerts` via `pushSheet`, never `router.push`. Shown only on the dashboard; sub-pages keep the spacer that centres their title. Prize wins and payment problems are also emailed (off switch: Account Settings → Alert emails). Database triggers record prize wins and redemptions; the 5-minute `resolve-live-trivia-winners` cron records contest wins and sends the emails; the Stripe webhook and daily billing cron add payment alerts (`lib/partnerAlerts/`). No polling: the count loads with the dashboard and the list when the bell opens. The store is the menu row **Order Join Merch**.
- **Account Settings** is a list of rows that open on tap: Email and Password (each a "Change" button that opens the form), Venue Location, TVs (TV code, Game sounds; no app link, since the app goes on the Fire TV Stick) and the Alert emails switch. The Venue Display page is gone (`/owner/display` redirects there); `/owner/display/connect` is permanent because released TV apps open it.
- **Rewards:** the dashboard's Offer Rewards sheet (`?sheet=rewards`; `/owner/competitions` redirects there) hosts the shared `CreateRewardWizard` (`variant="owner"`) in place of the old raw-field Competitions template gallery — see §8 and `docs/rewards-system-plan.md`.
- **Billing (Stripe only):** `app/api/owner/billing/*` (`route`, `subscription`, `checkout`, `portal`) + the signature-verified webhook at `app/api/webhooks/stripe`, which is the source of truth for status. `billing_subscriptions` mirrors Stripe (`stripe_customer_id`, `stripe_subscription_id`, status, period, plus the additive `discount_*` mirror). `billing_method` splits card-billed (`stripe`) from admin-granted check payers (`offline`); offline rows carry no Stripe ids and are expired by `/api/cron/billing`. That daily cron now has **three** jobs (`lib/venueVisibilitySync.ts`): offline-grant expiry; `repairMissedVenueReveals`, which reveals any self-serve venue that is paying but still `hidden` because the webhook follower missed it; and `reconcileLapsedVenues`, which restores a venue we hid (billing live again), re-hides a lapsed self-serve venue, and reports (count-only) lapsed admin-activated venues. The restore + re-hide jobs are gated on `VENUE_REHIDE_ENABLED` and ship log-only. `?dryRun=1` forces report-only for both reconcilers; a reconciler fault never fails the cron. See §12 and CLAUDE.md's "Venue Visibility" section. The pre-launch **SlimCD** processor was removed entirely on 2026-08-01 (module, session/return/card/subscribe routes, and the cron charge loop); its two columns survive as dead weight and nothing reads them — `tests/billing-slimcd-removed.test.ts` is the tripwire.
- **A `billing_subscriptions` row means a partner who paid; an unfinished signup leaves nothing behind.** The webhook only ever *creates* a row (never gates *updates*) when Stripe reports the subscription as paid-for (`active`/`trialing`) — a Checkout session that completes unpaid, or an `incomplete` subscription with no existing row, writes nothing. This makes `past_due` unambiguous: it means an established subscriber's card failed, never an abandoned first attempt. See `docs/billing-code-review-fixes-plan.md` Phase 8 and its run-log write-up before touching webhook row-creation logic — it's easy to "helpfully" persist an in-progress checkout and reintroduce the ambiguity.
- **Group-game scheduling (to be owner-scoped):** `app/api/category-blitz/schedules/*` + `lib/categoryBlitzSchedules.ts` currently require **admin** auth. The Partner Dashboard needs owner-scoped create/list/delete restricted to the caller's `venue_owner_venues`.
- **TV display URL:** public venue screen at `app/venue/[venueId]/screen` + `app/api/venue-screen/state`; the partner gets the TV code in Account Settings → TVs (`components/owner/account/TvsPanel.tsx`). `?view=` (`lib/tvView.ts`) is the screen a TV app picked with its remote (menu: `components/venue-screen/useTvMenu.ts`, TV app ≥ 1.1.0 only; keyboard test `?tvtest=1` in dev); precedence per view lives only in `selectVenueScreenState` (`docs/tv-remote-control-plan.md`). The URL is built with `gameUrl()` from `lib/domainSplit.ts`, so it automatically points at `play.` once the domain split is enabled.
- **Domain split (Phase 6):** host-based routing lives at the top of the live edge gate `proxy.ts` (via `lib/domainSplit.ts`), flag-gated off behind `NEXT_PUBLIC_DOMAIN_SPLIT_ENABLED` and inert until enabled. `proxy.ts` is Next 16's renamed middleware file — never add a `middleware.ts`. Cutover steps: **`docs/phase-6-domain-split-runbook.md`**.

## 10. Design System & Brand Guidelines
- **Canonical source of truth for brand:** `design-system/hightop-challenge-design-system/project/colors_and_type.css` — defines all CSS custom properties for colors, typography, and surface tokens.
- **Code implementation:** `lib/themeTokens.ts` — maps brand tokens to Tailwind class strings per game/context. Must stay in sync with the design system.
- **Rule:** When brand guidelines change (fonts, colors, etc.), update `colors_and_type.css` first, then propagate to `lib/themeTokens.ts` and any Tailwind config. Never change individual component colors without updating these central files first.
- **Design principle: minimal and simple (2026-10-15).** Every surface shows the fewest words, colors and elements it needs. One focal point per card, one accent per surface; no decorative borders, double rules, dashed dividers or ornament; secondary details sit below the object in one muted line or behind a tap; if a word doesn't help the player act, cut it. Motion is small and earns its place (a tap bounce, a proof-of-life sparkle), never ambient decoration. Dark, electric, high-contrast, but restrained: one glow, not five. Full text: brand README "Minimal and simple".
- Typography:
  - All website text: **Nunito** (weights 400–900), including headings, UI, controls and scores (Andrew, 2026-10-24). Display/mono/story tokens and Tailwind family utilities resolve to the body family; use `tabular-nums` for changing numbers. Partner Dashboard headings use `--ht-text-dashboard-heading` (18–22 px).
  - Kalam is explicitly excluded (legacy "comic" era — never use on any player-facing surface).
  - **Self-hosted via `next/font/google`**; no runtime third-party font request. Reference `--ht-font-body` or the compatibility `--ht-font-display` token, never a literal face that drops the generated metric-matched fallback. Standalone app-download/global-error pages load `/fonts/nunito-v1.css` and the versioned Latin WOFF2/license; `/fonts/*` is immutable-cached. Existing emails/artwork/historical exports are outside the website font change. Tripwire: `tests/fonts-contract.test.ts`.

- Nunito/dashboard release and final Venue Home text flow (live, 2026-10-24): `docs/nunito-typography-update-2026-10-24.md`.
- Brand images:
  - Logos are served from `public/brand/web/*.webp` (96/192/512 px, 6.7/16.6/59.1 KB) generated by `npm run brand:images`. Those paths are **immutable-cached for a year** in `next.config.ts`, so **new artwork must ship under a new file name** — never overwrite one in place. The original 1.7 MB PNGs stay in `public/brand/` for crawler/schema and PWA-icon use only; no page references them, and there is no global logo preload. Tripwire: `tests/brand-logo-assets-contract.test.ts`.
- Color philosophy:
  - Dark is the default and every screen is dark-native. **Four screens have a light version** (Venue Home, Pick 'Em, NFL Pick 'Em, Fantasy — `docs/light-theme-plan.md`): a player's Light choice sets `data-theme="light"` on `<html>` only on those paths (`lib/theme.ts`, flag `NEXT_PUBLIC_LIGHT_THEME_ENABLED`, off by default). **Tokens only**: a colour on those screens is a CSS variable with a dark value (today's) in `:root` and a light value in `:root[data-theme="light"]` (`app/globals.css` + the canonical `colors_and_type.css`), never a per-component light class or `dark:`/`light:` variant. Light text ≥ 4.5:1 on white. Dark must stay pixel-identical: `scripts/theme-screenshots.cjs`. Tripwire: `tests/light-theme-contract.test.ts`. Players choose in the menu's **Appearance** row (Dark / Light / Match my phone; `components/navigation/AppearancePicker.tsx`, saved on the phone only, default Dark). On a light screen the browser bar (`theme-color`, `THEME_COLOR`) and the app's status bar (`lib/nativeStatusBar.ts`) turn white too; the full-screen route loader follows via `--ht-route-loader-*`. Adding a colour: `AGENTS.md` "Adding a colour to a light-capable screen". Phone pass: `docs/light-theme-device-checklist.md`.
  - Canvas: `#020617` (slate-950). Surface: `#0f172a` (slate-900). Elevated: `#1e293b` (slate-800).
  - Each game/section carries one accent color (see `GAME_THEME` in `lib/themeTokens.ts`).
  - **Exit/back actions are NEUTRAL, not warm.** The old warm red-orange exit gradient (`--ht-exit-*` / `.tp-exit-pill` / `.ht-btn-exit` / Tailwind `ht.color.exit`) was retired and deleted on 2026-09-05. Back is the dark-slate `ExitBackButton` circle (`border-white/10 bg-slate-900`, Lucide `ChevronLeft`), and it is **never tinted per game** — that neutrality is what lets the identical button sit unchanged on Bingo's felt, Category Blitz's emerald and Live Trivia's cyan. The `--ht-exit-*` tokens survive only in `design-system/**/colors_and_type.css` to keep archived HTML preview specimens rendering; nothing in `app/` or `components/` may use them.
- Game accent identities:
  - Live Trivia: cyan → sky → blue
  - Speed Trivia: sky → blue → violet
  - Sports Bingo: orange → red → pink
  - Pick'Em: blue → violet → pink
  - Fantasy: violet → blue → cyan
  - Prizes / redeem: gold (`#d89a4f`) stays the prize accent on the Rewards panel and badges. Prize *cards* on Redeem Prizes use the midnight + cyan→violet finish (`PRIZE_CARD` in `lib/themeTokens.ts`, `--ht-prize-card-*`), not gold. Plan: `docs/prize-gift-card-redesign-plan.md`.

## 11. Technical Stack
- Framework/runtime:
  - Next.js (App Router), React, TypeScript.
- Styling/UI:
  - Tailwind CSS, custom utility classes, responsive safe-area/mobile viewport handling.
  - Brand tokens: `design-system/hightop-challenge-design-system/project/colors_and_type.css` (CSS vars) + `lib/themeTokens.ts` (Tailwind class maps).
  - Fonts: `next/font/google`, self-hosted at build time (no third-party font origin at runtime).
- Motion/interaction:
  - Framer Motion (dependency present), custom transition systems for route/game entry animations.
- Backend/data:
  - Supabase (`@supabase/supabase-js`) with server/admin access patterns.
- Sports data:
  - balldontlie (NBA/WNBA/MLB stats), thesportsdb (headshots), apisports.
- Question generation:
  - Gemini API via nightly Node scripts (`scripts/generate-trivia-nightly.cjs` for Speed Trivia, `scripts/generate-live-trivia-nightly.cjs` for Live Trivia).
- Testing/tooling:
  - Vitest, ESLint, PostCSS, TypeScript compiler.

## 12. Known Constraints and Architectural Rules

- **Native passkeys, 2026-10-25:** the paid-team iOS signing switch is verified in the actual signed app
  (`2U7HMXGQM3.com.hightopchallenge.app`; development profile expires 2027-10-23). Andrew verified native passkey
  creation, native Face ID sign-in and Safari sign-in using that same passkey. Migration **20261025150000** is
  explicitly approved/applied: authentication may start with no account on the challenge (credential discovery),
  while registration requires an account or legacy profile. Existing passkey rows were preserved. Android's missing
  WebView/Credential Manager integration is built/tested; association and selected verifier are now live at `7aacf153`
  (2026-10-25), with Google's DAL API confirming the supplied Play signing certificate on both hosts. Actual
  Play-installed passkey creation/sign-in and browser interchange remain unverified. Signing-switch completion
  does not prove 7+ day session persistence. Current handoffs: `docs/native-app-store-plan_PHASE_4C_HANDOFF.md` and
  `docs/native-app-store-plan_PHASE_2B_HANDOFF.md`. Applied migrations are immutable; do not reapply or down-migrate.
- **Speed Trivia source-of-truth rule:** Speed Trivia (`question_pool='anytime_blitz'`, `answer_format='multiple_choice'`) is canonical in the Admin UI / Supabase `trivia_questions` table. Files under `data/trivia/categories/` are export artifacts for approved Speed Trivia rows.
- **Live Trivia source-of-truth rule:** Files under `data/live-trivia/categories/` are the canonical source of truth for Live Trivia question content, answers, and acceptable answers.
- **No reverse sync into Live Trivia JSON:** Supabase, local dev database state, production database state, or other remote sources must never overwrite or regenerate `data/live-trivia/categories/`.
  - **Authorized exception (Andrew, 2026-11-15, D10; built Phase 4c of `docs/speed-trivia-backlog-and-quality-plan.md`):
    append-only publishing of reviewed candidates.** Admin → Quick Review (Live) → **Publish** appends writer questions
    Andrew kept to the end of their category file through a GitHub PR it merges (`lib/liveTriviaReview.ts`,
    `lib/live-trivia-quality/publish.cjs`, `lib/liveTriviaGithub.ts`). Existing entries are never changed, reordered or
    rebuilt (checked byte-for-byte before the PR); the only file it may create is a new category's (Current Events, D11).
    Nothing else may write the JSON from the database. Entries may carry `expires_on` (D16): the importer treats an
    expired entry as absent (pruned from the database monthly by Sync Live Trivia); the JSON keeps it as history.
    A PR that isn't merged leaves its candidates `pr_open` (not `published`) until the PR check sees it merged or
    closed, and an open Publish PR blocks a new one (Phase 4c.2).
- **Pool separation rule:** Speed Trivia must stay `anytime_blitz` + `multiple_choice`; Live Trivia must stay `live_showdown` + write-in-compatible answer formats. Never mix these rows, import paths, or JSON directories.
- **No historical snapshot rewrites for trivia JSON:** Do not use `git show`, `HEAD`, or any older snapshot as the input source for trivia JSON rewrite/backfill scripts unless the user explicitly asks for a history restore.
- **Live Trivia question edits belong in local JSON first:** If the user asks to add, remove, revise, or audit Live Trivia questions or answers, the intended changes should be made in the local JSON files.
- **Speed Trivia sync direction:** Nightly Gemini generation writes directly to Supabase as `pending_review`; approved Speed Trivia rows can be exported from Admin Review into `data/trivia/categories/` through a GitHub PR.
- **Preserve on-disk trivia JSON in scripts:** Any script that updates trivia JSON must read the current local file contents first and only make incremental requested changes.
- **Naming rule — Live Trivia:** Always "Live Trivia" or "Live Trivia Showdown." Never "Live Showdown." Internal lib files use `liveShowdown*` naming but this must not surface in UI copy, comments, or documentation.
- **Naming rule — Speed Trivia:** Always "Speed Trivia." Never "Anytime Blitz" (old internal name).
- **Predictions is deprecated:** The old Predictions feature (Polymarket-backed, any-category picks) is no longer user-facing. Polymarket (`lib/polymarket.ts`) is only used as a fallback to enrich legacy pick records in `/api/picks`. Do not reactivate or expand this system. Pick'em is its functional replacement.
- **Brand centralization rule:** All color/font changes must flow through `design-system/` → `lib/themeTokens.ts` → components. Never hardcode colors in components that belong in the token system.
- Z-index hierarchy is critical:
  - Header, game surfaces, transition overlays, popup ads, and adhesion ads rely on strict stacking order; regressions here can break navigation or ad visibility.
- Transition handling is stateful:
  - Venue→game and game→venue flows use session-backed transition gates/snapshots; avoid bypassing transition helpers when adding new game entry points.
- Scroll-lock resilience is required:
  - Mobile scroll can be corrupted by modal/popup transitions; existing recovery hooks/classes must be preserved.
- Ad delivery must remain deterministic:
  - Rotation depends on client counters and server modulo selection; randomization should not replace this without a product-level decision.
- Sports logic uses American-odds ecosystem assumptions:
  - Sports modules are built around U.S. market conventions and sportsbook-like market keys/probabilities; new sports features should stay compatible.
- Home/game boundary contract:
  - `GameLandingExperience` is the canonical boundary between venue home and deep game view; keep resume checks, entry cards, and back behavior consistent across game types.
- Challenge system separation contract:
  - **Head-to-head user challenges** remain on existing endpoints/modules (`/api/challenges`, `lib/competition.ts`, `PendingChallengesPanel`).
  - **Campaign challenges (the Rewards system)** use separate modules/endpoints (`lib/challengeCampaigns.ts`, `/api/challenge-campaigns`, admin resource `challenge-campaigns`) plus the Rewards-specific layer on top (`lib/rewardDefinitions.ts`, `lib/rewards.ts`, `/api/owner/rewards`).
  - Do not merge or repurpose one model into the other without a deliberate migration plan.
- Rewards system contract:
  - Reward creation is registry-driven, not free-form — new reward types are added as one entry in `lib/rewardDefinitions.ts` (see `AGENTS.md`), never as a bespoke form.
  - Leaderboard mode is retired from Reward creation; only progress (threshold+quantity) rewards are created going forward.
  - Multi-winner quota enforcement must go through the `award_cycle_winner` RPC (atomic, advisory-locked) — never a plain count-then-insert in application code.
- Venue visibility contract (see CLAUDE.md's "Venue Visibility" section):
  - Lifecycle: a self-serve signup creates the `venues` row `hidden = true` → the Stripe webhook (`maybeRevealVenue`) unhides it on the first paid sync → the daily `/api/cron/billing` reconciler (`repairMissedVenueReveals`) repairs that if the webhook missed → when billing goes not-live, `maybeRehideVenue` (webhook) and `reconcileLapsedVenues` (cron) re-hide the venue and stamp `venues.rehidden_at`, and restore it on resubscribe. Re-hide/restore are gated on `VENUE_REHIDE_ENABLED` (server-side, no `NEXT_PUBLIC_`) and ship LOG-ONLY — flag off = they run in dry-run and write nothing; the cron's admin-lapse **report** job always runs. Every un-hide path clears `rehidden_at`.
  - `venues.hidden` is soft (join-list exclusion only, in `listVenues()`), never a hard access gate.
  - `lib/venueVisibility.ts` is the one home of `shouldRevealVenue` / `shouldRehideVenue` / `shouldRestoreVenue`, all on `classifyBillingRow()`. Never compute `current_period_end < now` in a visibility path; never delete a `billing_subscriptions` row on cancellation.
  - A visibility bug is fixed in the reconciler, never by making the webhook follower throw.
  - Admin visibility: the "Hidden venues" panel at the bottom of the admin Venues section (`HiddenVenuesPanel`, `GET /api/admin?resource=hidden-venues`) lists every hidden venue badged lapsed / admin-hidden / system-room; lapsed rows get a **Restore (unhide)** (`POST resource=venue-visibility`, `restoreLapsedVenue`) that clears `rehidden_at` but is billing-agnostic — the reconciler re-hides it next run if billing is still not live.
  - A venue at `(0,0)` (both Category Blitz global rooms) is never claimable, joinable, or revealable — `isPlaceholderVenueRow` in `lib/venueClaim.ts`.
- Navigation contract (see the "Navigation controls" subsection under §3 and `docs/navigation-unification-plan.md`):
  - Back, step-Next and Sign Out have exactly one implementation each (`ExitBackButton`, `WizardFooter`, `SignOutButton`). Never hand-roll another, and never re-implement `useExitNavigation`'s history/PWA logic at a call site.
  - Back is pinned top-left in the host shell's header, one per screen; Sign Out is the last item of an account drawer and never renders an arrow.
  - `signOut()`, `clearVenueSession()` and the three logout endpoints are called from `SignOutButton.tsx` only. The two allow-listed non-sign-out exceptions are `JoinFlow` (drops a stale Supabase session mid-login) and `VenueHubClient` (arrival watchdog).
  - The warm exit-pill styling is retired; `tests/navigation-controls-contract.test.ts` fails the build on any of the retired literals, a raw `←` in player-facing TSX, or a control rendered outside its sanctioned host.
  - "Home page" means `/info`. A home link pointed at `/` is a bug until the domain split flips (§0).
- Supabase migration security contract:
  - For any Supabase-related task (new table, schema change, policy update, grants), agents must review and follow `supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md` before writing SQL migrations.
- Loading screen, brand assets and the player/partner code split (2026-10-01, `docs/partner-dashboard-merch-button-loader-speed-plan.md`):
  - `HightopLoader` is the ONE loading screen app-wide; `components/ui/BouncingBallLoader.tsx` is deleted. Do not add a second loader, and do not rebuild the loop in framer-motion — CSS keyframes are what let it paint before a page's JavaScript runs.
  - `/brand/web/*` is immutable-cached for a year. **New logo artwork ships under a NEW FILE NAME**; overwriting one in place leaves phones on the old picture for up to a year.
  - Font families are referenced only through `--ht-font-display` / `--ht-font-body`. A literal family name still resolves in Next 16 but silently drops the metric-matched fallback face (layout-shift protection).
  - `isPlayerRuntimePath` (`lib/playerRuntimePaths.ts`) is the single gate keeping the five player runtimes off `/owner/*` and `/admin`. It **fails open to the player** — never invert that, and never hand-roll a `startsWith("/owner")` at a call site.
  - The dashboard's one-round-trip seed is single-use (cleared on first ready); the per-list owner endpoints stay live for Retry, venue switches and refetches.
  - Measurement notes: `readyMs`/LCP on the dashboard is too noisy to compare (it waits on live Supabase); use `loadMs`, request count and bytes from `scripts/measure-owner-load.cjs`. `npx next start` serves the build that existed when it started — restart after a rebuild.
