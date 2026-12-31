# Instagram and Facebook: victory selfies, better bar posts, automatic posting, sign-up from Instagram

**Status (2026-12-26):** Part A is done and **the website is live** (**1** to **A-Ship**; PR #127, `6c54a3f6`). iOS 2.0.3 (5) was still waiting
for Apple's review: Andrew chose not to wait for it. Left for part A: his phone check (`native-app-device-checklist.md` §R, 91–101), and
confirming 2.0.3 is approved. See the [A-Ship handoff](instagram-growth-plan_PHASE_A-Ship_HANDOFF.md). Andrew picked the looks: **keep
everything** (I24–I28; [mockups](https://claude.ai/artifact/9QpFCLwY6y1i5TkYk4vrqz), private).
**Part B** (shipped, see B-Ship below): **B1** built 2026-12-26 on `feat/partner-posts-v2` (committed, not pushed; its migration `20261226144208` is in production), start
from [its handoff](instagram-growth-plan_PHASE_B1_HANDOFF.md). **B1b** built the same day (ready-made photos, now 18, in
storage), start from [its handoff](instagram-growth-plan_PHASE_B1b_HANDOFF.md). **B2** built the same day (new design engine; Live Trivia and "What's on"
in all three styles; committed, not pushed), start from [its handoff](instagram-growth-plan_PHASE_B2_HANDOFF.md).
Andrew OK'd the [B2 pictures](https://claude.ai/artifact/9kK6LP4qUMikL9SKivJLQc) (private) the same day, except the concert photos, which were replaced (I30).
**B3** built the same day (all 11 games, every prize, and the tests that prove it; committed, not pushed), start from
[its handoff](instagram-growth-plan_PHASE_B3_HANDOFF.md).
**B4** built the same day (the new Share to social screen, calmer Reels, captions; the old designs are deleted; committed, not pushed),
start from [its handoff](instagram-growth-plan_PHASE_B4_HANDOFF.md).
**B-CR** (code review of part B) done the same day: 9 findings, none of them a security, points or data problem (§6c). They are planned as
B-CR.1 and B-CR.2 ([its handoff](instagram-growth-plan_PHASE_B-CR_HANDOFF.md)).
**B-CR.1** done 2026-12-27 (F11–F14; committed, not pushed), start from [its handoff](instagram-growth-plan_PHASE_B-CR.1_HANDOFF.md).
**B-CR.2** done 2026-12-27 (F15–F19; committed, not pushed), start from [its handoff](instagram-growth-plan_PHASE_B-CR.2_HANDOFF.md).
**B-Ship** (2026-12-27): part B pushed as one PR and merged to `main`, see [its handoff](instagram-growth-plan_PHASE_B-Ship_HANDOFF.md).
**Part C** is on `feat/social-autopost` (local, not pushed; one PR at C-Ship). **C1** done 2026-12-27: the server draws the same pictures as the browser, in
about 0.15 s each. Start from [its handoff](instagram-growth-plan_PHASE_C1_HANDOFF.md).
**C2** built 2026-12-27: Connect and Post now are back for our own two venues, on a private test site only. **Its live test waits on Andrew**
(steps in [its handoff](instagram-growth-plan_PHASE_C2_HANDOFF.md) §7).
**M2** (Meta App Review): Meta app ready, submission written; waits on that test and the recording (`instagram-growth-plan_PHASE_M2_HANDOFF.md`). Its demo bar is merged into
`feat/social-autopost` (`ec405694`). The test site runs `7ff4897e`: C1–C4, the demo bar and L1.
**C3** (automatic posting engine) built 2026-12-27: committed, not pushed, and **switched off**. Its migration `20261227211514` is in
production. Start from [its handoff](instagram-growth-plan_PHASE_C3_HANDOFF.md).
**Alcohol prizes are back in the plan** (Andrew, 2026-12-27; I31): a partner can't offer or advertise one where the law doesn't allow it, and is told why.
**C4** (the "We'll advertise your games" screen) built 2026-12-27, ahead of L1 at Andrew's request: committed, not pushed. Start from
[its handoff](instagram-growth-plan_PHASE_C4_HANDOFF.md).
**L1** (alcohol rules) built 2026-12-27: committed, not pushed. Start from [its handoff](instagram-growth-plan_PHASE_L1_HANDOFF.md).
**C-CR** (code review of part C and L1) done 2026-12-27: 6 findings, none of them a security, points or data problem (§6d). They are planned as
C-CR.1 and C-CR.2 ([its handoff](instagram-growth-plan_PHASE_C-CR_HANDOFF.md)). **C-CR.1** done 2026-12-27 (F20–F23;
committed, not pushed). **C-CR.2** done 2026-12-27 (F24, F25; committed, not pushed), start from
[its handoff](instagram-growth-plan_PHASE_C-CR.2_HANDOFF.md).
**C-Ship** started 2026-12-27: part C's code is live (PR #134, `c9bf4395`) **with posting switched off**, and so are the alcohol rules. Start from
[its handoff](instagram-growth-plan_PHASE_C-Ship_HANDOFF.md). C2's separate live test is dropped (I37). **Next: C-Ship stage 1**, once
Andrew has full control of Hightop's Facebook Page (checked 2026-12-27: not yet).
**L2** (alcohol rules for the other states and DC) done 2026-12-27, ahead of C-Ship at Andrew's request: 28 states ban an alcohol prize, 22 and DC are unsettled, none
allows it. **L2.1** the same day, on Andrew's decisions (I34, I35, I36): an unsettled state now **allows** a drink prize, and seven of the 28 bans cover drinks only, so
a sealed bottle is allowed there. Both ship in the second part C PR. Start from [their handoff](instagram-growth-plan_PHASE_L2_HANDOFF.md).
**D1** (sign-up inside Instagram's browser) built 2026-12-27 on `feat/instagram-signup`: committed, not pushed. **Its phone test waits on Andrew** (steps in
[its handoff](instagram-growth-plan_PHASE_D1_HANDOFF.md) §8). Its migration `20261228040000` is in production.
**D2** (the Instagram texts) written 2026-12-27: [texts to paste](instagram-growth-plan_D2_TEXTS.md). **Andrew sets them up**; see [its handoff](instagram-growth-plan_PHASE_D2_HANDOFF.md).
**D3** (the screens after paying) built 2026-12-27 on `feat/instagram-signup`: committed, not pushed, start from [its handoff](instagram-growth-plan_PHASE_D3_HANDOFF.md).
**D-CR** (code review of part D) done 2026-12-27: 10 findings, none of them a security, points or data problem (§6e). They are planned as D-CR.1 and D-CR.2
([its handoff](instagram-growth-plan_PHASE_D-CR_HANDOFF.md)).
**D-CR.1** (late location, carried link) done 2026-12-27 on `feat/instagram-signup`: committed, not pushed
([its handoff](instagram-growth-plan_PHASE_D-CR.1_HANDOFF.md)).
**D-CR.2** (screens after paying, "Open in browser", one text) done 2026-12-27.
**D-Ship** (2026-12-27): D1–D3 and D-CR ship together, one PR (the "not pushed" notes above are from before it). **Left: Andrew's phone test**
(D1 handoff §8, 10–12) and pasting the D2 texts. Start from [the D-Ship handoff](instagram-growth-plan_PHASE_D-Ship_HANDOFF.md).
Handoffs: [Phase 1](instagram-growth-plan_PHASE_1_HANDOFF.md), [A1](instagram-growth-plan_PHASE_A1_HANDOFF.md),
[2](instagram-growth-plan_PHASE_2_HANDOFF.md), [A2](instagram-growth-plan_PHASE_A2_HANDOFF.md),
[A3](instagram-growth-plan_PHASE_A3_HANDOFF.md), [A-CR](instagram-growth-plan_PHASE_A-CR_HANDOFF.md),
[A-CR.3](instagram-growth-plan_PHASE_A-CR.3_HANDOFF.md),
[A-CR.1](instagram-growth-plan_PHASE_A-CR.1_HANDOFF.md), [A-CR.2](instagram-growth-plan_PHASE_A-CR.2_HANDOFF.md).

**Funny selfie filters for Live Trivia** (planned 2026-12-29) extend part A in their own plan: [funny-selfie-filters-plan.md](funny-selfie-filters-plan.md).

Each phase ends with `docs/instagram-growth-plan_PHASE_<ID>_HANDOFF.md` and an update to this status line.
**This repo is public:** no partner names, customer counts or revenue in this plan or its handoffs.

## 1. Summary for Andrew

Four parts, in this order, plus **L**, which ships with C:

- **L. Prizes follow each state's alcohol rules.** We look up the bar's state from its address. Where alcohol can't be a prize, a
  partner who tries to offer or advertise one is stopped and told why. Where the law isn't settled, it is allowed for now. Gift cards say
  "Not valid for alcohol" where the state requires it.
- **A. Victory selfie.** A winner taps one button and the camera opens with a Hightop filter already on. The picture says
  what they won and names the bar. Ready-made designs stay for anyone who doesn't want a photo.
- **B. Better posts for bars.** New designs where the bar and the game are the stars, using the bar's own logo and photos.
  Every bar gets all three styles. A bar with no photos can use our ready-made ones. Hightop becomes one small line: "Powered by Hightop Challenge". Every game and every prize is covered.
- **C. "Connect Instagram once, and we'll advertise your games."** The bar connects one time and picks which games,
  how often, when and where. We make and post a fresh picture before each game, with the right date and the current prize.
- **D. Sign up from Instagram.** A bar comments or messages, gets a link, signs up and pays inside Instagram, then connects
  Instagram as the last step.

**What can't be done, whoever builds it**
- An app can't tag the bar in a player's Story for them. We copy the bar's @name so they can paste it.
- Automatic Stories can't have link, poll or location stickers.
- Payment and the map step stay on our web pages, opened inside Instagram.
- We can't publish a filter inside Instagram's own camera (Meta closed that program in January 2025). Ours is in our app.

**Cost:** selfies and hand-made posts cost nothing to run, because the phone does the work. Automatic posting is small at
100 bars (§8). Meta charges nothing to post.

**What needs you:** a look for Meta's free message tool (M1), Meta's app approval (M2), and trying each part on your phone.

## 2. Phases, model and effort

| Phase | What | Who | Model / effort | Why this level |
|---|---|---|---|---|
| **M1** | Look for Meta's free comment-to-DM tool (Meta has already verified the business) | Andrew | none | Only the owner can see it |
| **M3** (blocks nothing) | Ask New Jersey's ABC, or a lawyer, the questions in M3 | Andrew, agent drafts | none | We can read a rule; we can't give a legal opinion |
| **L1** (done) | Alcohol rules table (NJ and NY first, then PA, MO). Offering or advertising a drink prize is refused, with the reason. Ships with C | Agent | Opus 5.6 / high | Changes what a won prize is good for, in a shared prize engine |
| **L2** (done 2026-12-27) | The other states and DC | Agent | Opus 5.6 / high | Legal text is easy to misread; a wrong "allowed" puts a bar's license at risk |
| **L2.1** (done 2026-12-27) | Unsettled states allow alcohol prizes; a sealed bottle is allowed where only drinks are banned (I34, I35) | Agent | Opus 5.6 / high | Decides what a bar may offer, in a shared prize engine |
| **1** (done) | Mockups: 3 selfie filters and 3 post styles | Agent | Opus 5.6 / high | Looking professional is the point of the project, and every later phase copies it |
| **2** (done) | Choose the looks: all of them stay | Andrew | none | His call |
| **A1** (done) | App camera message fixed; sharing counts checked | Agent | Opus 5.6 / high | App release and store review |
| **A2** | Selfie filters: the drawing engine (**done** 2026-12-25) | Agent | Opus 5.6 / high | Shared renderer used by every game, prize and animated Story |
| **A3** | Selfie first: the new share flow (**done** 2026-12-26) | Agent | Opus 5.6 / high | Camera, permissions and sharing across web, iPhone and Android |
| **A-CR** (done) | Code review of A; fixes become A-CR.1… (**done** 2026-12-26, §6b) | Agent | Opus 5.6 / high | One review for the batch |
| **A-CR.1** (done) | Camera and live preview: 4 fixes (**done** 2026-12-26) | Agent | Opus 5.6 / medium | Small and specified, but they are timing bugs in the share sheet every game uses |
| **A-CR.2** (done) | The share sheet stays open when the game moves on; Live Trivia's broken icon (**done** 2026-12-26) | Agent | Opus 5.6 / medium | Touches two live game screens; the fix is specified |
| **A-CR.3** (done) | One bad event can't block the usage counts | Agent | Sonnet 5.6 / medium | Two files and their test; no migration |
| **A-Ship** (done) | iPhone release, push, PR, CI, merge, live check (**website live** 2026-12-26; Apple's review still open) | Agent | Opus 5.6 / medium | Includes a store release |
| **B1** (built) | Bar's logo, photos and color (**built** 2026-12-26) | Agent | Opus 5.6 / high | Migration, uploads, access rules |
| **B1b** (built) | Ready-made photos for bars that have none (**built** 2026-12-26) | Agent | Sonnet 5.6 / medium | Clear brief, no new engine; the care is in licences and picking good photos |
| **B2** (built) | New design engine, in all 3 styles, with Live Trivia and "What's on" (**built** 2026-12-26; pictures OK'd) | Agent | Opus 5.6 / high | Shared renderer for posts, Stories and Reels |
| **B3** (built) | All other games, every prize, and the test that proves it (**built** 2026-12-26) | Agent | Opus 5.6 / medium | Design judgment, on an engine that already works |
| **B4** (built) | Reels in the new look; simpler Share to social screen (**built** 2026-12-26) | Agent | Sonnet 5.6 / high | Specified UI and motion, but video on phones is fiddly |
| **B-CR** (done) | Code review of B; fixes become B-CR.1… (**done** 2026-12-26, §6c) | Agent | Opus 5.6 / high | One review for the batch |
| **B-CR.1** (done) | The bar's own logo and photos always make it onto the picture: 4 fixes (**done** 2026-12-27) | Agent | Opus 5.6 / medium | Small and specified, but in the drawing code every post, Reel and later the server share |
| **B-CR.2** (done) | Five small fixes: a spinner that never stops, hashtags, long names, clean-up (**done** 2026-12-27) | Agent | Sonnet 5.6 / medium | Specified, one or two lines each |
| **B-Ship** | Ship B | Agent | Sonnet 5.6 / medium | As above |
| **C1** (done) | Draw the same pictures on the server (**done** 2026-12-27) | Agent | Opus 5.6 / high | New dependency; must match the browser's picture |
| **C2** (built; live test waits on Andrew) | Bring back Connect and Post now, for our own accounts | Agent | Opus 5.6 / high | Logins, tokens and posting to real accounts |
| **M2** | Meta App Review: record the demo and submit | Andrew, agent helps | Sonnet 5.6 / medium | Checklists and scripts; Andrew must press submit |
| **C3** (done) | Automatic posting engine (**done** 2026-12-27; off) | Agent | Opus 5.6 / xhigh (Andrew ran it at high) | Migration and a scheduled job on bars' real accounts. A mistake posts twice or posts the wrong prize |
| **C4** (done) | "We'll advertise your games" screen (**done** 2026-12-27; our own venues only) | Agent | Sonnet 5.6 / high | Specified UI, with many states |
| **C-CR** (done) | Code review of C and L1; fixes become C-CR.1… (**done** 2026-12-27, §6d) | Agent | Opus 5.6 / high | One review for the batch |
| **C-CR.1** (done 2026-12-27) | Automatic posts: Skip and unticking an account always hold, the screen tells the truth, the retry waits an hour (F20–F23) | Agent | Opus 5.6 / medium | Small and specified, but in the code that posts to bars' real accounts |
| **C-CR.2** (done 2026-12-27) | "Not valid for alcohol" is no longer read as offering alcohol (F24, F25) | Agent | Sonnet 5.6 / medium | One word list and its tests, all specified |
| **C-Ship** (stage 0 done 2026-12-27: code live, posting off) | Ship C, our own bar first, then everyone | Agent | Opus 5.6 / medium | Staged switch-on of something that acts by itself |
| **D1** (built 2026-12-27; phone test waits on Andrew) | Sign-up works inside Instagram's browser | Agent + Andrew's phone | Opus 5.6 / high | Sign-up, login and payment |
| **D2** (texts written 2026-12-27; setup waits on Andrew) | Comment or DM sends the sign-up link | Andrew, agent writes the text | Sonnet 5.6 / low | Meta's own tool, no code |
| **D3** (built 2026-12-27) | After paying: pick a night, add a logo, connect Instagram | Agent | Sonnet 5.6 / high | Joins screens that already exist |
| **D-CR** (done) | Code review of D; fixes become D-CR.1… (**done** 2026-12-27, §6e) | Agent | Opus 5.6 / high | One review for the batch |
| **D-CR.1** (done) | Sign-up: a late location can't move the pin; a carried-over link always works (F26, F27, F32, F35; **done** 2026-12-27) | Agent | Opus 5.6 / medium | Small and specified, but it sets where players can play, in a map editor admin and Venue Location share |
| **D-CR.2** (done) | After paying: the setup line, screens and links tell the truth and keep to the right venue; one text fix (F28–F31, F33, F34; **done** 2026-12-27) | Agent | Sonnet 5.6 / medium | Specified UI, a few lines each |
| **D-Ship** (done) | Ship D (**done** 2026-12-27) | Agent | Sonnet 5.6 / medium | As above |
| **D4** | Our own DM bot (**only if D2 isn't enough**) | Agent | Opus 5.6 / high | Public webhook and message sending |
| **E1** | Compare results and cost, 4 weeks after C-Ship | Agent | Haiku 5.5 / low | Read numbers and report |

**Batches:** A, B, C and D are one branch, one PR and one deploy each: `feat/victory-selfie`, `feat/partner-posts-v2`,
`feat/social-autopost`, `feat/instagram-signup`. Phases commit locally with `npm run test`, `npm run lint` and
`npx tsc --noEmit` green.

**Order:** B-Ship. M1 now. **L1, C4 (built first), C-CR (done), C-CR.1 (done), C-CR.2 (done), C-Ship.** L2 and L2.1 are done; an unsettled state is allowed for now (I34). C needs B, and opens to other bars only after M2. D1 and D2 can move
earlier if Andrew wants sign-ups sooner, but D's promise ("we advertise for you") is only true once C is live. Squares
designs (B3, built) should be live by late January 2027 for the February game.

## 3. Decisions

| # | Decision | Source |
|---|---|---|
| I1 | A selfie with a Hightop filter is the **main** way a player shares a win, and it advertises the bar. Replaces "ready-made designs first" (`native-app-store-plan.md`, Phase 9). | Andrew, 2026-12-25 |
| I2 | Bar posts mainly advertise **the business and the games**. "Powered by Hightop Challenge" is present but small and tasteful. | Andrew, 2026-12-25 |
| I3 | Designs cover **every game and prize combination** and look like a professional designer made them. | Andrew, 2026-12-25 |
| I4 | "Connect to Instagram once, and we'll advertise your [game] every day/week/month." Takes Phase 7 of `partner-social-promo-plan.md` off hold; C3 and C4 here replace it. | Andrew, 2026-12-25 |
| I5 | The camera is still **never required**. No, denied or no camera: choose a photo, or use a design. | Planner: a "no" to the camera must not stop a share |
| I6 | Selfies **never leave the phone** except where the player shares them. No upload, no gallery, no copy to the bar. | Planner: privacy, and no storage cost |
| I7 | A partner's "On shared pictures" choices still win on player pictures (name, address, @name). | Existing rule, `applyShareVenue` |
| I8 | Automatic posts are **pictures** (post + Story). Reels stay a tap by the partner. | Planner: our servers can draw a picture cheaply; video there would be a real recurring cost |
| I9 | Automatic pictures are drawn **when they post**, never saved weeks ahead. | Planner: a saved picture would advertise an old prize or time |
| I10 | At most **one automatic feed post per bar per day**. A bar with several games gets one "What's on" post. | Planner: reflects well on the bar, avoids looking like spam |
| I11 | Try Meta's own free comment-to-DM tool before building a bot. | Planner: same result for the first customers, no code or approval |
| I12 | Bar posts are built around the **bar's own photos and logo**; ready-made photos or color when it has none (was Q1; see I25, I26). | Andrew, 2026-12-25 |
| I13 | **Claude makes the Phase 1 mockups first.** If none looks professional enough, Andrew hires a designer for 3 master layouts before B2 (was Q2). | Andrew, 2026-12-25 |
| I14 | Social posts **keep the real event names**: Super Bowl, March Madness, NFL (was Q3). He was told they are trademarks the leagues object to in bar advertising. Don't re-ask. Never add league or team logos, or words like "official". | Andrew, 2026-12-25; the last sentence is the planner's |
| I15 | Bars **don't approve** each automatic post. They see the next few and can skip or pause (was Q4). | Andrew, 2026-12-25 |
| I16 | **The bar chooses** its own automatic posting: which games, how often, day before or game day, post or Story, Instagram or Facebook (was Q5). We fill in a sensible start: a post the day before each weekly game and a Story on game day. | Andrew, 2026-12-25; the starting choices are the planner's |
| I17 | A bar **can't remove** "Powered by Hightop Challenge" (was Q6). | Andrew, 2026-12-25 |
| I18 | Automatic posting is **included at the current price** "for now" (was Q7). | Andrew, 2026-12-25 |
| I19 | Alcohol prizes follow **the law where the bar is, by its address** (was Q8). See L1, L2 and §6a. Parked 2026-12-25, back in the plan 2026-12-27 (I31). | Andrew, 2026-12-25 |
| I20 | ~~A state we haven't confirmed counts as "not confirmed", never as "allowed": an alcohol prize there is **never posted automatically**.~~ Replaced by I34. | Planner: the bar's license is at risk, not ours |
| I21 | Broken connection: one email, and a "Reconnect" line on the posting screen. Not in the Alerts bell (was Q9). | Andrew, 2026-12-25 |
| I22 | Meta **has verified** the business (was Q10). App Review (M2) is still needed for bars' accounts. | Andrew, 2026-12-25 |
| I23 | ~~Skip L1, L2 and M3 for now.~~ Replaced by I31. | Andrew, 2026-12-25 |
| I24 | **Keep all three selfie filters**; the camera opens on **House Lights** and players swipe to the others. | Andrew, 2026-12-25 ("I trust your judgement") |
| I25 | **Keep all three bar post styles** (Full Photo, Bold Color, House Card), **for every bar**, whether or not it gave us a logo or photo. | Andrew, 2026-12-25 |
| I26 | A bar with no photo still gets the photo styles, using **our ready-made photos**; with no logo, its **name set in type** takes the logo's place. Its own logo and photos replace ours as soon as it adds them. | Andrew wants the look available "no matter what"; ready-made photos are the planner's way to do it |
| I27 | Tell bars that **adding a logo or photos makes their posts better**, where they make posts. Never block a post for it. | Andrew, 2026-12-25 |
| I28 | The new free fonts are **OK inside pictures only**. The website stays Nunito. | Andrew, 2026-12-25 |
| I29 | Style shown first: Full Photo if the bar has its own photo, Bold Color if not. Automatic posts rotate the three styles unless the bar picks one. | First sentence: Andrew accepted it 2026-12-25. Rotation: planner, so weekly posts don't repeat |
| I30 | Ready-made photos show **places like our customers': bars, restaurants, hotels and social clubs** (or the sport, for a sports game). Never a concert, stage or festival. | Andrew, 2026-12-26, on seeing a concert behind Live Trivia |
| I31 | A partner **can't offer an alcohol prize, or advertise one** (by hand or automatically), where local law doesn't allow it. The system refuses **and says why**. | Andrew, 2026-12-27 |
| I32 | ~~Where we **haven't confirmed** the law, a drink prize is refused too, with different words.~~ Replaced by I34. Still true: we never tell a partner something is illegal when we don't know. | Planner, following I31; Andrew told 2026-12-27 and can change it |
| I33 | "Not valid for alcohol" shows on gift card prizes **already running or won** too, where the state requires it. | Andrew, 2026-12-27 |
| I34 | Where the law **isn't settled**, an alcohol prize is **allowed for now**: offered, advertised and posted automatically. Exception: AR and SC, whose law does ban the advertising. | Andrew, 2026-12-27 ("we're going to allow it for now"). The exception is the planner's, following I31 |
| I35 | Where the ban covers **drinks but not a sealed bottle**, a sealed bottle is allowed: CT, IL, MA, NH, NM, NC, RI. The prize says "Sealed bottle, to go" there. | Andrew, 2026-12-27; the words are the planner's |
| I36 | Alabama gift card prizes **stay on**, with "Not valid for alcohol". | Andrew, 2026-12-27 |
| I37 | **No separate C2 live test.** His first real use, on the live site and his own venues only, is the test; he reports problems. | Andrew, 2026-12-27 |

## 4. Questions for Andrew

1. ~~Should automatic posts mention alcohol prizes?~~ Answered 2026-12-27: only where the law allows it (I31).
2. ~~Should "Not valid for alcohol" also show on prizes already running or won?~~ Answered 2026-12-27: yes (I33).

---

# For agents

Read first: `CLAUDE.md`, `SYSTEM_CONTEXT.md`, §9 of `docs/partner-social-promo-plan.md` (its standing rules), and the
"Standing rules" sections of `docs/share-win-celebration-plan.md`, `docs/game-themes-plan.md`,
`docs/rewards-system-plan.md`, `docs/navigation-unification-plan.md`, plus `docs/partner-self-serve-signup-plan.md` for D.

**Setup:** the main folder may be on another branch and behind `main`. Work in a worktree from `origin/main`. This file was
written uncommitted in the main folder; copy it in and commit it with the first phase.

## 5. Where things are (checked 2026-12-25, `origin/main` `a8989756`)

| Thing | Where |
|---|---|
| Player share sheet (camera, designs, effects) | `components/social-share/StoryCaptureModal.tsx` (the shell; A3 split out `SelfieCamera`, `SelfieReview`, `ShareDesignsView` and the `use*` hooks beside it); opened by `StoryShareLauncher.tsx` / `ShareWinButton.tsx` |
| Player designs, including `selfie` and `venuePanel` | `lib/socialShare/shareDesigns.ts` |
| The one canvas renderer (player and partner) | `lib/socialShare/storyCanvas.ts` |
| Player game registry | `lib/socialShare/shareGames.ts`. **No Snatchphrase or Speed Trivia entry.** Only Live Trivia and Category Blitz have selfie frames (PNG, Story size only) |
| Bar's name, address, @name on player pictures | `lib/socialShare/shareVenue.ts` `applyShareVenue`; `lib/venueShareDetails.ts` |
| Partner games | `lib/promo/promoTemplates.ts`: one list of all 11 games (B4). The old designs (`promoEndCard.ts`, `themes/*`) are deleted |
| Share to social sheet | `components/owner/social/ShareToSocialSheet.tsx` and the `Share*` / `useShare*` files beside it |
| Connect, tokens, posting (C2: our own venues only) | `lib/social/*`, `app/api/owner/social/**`, `SocialPostNowPanel.tsx`; switch and list of venues in `lib/social/flags.ts` |
| Tables `social_connections`, `social_posts`; private bucket `social-media` | migration `20261104193338_social_publishing.sql` (applied) |
| Ready-made photos (B1b) | `lib/promo/readyPhotos.ts` (the list, `readyPhotosFor`, `readyPhotoUrl`), `scripts/sync-ready-photos.cjs`; `venue-brand/_ready/` |
| Bar's logo, photos, color (B1) | `lib/venueBrand.ts` (rules, words, `brandInk`), `lib/venueBrandStore.ts` (the only reader and writer), `lib/venueBrandClient.ts` + `lib/venueBrandImage.ts` (browser), `components/owner/brand/*`; table and public bucket `venue_brand` / `venue-brand` |
| New bar post designs (B2) | `lib/promo/posts/*`: `buildPost.ts` (entry), `styles/*`, `postThemes.ts` (one entry per game), `whatsOn.ts`, `postRender.ts` (browser). Reels: `lib/promo/promoReel.ts`, `promoReelRender.ts`. Captions: `promoCaptions.ts` |
| Bar posts drawn on the server (C1) | `lib/promo/server/renderPromoJpeg.ts` (entry), `drawableWords.ts`; shares `lib/promo/posts/postPictures.ts` and `storyCanvas.ts` with the browser |
| Prizes | `lib/rewardDefinitions.ts` (7 definitions), `RewardPrizeKind` / `RewardMenuItem` in `types/index.ts` |
| Render checks, no server or database needed | `npm run posts:preview` (add `-- reel` for Reels, `-- server` to compare the server's pictures with the browser's), `node tests/browser/share-to-social.mjs`, `npm run share-card:render -- --sheet` |

**Why the designs live today miss I1–I3 (rendered and looked at, 2026-12-25)**
- Partner posts name Hightop three times, with the button as the brightest thing on the picture. The bar's name is smaller
  than the game title and the prize. There is no bar logo or photo, and nowhere to upload one.
- Partner games missing a design: **Speed Trivia, Prop Bingo, Fantasy Sports**. (The coverage test only checks games that can
  be scheduled or have a prize.)
- The selfie has six stacked text lines plus a five-line box, covering about half the photo. Eight of the ten share entries
  have no frame at all, and there is no filter on the photo itself.

**Traps**
- `native/ios/App/App/Info.plist` `NSCameraUsageDescription` says the camera is used "**only** to scan a venue's QR code".
  The selfie already breaks that promise. It must be fixed in a released app before A3 ships (A1).
- `social_posts` publishing is heavily fenced (Phases 9–21 of the social plan). C3 creates rows and calls the existing
- The social plan's rule "never request messaging permissions" is for the **venues** Meta app. D4 needs its own Meta app.
- `story_share_events` has almost no rows. A1 finds out whether players don't share or we don't record it.

**Rules this plan replaces** (update the old docs in the phase that changes the behavior)

| Old rule | Where | Changed by |
|---|---|---|
| Ready-made designs first, selfie an extra | `native-app-store-plan.md` Phase 9 decision 1; comment in `StoryCaptureModal.tsx` | A3, **done** (camera stays optional, I5) |
| D17/D19 "Play on Hightop Challenge" button; D34 "Follow @thehightopchallenge" | social plan §2 | B2 designs have neither; B4 took them off the sheet (live at B-Ship) |
| D13/D33: one design per game, name ticks | social plan §2 | B2 designs, on the sheet since B4; D33's ticks kept, without a bar-name tick |
| D32/D35: Post now off the sheet; Phase 7 on hold | social plan §2 | C2 (**done**: back on the sheet for our own venues), C4 |

## 6. Meta facts (Meta's own pages, read 2026-12-25, checked again 2026-12-27)

- Feed pictures: **JPEG only**, 4:5 to 1.91:1, up to 8 MB, 320–1440 px wide. 3:4 is not allowed. Our 1080×1350 is 4:5.
- Captions, location and @tags work on feed posts. Stories take @tags but no caption, and
  "Publishing stickers (i.e., link, poll, location) is not supported".
- Meta's page gives two daily limits (100 and 50 posts per account). Plan for 50; our own cap is far lower.
- Our own account needs only Standard Access. Bars' accounts need Advanced Access: App Review **and** Business Verification.
- A private reply to a comment: one message per comment, within 7 days. Whether it works on our own account without review
  is implied by the overview page, not stated.
- Sharing from an app to Stories sends pictures only. No mention or link can be attached.

Pages: [media reference](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media.md) ·
[publishing](https://developers.facebook.com/documentation/instagram-platform/content-publishing.md) ·
[sharing to Stories](https://developers.facebook.com/documentation/instagram-platform/sharing-to-stories.md) ·
[access levels](https://developers.facebook.com/documentation/instagram-platform/overview.md) ·
[private replies](https://developers.facebook.com/documentation/instagram-platform/private-replies.md)

## 6a. Alcohol rules (all 50 states and DC, read 2026-12-27; not legal advice)

The quoted sentences and links are in `lib/alcoholRules.ts`, which is what the code follows.
[The list for a lawyer](https://claude.ai/artifact/CuNm7Fmn4RFXLsy1i8Nrkp) (private) has them too, with the open questions.

- **Banned (21):** AL, AK, CA, DE, HI, IN, KS, KY, ME, MI, MO, NJ, OH, OK, OR, PA, TN, TX, UT, VT, WA.
- **Drinks banned, a sealed bottle allowed (7, I35):** CT, IL, MA, NH, NM, NC, RI. Not KS or ME: another line there bans giving any alcohol away. New Mexico is the weakest
  reading: the same rule protects sweepstakes only for goods "that are not or do not include alcoholic beverages".
- **Not settled, allowed for now (22 and DC, I34):** AZ, AR, CO, DC, FL, GA, ID, IA, LA, MD, MN, MS, MT, NE, NV, NY, ND, SC, SD, VA, WV, WI, WY.
- **Clearly allowed by law:** none.
- **Gift cards must exclude alcohol:** NJ, MO, AL. Alabama's ABC Board has gone further and called a gift card prize the same as an alcohol prize (2021).
- **Mississippi:** 35 Miss. Code R. 2-02-02-101 might stop a bar running any prize contest, not only alcohol. Check before signing a bar there.

The first states read, in more detail:

| State | Alcohol as a contest prize | Gift cards and money off | Source |
|---|---|---|---|
| **NJ** | **Banned** for bars. One exception: sealed bottles in a licensed raffle | A gift certificate given as a prize can't be good for alcohol, and must say so. A free meal prize can't include alcohol | [N.J.A.C. 13:2-23.16](https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-13-2-23-16) (a)4; [ABC handbook](https://www.nj.gov/oag/abc/downloads/abchandbook.pdf) (2004 edition), "Contest prizes" and "Gambling" |
| **MO** | **Banned**, directly or indirectly | Winners must be told that cash prizes, gift cards, coupons and discounts exclude alcohol | [11 CSR 70-2.140(16)(B)](https://www.law.cornell.edu/regulations/missouri/11-CSR-70-2-140); [ATC circular, 2020-12-28](https://atc.dps.mo.gov/IndustryCircular/circular-promotional-games-and-contests.pdf) |
| **PA** | **Banned** for bars | Not addressed. Also limits prize value ($2,000 an event, $35,000 in 7 days) and requires a prize list kept 2 years | [40 Pa. Code § 5.32(e)(3)](https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/040/chapter5/s5.32.html) |
| **NY** | **Not settled.** Banned in games of chance. For skill games nothing was found, but free-drink offers are restricted | Not addressed | [ABC Law 117-a](https://www.nysenate.gov/legislation/laws/ABC/117-A); [SLA retail handbook](https://sla.ny.gov/system/files/documents/2025/08/stateliquorauthority-retaillicenseeshandbookrevised7-31-2025.pdf) (silent on both); General Municipal Law 195-d (seen in a search result only) |
| **TX** | **Banned** for bars, reduced-price drinks included | Not addressed | [16 TAC § 45.103(c)(10)](https://www.law.cornell.edu/regulations/texas/16-Tex-Admin-Code-SS-45-103) |
| **CA** | **Banned**: bars may give prizes "other than alcoholic beverages" | Not addressed | [4 CCR § 106(i)(1)](https://www.law.cornell.edu/regulations/california/4-CCR-106) |

- **NJ also says no contest or prize may be open to anyone under the legal drinking age**, or to the bar's employees and their
  families (13:2-23.16(b)). Whether that reaches our free games is question 1 in M3. Don't build an age check before the answer.
- **NJ's handbook calls "SuperBowl pools" gambling**, under a definition where people pay to enter. Our Squares game is free to
  enter, so it may fall outside; question 2 in M3.
- Advertising is a separate question from prizes. Arkansas, South Carolina and North Carolina ban advertising free alcohol, so a prize
  there is left off Share to social and automatic posts. Whether showing it in the app or on the bar's TV is advertising too is a question for the lawyer.

## 6b. Findings of the part A review (A-CR, 2026-12-26)

Reviewed: `a8989756...41ac9677`. "Shown" = a throwaway test failed on `41ac9677` (the tests were removed; each phase says what to write).
Nothing here is a live security hole, a data leak, wrong points or lost picks. No photo leaves the phone.

| # | Finding | Where | Kind | Severity | What goes wrong | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | A photo still opening replaces a selfie taken meanwhile. Shown | `components/social-share/StoryCaptureModal.tsx:275` | Introduced (A3) | Medium | Pick a large photo, press the shutter while it opens: the photo takes the selfie's place, and Share sends it | Taking a picture cancels the photo being opened | A-CR.1 |
| F2 | Retake can land on "Camera didn't open". Shown | `components/social-share/useStoryCamera.ts:61`, `:94` | Introduced (A3) | Low | The phone ends the camera while the finished selfie covers it. Retake doesn't reopen it; the player must tap Try again | `wake()` also reopens after that error | A-CR.1 |
| F3 | One event the database keeps refusing blocks the ones behind it. Shown | `app/api/analytics/events/route.ts:350`, `lib/analytics.ts:565` | Introduced (A1) | Low | An error outside Postgres classes 22 and 23 (a missing column, a missing grant) makes the tab resend the same 25 events every 10 s. No event does this today | Remove what was saved; give up on that one event after 6 tries | A-CR.3 |
| F4 | The live preview can freeze or lose its filter. Shown | `lib/socialShare/livePicture.ts:65`, `components/social-share/CameraViewport.tsx:94` | Introduced (A2) | Low | If the logo fails to load once, the filter never appears. After a swipe on a slow connection the old frame stays, frozen, while the shutter takes the real view | Try again every 2 s; uncover the camera when the new filter takes over 500 ms | A-CR.1 |
| F5 | A very quick tap can save a selfie with no photo in it. The missing check is shown; not seen on a phone | `lib/socialShare/storyCanvas.ts:592` | Introduced (A3) | Low | The video knows its size before it has a frame. Drawing it then paints nothing and raises no error | Refuse until there is a frame | A-CR.1 |
| F6 | Category Blitz closes the share sheet by itself. Found by reading | `components/category-blitz/CategoryBlitzGame.tsx:2954`, `:1157`; `lib/categoryBlitz.ts:536` | Pre-existing; matters more now | Medium | A scheduled game's finish screen lasts 3 minutes. Then the lobby replaces it, and the open sheet and the selfie are gone | Hold the finish screen while the sheet is open, as Snatchphrase does | A-CR.2 |
| F7 | Live Trivia closes the share sheet by itself. Shown on a model of the two layouts | `app/trivia/live/page.tsx:1500`, `:1617` | Pre-existing; matters more now | Low | 8 min 45 s after the last question the finish screen changes layout. React builds a new share button, so the open sheet closes | The same `key` on both buttons | A-CR.2 |
| F8 | Broken icon on the Live Trivia finish screen (404) | `app/trivia/live/page.tsx:1362` | Pre-existing, live | Nit | `/brand/live_trivia_icon.png` doesn't exist | Use `/brand/live-trivia-icon.png` | A-CR.2 |
| F9 | On a very slow connection the preview can keep a plain typeface | `lib/socialShare/pictureFonts.ts:52`, `livePicture.ts:74` | Introduced (A2) | Nit | The words are drawn once, after at most 8 s. If the typeface comes later, only the saved picture has it | None. Words still fit, and the next filter or retake redraws | none |
| F10 | Many retakes on an older iPhone could use up its canvas memory. **Plausible, unverified** | `lib/socialShare/storyCanvas.ts:686`, `useSelfiePicture.ts` | Introduced (A3) | Unknown | Old full-size canvases wait to be cleaned up; iPhones cap the total. A picture might fail to draw | Check on the phone at A-Ship: 15 retakes, changing filters. Fix only if it fails | A-Ship |

**Checked and fine:** a late "Allow" after closing turns the camera off; an old picture or video is never shared after a filter, size or
effect change; no request ever holds a photo; the A2 migration matches the code's lists of games and picture kinds;
Snatchphrase holds its standings; Crowd Sourced moves on only when the player taps; the merge with `origin/main` (`21c6d6e2`, PR #126) has no conflicts.

## 6c. Findings of the part B review (B-CR, 2026-12-26)

Reviewed: `6c54a3f6...b4967b33` (116 files). "Shown" = a throwaway test or picture showed it on `b4967b33`; they were removed, and §7 says what to write.
Nothing here is a live security hole, a data leak, wrong points or lost picks. Nothing of part B is live except its empty table, bucket and ready-made photos.

| # | Finding | Where | Kind | Severity | What goes wrong | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F11 | A logo with a full background gets a thick colored frame. Shown in all three styles | `lib/promo/posts/logoLook.ts:58` | Introduced (B2) | Medium | A square logo with a gradient or two-color background is common. Its corners differ, so the first corner's color is used as a plate, though the comment above says "no plate color". The logo shrinks inside a purple or beige box | No plate for such a logo | B-CR.1 |
| F12 | The bar's logo, photos or @name can be missing with no message. Shown for a failed read | `components/owner/social/ShareToSocialSheet.tsx:174`; `lib/promo/posts/postRender.ts:51` | Introduced (B4) | Medium | One failed read of the brand, or one failed logo download, on bar Wi-Fi: the three pictures use our photo and plain type, Share works, and the only hint is inside the closed "Your brand" row. A failed logo isn't tried again until something else changes | Say so above Share, with Try again; draw again on retry | B-CR.1 |
| F13 | A photo just added may not show. Shown | `components/owner/social/ShareToSocialSheet.tsx:183` | Introduced (B4) | Low | Tap Change photo once, then add your first photo: all three pictures skip it and show a ready-made one | Start from the first photo again when the bar's photos change | B-CR.1 |
| F14 | A picture that never finishes loading blocks all three posts. Found by reading | `lib/promo/posts/postRender.ts:19` | Introduced (B2) | Low | There is no time limit, and pictures are drawn one after another. The file promises "a picture that can't be loaded never blocks a post" | Give up after 10 s and use the next photo | B-CR.1 |
| F15 | A style that couldn't be drawn spins forever. Shown | `components/owner/social/ShareToSocialSheet.tsx:387` | Introduced (B4) | Low | If one of the two unpicked styles fails, its small picture is a loader that never ends. The message appears only after tapping it | Stop the loader; tapping shows today's message and Try again | B-CR.2 |
| F16 | Accented letters vanish from the bar's hashtag. Shown: "Café Peña" → `#cafpea` | `lib/promo/promoCaptions.ts:48` | Pre-existing, kept by B4 | Low | A misspelled bar name in its own caption. Also, "at 48 Mill Street · Riverton, NJ" reads oddly in a sentence | Turn é into e first; a comma instead of the dot | B-CR.2 |
| F17 | Very long names and prizes are cut with "…". Shown | `lib/promo/posts/postLayout.ts:131`, `styles/*`; `components/rewards/CreateRewardWizard.tsx:2448` | Introduced (B2); the box never had a limit | Low | A bar name from 68 letters (Full Photo with a logo; 91 or more elsewhere) or a custom prize from 104 loses the end of **each** line. Real names today are 41 letters at most | A third line for the name; at most 60 letters in the custom prize box | B-CR.2 |
| F18 | Only 100 files are removed with a venue, and upload addresses aren't counted | `lib/venueBrandStore.ts:109`, `:184` | Introduced (B1) | Nit | A signed-in partner who asks for many addresses first can then store more than the 12-file cap. Files on no brand, and only pictures up to 3 MB | Remove until the folder is empty. The cap itself: none, it would need a counter for no real gain | B-CR.2 |
| F19 | Leftovers | `lib/venueBrandStore.ts:179`; `lib/promo/posts/buildPost.ts:15` | Introduced | Nit | A comment names `tests/venue-brand-contract.test.ts`, which doesn't exist (it is `tests/venue-brand.test.ts`). `POST_STYLES` holds style names nothing reads | Correct one, drop the other | B-CR.2 |

**Checked and fine:** another partner, a signed-out visitor or another bar's file is refused; the server opens every file before it is used, and a used file can't be
overwritten; two saves at once are both kept; an admin can only remove; every place that deletes a venue removes its files; prizes come only from the prize
code and always say how to win; seasonal games stop on time; today's real bar names all fit; 120 posts in 40 random bar colors, and photos of
checkerboards, white sky and lamps, stay readable (one small line measured a hair under 4.5:1); a changed picture, music or size cancels a Reel being made; production storage takes our kind of
upload without an extra key (it refused a made-up address for the address only, and nothing was written); `origin/main` (`3415d8d9`, PR #128) merges with no conflicts.

## 6d. Findings of the part C review (C-CR, 2026-12-27)

Reviewed: `03ef4c39..d529e283` (C1–C4, the demo bar and L1). "Shown" = a throwaway test showed it on `d529e283`; they were removed, and §7 says what to write.
Nothing here is a live security hole, a data leak, wrong points or lost picks. Part C is not live, and automatic posting is switched off.

| # | Finding | Where | Kind | Severity | What goes wrong | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F20 | Skip does nothing on a post that is about to be tried again. Shown | `lib/social/advertise.ts:396`; `lib/social/socialPosts.ts:850` | Introduced (C4) | Medium | Meta refuses a post, and the screen lists it as "Within the hour". The bar taps Skip. It stays on the list, and goes out an hour later | Skip also closes a post that has a try left | C-CR.1 |
| F21 | The screen says "On" and lists posts that won't go out. Shown | `lib/social/advertise.ts:216`, `:285` | Introduced (C4) | Medium | (a) The bar connects a different account. The screen says On, with next posts. At posting time the job refuses the account, leaves the post out and pauses, with no email. (b) One of two accounts is broken or gone: next posts still name it. (c) The subscription has ended: next posts are listed, and none go out | Use the job's own test of the accounts and subscription; say so at once, with Turn back on | C-CR.1 |
| F22 | Unticking an account can send the post it was meant to stop. Shown | `lib/social/advertise.ts:382` | Introduced (C4) | Low | A picture is waiting at Instagram (rare, minutes at most). The bar unticks Instagram and saves. The save itself then publishes it, because reading the recent posts moves waiting ones on | Drop waiting posts for an account the rule no longer has | C-CR.1 |
| F23 | The one retry is used up at once when two games share a day. Shown | `lib/social/autopost.ts:341` | Introduced (C3) | Low | Meta refuses the shared "What's on" post. The second game's rule tries it again seconds later instead of next hour, so a short problem at Meta costs the day's post. Never posts twice | A post refused in the last 30 minutes waits for the next run | C-CR.1 |
| F24 | Words that leave alcohol out are read as offering it. Shown | `lib/promo/drinkPrizes.ts:38`, `:58`, `:72` | Introduced (L1) | Medium | A bar types "Dinner, drinks not included" as a prize: refused, in every state. In NJ and MO, our own suggested caption for a gift card ("Not valid for alcohol.", which the law asks for) gets "Alcohol can't be a prize in New Jersey" under it | Take such words out before looking for a drink | C-CR.2 |
| F25 | A comment names the wrong screen | `lib/email/partnerEmailCopy.ts:220` | Introduced (C4) | Nit | The reconnect email opens Automatic posts, not Share to social | Correct it | C-CR.2 |

**Seen, and left alone:** two people saving at the same moment can make each rule twice. The day still gets one post, but it is a "What's on"; the next save clears it, and stopping it
needs a migration. A picture that fails to store is tried again about 2 hours later, not 1. After "Stories only", Facebook is unticked when Posts are turned on again; the bar sees it.

**Checked and fine:** the job can't run without its key, or while the switch is off; one post per game and account, even with two runs at once; nothing is sent after a game starts, and an unsure
answer from Meta is never retried; a partner can't read or change another bar's posts, rules or connection; the connection step is tied to the partner and the bar that started it; the server
only loads pictures from our own bucket; every partner or admin edit or delete of a scheduled game wakes its rules (the admin's "next question" button moves a running game only, so it needn't);
every way of saving a prize goes through the alcohol check, while paying, finishing, switching off and moving one never do; the email's link survives signing in; `origin/main` (`03ef4c39`) is
already contained, so there is nothing to merge today.

## 6e. Findings of the part D review (D-CR, 2026-12-27)

Reviewed: `67ac2b5c..e77bcd60` (D1–D3). "Shown" = a throwaway test showed it on `e77bcd60`; they were removed, and §7 says what to write.
Nothing here is a live security hole, a data leak, wrong points or lost picks. Part D is not live.

| # | Finding | Where | Kind | Severity | What goes wrong | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F26 | A location that arrives late moves a pin the partner has since placed. Shown | `components/signup/steps/AddressStep.tsx:128`; `components/admin/GeofenceEditor.tsx:208` | Made worse by D1 | Medium | A partner signs up from home and takes over 25 seconds to answer the location question. We say "drop the pin on the next step". They allow it, go on, and drag the pin to the bar. The answer then moves the pin to their home, and saved like that, players at the bar are refused. Admin and Venue Location share the editor. By reading: it also puts back the old circle size | A late answer counts only if the pin hasn't changed since the tap and the screen is still open | D-CR.1 |
| F27 | A carried-over link does nothing in a tab already on sign-up. Shown | `components/signup/SignupWizard.tsx:100` | Introduced (D1) | Low | They paste the copied link into a tab that has sign-up open. Only the part after `#` differs, so the page doesn't reload: no answers appear, and their name, email and address stay in the address bar | Also take the answers in on `hashchange` | D-CR.1 |
| F28 | A bar that hasn't paid is told to "Finish setting up: Pick a game night". Shown | `lib/ownerSetupFacts.ts:21` | Introduced (D3) | Medium | They tap Back on the payment page. The dashboard asks for a game, then a logo, and says nothing about paying. Players can't see the bar, and the clean-up of unpaid sign-ups later deletes it with that work | No line while the venue is hidden | D-CR.2 |
| F29 | "Open in browser" on Automatic posts forgets which venue, and is missing on three of the five connect links. Shown | `components/owner/advertise/AdvertiseAccounts.tsx:88`, `:111`; `components/owner/social/SocialPostNowPanel.tsx:413`, `:559` | Introduced (D1) | Medium | A partner with two bars opens it for the second. The browser shows the first, and Connect joins the second bar's Instagram to the first bar. Separately, Reconnect, and Connect in Share to social, offer no way out of Instagram | Name the venue in the link (`socialVenue`, as the reconnect email does); add the button beside the other three | D-CR.2 |
| F30 | The game screen doesn't know about games the venue already has. Shown | `components/owner/welcome/WelcomeFlow.tsx:29` | Introduced (D3) | Low | They schedule a night, switch apps, and the page reloads: "Pick a game night" again, only with Skip. They think it wasn't saved. The same for a claimed bar that already has games. The server refuses an overlapping second game | Read the venue's games on that screen | D-CR.2 |
| F31 | The last setup screen can end on another venue's dashboard | `components/owner/welcome/WelcomeFlow.tsx:98` | Introduced (D3) | Low | A partner with several bars finishes setting up one, and the dashboard opens on the first in the list | Name the venue in the link | D-CR.2 |
| F32 | "Copied" stays after the answers change. Shown | `components/owner/OpenInBrowser.tsx:58` | Introduced (D1) | Nit | They copy, correct the street, and paste the old link | "Copied" only while the copied link is the current one | D-CR.1 |
| F33 | The setup line still asks for a logo just added in Share to social | `app/owner/dashboard/page.tsx:293` | Introduced (D3) | Nit | It goes away on the next visit | Look again when that sheet closes | D-CR.2 |
| F34 | One quick answer promises "A printed QR code, which we give you" | `docs/instagram-growth-plan_D2_TEXTS.md`, "What does my bar need?" | Introduced (D2) | Low | The QR code is a free download to print; we sell the printed products. A bar would expect one in the post | Reword | D-CR.2 |
| F35 | A comment names a test file that doesn't exist; three new helpers aren't arrow functions | `lib/signupSource.ts:3`; `components/signup/signupDraft.ts:147`, `:159`, `:174` | Introduced (D1) | Nit | Someone adding a source looks for the wrong test | Correct both. The migration has the same wrong name and stays as it is: applied migrations aren't edited | D-CR.1 |

**Seen, and left alone:** an added second venue never gets the setup line unless it is the one the page opens on. "You're subscribed." can show a few seconds before Stripe tells us, as on
Billing today. Android's link opens Chrome only; without Chrome nothing opens, and "Copy link" is there. Leaving sign-up inside Instagram keeps the answers in that tab without asking (D1's choice).

**Checked and fine:** the password is never in the link; the answers never reach our server or its logs that way; a prepared link can't get past the email step; a sign-in link can only return to
`/owner/…` pages; `?ref=` can't be anything but the two names, can't stop a sign-up, and on a claimed venue never replaces an earlier one or touches the unpaid clock; the first-payment test
matches how billing rows are written, and every refusal to charge twice is unchanged; the setup screens show only the partner's own venues; Instagram is offered only where it can be connected;
a failed setup read never breaks the dashboard; the other texts' price, "cancel anytime", "no host" and "only inside your place" match the code and `/info`.

## 7. Phase details

### L1 — Prizes follow the state's alcohol rules (I31, I32, I33) — done 2026-12-27
As built: [handoff](instagram-growth-plan_PHASE_L1_HANDOFF.md). **L2.1 changed what follows:** `unconfirmed` is allowed, and `sealed_only` is a fourth answer (I34, I35). No county or city override was built (no state needs one yet).

Branch `feat/social-autopost`, before C4 (C4's previews show the prize). No migration, no env var, no running cost.

**Starting facts (production, 2026-12-27):** no prize, running or ended, is a drink. Bars are in NJ and NY only; a few venues have no state.

**The rules: `lib/alcoholRules.ts`** (safe for the browser, no server imports). One entry per state, with an optional county or city override:
`alcoholPrize` (`banned` / `allowed` / `unconfirmed`), `alcoholPrizeAds` (same values), `excludeAlcoholFromCredit` (yes / no / unconfirmed),
source link, date checked. A missing state reads as `unconfirmed`.
- Do NJ and NY first, then PA and MO. Start with §6a, read each rule again at its official source, and quote the sentence in a comment.
  NY is "not settled" today: look for the State Liquor Authority's own guidance. If it stays unclear it stays `unconfirmed`.
- The state is `venues.state`, read on the server. It is a loose text column: accept only a known two-letter code, else `unconfirmed`.
  A prize for several venues uses the strictest one.
- One function answers both questions, `alcoholPrizeCheck(states, "offer" | "advertise")`: `{ ok: true }` or `{ ok: false, message }`. The screens and
  the server use the same one, so the words always match. Advertising is OK only if the prize **and** its advertising are both `allowed`.

**What the partner sees** (plain words, one place)

| Case | Words |
|---|---|
| Banned, offering | "Alcohol can't be a prize in New Jersey. State law doesn't allow it." |
| Prize allowed, ads banned | "[State] law doesn't let you advertise alcohol prizes." |
| Not confirmed | "We can't offer alcohol prizes in New York yet. We're still checking the state's rules." |
| No usable state | "Add your address first. Alcohol rules depend on your state." |

**Offering**
- `CreateRewardWizard`: "Bottle of Wine" stays in the list. Choosing it, or typing a drink under "Other", shows the sentence under the field and Next
  is off. (Hiding it, the older idea, would explain nothing.) Applies to the main prize, every place and every Pick 'Em tier.
- The server refuses the same thing with the same sentence. Put the check where the row is written, the create and update in
  `lib/challengeCampaigns.ts` (`.insert(row)` ~1717, `.update(update)` ~1880), not in the routes, so owner, admin and any later route are all covered.
  Switching a prize off, or finishing one, must still work.
- Match drinks with `lib/promo/drinkPrizes.ts`, but it was written to over-match. A refusal needs fewer false alarms: "root beer",
  "ginger ale", "soft drink", "fountain drink", "non-alcoholic", "mocktail", "espresso shot" and the like must pass.
- Check the other text a partner can type about a prize (name, description) as well.

**Advertising**
- Share to social (live today, all partners): `promoPrizeOf` / `prizesForGame` in `lib/promo/promoPrizes.ts` is the one source of prizes on a post. A
  refused prize never reaches a picture or suggested caption; the sheet shows the sentence where the prize would be.
- Automatic posts: `lib/social/autopostContent.ts` uses the same check in place of "never a drink". The game is still advertised.
- Post now has a caption the partner can edit. If it names a drink **and** a word like win, prize or free, show the sentence as a reminder,
  but don't block: "Half-price wine, and win a $50 gift card" is fine.
- **Limit to tell Andrew:** we can't stop a partner typing their own words in Instagram, or on a picture they downloaded.

**If a prize becomes refused later** (a rule or the bar's address changes): it leaves every post, and can't be saved again until changed. Never
switch off a running prize or cancel a won one silently; tell Andrew.

**Gift cards, and money off a whole order,** where the state requires it: add **"Not valid for alcohol"** wherever the prize's terms show
(prize details, the won coupon in `termsOf` of `lib/prizeCardFace.ts`, the staff redeem screen, bar posts). For prizes that already exist, follow
§4 question 2. Square can't block an item at the register, so staff have to follow the words. Say so in the handoff.

**Don't put partner names, or which bars are affected, in this repo.**

**Tests:** each value for each prize kind; no state; a bad state; two venues in different states; the server refuses what the screen
refuses, on create and on edit, for owner and admin; switching off still works; drinks in a place and in a tier; the false alarms above; a
refused prize is on no picture, caption or automatic post; the "Not valid for alcohol" line on every place terms appear.

### L2 — The other states and DC — done 2026-12-27
Results: §6a and [the handoff](instagram-growth-plan_PHASE_L2_HANDOFF.md). **L2.1** (I34, I35, I36) is in the same handoff.

- Do a state **before** the first bar there wants a drink prize; until then L1 refuses it with "We're still checking".
- Order: states where we have bars, then their neighbors, then the rest. For each, find the rule or the regulator's own guidance and
  record: does it cover **bars** (many rules cover only suppliers), alcohol prizes, gift cards, advertising, and the date.
- Law blogs and lists are only for finding the rule. **No official source = `unconfirmed`.** Never guess from a neighboring state.
- Cities and counties can be stricter. Record an override only when a source shows one; don't try to survey every city.
- A second pass re-reads every `allowed` entry from its source, because that is the answer that can hurt a bar.
- A test fails when any entry has no source or was checked more than 18 months ago.
- Give Andrew the list as a page he can send to a lawyer.

### M3 — Andrew: questions for New Jersey's ABC or a lawyer (blocks nothing)
These questions are also on the lawyer page (§6a). An agent drafts the email; Andrew sends it. The handbook lists the Division's number as (609) 984-2830 (2004 edition; check it).
1. Does 13:2-23.16(b) mean players under 21 can't join a bar's free trivia game, or can't win its prizes? What about staff?
2. Is a free Super Bowl squares game, with a prize from the bar, allowed on licensed premises?
3. Is "Not valid for alcohol" on a prize gift card enough?

### M1 — Andrew, start now
Business verification is done (I22), so Step 1 of `docs/partner-social-promo-meta-setup-runbook.md` is complete. C2 checks that
the verified business is the one that owns our Meta app. What's left: in Meta Business Suite on a computer: Inbox → Automations. Is there a "Comment to message" option, and does it offer
   **Instagram**? (Guides confirm it for Facebook Pages; Instagram is unconfirmed.) This decides D2 or D4.

### Phase 1 — Mockups
Make one private page with everything at phone size. No app code.
- **Selfies:** 3 filters, each on 2 stand-in photos (one person, a group; AI-generated or licensed, never a real customer),
  for a game win and a prize win. A filter is a color treatment **plus** a frame, not only a frame.
- **Bar posts:** 3 art directions, each as Live Trivia with a prize, NFL Pick 'Em without one, and "What's on this week";
  each with bar photo + logo, and with neither. Post and Story sizes.
- **"Powered by Hightop Challenge":** 3 treatments. All small, one color, in a corner or the bottom margin, never on a button.
- **Design bar:** one focal point; at most two typefaces and three text sizes; real margins; the bar's name or logo readable
  at grid-thumbnail size (about 120 px wide); nothing that looks like a template or clip art. Text ≥ 34 px at 1080 wide.
- Show today's designs beside them.
- Nunito is the only **website** font. A second typeface inside pictures needs an open licence (OFL) and Andrew's yes here.

**Done when** Andrew has the link. He picked in Phase 2: I24–I29.

### A1 — Camera message and sharing counts
- iPhone text: "Hightop Challenge uses the camera to scan a venue's QR code and to take your victory selfie. Photos stay on
  your phone unless you share them." Check that the App Store privacy answers and `/privacy` agree. Android has no such text.
- The iPhone release moved to **A-Ship**: Andrew wants a plan's app releases after its code review. Android's shell only changed a comment.
- Trace one share from tap to `story_share_events` in a test. If recording is broken, fix it here. Record the event list A3 needs.

**Done when** the wording and counts are fixed. **A-Ship submits the iPhone build first.** (Andrew, 2026-12-26: don't wait for its approval.)

### A2 — Selfie filters
- Build all three from `docs/instagram-growth-plan-mockups/selfies.js` (sizes, colors and positions at 1080 wide): House Lights
  (opens first), Champion Card, Bar Print (I24).
- **Fonts (I28):** self-host the mockups' four fonts with their OFL licence texts. Load one only when a picture that uses it is
  drawn, and wait for it before drawing. No website text may use them; add a test for that.
- `lib/socialShare/selfieFilters.ts`: a registry like `shareGames.ts`. Each entry has a color treatment, a frame, and text
  positions for Story and Post. Colors come from the game's entry. **Never name a game in it.**
- Do the color treatment with blend layers (`globalCompositeOperation`), not `ctx.filter`, whose Safari support is unreliable.
  The live preview and the saved picture must use the same code.
- Frames are drawn shapes, in both sizes. Retire the two PNG frame sets.
- **Text, at most four items:** the win line, the prize or place, the bar (name biggest; address and @name on one line), and
  the Hightop logo. No "% correct" line (Crowd Sourced must never show percentages).
- Text and frame stay outside the face area (`faceSafeZoneHint`), with room for a group.
- Add **Snatchphrase** to `shareGames.ts` and a button on its win screen. Speed Trivia has no share button today; check whether
  it has a result worth sharing, else leave it out. Add both cases to `tests/share-win-button.test.ts`.
- Celebration effects and the animated Story keep working with every filter.

**Tests:** every share game × filter × size: text inside the safe area, off the face, ≥ 34 px; no QR; no redeem code;
hidden bar details stay hidden; long bar names fit. Render a contact sheet and **look at it**.

### A3 — Selfie first
- Win screens: main button **"Take a victory selfie"**, with a quiet "Use a design" beside it. Same place on every win screen.
- The tap opens the camera with the filter live. Swipe or tap to change filter. Controls: flip camera, 3-second timer,
  capture, retake. After capture: Instagram Story first, then the other destinations.
- Camera says no, is missing, or fails: **"Choose a photo"** (file picker, same filters) and "Use a design". Never a dead end.
- Copy the bar's @name as today (`shareTagNudge`): "Copied @bar. Paste it to tag them."
- Split `StoryCaptureModal.tsx` into camera, review and designs. No behavior change to designs.
- Record in the existing events: opened, camera allowed or denied, captured, shared, and selfie, photo or design.

**Tests:** the permission paths, the picker, Back on Android, and that no photo is ever sent in a request.
**Andrew's check:** an iPhone and an Android phone, one game win and one prize win, posted to a real Story.

### A-CR.1 — Camera and live preview (F1, F2, F4, F5)
**Done 2026-12-26**, as written below. Branch `feat/victory-selfie`. Write each test first and see it fail.
- **F1,** `StoryCaptureModal.tsx` `takePicture`: after `snapshotStorySource` succeeds, add `photoRequestRef.current += 1`. `onPhotoChosen` already
  ignores a request that isn't the newest, for success and failure. Leave the shutter enabled.
  *Test* (`tests/selfie-first.test.ts`, "a photo from the phone"): `loadChosenPhoto` returns a promise you hold; `pickPhoto()`, `takeSelfie()`, then resolve it.
  Expect "Retake" on screen and the last `captureFrame` source to be the camera's `{ frame: true }`.
- **F2,** `useStoryCamera.ts` `wake`: also `open(facing)` when `state === "error"`. Don't reopen for `denied` or `unsupported`, and never while
  `requesting` (a flip is under way).
  *Test:* `takeSelfie()`, set `tracks[0].readyState = "ended"` **and** dispatch `ended` on it, tap "Retake". Expect 2 camera requests and an enabled shutter.
  The existing Retake test sets only `readyState`, which is why it missed this. "a camera another app takes away" must still pass.
- **F4a,** `livePicture.ts` `prepare`: on failure set `preparing = false` and don't start again for 2 s. The test "without trying again every frame"
  stays as it is.
  *Test* (`tests/lib.socialShare.livePicture.test.ts`): an `Image` that fails the first time only. Expect `onFirstFrame` once 2 s have passed.
- **F4b,** `CameraViewport.tsx`: in the effect that starts the live picture, start a 500 ms timer. If the first frame hasn't come by then, hide the
  canvas, so the plain camera shows. The first frame shows it again; cleanup clears the timer. Don't hide it at once: a normal swipe must not
  flash (device checklist item 92).
  *Test:* mock `startLivePicture`, draw the first filter, change `livePicture`. The canvas stays at 499 ms, is hidden at 500 ms, and returns with the first frame.
- **F5,** `storyCanvas.ts` `snapshotStorySource`: when the source has a `readyState` below 2, throw the same error as for missing dimensions. The modal
  already shows "That didn't work. Try again." Put it here, not in the modal: jsdom videos always have `readyState` 0.
  *Test* (`tests/lib.socialShare.storyCanvas.test.ts`): size 1080 × 1920 with `readyState` 1 throws; with 2 it draws.

**Done when** those tests, the full suite, lint, typecheck and `node tests/browser/victory-selfie.mjs` pass.

### A-CR.2 — The share sheet stays open when the game moves on (F6, F7, F8)
**Done 2026-12-26.** Same branch. Read the "Standing rules" of `docs/CATEGORY_BLITZ_CONTINUOUS_DEFAULT_PLAN.md` first. Client only: no change to the
engine, the 3 minutes, or polling.
- **F6,** `CategoryBlitzGame.tsx`: copy the pattern in `components/snatchphrase/SnatchphraseGame.tsx` (`sharing`, `onSharing`). When the sheet opens, keep
  the props `CompleteScreen` has at that moment in state. While they are held, render `CompleteScreen` from them, and no other phase screen, letter die
  or round reveal. Clear them when the sheet closes; the screen then shows whatever is current. Pass `onOpenChange` to the `StoryShareLauncher` at line 1157.
  `CompleteScreen` must stay at the same place in the tree, or React rebuilds it and the sheet closes anyway.
  *Test* (new `tests/components.category-blitz-share-hold.test.ts`, jsdom; mock `@/lib/categoryBlitzRealtime`): finish a game, open the sheet, move the phase to
  `idle`, then to `answering`. The sheet stays both times. Close it: the current screen shows.
- **F7,** `app/trivia/live/page.tsx`: `key="share"` on both `StoryShareLauncher`s (lines 1500 and 1617). Both sit directly in the fragment of the same
  ternary, so React keeps the button and its open sheet across the change. A new game starting still closes it, which is right: the player is needed.
  *Test:* the page is too large to mount cheaply. In `tests/share-win-button.test.ts`, check that both launchers in the file have that key.
- **F8,** line 1362: `/brand/live-trivia-icon.png`. *Test:* in the same file, every `/brand/…` picture the page names exists in `public/`.

**Done when** the tests, full suite, lint and typecheck pass, and Category Blitz is checked in a browser from a clone with mocked routes: the sheet, with a
selfie in it, survives the move to the lobby.

### A-CR.3 — One bad event can't block the usage counts (F3)
**Done 2026-12-26.** Same branch. Files: `app/api/analytics/events/route.ts`, `lib/analytics.ts`, `tests/analytics-events-delivery.test.ts`.
- **Keep the order.** The route must still stop at the first event that fails: a `game_start` saved before its `session_start` breaks a foreign key
  and would be dropped for good.
- **Route:** when it stops, still answer 500, and add `failedId` (that event's `requestId`) and `outage`. `outage` is true when the error has no code, or a
  code in Postgres class 08, 53, 57 or 58, or starts with `PGRST0`: the database is down, not refusing this event.
- **Client:** on that answer, remove the events before `failedId` from the queue (they are saved). If `outage` is false, add 1 to that event's `tries`, and
  drop it at 6. An offline send, an answer it can't read, or an outage counts nothing and removes nothing.
- No new request or timer, so no added cost.
- *Added while building:* the route's player check now fails when the database read fails. Before, it answered "not a member", so the event was
  reported saved and lost in an outage.

*Tests:* the first event always fails with `PGRST204`: after 7 sends the second is saved and the queue is empty. With `08006` for 10 sends, then a working
database: nothing is lost. A failure in the middle: the events before it are sent once only.

### B1 — The bar's logo, photos and color
- Migration: `venue_brand` (one row per venue: logo path, up to 3 photo paths, one color, timestamps), `service_role` grants
  only; a storage bucket with public read and no public write. Follow `supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md`.
- Upload: the browser shrinks the file (logo ≤ 512 px, photo ≤ 1600 px), then sends it straight to storage with a signed
  upload URL. `requireOwnerAuth` + `ownsVenue`. PNG, JPEG or WebP, checked on the server by content; no SVG. New file = new name.
- Pictures are drawn on a canvas, so storage must allow our origins (CORS), or export fails.
- Screen: a "Your brand" row in Account Settings (after the dashboard cleanup ships), and the same panel inside Share to
  social. Ask for the Instagram @name here too.
- **The nudge (I27):** beside the finished pictures in Share to social, one line and one button: "Your logo and photos make
  better posts." **Add yours**. If only one is missing, name only that one. It goes away once both are there, can be
  dismissed, and never blocks sharing. No email, no pop-up.
- Suggest a color from the logo; keep text contrast ≥ 4.5:1 whatever they pick.
- Deleting a venue or replacing a file removes the old file. Admin can remove a picture.

### B1b — Ready-made photos (I26)
So the photo styles work for a bar that gave us nothing.
- About 24 photos: a lively room, hands and answer sheets, friends at a table, watching a game, food, the bar itself. Several fit
  each game, so a bar's weekly posts don't repeat. Each must crop well to Post and Story, with room for the title.
- **It must not pass for the bar's own place or menu.** No signs, brands, team or league marks, no recognizable faces, and no
  dish close-ups that look like a menu photo. Don't make alcohol the subject. Captions never say or hint "here at our bar".
- **Licence:** each must allow commercial use, editing, and use by our customers in their own posts. Read the licence page itself.
  Prefer real stock photos to AI ones, which Instagram may label as AI. Spending money needs Andrew's yes first.
- Store them in B1's bucket, **not in this public repo** (many licences forbid passing on the original files). The repo holds
  `lib/promo/readyPhotos.ts`: id, path, fitting games, focus point, source link, licence, date checked.
- The mockups' `photos/` are AI stand-ins. Don't ship them.

**Built 2026-12-26:** 22 real photos, all CC0 from Wikimedia Commons, in `venue-brand/_ready/` (7.7 MB). Unsplash, Pexels and
StockSnap were not used: their sites turn automated visitors away. `npm run ready-photos:sync` adds new ones.
**Changed the same day (I30):** the five concert and two beach-crowd photos came out, and three bar and restaurant photos went in: 18 in all.

**Tests:** every game has at least 3 photos; every entry has a source and licence. Render a contact sheet and **look at it**.

### B2 — New design engine
- **All three styles for every bar (I25):** Full Photo, Bold Color, House Card, from `docs/instagram-growth-plan-mockups/posts.js`.
- Keep the pure "spec in, picture out" shape (`buildPromoEndCardLayout` → `storyCanvas`), so the browser and the server (C1)
  draw the same thing.
- A design = the style + the game's theme + the bar's brand. Order of importance: game and bar, then when, then
  prize, then address and @name, and last "Powered by Hightop Challenge".
- Remove the brand row, the "Play on Hightop Challenge" button and the "Follow" line.
- **Each style works in four cases:** logo and photo, logo only, photo only, neither. Photo: the bar's own, else a ready-made one
  that fits the game (I26). Logo: the bar's own, else its name set in type. All four must look finished, never like an empty slot.
- The three styles, and changing photos within them, are what keep weekly posts from repeating. No extra layouts.
- New **"What's on"** design: up to 5 games with day and time, for a week or a month.
- Build Live Trivia and "What's on" fully. Get Andrew's OK on real renders before B3.

### B3 — Every game, every prize
- **Games:** Live Trivia, Speed Trivia, Category Blitz, Pick 'Em, NFL Pick 'Em, Crowd Sourced, Snatchphrase, Prop Bingo,
  Fantasy Sports, Squares, Bracket. Offer only games that are switched on for that venue.
- **Prizes:** gift card; each menu item (whole order, appetizer, entree, dessert, bottle of wine, other) as free, $ off or
  % off; and each way to win (win the game, reach a score, 1st/2nd/3rd, Pick 'Em tiers). None, one, three and more than three.
  Alcohol prizes: designs cover them; L1 decides who may use them (I31).
- Wording comes only from `promoPrizes.ts` / `rewardDefinitions.ts`. Never write prize text inside a design.
- Event names stay as they are in the product (I14). Text only: no league or team logos, nothing that implies "official".
- **The proof:** extend `tests/promo-coverage-contract.test.ts` so every Venue Home game must have a design, and add a matrix
  test over game × prize × size × style × the four logo/photo cases: no overlap, nothing cut off, sizes and contrast respected.
  Build it from the registries, so a new game or prize fails until it is covered. Split it into files that run in parallel.
- Review contact sheets by eye; a passing test doesn't mean it looks good.

**Built 2026-12-26.** Games are listed in `lib/promo/promoTemplates.ts` (since B4); `postOptions.ts` decides which a bar is offered. Ready-made photos: 17 now.

### B4 — Reels and the Share to social screen
- Reels end on the new design, with calmer motion. Same sounds and the same MP4 path.
- Screen: pick a game → see 3 finished pictures, **one per style** (order: I29) → tap one → Share. Ticks for prize, address and
  @name go behind "Edit", with "Change photo" (the bar's own first, then ready-made ones). B1's nudge sits here.
- Offer a caption to copy (`promoCaptions.ts`), rewritten to sound like the bar: what, when, prize, address, at most 3 hashtags.

**Built 2026-12-26.** As above. The game list is two columns; "What's on" (this week, the month) is two entries in it. A Reel is
the picked picture's Story: photo and bar stay put while game, time, prize and address arrive; same length and sounds. A Story
has no caption. Checks: `npm run posts:preview -- reel`, `node tests/browser/share-to-social.mjs`.

### B-CR.1 — The bar's own logo and photos always make it (F11–F14)
**Done 2026-12-27.** Branch `feat/partner-posts-v2`. Write each test first and see it fail. No migration, server change or new request in normal use.
- **F11,** `logoLook.ts`: give `LogoLook` an optional `edgeToEdge?: true`. For such a logo return `background: null` and that flag; `logoPlate` answers `null` for
  it on every surface. A logo with one solid background color keeps its plate (approved look).
  *Test* (`tests/posts-parts.test.ts`, "draws an edge-to-edge picture and an empty file whole"): `logoPlate(look, …)` is null on `#0c0618`, `#ffd100` and
  `#ffffff`. Add a `gradient` logo (a full 512 px square, two colors) to `makeLogos` and the `logos` sheet of `scripts/preview-posts.cjs`, and **look at it**.
- **F12,** `postRender.ts`: `renderPost` also returns `missing: boolean`, true when `logoUrl` was given but no logo loaded, or `photos[0].own` and that photo isn't the
  one used. `useSharePictures.ts`: keep `missing` on the `SharePicture`; a changed `attempt` redraws those as well as failed ones.
  Sheet: one line above Share, never blocking it: "Couldn't load your logo or photos." with Try again, when `brandState.failed` or the picked picture has
  `missing`. Try again calls `brandState.retry()` and/or raises `renderAttempt`. Show `COPY.detailsLoadFailed` with its Try again in the same place, not under Edit,
  and move that test ("a failed details load still draws, says so under Edit", `tests/components.share-to-social-sheet.test.ts`). Words go in `promoCopy.ts`.
  *Tests* (same file): the brand read answers 500 → an alert is on screen without opening anything, Share still works, and Try again asks again. `renderPost`
  answers `missing: true` once → alert; Try again draws again and it goes. In `tests/posts-render.test.ts`: a logo that fails gives `missing: true`.
- **F13,** `ShareToSocialSheet.tsx`: set `photoStep` to 0 when the list of the bar's own photo paths changes (adjust during render, as `wasOpen` does). Loading the
  brand for the first time must not count as a change.
  *Test:* mock `@/lib/venueBrandImage` (`shrinkBrandPicture`, `logoColor`), Change photo, then add a photo through "Add yours". All three styles' `photos[0].own` is true.
- **F14,** `loadPicture`: reject after 10 s and clear the timer when it settles. `loadStoryImage` then loads the same address again from the browser's copy.
  *Test* (`tests/posts-render.test.ts`, fake timers): the first photo never answers; after 10 s the second is used.

**Done when** those tests, the full suite, lint, typecheck, `npm run posts:preview` (0 problems) and `node tests/browser/share-to-social.mjs` pass.

### B-CR.2 — Five small fixes (F15–F19)
**Done 2026-12-27.** Same branch. As built, one difference (F17): Full Photo's name under a logo takes a third line on game posts only, which holds about
80 letters; on "What's on" a third line left the photo 13 px, so it stays at two. A 90-letter name follows every rule everywhere else.
- **F15,** `ShareToSocialSheet.tsx`: when a style's key is in `failedKeys` and it has no picture, draw the empty tile with a small static icon, not the loader. The button
  stays, and tapping it shows the message and Try again that exist today.
  *Test:* `renderPost` rejects only for `house-card`; its button holds no loader once the others are drawn.
- **F16,** `promoCaptions.ts`: `hashtagOf` does `.normalize("NFD")` and drops `\u0300-\u036f` before the letters filter; the address in the sentence has `" · "` replaced by `", "`.
  *Test* (`tests/lib.promo.test.ts`): "Café Peña" → `#cafepena`; "at 48 Mill Street, Riverton, NJ.". The picture keeps its dot.
- **F17:** `maxLength={60}` on "Item name" in `CreateRewardWizard.tsx` (read the Standing rules of `docs/rewards-system-plan.md` first; no server check, older prizes stay). For the bar's name,
  add a last step `{ lines: 3, from: FLOOR, to: FLOOR }` in the three styles, and `{ lines: 4, from: 50, to: 50 }` for Full Photo's name in type.
  *Test* (`tests/helpers/postRules.ts` cases): a 90-letter name follows every rule in every style, size and logo case. If the photo's room breaks the rules, drop the
  extra step for that style and say so in the handoff; don't change approved sizes.
- **F18,** `removeVenueBrandFiles`: list and remove until the list is empty, at most 20 times, and stop at the first failure. *Test* (`tests/api.venue-brand.test.ts`): 150 files all go.
- **F19:** correct the comment; `POST_STYLES` becomes style → layout. The names on screen are `SHARE_SOCIAL_COPY.styles`.

**Done when** the tests, full suite, lint, typecheck and `npm run posts:preview` pass.

### B-Ship — Ship part B
Merge `origin/main`, then `npm run build`, the full suite and both browser checks (`share-to-social.mjs`, `venue-brand.mjs`). Push once, one PR, CI, merge, live check.
- After it is live, on a real phone: add a logo and a photo (iPhone: one from the camera roll) in Account Settings, then make and share a Post, a Story and a Reel.
- Delete the 8 unused ready-made photos in `venue-brand/_ready/` (25 files there, 17 in `readyPhotos.ts`): list them against the file first.
- Add the phone checks to `docs/native-app-device-checklist.md` only if they concern the app; the dashboard is a website.

### C1 — Draw pictures on the server
- Half-day spike first: run `storyCanvas` specs in a Vercel function with `@napi-rs/canvas` (has `Path2D` and `letterSpacing`;
  pin an exact version; add to `serverExternalPackages`). Compare with the browser's picture for every design. If it fails,
  draw the spec as SVG and convert with `sharp`, which is already installed.
- `lib/promo/server/renderPromoJpeg.ts`: `server-only`; loads the picture fonts, logo and photo (own or ready-made); 1080×1350 and 1080×1920; under 1 MB.
- Record time and memory per picture; update §8.

### C2 — Connect and Post now, our accounts first
- Follow the checklist in `partner-social-promo-plan_PHASE_8_HANDOFF.md` to unseal the routes, and D38 for the caption.
- Connecting saves the bar's @name to share details if it is empty.
- Finish the runbook's "Phase 5 setup". Test on Hightop's own Instagram and Page: connect, post, Story, disconnect,
  reconnect, permission refused, personal account, no linked Page.
- Every connection problem gets one plain sentence and one button.
- Turning it on for partners waits for M2. Until then only an allow-list of our own venues sees it.

### M2 — Meta App Review
Agent prepares: one line per permission on why, a shot list for the screen recording, a test partner login for the
reviewer, and checked privacy and data-deletion links. Andrew records and submits. Expect that it may be sent back once.

### C3 — Automatic posting engine
**Done 2026-12-27.** How it works and where it differs from the text below: [handoff](instagram-growth-plan_PHASE_C3_HANDOFF.md) §3. Main
difference: the unique index is on (venue, occurrence_key, provider, format), so two rules for one game can't post it twice either.

**Data (one migration):**
- `social_autopost_rules`: venue, what (`schedule_id`, a standing game, or `whats_on`), cadence (`every_game`, `weekly`,
  `monthly`, `daily_story`), timing (`day_before`, `game_day`, `both`), hour, formats, providers, `status` (`active`, `paused`), `next_run_at`,
  `style` (`mix` by default, or one of the three), `last_style`, `last_photo`.
- `social_posts` gains `rule_id`, `occurrence_key`, and `publish_sent_at` (closes D39 of the social plan), with a **unique
  index on (rule_id, occurrence_key, provider, format)**. That index is what stops a double post.

**Job:** `/api/cron/social-autopost`, **hourly** (this phase edits `vercel.json`; I4 and D15 cover it). One indexed read of
due rules, limit 25. For each: check, draw, store in `social-media`, insert the post row, call the existing publish step,
set `next_run_at`, delete the file when done. Nothing due = one read.

**Checked right before posting, from fresh data:**
- the rule is active, and the venue is subscribed and visible (`lib/venueVisibility.ts`, `lib/venueBilling.ts`);
- the connection works;
- the game is still scheduled for that date;
- the prize is still active and not already won (otherwise post without it);
- alcohol prizes: C3 posts the game without the prize ("Bottle of Wine", or an "Other" prize that names a drink). L1 replaced
  this with the state's rule;
- no feed post from us today (I10).

A failed check records "skipped" and why. **Late is worse than missing:** never post after the game starts.

- **Times:** the bar's choice (I16). Starting choices: post the day before at 5 PM, Story on game day at noon, in the game's own
  time zone. Test daylight-saving changes.
- **Failures:** one retry next hour, only when Meta clearly refused. "May have gone through" is never retried (existing rule).
  A broken connection pauses the rule and sends one email (I21).
- **Stop switches:** pause on a bar's rule, a global env flag, and disconnect. Each stops the next post.
- Deleting a game ends its rule. Editing a game's time moves the next post.

**Tests:** two runs at once make one post; crash after publish; canceled game; expired prize; lapsed venue; the daily cap;
both clock changes; a rule edited mid-run.

### C4 — "We'll advertise your games"
- One card on the dashboard: "Connect Instagram once, and we'll advertise your games." Connect → pick games (all weekly games
  ticked) → preview of the first post → **Turn on**. The starting choices (I16) are already filled in, so a bar can turn it on
  without deciding anything.
- **Change** opens the bar's choices, for all games or one game: how often (every game, once a week, once a month, a Story every
  day), when (day before, game day, both) and the hour, post or Story, Instagram or Facebook, show the prize or not, and the style
  (a mix, or one of the three; I29). One feed post
  a day still holds (I10); when choices clash, make one "What's on" post.
- After that: the next 3 posts as pictures with date and time, each with **Skip**; **Pause all**; recent posts with links.
- The preview is the real drawing from C1, not a sample. If a logo or photo is missing, show B1's nudge under it.
- Never on by default. The Turn on button says which account we will post to.
- After scheduling a game: "Advertise this every week?" if connected.

**Built 2026-12-27** ([handoff](instagram-growth-plan_PHASE_C4_HANDOFF.md)). One difference: the previews are drawn on the partner's device, from the facts the
job will post with, so they cost our server nothing.

### C-CR.1 — Skip holds, and the screen tells the truth (F20–F23)
**Done 2026-12-27** ([handoff](instagram-growth-plan_PHASE_C-CR.1_HANDOFF.md), which lists two small differences). Branch `feat/social-autopost`. No migration, env var or new words except F21's one line. Write each test first and see it fail; all go in
`tests/lib.social-autopost.test.ts`, "the bar's screen" (helpers `turnOn`, `go`, `hourLater`, `refusal`, `sends`). A clear refusal there is `refusal("rate_limit", 9)`.
- **F20,** `skipAdvertised` (`lib/social/advertise.ts`): in its last loop, a row of this format for which `occurrencePostCanTryAgain(row)` is true becomes `skipped` /
  `partner` (a new small function in `socialPosts.ts`, beside `cancelUnsentPost`, using `moveIf(row.id, row.status, …)` so a run that has just restarted it wins).
  Keep `recordSkippedPosts` as it is: the job must not replace a row.
  *Test:* turn on, both networks answer the refusal, `go(WED_5PM)`; put `meta` back with `fresh`; the screen's first post is "Within the hour"; Skip it; `hourLater()`
  sends nothing, and that post is off the list. Today both go out.
- **F21,** one test of the accounts for the job and the screen: move `connectionProblem` out of `autopost.ts` into `autopostRules.ts` and export it.
  `upcomingPosts` leaves out a **saved** rule's provider that has a problem (draft rules have no accounts yet: skip the check for them).
  `stateOf`: `account_changed` on any active rule sets `pauseReason`, so the sheet shows "Your connected account changed." and **Turn back on** (it already
  does both for a paused rule, and saving with `turnOn` writes the new account). When no active rule has an account it can post to, `status` is `paused`.
  A bar without a subscription, or hidden: export `isSubscribed` from its own small file, no next posts, and one line, "Posts need an active subscription."
  (`ADVERTISE_COPY`). That is one more small read when the sheet opens.
  *Tests:* turn on, then change both `external_account_id`s: `status` "paused", `pauseReason` "account_changed", no next posts; turn on again → `account_ids` are
  the new ones. Facebook `reconnect_needed`, then gone: next posts name Instagram only. `bar.billing = null`, `bar.unbilled = "lapsed"`: no next posts.
  In `tests/browser/advertise.mjs`, add the changed-account state and look at it.
- **F22,** `saveAdvertise`: before the rules are written, `cancelUnsentPost` each open post (`listOpenRulePosts`) of a **kept** rule whose provider the new rule no
  longer has. Only those: a cancelled row is never made again, so a new look or hour must not cancel today's post.
  *Test:* turn on; add a `processing` Instagram row for the Post rule with `container_id`, `external_account_id: "ig-1"`, `connection_id: "connection-instagram"`
  and a later `publish_before`; save with Instagram unticked. The row is `cancelled` and `sends()` is 0. Today the save itself publishes it.
- **F23,** `RuleRun.postFormat` (`lib/social/autopost.ts`): a `failed` row that can be tried again but was made less than 30 minutes ago answers "waiting" for its provider.
  Only `failed`: a row skipped for a broken connection may go as soon as the bar reconnects. A restart resets `created_at`, so no new column is needed.
  *Test:* two rules on one day, the refusal, one `go(WED_5PM)`: one send and `attempts` 1. Back to `fresh`, `hourLater()`: published. Today both tries go in one run.

**Done when** those tests, the full suite, lint, typecheck, `npm run build` and `node tests/browser/advertise.mjs` pass.

### C-CR.2 — "Not valid for alcohol" isn't an offer (F24, F25)
**Done 2026-12-27** ([handoff](instagram-growth-plan_PHASE_C-CR.2_HANDOFF.md)). Same branch. No server, data or cost change.
- **F24,** `lib/promo/drinkPrizes.ts`: in `namesDrink`, take out words that leave alcohol **out** before anything else, with curly apostrophes made straight first. This list was
  tried in the review and gave every answer below:
  `DRINK` = `(?:alcohol\w*|(?:alcoholic )?(?:drinks?|beverages?)|beers?|wines?|liquors?|spirits?)`, `LIST` = one or more of them joined by a comma, "and" or "or";
  then `(not (valid|good|redeemable|usable) (for|on|toward) | (can't|cannot|can not|may not|not to) be (used|redeemed|spent) (for|on|toward) | excludes | excluding |
  except (for) | without | no) (any) LIST (purchase(s)) ((is|are) necessary|needed|required)`, or `LIST (is|are) not included|excluded|not covered|extra`.
  Do it **before** `textOffersDrink` splits the text into parts. Also take out "for the sake of" and "bucket list".
  *Tests* (`tests/drink-prizes.test.ts`). Not a drink, as an "Other" item: "Dinner, drinks not included", "$20 off any food item (excludes alcohol)", "$25 off food, no alcohol".
  Not an offer: "Prize not valid for alcohol", "Gift card prize can’t be used for alcohol or beer", "No drink purchase necessary to win",
  "Prize: $25 gift card. Not valid for alcohol.", "Win a $25 gift card (not valid for alcohol)". Still an offer: "Win a free beer, not valid for wine",
  "No cover and a free beer", "No limit on free drinks", "Prize: a pitcher of beer. Not valid for alcohol to go".
  `captionAlcoholReminder` is null for the caption `promoCaption` really makes for a $50 gift card in NJ and MO (reuse "the caption says it too, once" in
  `tests/lib.promo.test.ts`). "Manhattan", "Corona" and "drafts" in a prize's name stay as they are: we can't tell, and only an admin can type a name on screen today.
- **F25,** `lib/email/partnerEmailCopy.ts`, the comment over `button` in `RECONNECT_EMAIL`: it opens Automatic posts, not Share to social.

**Done when** the tests, full suite, lint and typecheck pass.

### C-Ship — Ship part C
Before the first stage, check in production that each of our own venues is visible and has a subscription or is comped: the job posts nothing for one that isn't, and C-CR didn't check.
The Hightop Demo Bar is hidden on purpose, so automatic posts never go out for it.

**Stage 0 done 2026-12-27:** the code is in production with posting off. Our two venues were checked and both qualify. Stage 1's exact steps:
[handoff](instagram-growth-plan_PHASE_C-Ship_HANDOFF.md) §4. It starts only after C2's live test passes.

**Stages:** our own account for a week → 2 or 3 friendly bars for two weeks → everyone. Look at every post in the first two stages.

### D1 — Sign-up inside Instagram's browser
- Open `/owner/signup` from a real DM on an iPhone and an Android phone. Check: address suggestions, map, password fields,
  Stripe card and Apple Pay / Google Pay, coming back after paying, staying signed in, and connecting Facebook.
- Fix what breaks. Where Instagram blocks something, show "Open in browser" and keep what they typed.
- Remember where they came from: `?ref=instagram`, checked against a fixed list, stored on the venue.
- Every signup rule stands: an unpaid sign-up is not an account, and `auth.users` is shared with players.
- Use Stripe test mode off production. Andrew approves any real payment.

**Built 2026-12-27** from what other developers report about Instagram's browser, before the phone test. "Open in browser" carries the answers in the link (never the password) and shows
only where Instagram gets in the way. The migration `20261228040000` must be in production before the code. [Handoff](instagram-growth-plan_PHASE_D1_HANDOFF.md).

### D2 — Comment or DM → link
Agent writes: the bio line, one pinned post, 3 Reel ideas, the automatic reply and 4 quick answers (price, how it works, what
the bar needs, talk to a person). **Written 2026-12-27:** [the texts](instagram-growth-plan_D2_TEXTS.md). Andrew sets them up with Meta's tool if M1 found it. If Instagram isn't offered, choose
between replying by hand, a paid tool, or D4.

### D3 — After paying
Three short screens, each with Skip: **pick a game night** (existing schedule flow) → **add your logo** (B1) → **connect
Instagram and turn on posting** (C4). Skipped steps wait as one line on the dashboard.

**Built 2026-12-27** ([handoff](instagram-growth-plan_PHASE_D3_HANDOFF.md)). As built: the screens are `/owner/welcome`, shown after a **first** payment only. The Instagram
screen shows only where the venue can connect (`isSocialPostNowLive`), so until then a new bar sees two. Connecting returns to the dashboard with "Automatic posts" open, where they
turn posting on. The dashboard line is for venues that signed up themselves in the last 30 days.

### D-CR.1 — A late location can't move the pin, and the carried link always works (F26, F27, F32, F35)
**Done 2026-12-27** ([handoff](instagram-growth-plan_PHASE_D-CR.1_HANDOFF.md)). As built, one addition: an email check still running when the link arrives is ignored, or it would
have skipped the email step for the new answers. Branch `feat/instagram-signup`. No migration, env var, new words or cost. Write each test first and see it fail.
- **F26,** `GeofenceEditor.tsx`, `useCurrentLocation`: remember the pin (`latitude`, `longitude`) at the tap. When the answer comes, compare it with the pin **now** (a ref kept up to date
  like `readOnlyRef`). If it differs, only `setLocating(false)`: no `emit`, no recentre. That one test covers a drag, typed coordinates and a new address in the admin form. Read the circle
  size from a ref too, not from the tap. On unmount, raise `gpsRequestRef`.
  `AddressStep.tsx`: the same comparison with `draft.latitude` / `longitude`, and drop the answer once the step has unmounted (the map step has its own button). Don't touch
  `lib/positionRequest.ts`: a late answer must still count when nothing has changed (D1's decision).
  *Tests* (new `tests/components.late-location.test.ts`, jsdom, fake timers, `navigator.geolocation` a stub that keeps the success callback, `VenueMapPicker` a button that calls
  `onChange(40, -75)`): tap, 25 seconds, unmount `AddressStep`, answer → `onPatch` not called (today it gets the phone's position). Tap, 25 seconds, pick another address, answer → that address
  stays. Editor: tap, 25 seconds, drag, answer → pin 40, -75, source `map` (today the phone's position, `gps`). Tap, 25 seconds, new circle size, answer → new pin **and** new size.
  Tap, 25 seconds, answer with nothing changed → the pin is set and the error is gone (passes today; keep it).
- **F27,** `SignupWizard.tsx`: move the restore out of the mount effect into one function. On `hashchange`, call `takeSignupHandoff()`; if it returns answers and nothing is being submitted, use
  them exactly as on mount (draft, step, pin source), and clear the hint, email error and duplicate panel. With no answers, change nothing. Remove the listener on unmount.
  *Test* (in `tests/signup-in-app-browser.test.ts` or a jsdom file beside it): mount at `/owner/signup?ref=instagram`, put `signupHandoffPath(...)` in the address, send `hashchange`: the
  answers are in and `location.hash` is empty. Today the step stays "business" and the hash stays. A `#other` hash changes nothing.
- **F32,** `OpenInBrowser.tsx`: keep the **url** that was copied, and show "Copied…" only while it equals the current one. *Test:* copy, new `path`, the button says "Copy link instead" again.
- **F35:** the comment in `lib/signupSource.ts` names `tests/signup-in-app-browser.test.ts`; `signupHandoffPath`, `takeSignupHandoff` and `readSignupSource` become `const` arrow functions.

**Done when** those tests, the full suite, lint, typecheck, `npm run build` and `node tests/browser/signup-in-app.mjs` pass.

### D-CR.2 — The setup steps tell the truth and keep to the right venue (F28–F31, F33, F34)
**Done 2026-12-27** ([handoff](instagram-growth-plan_PHASE_D-CR.2_HANDOFF.md)). As built: a venue already hidden reads nothing for the setup line; for F33, opening Automatic
posts hides only the line's Instagram step, so a game or logo still to do stays asked for.
- **F28,** `lib/ownerSetupFacts.ts`: select `self_serve_created_at, hidden`; return null unless `hidden` is false. No extra read. *Test* (`tests/owner-setup.test.ts`; its fake row needs
  `hidden: false`): a new venue with `hidden: true` gives null and reads no brand. Today it gives `{ logo: false, … }`.
- **F29,** `AdvertiseAccounts.tsx`: the path becomes `/owner/dashboard?sheet=advertise&socialVenue=${encodeURIComponent(venueId)}`, still through `ownerLoginWithReturn`. Show the same
  `OpenInBrowser` under the reconnect row (the second `href` link). `SocialPostNowPanel.tsx`: one `OpenInBrowser` for the whole box when nothing is connected or any destination needs a login (its two connect links), with `sheet=social`;
  check first that the dashboard opens that sheet from the address alone. *Tests:* with Instagram's user agent and `https` as the page's origin (jsdom's default is `http`, where only
  "Copy link" shows), every link out carries the venue; the dashboard asks for that venue.
- **F30,** `WelcomeFlow.tsx`: on the game screen, read `/api/owner/schedule?venueId=…` once and pass the real list to `ScheduleGameFlow` instead of `NO_GAMES`. With any game, the screen says
  "Game night scheduled." and shows Next, not Skip (a new line in `OWNER_SETUP_COPY`; what the sheet just saved still wins). If the read fails, behave as today. Cost: one small read per visit to
  that screen. *Test* (`tests/components.owner-setup.test.ts`): `stubApi({ schedules: [game] })`, open the screen: no "Pick a night". Today it is there, and nothing is read.
- **F31,** same file: the last step goes to `/owner/dashboard?socialVenue=<venue id>`. Update the two tests that expect the plain path.
- **F33,** `app/owner/dashboard/page.tsx`: when the social sheet closes while the line asks for a logo, ask `fetchVenueBrand(venueId)` (it answers from this visit's copy, so it's free) and
  update the fact. Opening Automatic posts from its own entry puts the line away, as opening it from the line already does.
- **F34,** `docs/instagram-growth-plan_D2_TEXTS.md`: "Your QR code (a free download you can print), and phone service or Wi-Fi for your guests. No host and no new equipment. …" If Andrew
  has already set the answers up in Meta, tell him to change that one.

**Done when** those tests, the full suite, lint, typecheck, `npm run build` and `node tests/browser/owner-welcome.mjs` and `advertise.mjs` pass.

### D-Ship — Ship part D
**Done 2026-12-27** ([handoff](instagram-growth-plan_PHASE_D-Ship_HANDOFF.md)).
Merge `origin/main` first: on 2026-12-27 it had PR #135 (`cc6eac93`), and only this plan file conflicts. Then one push and one PR. The migration `20261228040000` is already in production.
After it is live, Andrew does the second half of D1's phone test (D1 handoff §8, 10–12) and pastes the D2 texts.

### D4 — Our own DM bot (only if needed)
A **separate** Meta app used only by our own account. Public webhook: check Meta's signature, store the event id once, answer
fast. One private reply with a button to `/owner/signup?ref=instagram`; anything else goes to a person. Never ask for a
password or card details in a DM. Needs Andrew's OK first.

### E1 — Four weeks later
Report: shares and how many were selfies; bars connected, posts sent, skipped and failed; sign-ups from Instagram; cost
against §8. Suggest one change.

## 8. Cost estimate

Assumes each bar gets one feed post and one Story a week, with the feed post on Instagram and Facebook (3 publishes a week).

| Item, per month | 100 bars | 1,000 bars |
|---|---|---|
| Selfies and hand-made posts (made on the phone) | $0 | $0 |
| Hourly job runs (nothing due = 1 small read; switched off = 0) | ~730 | ~730 |
| Database work per automatic post (counted in C3's code) | ~15 small reads, 8 writes | the same |
| Pictures drawn (measured in C1: 0.15 s and 0.12 s of CPU each) | ~870, 2 min of CPU | ~8,700, 18 min of CPU |
| Photos our server downloads to draw them (~0.4 MB each) | ~0.35 GB | ~3.5 GB |
| Publishes to Meta (free) | ~1,300 | ~13,000 |
| Picture downloads by Meta (~0.5 MB each) | ~0.7 GB | ~7 GB |
| Logos and photos stored (~1.5 MB per bar) | ~0.15 GB | ~1.5 GB |
| Ready-made photos (one set for everyone, ~10 MB; a bar's screen loads up to 3, then the browser keeps them) | under 1 GB | a few GB |
| Emails (only when posting breaks) | a few | tens |

Bars now choose how often (I16). If **every** bar picked a Story every day on top of this, add about 3,000 pictures, 3,000–6,000
publishes and 1.5–3 GB a month per 100 bars. Still pictures only; Drawing needs no limit: those 3,000 are 6 minutes of CPU a month (C1).
The alcohol rules cost nothing to run (a table in the code). The automatic posts screen (C4) reads only when a partner opens it or taps a button;
nothing polls.

One run takes up to 25 rules and a post may go out up to 3 hours late, so about 75 rules can share one hour. Past that, raise `RULES_PER_RUN`; posts are left
out, never late.

Expected to fit current plans at 100 bars. Not chosen: automatic Reels (video on our servers), and a job every 15 minutes
(4× the runs, no benefit for day-before posts). E1 compares real numbers with this table.

## 9. Proposed standing rules (move to "Standing rules" once built)

- A selfie or chosen photo is never uploaded, logged or stored by us.
- Bar posts: the bar and the game lead; Hightop appears once, as "Powered by Hightop Challenge".
- A bar post is built only by `buildPostLayout` (`lib/promo/posts/`): plain data in, a spec out, no canvas. A style never names a game; a game is one
  entry in `promoTemplates.ts` and one in `postThemes.ts`. Which games a bar is offered is decided only by `postOptions.ts`. Change a design, then run `npm run posts:preview` and look at the sheets.
- A Reel is the post's Story in motion and ends on exactly that picture. A new block in a style says which `beat` it arrives on.
- A prize shown on a post always says how to win it. Prize words come from `promoPrizes.ts`.
- Every bar can use every post style. A missing logo or photo never blocks or hides one.
- A ready-made photo never passes for the bar's own place or menu, and its source and licence are recorded. It shows a place like our
  customers' (or the sport), never a concert (I30).
- Fonts other than Nunito appear only inside pictures.
- A new Venue Home game needs a player share entry **and** a bar design; a new prize kind must pass the matrix test.
- `lib/venueBrandStore.ts` is the only code that reads or writes `venue_brand` and its bucket. A picture goes on a bar's brand only after
  the server has opened the file. A changed picture is a new file name. Code that deletes a venue calls `removeVenueBrandFiles`.
- Text on a bar's color uses `brandInk(color)`, never a fixed color.
- Prize and schedule facts on an automatic post are read at posting time.
- `lib/inAppBrowser.ts` is the only code that recognises an app's own browser or builds a link out of it. That link is always a real `<a href>` with "Copy link" behind it, and
  no screen depends on it.
- A sign-up carried to another browser never includes the password, and starts at the email step at the latest.
- The setup screens' steps and words live only in `lib/ownerSetup.ts`. Every step can be skipped. A step is never offered where the venue can't finish it.
- Automatic posting creates rows and uses `lib/social/socialPosts.ts`; it never calls Meta itself.
- `lib/social/autopostRules.ts` is the only code that reads or writes `social_autopost_rules`. `next_run_at` is also the job's claim: every edit, pause or
  resume of a rule sets it to now (a pause changes `status`), and the job writes only while it still holds its own value.
- When a post goes out comes only from `autopostSlots.ts`; the screen's "next posts" use its `nextSlots`. Late is worse than missing: `publish_before` is
  checked just before the call Meta can't undo.
- One automatic post is one row per (venue, `occurrence_key`, provider, format). Only a clear refusal is tried again, once, in the same row; never `unconfirmed`.
- Code that edits or deletes a scheduled game calls `wakeAutopostRules(scheduleId)`.
- What names a drink is decided only in `lib/promo/drinkPrizes.ts`. A drink the state doesn't allow is on no post, caption or automatic post.
- Nothing posts to a bar's account unless that bar turned it on.
- The automatic posts screen shows what the job will do: its next posts use the job's slots, words and looks (`lib/social/advertise.ts`). Change one, change both.
- Saving a bar's choices never drops an account that is only broken or not yet picked.
- Which venues have Connect and Post now is decided only by `isSocialPostNowLive(venueId)` (`lib/social/flags.ts`). A connection problem is one sentence and one button.
- Alcohol rules live only in `lib/alcoholRules.ts`. A state becomes `allowed` only after a second reading of its source. Every entry has an official source and a date; no source means `unconfirmed`,
  which is let through for now (I34) but is never recorded, or told to anyone, as "allowed by law". A refusal always says why.
- `sealed_only` = the ban covers drinks only (I35). A typed prize counts as a sealed bottle only if it says "sealed" or "unopened"; the ready-made "Bottle of Wine" always does.
- A drink prize is refused where the row is written (`lib/challengeCampaigns.ts`), so every way in is covered. Never block switching a prize off, or finishing one.
- "Not valid for alcohol" and "Sealed bottle, to go" are worked out when a prize is shown (`prizeAlcoholNote`), never stored. A new place that shows a prize's terms shows it too.
