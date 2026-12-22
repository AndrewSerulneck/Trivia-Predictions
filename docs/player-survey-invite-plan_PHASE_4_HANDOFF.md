# Player Survey Invite: Phase 4 handoff (the apps, stopped part-way 2026-12-22)

## For Andrew
**Not finished.** The apps still don't show the pop up; the website still does. Neither store rating has changed.
- **Apple** won't let the rating change without a new app version (2.0.2, sent for review).
- **Google** asks for agreement to a rating body's terms (IARC) before its form opens. That needs your OK.
- **Google's Data safety page is wrong.** It tells people the app's data isn't encrypted, and lists only approximate location.

**Needs you:** the three answers in §7. Your phone check of the website pop up is also still open.

**Other store deadlines noticed, not part of this plan:** Apple's two new rating questions by 2027-01-12 (the 2.0.2 release answers
them); Google's location permission declaration by 2027-01-28; Google's trader status by 2027-02-01.

## For the next agent (rest of Phase 4)

### 1. Goal and scope
Finish "Phase 4: the apps" in `docs/player-survey-invite-plan.md`: both ratings, then `PLAYER_SURVEY_INVITE=all`, then real phones.
Out of scope: points (R1), F7, F8, trader status and the location declaration.

### 2. Starting state
Branch `feat/player-survey-invite`. PR #113 is merged; later commits on the branch are docs only, local, not pushed (they go in the
next PR that touches this plan). No code, data, env or store change in this phase. `PLAYER_SURVEY_INVITE=web` in Vercel production.
iOS 2.0.1 (build 3) and Google Play 2.0.1 (version code 3) are live.

### 3. Decisions
P1 to P12 and D19 (up to 18+ is fine) stand. Rating answers, chosen from the live question list and Apple's definitions:

| Apple field | Now | Send | Why |
|---|---|---|---|
| `matureOrSuggestiveThemes` | `NONE` | `FREQUENT_OR_INTENSE` | 13 of the 55 questions being asked now, 60 of all 741, are risqué. Gives 16+ |
| `alcoholTobaccoOrDrugUseOrReferences` | `NONE` | `INFREQUENT_OR_MILD` | A few questions mention drinking; games are played in bars |
| `profanityOrCrudeHumor` | `NONE` | `INFREQUENT_OR_MILD` | A few crude jokes in later sets |
| `datingAndRelationships` | blank | `false` | Means features that connect people. Required by 2027-01-12 |
| `sharedLocation` | blank | `false` | Players never see each other's location. Required by 2027-01-12 |

Leave the rest. `sexualContentOrNudity` stays `NONE`: Apple defines it as depictions of sexual behavior, and these questions only hint.
Google: answer the same facts; category Game; no nudity or sexual depictions, sexual innuendo yes, alcohol references yes, gambling
no, no chat. Its later pages weren't seen. Expect Teen or Mature.

### 4. Files
Docs only: this note, the plan, `docs/crowd-sourced-device-checklist.md` "Store ratings".

### 5. Facts and traps
- Apple: `PATCH /v1/ageRatingDeclarations/b3cd16c4-0d7b-4934-b71b-fded4ca5a843` (app `6826962606`) returned 409 `STATE_ERROR`. After a
  new version exists, read `/v1/apps/6826962606/appInfos?include=ageRatingDeclaration` again and use the editable one: its id may
  differ. The key works for this; `ascCall` in `native/scripts/store-release.cjs` signs the request. No command for it exists yet.
- Forum posts say a new version unlocks the form without a build or a review. No Apple page read says when the public rating then
  changes, so assume it changes when 2.0.2 is released, and check the listing before switching to `all`.
- Google has no API here for the rating. Play Console in Andrew's Chrome is signed in: App content → Actioned → Content ratings →
  Start new questionnaire. It was opened, nothing was entered.
- Google Data safety: the right answers are in `docs/native-app-store-submission-pack.md` §6, written 2026-10-25. Check them against
  the code first. Typed survey answers belong under the in-app content row.
- Apple App Privacy lists "User Content" as not linked. True for the survey, but the submission pack §4 meant it as **linked**,
  because game answers and picks are kept by player. Check it while 2.0.2 is open.
- In the app the `/api/ask` bot check may fail silently: the pop up closes at once after "Yes" (plan, Phase 4 step 4).

### 6. Checks
Read only: both public listings, both consoles, the question list, and `crowd_survey_respondents`. **No `player-web` row yet**, about
20 minutes after launch. Tests weren't run: docs only. Unverified: real phones, the apps' bot check, the ratings the stores will give.

### 7. Open questions for Andrew
1. Release iOS 2.0.2 with the new rating? Same app, new number.
2. Agree to the IARC Terms of Use, with andrew@hightopchallenge.com as the contact, and submit Google's rating?
3. Correct Google's Data safety form?

### 8. First steps
1. With his OK: 2.0.2 by `docs/native-app-release-runbook.md`, set the ratings in §3, submit. Do Google's two forms in the same visit.
2. When both listings show the new rating, set `PLAYER_SURVEY_INVITE=all`, redeploy, then a real iPhone and a real Android.
3. Look for `player-web`, then `player-app`, in `crowd_survey_respondents.source`.

**Model / effort:** Sonnet 5.6 / medium, as the plan says. (This part ran on Opus 5.6.)
