# Instagram growth plan — Phase A-CR.3 handoff (one bad event can't block the usage counts)

**For Andrew:** An event the database keeps refusing no longer holds up the usage counts behind it, and counts are no longer lost while the
database is down. **Not live yet**; it goes out with A-Ship. Nothing needs you.

**For the next agent:** Changed `app/api/analytics/events/route.ts` (a failed send answers 500 with `failedId` and `outage`; `userBelongsToVenue`
now throws when its read fails, which also covers story shares), `lib/analytics.ts` (`settleFailedSend`, give up at 6 refusals) and
`tests/analytics-events-delivery.test.ts` (4 new; 3 failed before the fix, the outage one guards the give-up rule). Full suite 10,999 passed,
13 skipped; `npx eslint .` and `npx tsc --noEmit` clean. No migration, data change, new request or timer. Branch `feat/victory-selfie`, worktree
`.claude/worktrees/victory-selfie`, committed, **not pushed**. B1 was being worked on in another session on 2026-12-26 (Opus 5.6 / high), meant for
its own branch `feat/partner-posts-v2`; expect to merge the plan doc. **Next: A-Ship** (Opus 5.6 / medium): iPhone release, push, PR, CI, merge,
live check, plus the unchecked items in the A-CR.2 handoff §6 (Live Trivia layout in a browser, a real phone, F10's 15 retakes).
