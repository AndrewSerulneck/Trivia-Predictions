# Meta App Review pack (Phase M2)

Test site: `https://hightop-challenge-git-preview-df895c-andrewserulnecks-projects.vercel.app` (no Vercel sign-in needed; it uses the real database).

## 1. Before you record

1. **Run the live test** (`instagram-growth-plan_PHASE_C2_HANDOFF.md` §7). Meta needs one successful call for each permission in the
   30 days before you submit, and the test makes them all. Meta can take 2 days to count them; the "Request advanced access" button is grey until then.
2. **App settings → Basic** (checked 2026-12-27, all set): app icon (1024×1024, no Meta logos), category "Business and Pages", privacy
   `https://hightopchallenge.com/privacy`, terms `https://hightopchallenge.com/terms`, data deletion
   `https://hightopchallenge.com/api/social/meta/data-deletion`.
3. **Disconnect both** Instagram and Facebook in Share to social, so Meta's permission screens show again.
4. Post now allows 10 posts a day per venue. If the live test used most of them, record the next day.

## 2. The recording

One video, on a computer. 1080p or better, screen width 1440 or less, English, no sound needed. Show the whole screen including the address bar.
Keep passwords hidden. Turn off notifications. Pause on each permission screen long enough to read it.

| # | Do this | Caption to add on screen | Shows |
|---|---|---|---|
| 1 | Start signed out: open `/owner/login`, sign in | A bar owner signs in to Hightop Challenge | |
| 2 | Partner Dashboard → **Share to social** | The owner makes a post about a game at their bar | |
| 3 | Pick a game and **Post**; wait for the picture | We make the picture. Nothing is posted yet | |
| 4 | **Connect Instagram & Facebook** → sign in to Facebook from signed out → choose the Page and Instagram account → allow | The owner chooses the accounts and grants permission | `pages_show_list`, `instagram_basic` |
| 5 | Back on the sheet: point at the @name and Page name | We show which accounts are connected | `pages_show_list`, `instagram_basic` |
| 6 | Edit the caption → **Post to Instagram** → **View on Instagram** | The owner presses Post. It appears on their Instagram | `instagram_content_publish` |
| 7 | **Post to Facebook** → **View on Facebook** | It appears on their Facebook Page | `pages_manage_posts` |
| 8 | Back on the sheet: point at **Recent posts** and the View link | We read back the post's link and status | `pages_read_engagement` |
| 9 | **Disconnect** both | The owner can disconnect at any time | |

## 3. Paste into each permission's box

Upload the same video to each.

**instagram_basic**
> Hightop Challenge is used by bars and restaurants to advertise their game nights. When a business owner connects, we read their Instagram professional account's ID and username. We show the username so the owner can confirm which account will receive posts, and use the ID to publish to that account. We don't read followers, other people's content or messages.

**instagram_content_publish**
> The business owner makes a picture or short video advertising a game at their venue, edits the caption, and presses "Post to Instagram" (feed post, Story or Reel). We publish that item to the business's own Instagram professional account. Nothing is published without the owner pressing the button.

**pages_show_list**
> After the owner signs in, we list the Facebook Pages they manage and granted, with each Page's linked Instagram account. This identifies the Page to post to and finds the Instagram account. If there is more than one, the owner picks.

**pages_read_engagement**
> We read the Page's name and linked Instagram account, and the processing status and link of posts our app just created, so we can tell the owner whether the post went out and give them a "View" link. We don't read comments, reactions or other people's data.

**pages_manage_posts**
> The business owner presses "Post to Facebook" to publish a picture or Reel advertising their game night to their own Facebook Page. We only create posts the owner asks for. We don't edit or delete existing Page posts.

## 4. "How to test" (Platform settings)

Replace the two blanks with the reviewer login (§6).

> 1. Open https://hightop-challenge-git-preview-df895c-andrewserulnecks-projects.vercel.app/owner/login
> 2. Sign in with email ______ and password ______. This is a test business account.
> 3. On the Partner Dashboard, press "Share to social". Choose a game and "Post".
> 4. At the bottom, press "Connect Instagram & Facebook". Use a Facebook account that manages a Page with a linked Instagram business or creator account, and allow all permissions.
> 5. Press "Post to Instagram", then "Post to Facebook". Use "View" to see each post.
> 6. Press "Disconnect" to remove the connection.

## 5. Other questions Meta asks

- **Who uses the app:** Clients (bars and restaurants).
- **Who processes the data:** Vercel (hosting), Supabase (database and file storage). The token is stored encrypted.
- **Retention and deletion:** as on the privacy page: disconnecting deletes the token; uploaded files are deleted after posting.

## 6. Reviewer login

The database allows one owner per venue (`venue_owner_venues_venue_id_key`), so the reviewer has a venue of their own: **Hightop Demo Bar**
(`venue-hightop-demo-bar`, hidden, no billing row, made in production 2026-12-27; its address is off its posts). It is on `SOCIAL_POST_NOW_VENUES`.

- **Sign-in:** `meta-review@hightopchallenge.com`. Andrew makes it, and chooses the password, with
  `node --env-file=.env.local scripts/create-meta-review-login.cjs`. The password is never saved in the repo or given to an agent.
- The live test and the recording use this same sign-in. Never give Meta your own partner or Facebook login.
- **After approval:** disconnect its accounts, delete the sign-in **first**, then the venue, then its id in `lib/social/flags.ts` and
  `tests/social-publish-contract.test.ts`, and the script.

While Meta is reviewing: don't update the test site, and don't connect your own accounts to the reviewer's venue.

## 7. What might get it sent back

- `business_management` is on the Meta app ("Ready for testing", seen 2026-12-27) but we never ask for it. Don't submit it unless the form refuses to go on without it.
- Meta's permissions page suggests the `pages_manage_posts` video should show creating, editing **and deleting** a post. Ours only creates.
  If Meta sends it back for that, we decide then whether to add Delete.
- The same page lists `pages_read_user_content` with `instagram_basic`. We don't ask for it. If the submission form insists on it, stop and tell Claude.
- The reviewer uses their own Facebook test account. A Page or Instagram account we haven't tried can show a problem the live test didn't.

Meta says a decision usually takes within a week; one outside report says about 20 days.
