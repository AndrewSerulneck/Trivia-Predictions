# Instagram growth plan — Phase M2 handoff (Meta App Review)

**For Andrew:** the Meta side is ready. **Nothing is posted, recorded or submitted.** Nothing changed on the website. Needs you: (1) sign in to the
test site in Chrome, (2) your OK for a demo bar for Meta's reviewer, and a password you choose, (3) someone to start the screen recording.

## For the next agent

- **Stopped here (2026-12-27):** pack written; M2 is not finished. `social_connections` and `social_posts` had 0 rows in production, so the live
  test had not run.
- **State:** branch `feat/social-autopost`, worktree `.claude/worktrees/partner-posts`, docs-only commit, not pushed. No code, data, env or deploy change.
  C3 was running in another session at the same time.
- **Andrew asked Claude to do all of M2 (2026-12-27)**, in his Chrome. Done: the test site's callback address was added to the Meta app's Valid OAuth
  Redirect URIs and saved (undo: remove it there). Checked: Basic settings, the `Partner posting` configuration (exactly our five permissions, user
  access token), the Publish page ("All required app settings are complete"). Every permission shows 0 API calls, so nothing can be submitted yet.
- **What stopped it:** the test site was signed out, and an agent must not type his password or make a session cookie for him. Chrome is signed in to
  Meta for Developers and to Instagram as @thehightopchallenge. `screencapture` failed from the agent's shell ("could not create image from rect"),
  probably macOS Screen Recording permission. The Chrome extension's GIF keeps only 50 frames, so it can't make the video.
- **Next steps, in order:** once he is signed in, run the C2 handoff §7 live test, record results there and fix failures; make the reviewer's venue
  and login (pack §6; one owner per venue, so not on `venue-hightop-test`) after his OK, with him choosing the password; update the test site; check
  Share to social shows Post now for that login; record the video; wait for Meta to count the calls (up to 2 days); submit. Record every undo here.
- **Trap:** signing in as an owner whose venue no longer exists deletes that login (`app/api/owner/auth/login/route.ts`), so remove the login before the venue.
- **Checked 2026-12-27:** privacy and terms 200 and the privacy page has the Instagram/Facebook section; data-deletion and deauthorize answer
  (400 to an unsigned POST); the test site's `/owner/login` loads without a Vercel sign-in (C2 handoff says it needs one).
- **Meta's rules** (read 2026-12-27): [submission guide](https://developers.facebook.com/docs/resp-plat-initiatives/individual-processes/app-review/submission-guide),
  [screen recordings](https://developers.facebook.com/docs/app-review/submission-guide/screen-recordings),
  [permissions](https://developers.facebook.com/docs/permissions). The `pages_*` entries were read only as a summary.
- **Traps:** the reviewer connecting on their venue replaces any connection saved there (one per venue and provider). Pushing to
  `preview/social-c2` during review changes what the reviewer sees. After approval, C-Ship must switch on production (same `SOCIAL_TOKEN_KEY`).
- **Model / effort:** Sonnet 5.6 / medium.
