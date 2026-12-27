# Instagram growth plan — Phase M2 handoff (Meta App Review)

**For Andrew:** the submission is written (`instagram-growth-plan_M2_SUBMISSION.md`). **Nothing is recorded or submitted.** Nothing changed
on the website. Needs you: (1) the live test (C2 handoff §7), (2) your OK for a reviewer login (pack §6), (3) record and press submit.

## For the next agent

- **Stopped here (2026-12-27):** pack written; M2 is not finished. `social_connections` and `social_posts` had 0 rows in production, so the live
  test had not run.
- **State:** branch `feat/social-autopost`, worktree `.claude/worktrees/partner-posts`, docs-only commit, not pushed. No code, data, env or deploy change.
  C3 was running in another session at the same time.
- **Next steps, in order:** record the live test results in the C2 handoff and fix failures; ask Andrew about the reviewer login; if yes,
  create an auth user with a new, unused email, a `venue_owners` row and one `venue_owner_venues` row for `venue-hightop-test` (never adopt an
  existing auth user; check how `app/api/owner/auth/register` builds these rows, and that the dashboard doesn't force billing for that login);
  sign in on the test site as it and confirm Share to social shows Post now; record the undo here.
- **Checked 2026-12-27:** privacy and terms 200 and the privacy page has the Instagram/Facebook section; data-deletion and deauthorize answer
  (400 to an unsigned POST); the test site's `/owner/login` loads without a Vercel sign-in (C2 handoff says it needs one).
- **Meta's rules** (read 2026-12-27): [submission guide](https://developers.facebook.com/docs/resp-plat-initiatives/individual-processes/app-review/submission-guide),
  [screen recordings](https://developers.facebook.com/docs/app-review/submission-guide/screen-recordings),
  [permissions](https://developers.facebook.com/docs/permissions). The `pages_*` entries were read only as a summary.
- **Traps:** the reviewer connecting on Hightop Test Bar replaces any connection saved there (one per venue and provider). Pushing to
  `preview/social-c2` during review changes what the reviewer sees. After approval, C-Ship must switch on production (same `SOCIAL_TOKEN_KEY`).
- **Model / effort:** Sonnet 5.6 / medium.
