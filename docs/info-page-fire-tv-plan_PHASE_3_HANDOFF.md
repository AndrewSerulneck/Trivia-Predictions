# /info Fire TV plan — Phase 3 handoff (consistency pass)

**For Andrew:** Phase 3 is done and committed locally on `feat/info-fire-tv`. Nothing is pushed or live. Every line on `/info`
that said guests need "no hardware" or implied phones-only now matches the Fire TV story, using your approved draft copy
word for word, except the How It Works step 3 body, which I trimmed to fit (see §4). "On TV" is now the first item in the menus
and footer. One change you didn't ask for: the top menu bar now shows the full link row from 1280 px up (it was 768 px); on
tablets and smaller laptops it uses the phone-style menu, because the longer row no longer fit on one line. Nothing needs you.

## For the next agent (Phase 4 — Haiku 5.5 / low)

### 1. Goal and scope
Metadata and structured data in `app/info/layout.tsx` only, per plan §Phase 4 (title, description, OG/Twitter text, JSON-LD
`featureList`, second `SoftwareApplication` JSON-LD with `url: FIRE_TV_APPSTORE_URL`, JSON.parse assertion in
`tests/info-fire-tv-contract.test.ts`). The app's price is not confirmed free: **omit `offers`** (Andrew kept the default of
saying nothing about price). Out of scope: page copy, shipping (Phase 5).

### 2. Starting state
Worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/info-fire-tv`, branch `feat/info-fire-tv`
(cut from `origin/main` 789fbe07). Three local commits, **unpushed**: Phase 1, Phase 2, Phase 3 (this file's commit). No
database, env, deploy or store changes. `node_modules` here is a real install.

### 3. Decisions
- Header breakpoint moved `md` → `xl` (Phase 2 handoff §5 said to fix the wrapping nav). At 768/1024/1180/1279 px the header
  shows logo + "Menu" button + hamburger, no wrap, no overflow; at 1280/1440 px the link row is one line (20 px high).
  Tested 768, 1024, 1180, 1279, 1280, 1440. The test pins `hidden xl:flex`.
- Everything else per plan D1–D6; copy per the plan's "Phase 3 replacements".

### 4. Files changed (`app/info/page.tsx`, `tests/info-fire-tv-contract.test.ts`)
- `FEATURES`: "No hardware required" → `📺 Just a Fire TV Stick` / "Your TVs run the show. Guests use their own phones."
- `HOW_IT_WORKS`: `1 Plug in Fire TV` · `2 Guests scan the QR` · `3 They compete on their phones` · `4 Prizes bring them back`.
  Step 3's body was trimmed to "Real-time leaderboards show who's winning, among the people actually in your bar."; step 4 body unchanged.
- `SEMANTIC_QA` "How does it work?" → the approved answer (it also fixes the old typo "desginate" by removing the sentence).
- Pricing bullet → "Runs on your TVs with Amazon Fire TV — guests play on their phones".
- Desktop nav, phone menu: `On TV` → `#tv` first. Footer Platform: `["On TV", "#tv"]` first.
- Test: the `it.todo` is now 3 real assertions (no "No hardware required"; approved copy present; On TV first in the three places).
  Written first, seen failing (3 failed), then passing.

### 5. Other "phones only" lines read top to bottom (none changed)
- Game showcase text (`page.tsx` ~line 64, "from their own phone") and the "Turn your phone for the full board" heading
  (~142): about how guests play; still true.
- `SEMANTIC_QA` "Is it complicated?": "schedule … all from your phone" is the partner's phone; still true.
- Hero sub line and eyebrow (Phase 2) already say TVs + phones.
- Prop Bingo's "the game on your TVs" refers to sports broadcasts; left as is (plan).
- The `AppStoreDownloadSection` is the player app; unrelated.

### 6. Build, run, test
`npm run lint` and `npx tsc --noEmit` clean. `npm run test` — see the result recorded in the commit message / below.
Browser check: `npx next dev -p 3107` in the worktree, stop only your own PID (`lsof -tiTCP:3107`). Wait ~2 s after load before
using id locators (dev-only duplicate ids). Not verified: production build, real iPhone Safari, page weight (Phase 5).

### 7. Open questions for Andrew
None.

### 8. First steps for Phase 4
Read `app/info/layout.tsx`; write the JSON.parse + wording assertions first; keep the title ≤ 60 chars; use
`FIRE_TV_APPSTORE_URL`/`FIRE_TV_APP_NAME` from `lib/tvApp.ts`; "Amazon Fire TV", never "Firestick". Commit locally, no push.
