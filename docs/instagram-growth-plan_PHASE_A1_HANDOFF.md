# Instagram growth plan — Phase A1 handoff (camera message, sharing counts)

**For Andrew:** the iPhone app said its camera was "only" for QR codes. It now also mentions the victory selfie, and the privacy
page matches. Some share counts were being lost; that is fixed. None of this is live yet: it goes out with the selfie work.

## For the next agent
1. **Next phase:** A2 (filters), after Andrew picks looks in Phase 2. Until then **B1** (bar logo and photos) on
   `feat/partner-posts-v2`; its Account Settings row waits for the dashboard cleanup (`feat/partner-dashboard-cleanup`).
2. **State:** branch `feat/victory-selfie`, not pushed or deployed. No migration, no data change. The iPhone build is **not**
   made: A-Ship raises the version, releases it after A-CR, and waits until it is live before merging A3.
3. **Files:** `lib/analytics.ts` (`removeFromQueue`), `app/api/analytics/events/route.ts` (`writeFailed`, `isPermanentFailure`),
   `native/ios/App/App/Info.plist`, `AndroidManifest.xml` (comment only), `app/privacy/page.tsx`, `lib/legalInfo.ts` (date; set it to
   the ship date), `tests/analytics-events-delivery.test.ts`, `tests/native-app-contract.test.ts`.
4. **What was wrong** (applies to every analytics event, not only shares)
   - When a send finished, the queue was replaced with an old copy, so events recorded during the send vanished.
   - The server marked an event as seen before saving it, so after a database error the retry was skipped.
   - One event the database rejects held back the whole batch. It is now logged and dropped; the rest are saved.
5. **What the counts say:** production has only 3 share events in total (read-only query, 2026-12-25). The lost events explain some
   of that, not how much. Expect low numbers; compare again after A ships.
6. **Events A3 needs.** Existing: opened, camera result, captured, attempted, completed (with status), fallback used. **Missing:**
   whether the picture was a selfie, a chosen photo or a design. A2 already needs a migration to add `snatchphrase` to
   `story_share_events_game_type_valid`; add a nullable `picture_kind` (`selfie`, `photo`, `design`) column in the same one.
7. **Checks:** 10,904 tests pass (run as `npx vitest run --shard=n/3 --maxWorkers=3` side by side), lint and typecheck clean. In
   Chromium with the server mocked, an event recorded mid-send went out with the next send. Not checked: a real iPhone.
8. App Store privacy answers live in App Store Connect and were **not** checked. A-Ship: photos are not collected, so no change is
   expected; confirm.
