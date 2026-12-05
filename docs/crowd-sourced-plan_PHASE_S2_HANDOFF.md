# Crowd Sourced survey: Phase S2 handoff (done, 2026-12-05)

## Update: S2 approved (2026-12-05)

**For Andrew:** S2 is finished. You chose look A (wine stage) and kept every moment and every line of words; recorded
as D106 and D107 in the plan. Nothing is live; no code, database or setting changed. Next is S3, building the real page.

**For the next agent (S3, Sonnet 5.5 / high):**
- Build **look A only** (`look="wine"` in `Main.dc.html`); B stays on the canvas for reference, never build it (D106).
- Moments, timings and words exactly as the mockup and D107. Open questions from §7 are settled: under 20 answers to
  a question show "You and N others so far"; from 20 scale to "in 100"; rare = ≤ 3 in 100; the link preview and QR card
  carry the page headline (D105). Nothing in §7 needs asking again.
- No canvas comments were left (checked 2026-12-05). The mockup was not changed in this step.
- Branch `feat/crowd-sourced` (worktree `.claude/worktrees/crowd-sourced`), local, not pushed; batch C ships at S5.
- S3 needs S1 (done) and S2 (done). First steps: read plan §13 S3, `Main.dc.html` (wine paths), then check whether
  `components/crowd-sourced/fx/draw.ts`'s figure can be imported without the game engine (§5 below).

---

The rest of this note is the original handoff, written before Andrew answered.


## For Andrew

The survey page mockups are ready to tap through on your phone:
https://claude.ai/artifact/8Pda7fSTwq6WAZidw2G9ZZ (private to you). Nothing is live; no app code, database or setting changed.

- **Two looks.** A "wine stage" (the game's look: wine background, crowd of little people, lime) and B "night slate" (the
  rest of the site's dark look, same people and lime). Open either one and press Play.
- **Type anything.** The counts are made up and come in a fixed order (common, rare, common, first…), so one sitting of
  10 shows every moment: the matching people jump in lime and the number counts up; a rare answer gets a spotlight; being
  first gets a burst and "First!"; Skip gets a shrug. After 10, little people burst across the screen, then "Send it to
  friends" / "10 more". The third board starts at 22 answers so you can see the 25 moment.
- Each answer moment lasts 0.7 s and the next question is ready straight away; tapping the crowd skips the moment.
- Also on the canvas: every screen side by side (also at the narrowest phone, 289 px), the link preview picture people
  see in iMessage/WhatsApp/Reddit, and the bar QR card (the real QR comes in S5).
- **What I need from you:** keep / change / cut for (1) look A or B, (2) each moment, (3) each line of words (list in
  §7). Comments on the canvas or a reply in chat both work.

## For the next agent

### 1. Next phase and scope
S2 is **not done** until Andrew approves the look, the moments and the words (plan §13 S2 step 5). The next agent:
records his answers as decisions (next free number after D100, check §2 first: S0/S1 sessions may have added some),
changes the mockup if he asks, and marks S2 done. Then **S3** (survey page build; Sonnet 5.5 / high; needs S1 and S2
approved). Out of scope for S2: any app code, routes, migration, the real QR code (S5), the share text (S5).

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`. S2 is one local commit on top of `d948e39d`
  (S0 step 0): the mockup source, this note and a status line in the plan. Not pushed (batch C ships at S5).
- S1 (back end) and S0 (Andrew's question review) run in other sessions on the same branch; S2 touched only
  `docs/crowd-sourced-mockups/survey/`, this file and two small inserts in `docs/crowd-sourced-plan.md` (status block
  under the 2026-12-05 status; step 6 under §13 S2).
- No data, env var, flag, migration or store setting changed.

### 3. Decisions taken in S2 (proposals until Andrew answers)
- **Two directions only** (plan says at most two): A wine stage (D20's game look), B night slate (brand README north star).
- **The result stays on screen with the next question.** The plan wants the moment short and the next box ready at once
  (S2 step 3, S3 step 2). So the previous answer's chip and match line sit under the crowd while the next question is
  already shown with an empty box. Nothing is ever shown before the person answers (D93).
- **"You" is one figure** (front row, middle) drawn white; the others who said the same are lime. Common: `same` lime
  figures plus you. Rare: same, plus a spotlight and the rest dimmed. First: only you, a burst.
- **Number wording:** "You and 31 in 100 said that" / "You and only 2 in 100 said that" / "You're the first to say that"
  / "Skipped.". **Open for S3:** how to show it while a question has fewer than 100 answers (the API returns
  `{ same, total }`). Proposal: scale to 100 once `total ≥ 20` (Phase 0 found "in 100" must mean a share, not people);
  below 20, "You and 3 others so far". Ask Andrew along with the copy.
- **Rare** = 1–3 in 100 in the mockup; **common** otherwise; the real cut-off is S3's (suggest ≤ 3).
- **Every 10:** ~1.4 s burst of 70 little people (longer than 0.7 s because it leads into the end screen, and tap skips).
  **25 / 50 / 100:** a big lime number with a ring and a smaller burst, 1.1 s, tap skips; at 50 and 100 (which fall on
  an end screen) the end title becomes "50 answers." instead of "10 done.".
- Error: red-ish line `#FCA5A5` "Couldn't save. Try again.", the button becomes "Try again", typed answer kept.
- Reduce Motion: no jumps or bursts; fades and the final number only.

### 4. Files
- `docs/crowd-sourced-mockups/survey/project/canvas.json`: the canvas index (boards, notes).
- `Main.dc.html`: the whole page as one component. Props: `look` (`wine` | `slate`), `screen` (`play`, `welcome`,
  `question`, `common`, `rare`, `first`, `skip`, `ten`, `m25`, `end50`, `done`, `off`, `error`), `startAt`, `loop`, `w`,
  `h`. Canvas drawing: `drawCrowd` (100 figures, 4 rows of 25, figure shape copied from Phase 0 `Crowd.dc.html`),
  `litSet` (who lights and when), `drawFx` (the 10 and milestone bursts), `person` (the figure). Timings: moment 700 ms,
  count-up 450 ms, figure jump 320 ms with a ≤ 260 ms stagger, burst 650 ms.
- `SlatePlay`, `Milestones`, `AnswerMoments`, `OtherScreens`, `Narrow289`: import `Main` with props.
- `LinkPreview.dc.html` (1200×630) and `QrCard.dc.html` (480×672, 5×7 in at 96 dpi): static, own drawing.
- Sample questions are real tranche-1 rows from the sheet; sample answers and counts are invented: never copy them into
  data.

### 5. Facts and traps
- The Design canvas type wants a sticky note `fill` from gray|red|orange|green|teal|blue|purple|pink (not yellow).
- The canvas instructions forbid the agent from rendering or screenshotting the canvas unless asked, so **I have not
  seen it rendered.** If a board is blank or broken when Andrew opens it, that is the first fix.
- Retriggering a CSS animation: the mockup alternates between two identical keyframes (`htPopA`/`htPopB`) per answer.
  S3 can do the same with Tailwind (two keyframe names) or a React `key`.
- Phase 8's engine (`components/crowd-sourced/fx/`) draws the same figures; S3 should check whether `draw.ts`'s figure
  can be imported without the game's engine before copying `person` again (plan S3 step 2).

### 6. Build / run / test
Nothing to build. To change the canvas, edit `docs/crowd-sourced-mockups/survey/project/*` and publish each changed file
to the artifact URL above with the Artifact tool (`root` = the folder holding `project/`). No tests apply. Text sizes:
nothing under 12 px (smallest is 13 px for "3 of 10" and "Privacy"); Nunito only.

### 7. Open questions for Andrew
1. Look A (wine stage) or B (night slate)?
2. Each moment: keep / change / cut (common, rare, first, skip, every 10, 25/50/100).
3. Words (welcome headline and sub-line decided, D105: "Type the first thing that pops into your head!" / "Help build our next
   game by answering survey questions."; the rest still open): "I'm 18 or
   older" · "You and 31 in 100 said that" · "You and only 2 in 100 said that" · "First!" / "You're the first to say
   that" · "Skipped." · "10 done." · "Send it to 3 friends. See if they agree." · "Send it to friends" · "10 more" ·
   "You've answered them all." · "Back soon." · "Couldn't save. Try again."
4. While a question has fewer than 20 answers: "You and 3 others so far" (proposal), or something else?
5. Link preview and QR card: headline the same as the page, or something else?

### 8. Recommended first steps for the next agent
Read Andrew's comments on the canvas (ArtifactComments `read`) and his chat reply; record each answer as a D-number in
plan §2; change the mockup only where he asked; mark S2 done in §3's table and the status line. Model for that
follow-up: Opus 5.5 / medium (S2's row). Then S3 once S1 is done.
