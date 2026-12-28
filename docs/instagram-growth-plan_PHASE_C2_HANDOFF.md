# Instagram growth plan — Phase C2 handoff (Connect and Post now, our own venues)

**For Andrew:** "Post now" is back at the bottom of Share to social: connect Instagram and Facebook once, then post with one tap. Only your two
venues (Hightop Test Bar and Pacific Street) have it, and only on a private test site. No bar sees it and the live website is unchanged.
**What it needs from you: the live test in section 7** (about 20 minutes). It really posts to Hightop's Instagram and Facebook Page; delete the posts after.

## For the next agent

### 1. Where this phase stands, and what's next
**2026-12-27, evening:** the test site now runs `ec405694` (C1–C4 and M2's demo bar, not L1). The live test below is unchanged and still waits on the Page.

Code, tests and the test site are done. **Not done: the live test** (section 7). Nothing has ever been posted to Meta by this code, so treat every
Graph call as unproven until it passes. Production had 0 rows in `social_connections` and `social_posts` on 2026-12-27.
- **After the live test:** **M2** (Meta App Review; plan §7). Record the screencast on the same test site.
- **Can start now:** **C3** (automatic posting engine). It builds on the same publish step, so fix what the live test finds first if both are open.
- Out of scope until later: C4's screen, opening it to other bars (C-Ship, after M2), alcohol phases L1, L2, M3 (parked).

### 2. Starting state
- Branch `feat/social-autopost`, worktree `.claude/worktrees/partner-posts`. C2's code is `25804170`, then this docs commit. No PR; part C is one PR at C-Ship.
- The same code was pushed to `preview/social-c2` only to build the test site (previews are opt-in). Delete that remote branch after the live test and M2.
  To update the test site: commit, then `git push origin HEAD:refs/heads/preview/social-c2`.
- Test site: `https://hightop-challenge-git-preview-df895c-andrewserulnecks-projects.vercel.app` (needs Andrew's Vercel sign-in). It uses the **production database**.
- No migration, env var, cron or data change.
- Vercel env (names seen 2026-12-27): `NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED` and `SOCIAL_TOKEN_KEY` are **Preview only**; `META_PARTNER_APP_SECRET` is Production and Preview.

### 3. Decisions
- **The list of venues is code, not an env var** (`SOCIAL_POST_NOW_VENUES`): each bar added is a reviewed change, pinned by a contract test. The ids are the two
  venues on Andrew's own partner login (read from production). `SOCIAL_POST_NOW_ON_SHEET` is gone; an unlisted venue is sealed exactly as before (404).
- **D38 kept:** the caption box is inside Post now. While it shows, the sheet's "Copy caption" is hidden, so the caption isn't there twice.
- **Connecting saves the @name** only when the venue has none. It then also shows on players' shared pictures ("On shared pictures" is on by default).
- Graph API stays v26.0. Meta's examples now say v27.0 (2026-12-27); nothing we use changed.

### 4. Files
- `lib/social/flags.ts`: `isSocialPostNowLive(venueId)`, the one gate for the sheet and the routes. Only the login callback also asks `isSocialPublishEnabled()`,
  because it learns the venue from the signed state.
- `lib/social/ownerSocialGuard.ts`, `app/api/owner/social/meta/{connect,callback}/route.ts`: use it.
- `lib/promo/promoCopy.ts` `SOCIAL_POST_COPY.results`: each problem is `{ at, text }`: one sentence, and the row it belongs to (`both` = nothing connected).
- `components/owner/social/SocialPostNowPanel.tsx`: shows that sentence with one "Connect again" button. `ShareToSocialSheet.tsx` renders the panel.
- `lib/venueShareDetailsStore.ts` `fillInstagramHandle`, called from `saveSocialConnections` (every way of connecting goes through it; best effort).
- `app/owner/dashboard/page.tsx`: opens on `?socialVenue=`.

**Fixed on the way:** coming back from Meta opened the login's first venue, not the one being connected; a login that took over 10 minutes came back with no
message; a refused account pick said "connect again" with no button for it.

### 5. Facts and traps
- `SOCIAL_TOKEN_KEY` encrypts saved connections. Production must get the **same** value at C-Ship, or connections made on the test site can't be read there
  (the bar would have to reconnect). Its value is in `.env.local`; never print it.
- Until App Review, Meta lets only people with a role on our Meta app connect.
- Meta's API doesn't say which business owns our app. Andrew checks (section 7, step 1).
- Disconnecting the last connection also removes our app from that Facebook login, on purpose.
- C3's new route must export `maxDuration = 90` if it can claim a post, and be added to the list in `tests/social-publish-contract.test.ts`.

### 6. What was checked
- 11,462 tests passed (13 skipped), `npm run lint`, `npx tsc --noEmit`, `npm run build`.
- `node tests/browser/share-to-social.mjs [folder]` (Chrome 390 px, Safari's engine 350 px) now also covers Post now: a connection problem, then connected and posted, against
  a stand-in for our routes.
- The built site and the test site, signed out: our venue 401 / sent to sign-in, any other venue 404.
- Live site: Meta's deauthorize and data-deletion addresses answer; our Meta app's name, privacy and terms links are set.
- **Not checked:** any real login or post.

### 7. The live test (Andrew)
**Set up, once, at developers.facebook.com → Hightop Challenge for Venues:**
1. App settings → Basic: the business shown is the verified one (Hightop Challenge LLC).
2. Facebook Login for Business → Settings → **Valid OAuth Redirect URIs**: add
   `https://hightop-challenge-git-preview-df895c-andrewserulnecks-projects.vercel.app/api/owner/social/meta/callback` and save.
3. Facebook Login for Business → Configurations → `Partner posting`: only `instagram_basic`, `instagram_content_publish`, `pages_show_list`,
   `pages_read_engagement`, `pages_manage_posts`.
4. Hightop's Instagram is a business account linked to the Hightop Facebook Page.

**Then on the test site's `/owner/dashboard`, on a computer, with your usual partner sign-in** (the picture will say the venue's name, so pick the one you'd rather show):
5. Share to social → Connect Instagram & Facebook → allow everything. *Expect:* back on the same venue, "@name" and the Page's name.
6. Post a **Post** to Instagram, then to Facebook. *Expect:* "Posted", and View opens it.
7. Post a **Story** to Instagram. 8. Make a **Reel** and post it to both (a minute or two; the cover should be the finished picture).
9. **Disconnect** Instagram, then connect again. *Expect:* posting works again.
10. Connect, but press Cancel at Facebook. *Expect:* one sentence and one "Connect again" button.
11. Connect with Instagram switched off in Facebook's window. *Expect:* the Instagram row says it was switched off.
12. If you have one to hand: a Facebook login with no Page, and an Instagram that is personal. *Expect:* one sentence saying what to switch.
13. Delete the test posts in Instagram and Facebook.

**Results (2026-12-27, Hightop Demo Bar):** step 12, a Facebook login with no Page: passed ("First switch Instagram to a business account and link it to
your Facebook Page.", "Connect again", nothing saved). The rest waits on Andrew's account getting access to Hightop's Page.

If something fails, note the step and the words on screen. An agent then reads the test site's logs (`[SocialMeta]`, `[SocialInstagram]`, `[SocialFacebook]`: error kind and code only).
If Facebook Reels fail, check Settings → Advanced → "Require App Secret" (runbook, Phase 6 setup).

### 8. First steps
- **If the live test is back:** record each step's result here, fix what failed with a test first, then M2.
- **C3 (Opus 5.6 / high):** read plan §7 C3 and `lib/social/socialPosts.ts`, then write the migration (`social_autopost_rules`; `rule_id`, `occurrence_key`,
  `publish_sent_at` and the unique index on `social_posts`).
