# Instagram growth plan — Phase D-Ship handoff (part D goes live)

**For Andrew:** part D ships in one PR: sign-up works inside Instagram's browser, the setup screens after paying, and the review fixes. It is live
once that PR is merged and Vercel's production build finishes. No new database change; no app release.
**Needs you:** (1) the phone test, [D1 handoff](instagram-growth-plan_PHASE_D1_HANDOFF.md) §8, steps 10–12, on one iPhone and one Android;
(2) paste the [D2 texts](instagram-growth-plan_D2_TEXTS.md) into Meta.

## For the next agent

**What shipped:** `feat/instagram-signup` (D1, D2, D3, D-CR, D-CR.1, D-CR.2) merged with `origin/main` at `cc6eac93`. Only the plan file
conflicted. D1's migration `20261228040000` was already in production. No env var or data change.

**Checked on the merged tree:** `npm run test` (803 files passed, 1 skipped), lint, `npx tsc --noEmit`, `npm run build`,
`node tests/browser/owner-welcome.mjs` and `advertise.mjs`. **Not checked:** a real phone or Instagram itself.

**Next:** Andrew's answers to the phone test. Fix what broke and add each finding to §5. If the links out don't work, change
`lib/inAppBrowser.ts` only. Part D's other phases are done; D4 (a DM bot) only if needed and with his OK. The plan's other open work is
C-Ship stage 1 (waits on his Facebook Page full control), then M2.
