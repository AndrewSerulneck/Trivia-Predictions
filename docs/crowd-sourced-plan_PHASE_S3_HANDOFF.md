# Crowd Sourced: S3 handoff (the survey page, 2026-12-05)

## For Andrew

The survey page is built, from look A, with every moment and every line of words you approved: the 18+ tap, the
questions, the jumping crowd, "First!", the shrug on Skip, the burst every 10, the big 25 / 50 / 100, the share button and
the picture people see when the link is texted or posted (`public/brand/web/ask-link-preview-v1.png`).

- **Not live.** Nothing is pushed or deployed, and the switch (`CROWD_SURVEY_ENABLED`) isn't set anywhere. S5 turns it on.
- **Tried in Chrome and Safari's engine** on a computer, at 390, 375 and 289 px wide. **Not yet on a real phone**; that
  waits for S5.
- **Two small things I added that you didn't ask for:** a signed-in player who opens the link stays on the survey (the
  site would have sent them to their venue), and the "Get the app" banner doesn't show on it.
- **One thing you may want changed:** at 25, 50 and 100 the big number is drawn straight over the next question, as in the
  mockup. It is hard to read for its one second. A dimmed background behind it would fix that. Say if you want it.
- **Needs you:** nothing now.

## For the next agent

### 1. Next phases and scope
- **CR3** (review of S1–S4, Opus 5.5 / high), then its fixes, then **S5** (Sonnet 5.5 / medium: sharing kit, switch on,
  ship batch C).
- Out of scope for S3 and not done: admin and export (S4, its own handoff), the share message beyond the headline (S5),
  the bar QR card (S5), turning the survey on (S5).

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`. S3 is one local commit on top of `1569b340`,
  then S4's branch `feat/crowd-sourced-survey-admin` is merged on top (see the plan's status line). **Not pushed** (batch C
  ships at S5).
- No migration, data change, env var or store setting. No native shell change, so no app release.

### 3. Choices made while building (defaults Andrew can change)
- The end title counts the sitting's questions ("10 done."; "3 done." for a last short sitting). A 25/50/100 reached on
  the sitting's last question becomes the title ("25 answers.", "50 answers.").
- Skips and quietly refused answers don't count toward 25/50/100.
- Share sends the headline as the message, with `https://hightopchallenge.com/ask?r=<code>`. Where the phone can neither
  share nor copy, the link is shown to copy by hand.
- A lost connection at the 18+ tap or "10 more": the button reads "Try again". "Back soon." shows only when the server
  says off (404) or can't answer (5xx).
- Rate limit (429): "Couldn't save. Try again." Submit looks faded until there is a letter or a number to send.
- On a short screen (keyboard up) the crowd shrinks to make room, and while the error shows the last result is hidden.
- "You and 1 other so far" (singular).

### 4. Files
- `app/ask/page.tsx`: metadata, link preview, theme colour. Static. The switch and `noindex` stay in `app/ask/layout.tsx`.
- `components/ask/`: `SurveyPage.tsx` (screens), `useSurvey.ts` (the flow), `api.ts` (the three calls, timeout, one retry
  for answers), `CrowdPanel.tsx` + `scene.ts` (canvas), `BurstOverlay.tsx`, `ResultLine.tsx`.
- `lib/crowdSourced/survey/page.ts`: every word, number and the counts-to-words rule (`resultOf`).
- `lib/crowdFigure.ts`: the little person, moved out of `components/crowd-sourced/fx/draw.ts` so both draw it. A contract
  test forbids anything outside the game importing from `fx/`, even naming that path in a comment.
- `lib/themeTokens.ts` `SURVEY_THEME`; `tailwind.config.ts` `ask-*` animations.
- `scripts/render-ask-link-preview.cjs` (`npm run brand:ask-preview`). `/brand/web/` is cached forever: new artwork needs
  a new file name there and in `app/ask/page.tsx`.
- Exemptions for `/ask`: `components/ui/AppShell.tsx` (full screen), `components/auth/AuthNavigationGuard.tsx` and
  `LoginStuckStateBreaker.tsx` (no redirect), `lib/appStorePromotion.ts` (no app banner).
- Tests: `tests/components.ask.test.ts` (new), `tests/crowd-survey-contract.test.ts`,
  `tests/crowd-sourced-originality-contract.test.ts`.

### 5. Facts and traps
- **The server silently drops an answer sent within 1.5 s** of the last one or of its question being served (D102:
  `{ ok: true }`, nothing saved). The page therefore waits 1.6 s between sends (`SURVEY_PAGE.sendGapMs`). Keep that if
  `SURVEY_RULES.minAnswerMs` changes; it is derived from it.
- The page is **static**, so the switch is read at build time for the page (at run time for the API). Turning it on or off
  needs a redeploy, which a Vercel env change needs anyway.
- One person's limit is 30 answers **and skips** a minute: someone skipping quickly sees "Couldn't save. Try again."
- Visiting costs no function call; the first request is the 18+ tap. A sitting is 1 request + 10 answers.

### 6. How it was checked
- `npm run test` (657 files passed, 1 skipped), `npm run lint`, `npx tsc --noEmit`; `next build` of a copy with no env
  file.
- `npx vitest run tests/components.ask.test.ts tests/crowd-survey-contract.test.ts`.
- Browser, production build, no env file: mocked `/api/ask` in Chromium and WebKit at 390, 375 and 289 px, signed in and
  out, Reduce Motion, keyboard-sized viewport: nothing scrolls or overflows, no text under 12 px, no page errors.
- Browser against the **real routes and real SQL** (PGlite behind a stand-in for Supabase's rpc): two people, answers
  typed instantly, 20 rows saved, none quietly refused, the share code made the second person generation 1.
- JavaScript beyond the shared bundle: **11.2 KB gzipped** (target under 60).
- **Unverified:** a real iPhone and Android (keyboard, vibration, share sheet), in-app browsers (Reddit, Instagram,
  Facebook), the share sheet inside the Hightop app, and the page on Vercel.

### 7. For CR3
- The honeypot is a hidden text field named `ht-extra`; if a password manager ever filled it, that person's answers would
  be dropped silently.
- `sitting` stale or 401 mid-answer drops the typed text and loads fresh questions.
- The link preview picture's words are typed into the render script, not read from `SURVEY_COPY`.

### 8. Open questions for Andrew
- None blocking. The 25/50/100 background above is his call.

### 9. Model
- Sonnet 5.5 / high, as the plan names.
