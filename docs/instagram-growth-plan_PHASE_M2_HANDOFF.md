# Instagram growth plan — Phase M2 handoff (Meta App Review)

> **Update, 2026-12-27 (evening): where it stands now. This replaces anything below that disagrees.**
> - **Blocked on Facebook Page access.** Hightop's Page (the one `/info` links to) exists, but Andrew's Facebook account manages no Page, and the
>   business portfolio `1486933509989386` has no Page either. Whoever manages the Page must give his account full control and he must accept.
>   Then check that `@thehightopchallenge` is linked to that Page; Instagram can't connect without it.
> - **Made in production:** hidden venue Hightop Demo Bar (`venue-hightop-demo-bar`), its sign-in `meta-review@hightopchallenge.com` (Andrew has the
>   password; agents don't type it, because the test site uses the production database), and a weekly Live Trivia game, Tuesdays 7 PM from 2026-12-29.
>   Its street address was removed, because the suggested caption prints it. Undo: cancel the game, delete the sign-in, then the venue.
> - **Live test so far (C2 handoff section 7):** step 12, no Page: passed (one sentence, "Connect again", nothing saved). Everything else waits on the Page.
>   `social_connections` and `social_posts` are still empty.
> - **At Facebook's window:** use Edit settings, "Opt in to current Pages only", and pick only Hightop's Page.
> - **Branch:** `feat/social-m2-demo-bar`, worktree `.claude/worktrees/social-m2`, one code commit `44ebed11` on top of `7c730e4a`. It is what
>   `preview/social-c2` (the test site) runs. **Merge it into `feat/social-autopost` before pushing to `preview/social-c2` or opening the PR**,
>   or the demo bar loses Connect and Post now.
> - **Screen recording works:** `screencapture -x -V <seconds> <file.mov>` (checked, picture and video).
> - **Merged later the same evening:** this branch is in `feat/social-autopost` (`ec405694`), and the test site was rebuilt from it. Work there now.
> - **Next:** once he has the Page: C2 section 7 steps 5 to 11, delete the test posts, record, submit.
> - **Checked:** all tests, lint and typecheck pass at `44ebed11` (`node_modules` must be the partner-posts one: the main folder's lacks
>   `@napi-rs/canvas`). The demo bar's dashboard, scheduling and Share to social work while signed in.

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
