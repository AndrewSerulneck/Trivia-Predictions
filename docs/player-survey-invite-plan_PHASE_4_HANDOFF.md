# Player Survey Invite: Phase 4 handoff (the apps; both stores reviewing, 2026-12-22)

## For Andrew
**Submitted, not finished.** The pop up is still on the website only. It goes into the apps once both stores approve.
- **Apple:** iPhone app 2.0.2 is waiting for review. Same app, new age rating.
- **Google:** the new rating (Teen in the US) and the corrected Data safety page are in review. Google says up to 7 days, maybe longer.

**Needs you:** the question in §7, and your phone check of the website pop up.

**Other store deadlines, not part of this plan:** Google's location permission declaration by 2027-01-28; Google's trader status by
2027-02-01. Apple's two new rating questions (2027-01-12) are answered in 2.0.2.

## For the next agent (rest of Phase 4)

### 1. Goal and scope
Finish "Phase 4: the apps" in `docs/player-survey-invite-plan.md`: when both listings show the new rating, set
`PLAYER_SURVEY_INVITE=all`, redeploy, check real phones. Out of scope: points (R1), F7, F8, trader status, location declaration.

### 2. Starting state
- Branch `feat/player-survey-invite`. PR #113 is merged; later commits (docs, and the 2.0.2 version number) are local, not pushed.
  They go in the next PR that touches this plan.
- `PLAYER_SURVEY_INVITE=web` in Vercel production. No data, env or deploy change in this phase.
- **Apple:** version 2.0.2, build 4, `WAITING_FOR_REVIEW`, submission `878aac61-ac66-4d2d-beb3-a60dab1dddb4`, releases itself on
  approval. Archive and IPA in `~/Library/Caches/hightop-native/releases/` (`Hightop-Challenge-2.0.2-4.xcarchive`,
  `ios-app-store-2.0.2-4/App.ipa`, SHA-256 `591bd1e875e928e3c1bee8ff395a7f6d10ee376402a7467378728a7aee9766b0`).
- **Google:** "Content Rating" and "Data safety" under Changes in review; managed publishing is off, so approval publishes them.
  Android is still 2.0.1 (code 3).

### 3. Decisions and the answers given
P1 to P12 and D19 (up to 18+ is fine) stand. Andrew said yes on 2026-12-22 to the 2.0.2 release, the IARC terms with
andrew@hightopchallenge.com as contact, and correcting Data safety.

**Apple** (`ageRatingDeclarations/36aba618-ae90-4b2e-8715-545f5fdd8e87`): `matureOrSuggestiveThemes` FREQUENT_OR_INTENSE;
`alcoholTobaccoOrDrugUseOrReferences` and `profanityOrCrudeHumor` INFREQUENT_OR_MILD; `datingAndRelationships` and
`sharedLocation` false; the rest unchanged. The API's old scale now says `SEVENTEEN_PLUS` (live version: `TWELVE_PLUS`, shown to
the public as 13+). App Store Connect shows **16+** in 173 countries or regions (seen 2026-12-22);
the public listing changes when 2.0.2 goes live.

**Apple App Privacy** (published 2026-12-22 with his OK): "Other User Content" is now linked to the player, not used for tracking.

**Google rating** (category Game):

| Section | Answer |
|---|---|
| Violence | Yes, against humans, **referred to** only: realistic setting, no blood, no war setting (trivia about films, books, history) |
| Fear | No |
| Sexuality | Yes: innuendo in text; references to sexual activity without detail; sexual violence **referred to only** (two trivia lines) |
| Gambling | Yes: **playable bingo** (Prop Bingo). No cash or prizes of significant value |
| Language | Minor profanities, rarely |
| Controlled substance | Drugs: reference. Alcohol: reference, rarely |
| Bodily humor, digital purchases, all six Miscellaneous | No |

Results: US Teen (Violent References, Sexual Themes, Drug Reference); Australia 18+; Taiwan refused. Only the US is targeted, so
the others matter only if the app goes abroad.

**Google Data safety:** encrypted in transit Yes (was No). All collected, not shared, not ephemeral, required:

| Data | Purposes |
|---|---|
| Approximate location | App functionality, Analytics, Account management |
| Precise location | App functionality, Fraud prevention |
| User IDs | App functionality, Analytics, Account management |
| App interactions | App functionality, Analytics, Advertising (ad views and taps) |
| Other user-generated content (typed answers, survey included) | App functionality |
| Other actions (picks, cards, play) | App functionality, Analytics |
| Device or other IDs | App functionality, Developer communications, Fraud prevention |

Device IDs are "required" because Firebase makes one when the Android app starts; the app doesn't turn that off.

### 4. Files
Version 2.0.2: `native/package.json`, `native/capacitor.config.json`, `native/ios/App/App.xcodeproj/project.pbxproj` (build 4),
`native/android/app/build.gradle` (name only). Docs: this note, the plan, `docs/crowd-sourced-device-checklist.md`,
`docs/native-app-release-runbook.md`.

### 5. Facts and traps
- A new Apple version gets its **own** rating form with a new id: read `/v1/apps/6826962606/appInfos?include=ageRatingDeclaration`
  and PATCH the one whose state is `PREPARE_FOR_SUBMISSION`. The live one returns 409.
- Source says 2.0.2 on Android too, but none was built. The next Android build needs `versionCode` 4.
- **Crowd Sourced going public changes both ratings:** players then see each other's typed text
  (`docs/crowd-sourced-device-checklist.md` "Store ratings").
- In the app the `/api/ask` bot check may fail silently: the pop up closes at once after "Yes" (plan, Phase 4 step 4).
- App Privacy was changed in App Store Connect in Andrew's Chrome, where he signs in himself; it publishes at once, no review.

### 6. Checks
`npm run test`: 741 files, 10,506 passed, 13 skipped. Lint passes. `npx tsc --noEmit` reports 8 errors, all in generated `.next/`
files that still list the old Catchphrase pages; none in source. IPA checked: signature, 2.0.2 / 4, iPhone and iPad, production
push, associated domains. **Unverified:** the 2.0.2 build on a real phone, the public ratings, the bot check in the apps, and any
`player-web` row (none about 20 minutes after launch; not checked again).

### 7. Open question for Andrew
Apple's App Privacy also says "Precise Location" isn't linked to the player. Coordinates are discarded, but
`venue_presence_sessions` keeps each player's last distance from the venue, and `docs/native-app-store-submission-pack.md` §4
meant it as linked. OK to change it? Same page, same steps.

### 8. First steps
1. `node native/scripts/store-release.cjs asc-status` (want 2.0.2 `READY_FOR_SALE`), then look at both public listings. If Apple or
   Google rejected something, fix that first.
2. When both show the new rating, change the Vercel production value to `all`. `vercel env rm` is denied here, so if `vercel env`
   can't replace the value, ask Andrew to change it. Redeploy, then a real iPhone and a real Android.
3. Look for `player-web`, then `player-app`, in `crowd_survey_respondents.source`.

**Model / effort:** Sonnet 5.6 / medium, as the plan says. (This part ran on Opus 5.6.)
