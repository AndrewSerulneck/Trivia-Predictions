# Fire TV plan — Phase 14.1 handoff (submit the Vega build)

**Date:** 2026-12-01 · **Status:** prepared; waits on Andrew's upload · **Model:** Claude Opus 5.5 (the plan's model).

## Summary for Andrew

- The Vega app is ready to upload. **Nothing has been sent to Amazon:** their submission API takes Android apps only, so the
  upload is yours (about 10 minutes): `docs/fire-tv-app-plan.md`, "Andrew's steps → Phase 14.1".
- You decided to submit first and test the store build (D43). It has never run on a real stick.
- **Two things to know:** partners can see the listing (`/owner/display` links to it), and its text says "The screen never
  goes to sleep or the screensaver", which is unproven on Vega sticks.
- **Needs you:** the upload; then Amazon's answer; then a Vega stick.

## For the next agent

**Update, 2026-12-01 (submitted):** Andrew uploaded `hightop-challenge-tv-vega-1.0.0-b1.vpkg` in the console (Vega OS track). App ID `amzn1.devportal.mobileapp.40a765b23bb84ce49109cafe420be156`; release ID `amzn1.devportal.apprelease.07e94ab9e2fa46f29a4979c5183c6bc8`. Built with Vega SDK 2.0.15159 (Amazon requires 0.20+). Testing instructions: the `listing.md` block with the both-OS last paragraph. Waiting on Amazon's answer; then Phase 14.2.

**Update, 2026-12-01 (later session):** PR #73 merged (`e6860ef9`), so §2's "one PR" is done. Still **not submitted**: that
session had no browser control and the API takes Android only. Preflight before upload, all read-only: both package copies
match the sha256 in §2; inside the `.vpkg`: id `com.hightopchallenge.tv`, 1.0.0 build 1, OS min/target 2.0, signature files
present, start URL `https://hightopchallenge.com/tv-app`. Production: `/tv-app` and `/tv-app?demo=1` answer 200; display code
`J6NK` resolves to `venue-hightop-test` (API and `/tv/J6NK`). Not checked: pages rendered in a browser, anything in the console.
This note is a local commit on `feat/fire-tv-vega`, not pushed (docs only; goes with the next PR that touches this plan).

**API rechecked 2026-12-01 at Andrew's request: still can't submit Vega; don't re-derive.** `native-tv/scripts/release.cjs` uses
App Submission API v1, whose OpenAPI spec (amzndevresources.com/appsubapi/swagger-en/oas-en.yml) has only `/apks` upload
endpoints and no mention of VPKG, Vega or tracks; the Vega CLI has no publish command. Amazon staff, 2026-08-10: support
"is planned to be available by end of 2026" (community.amazondeveloper.com/t/27291). Recheck there before the next Vega
release. Don't try a `.vpkg` on the API: `POST /edits` opens a draft of the shared listing, which may disturb 1.0.1. The listing
text is shared by both tracks (and its "never goes to sleep" line with it); whether Vega can be submitted while a Fire
OS release is in review is not documented. The Vega reviewer notes in `listing.md` were reworded to be true for both OSes.
The only other route is a session with browser control on Andrew's signed-in console; this one had none.

### 1. Next phase
**Phase 14.2** (Andrew + agent, Sonnet 5.5 / medium; Opus 5.5 / high for a native fix): test the store build on a Vega
stick, fix what breaks. Out of scope: `native-tv/` (Fire OS), and the Fire OS release track.

### 2. Starting state
- Branch `feat/fire-tv-vega` from `main` `92e57051`: `6f82852e` (13), `c02da3a8` (13.1), then this docs commit. One PR
  carries all three; check `gh pr list --state all --head feat/fire-tv-vega` for whether it merged.
- Website: no code change. No migration, env var, cron or data change. Recurring cost: $0 new.
- `CLAUDE.md`, `AGENTS.md`, `.claude/settings.json` (modified) and `data/crowd-sourced/`, `docs/crowd-sourced-plan.md`
  (untracked) in the main checkout are not this plan's and are in no commit here.
- Package: `~/Library/Application Support/Hightop Challenge/releases/fire-tv/hightop-challenge-tv-vega-1.0.0-b1.vpkg`, sha256
  `710841853108c642942cda9a97a677ca60d462053856a713135b8a6caccced64`, 1.0.0 build 1, copied to `~/Downloads`. Not rebuilt.

### 3. Decisions
- **D43 (Andrew, 2026-12-01):** submit now, test once it's live. It replaces D42's test-first rule, not its yes to silent audio.
- All listed Vega models are ticked, so any stick can be used for 14.2. The earlier "only models you tested" can't apply.
- The Vega reviewer notes disclose the silent audio and don't claim "no screensaver".
- `native-tv-vega/src/config.ts`'s comment still describes D42. Left alone so the source matches the uploaded package.

### 4. Files
`docs/fire-tv-app-plan.md` (status, D43, rows 14.1 / 14.2, details, Andrew's steps), `docs/fire-tv-store/listing.md` ("Vega
OS release"), this file. No code.

### 5. Facts and traps (2026-12-01)
- Amazon's release notes: OS 2.0 is on all Vega sticks (Stick HD 2026, 4K Select, 4K 3rd Gen). Our manifest's minimum is 2.0.
- Pick 'Stick HD 2026' to buy; the 4K Select is reportedly discontinued.
- App Submission API: "The API supports Android apps only"; its schema has no track or VPKG. `GET /edits` and
  `/edits/previous` both return `200 {}`, which doesn't say whether 1.0.1 is approved.
- Amazon lists "a physical device to test your app on" as a submission requirement; no console attestation was found in its
  docs. A submitted or in-review release can be cancelled; an approved one can't be changed.
- Build numbers must rise with every VPKG. If the console refuses build 1, raise `BUILD_NUMBER` and run `scripts/build.sh Release`.
- Another developer's silent-audio app stopped about 33 minutes after launch on Vega 2.0, cause unknown
  (github.com/boothwall/boothwall-oss/issues/22). Not seen in our 75-minute run.

### 6. Verification
On this branch, 2026-12-01: `npm run test` 8,129 passed (13 skipped), `npm run lint` and `npx tsc --noEmit` clean. The package's
checksum matches 13.1's. Unverified: everything on a real stick (Phase 13.1 handoff §6), and Amazon's review.

### 7. Waiting on Andrew
The upload and the release ID; Amazon's answer; a Vega stick. Still open: 1.0.1's approval and Phases 5 and 12 (Fire OS stick).

### 8. First steps for Phase 14.2
1. Once approved, record the release ID in `docs/fire-tv-store/listing.md` and mark 14.1 done.
2. Andrew installs from the Appstore and runs "Andrew's steps → Phase 14.2".
3. If it fails, read the logs: `export PATH="$HOME/vega/bin:$PATH"`; stick on the same Wi-Fi and USB; Settings → My Fire TV →
   About → select the device name, press center 7 times → Developer options → Developer Mode; `vega devmode login` (Andrew clicks
   Allow); `vega devmode enable-device --code <code>` (expires in 5 minutes); `vega device list`. Then
   `vega exec vda shell "loggingctl log -f -o short_precise"`, and look for `Launching component: os://ambient` and `crashed with`.
4. A fix: raise `BUILD_NUMBER` in `native-tv-vega/src/config.ts`, `native-tv-vega/scripts/build.sh Release`, new upload.
