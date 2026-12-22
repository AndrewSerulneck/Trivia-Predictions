# Player Survey Invite: Phase 4 handoff (on in the apps, 2026-12-22; phone check and store reviews left)

## For Andrew
**The pop up is on in both apps and on the website.** You turned it on before the stores finished reviewing.
- **Apple:** iPhone app 2.0.2 (16+) is waiting for review. Until it's live, the listing still shows 13+.
- **Google:** the Teen rating and the corrected Data safety page are in review. Until then the listing shows Everyone.

**Needs you:** open the app on a real iPhone and a real Android at a bar, tap "Yes", and see that questions appear. If the pop up
closes at once, tell the agent.

**Other store deadlines, not part of this plan:** Google's location permission declaration by 2027-01-28; Google's trader status by
2027-02-01. Apple's two new rating questions (2027-01-12) are answered in 2.0.2.

**Update, later on 2026-12-22:** Google published the changes above. Because Crowd Sourced is now public, iOS 2.0.2 was pulled,
corrected and resubmitted (submission `e356aeb5-27cb-4d52-8507-413e608eba7f`), and Google has a new rating in review. Details:
`docs/crowd-sourced-plan_PHASE_12.1_HANDOFF.md` §1. The review states below are the morning's.

## For the next agent (rest of Phase 4)

### 1. Goal and scope
Finish "Phase 4: the apps" in `docs/player-survey-invite-plan.md`: the real-phone check (step 4) and both store reviews. Out of
scope: points (R1), F7, F8, trader status, location declaration.

### 2. Starting state
- Branch `feat/player-survey-invite`. PR #113 is merged; later commits (docs, and the 2.0.2 version number) are local, not pushed.
  They go in the next PR that touches this plan.
- `PLAYER_SURVEY_INVITE=all` in Vercel production (was `web`), set 2026-12-22 with `vercel env update`, then `vercel redeploy` of the
  same commit (`7fde098b`). **Undo:** the same two commands with `web`. No data change.
- **Apple:** version 2.0.2, build 4, `WAITING_FOR_REVIEW`, submission `878aac61-ac66-4d2d-beb3-a60dab1dddb4`, releases itself on
  approval. Archive and IPA in `~/Library/Caches/hightop-native/releases/` (`Hightop-Challenge-2.0.2-4.xcarchive`,
  `ios-app-store-2.0.2-4/App.ipa`, SHA-256 `591bd1e875e928e3c1bee8ff395a7f6d10ee376402a7467378728a7aee9766b0`).
- **Google:** "Content Rating" and "Data safety" under Changes in review; managed publishing is off, so approval publishes them.
  Android is still 2.0.1 (code 3).

### 3. Decisions and the answers given
Andrew, 2026-12-22: "Just turn the pop ups on now", which overrides P8 (ratings first). The rest of P1 to P12, and D19 (up to
18+ is fine), stand. The same day he said yes to the 2.0.2 release, the IARC terms with andrew@hightopchallenge.com as contact,
and correcting Data safety.

**Apple** (`ageRatingDeclarations/36aba618-ae90-4b2e-8715-545f5fdd8e87`): `matureOrSuggestiveThemes` FREQUENT_OR_INTENSE;
`alcoholTobaccoOrDrugUseOrReferences` and `profanityOrCrudeHumor` INFREQUENT_OR_MILD; `datingAndRelationships` and
`sharedLocation` false; the rest unchanged. The API's old scale now says `SEVENTEEN_PLUS` (live version: `TWELVE_PLUS`, shown to
the public as 13+). App Store Connect shows **16+** in 173 countries or regions (seen 2026-12-22);
the public listing changes when 2.0.2 goes live.

**Apple App Privacy** (published 2026-12-22 with his OK): "Other User Content" and "Precise Location" are now linked to the
player (each player's last distance from the venue is kept in `venue_presence_sessions`); neither is used for tracking.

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
files that still list Snatchphrase’s old pages; none in source. IPA checked: signature, 2.0.2 / 4, iPhone and iPad, production
push, associated domains. The live venue page
(deployment `dpl_7ZkwQfS9MwqnAbiEHYiYiQoTe9a2`) carries `surveyInvite: "all"`, also when asked with the app's user agent.
**Unverified:** the pop up on a real phone, the bot check in the apps, the 2.0.2 build on a real phone, and the public ratings. No
`player-web` or `player-app` row existed at about 09:55 ET on 2026-12-22.

### 7. Open questions for Andrew
None. The phone checks above are his.

### 8. First steps
1. Look for `player-web` and `player-app` in `crowd_survey_respondents.source`. A `player-app` row proves the apps pass the bot check.
2. If the pop up closes at once after "Yes" in an app: set the switch back to `web`, redeploy, and add the phase the plan describes in
   Phase 4 step 4.
3. `node native/scripts/store-release.cjs asc-status` (want 2.0.2 `READY_FOR_SALE`), then look at both public listings. Fix any
   rejection.

**Model / effort:** Sonnet 5.6 / medium, as the plan says. (This part ran on Opus 5.6.)
