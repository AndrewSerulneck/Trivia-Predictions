# Native App — Device Checklist (Andrew)

Created in Phase 3 of `docs/native-app-store-plan.md` (2026-10-09); updated in Phase 3B.1 (same day) for
the **player-only app** (partners use the website, never the app). This is the standing check for the
iPhone and Android apps. Run it **after the website changes are deployed** (Vercel deploys `main`): most of
the app *is* the live website, so a test before the deploy tests the old site.

- **iPhone:** the test app called "Hightop Challenge" is already on your iPhone 16 Pro (installed
  2026-10-09, version 1.0.0). It's a free-provisioning build, so it **stops opening 7 days after it was
  installed**. If it won't open, ask the agent to reinstall it (the phone must be plugged in and unlocked).
- **Android:** the emulator `hightop_api36` on the Mac. Ask the agent to start it.
- Write ✅ or ❌ next to each line, plus a note for any ❌. A screenshot helps.

Steps marked **(iPhone)** or **(Android)** apply to that phone only.

## A. Opening the app

1. Tap the app icon. The **icon** is the Hightop Challenge logo on dark navy (not the blue Capacitor
   default). While it opens you see a **navy screen with the logo**, never a white flash.
2. It opens on the player sign-in, with **no "Home" button and no partner link** at the bottom (Phase 3B.1).
3. The status bar (clock, battery) is dark navy with white text, and nothing on the page sits under it.

## B. Location (iPhone: one question, not two)

4. **(iPhone)** Sign in as a normal (non-God-Mode) player and pick a venue. You are asked about location
   **once** ("Allow Hightop Challenge to use your location?"). Before Phase 3 a second box appeared:
   *"play.hightopchallenge.com would like to use your current location"*. That second box must not appear,
   on the sign-in or on any venue or game page.
5. **(iPhone)** In the phone's Settings → Hightop Challenge → Location, choose **Never**. Back in the app,
   the location screen shows the steps to turn it on in the phone's **Settings app** (not "tap the lock in
   your address bar"). Set it back to **While Using** afterwards.

## C. Back button (Android)

6. **(Android)** On the sign-in, tap **Create Account**. Press the phone's Back: you return to "How do you
   want to continue?" — the app does **not** close. (If the keyboard is open, the first Back only closes
   the keyboard. That's normal Android.)
7. **(Android)** Open Privacy from the player menu, press Back: you return to where you were.
8. **(Android)** On the player sign-in with nothing to go back to, press Back: the app goes to the
   background (like Home). Reopen it: it's where you left it.
9. **(Android)** As a player, open the venue menu (or any game's sheet/overlay). Press Back: the
   overlay closes first, before the page goes back.

## D. Things that open in the browser, not the app

10. **No partner page in the app.** Any link to a partner page (for example
    `hightopchallenge.com/owner/login`, or the TV page `hightopchallenge.com/tv`) opens in Safari/Chrome.
    If one is reached from inside the app some other way, the app shows **"The Partner Dashboard is on our
    website"** (or "The venue TV screen is on our website") with an **Open in browser** button that opens
    it. There is no sign-in, dashboard, billing or Subscribe screen anywhere in the app.
11. **Partners on the website are unchanged:** in mobile Safari/Chrome (not the app), sign in at
    `hightopchallenge.com/owner/login` and use the dashboard and Billing exactly as before.
12. Any link to `/info`, the FAQ or Advertise opens in Safari/Chrome. Privacy, Terms, Rules, Support and
    Delete Account stay **inside** the app.
13. A God Mode admin sign-in that goes to `/admin`: the app shows **"Admin opens in your browser"**.

## E. Legal pages keep app features (Android)

14. **(Android)** Open Privacy or Support from the player menu, press the phone's Back: you return to
    where you were. (Once the domain split is on, these pages live on `hightopchallenge.com`; this proves
    the app's bridge still reaches them.)

## F. Links and the join QR (only after the paid accounts — skip until then)

These need the paid Apple account and the Play Console (plan Phase 0), plus two Vercel settings
(`APPLE_TEAM_ID`, `ANDROID_APP_CERT_SHA256`). Until then, links open the browser as before.

15. With the app installed, scan the **join QR** on a coaster with the phone's Camera app: the **app**
    opens on the player sign-in.
16. Tap a partner link (a `hightopchallenge.com/owner/…` link in an email): it opens in **Safari/Chrome**,
    never the app.
17. Tap a `play.hightopchallenge.com` link in Messages: it opens in the app.

## G. Offline and the update screen

18. Turn on **Airplane Mode**, then tap something that loads a new page: "No connection — Try again".
    Turn Airplane Mode off, tap **Try again**: you're back on that page.
19. (Optional, you in the Vercel dashboard — agents may add env vars but not delete them.) Add
    `NATIVE_APP_MIN_VERSION` = `9.0.0` (Production), then **Redeploy**. Wait ~5 minutes and reopen the
    app: **"Please update Hightop Challenge"** covers the screen. Delete the variable, Redeploy again;
    within ~5 minutes the app opens normally.

## H. Still open from earlier phases

- Phase 2D/2E checks (`docs/native-app-store-plan_PHASE_2E_HANDOFF.md` §6), especially **Bingo turned
  sideways**. (The 2E remembered-partner launch was removed in Phase 3B.1 — skip those steps.)
- The Phase 2A per-item checklist (`docs/native-app-store-plan_PHASE_2A_DEVICE_CHECKLIST.md`, A1–A14).

## I. Phase 4 — share, buzz and QR scanner (rebuild the app AFTER the web deploy)

The buttons only appear once the website is deployed AND the app is rebuilt (`cd native && npx cap sync`,
then run from Xcode / Android Studio). The Android shell now needs Android 8 or newer (API 26).

20. **Invite a friend:** Category Blitz alone at a venue → "Invite a friend" opens the phone's share sheet
    with the join link. Cancel → nothing happens. In a phone browser → share sheet or "Link copied".
21. **Buzz:** a right Speed Trivia answer, a Bingo square, a Bingo win → a tap/buzz. With iOS Reduce Motion
    on → silence.
22. **Story picture (Android):** finish Live Trivia / Category Blitz, tap share on your story → the share
    sheet opens **with the picture attached** (Messages/WhatsApp show it). iPhone: same as before.
23. **Scan QR code** (player sign-in screen and venue list; app only, never in a browser): tap it → the
    camera permission question appears **now, not at launch** → allow → point at the printed join QR
    (`https://play.hightopchallenge.com`, e.g. `public/store/qr/hightop-challenge-qr.png` on another
    screen) → you stay put and see "That's the Hightop join code…".
24. Scan a QR for something else (a website, a Wi-Fi code) → "That's not a Hightop code." Nothing opens.
25. Tap the X to close the scanner → no message. Refuse the camera → "Camera access is off…".
26. (Optional) Scan a venue link `https://play.hightopchallenge.com/?v=<a real venue id>` → the app opens
    that venue's join step, same as the phone's Camera app does today.

## J. Phase 9 — "Share my win" (9a–9e; added 2026-10-22, plan Phase 9f)

**Best done after fix phases 9f.1 and 9f.3–9f.5 are deployed** (plan, "Phase 9f fix phases"; 9f.2 needs an app
rebuild): several of these checks fail today for known reasons (items 38, 41 are marked; 35 was fixed in 9f.1; 33 is the 9f.2 check). Do each item on four devices: **iPhone app, Android app,
iPhone Safari, Android Chrome** — write "app/web" in the Results table. The app needs a rebuild after the web
deploy for the in-app Instagram Story (9d) and the 9f.2 fix.

**Set up once:** on the Partner Dashboard of a venue you can play at, Game Settings → "On shared pictures" →
Change → enter your own Instagram handle, leave all three on → Save. Win something there (a Category Blitz round,
a Pick 'Em pick, or a prize in `/redeem-prizes`).

27. **No camera needed:** tap "Use a design" → the sheet opens on ready-made designs (Spotlight / Card / Night),
    no camera question. Switch Story ↔ Post → the pictures redraw at the new shape.
28. **The picture:** headline is "I just won … at <bar>!", the bar's name, street + city, your @handle under the
    name, a QR, and "hightopchallenge.com/app". Nothing is cut off on a small phone (iPhone SE if you have one).
29. **The QR:** post (or just save) a Story, then scan the QR on it from ANOTHER phone's camera → it opens
    `play.hightopchallenge.com` (the player sign-in) today; after the store launch, the right store.
30. **Copy caption + link:** tap it → "Copied". Paste into Notes → the headline, `@yourhandle`, and
    "Play on Hightop Challenge: https://hightopchallenge.com/app".
31. **Each destination:** Instagram Story, Instagram post, Facebook, X, Messages, Save, More. For each, note
    which app opens (or which share sheet), what hint the sheet shows, and what text arrives in the other app.
    Expected: every one copies the caption first; X and Messages carry the text with the picture; Save keeps
    the picture (in the app: the share sheet's "Save Image"). On a computer, X opens x.com in a new tab
    and the sheet says "Opening X with your caption." (not "Couldn't open X"; fixed in 9f.1).
32. **In-app Instagram Story (app only, Instagram installed):** Instagram's Story editor opens with the picture
    already in it. Add a link sticker → Paste → the app link appears.
33. **Same, iPhone app — the 9f.2 check** (needs the 9f.2 website change deployed AND a new app build on the
    phone; with only one of them it still fails). In Instagram's Story editor add a link sticker → Paste. Expected:
    the caption + link pastes (before 9f.2 nothing did). Record exactly what pastes. Two things to watch: (a) if
    nothing pastes, Instagram cleared the pasteboard when it read the picture → tell Claude to build 9f.2's
    honest-wording fallback; (b) the whole caption goes into the link field, not just the link — note whether
    Instagram accepts it or you have to delete the words before the `https://` (same on Android, item 32).
34. **In-app Instagram Story, Instagram NOT installed:** the button falls back to the share sheet (or, after
    9f.1, says "Instagram didn't open. Tap More…"). Nothing freezes.
35. **Double-tap Instagram Story quickly (fixed in 9f.1):** Instagram should open once.
36. **Selfie:** see §R below (A3 made it the main button).
37. **Back:** Android Back (app) from the designs → the sheet closes.
38. **Category Blitz finish screen (fixed in 9f.3):** open the sheet while the points count up → the
    designs draw once and stay (no endless grey placeholders); Share becomes tappable. Also: "Take a victory selfie", then "Design" →
    the thumbnails show (not broken pictures).
39. **Prize:** `/redeem-prizes` → "Use a design" on a won prize → "I just won $15 off my tab at <bar>!" (or "a
    Free Appetizer"). The picture shows the prize NAME only — no code, no QR to redeem, no card number.
40. **What a share shows (9e):** on the Partner Dashboard switch each choice and re-share, one at a time:
    name off → the headline has no " at <bar>" and no bar line; address off → no street/city; handle off → no
    @handle on the picture or in the caption, the nudge says "Tag <bar>"; all three off → only the win + the
    app panel.
41. **A change reaches players (fixed in 9f.4):** after a partner change, wait 10 minutes (or use a phone that
    hasn't opened that venue's home), then open a share from a game you reached WITHOUT going through the venue
    home first (a bookmark) → for a moment the sheet says "Getting your picture ready…" and the app buttons are
    greyed, then the picture shows the NEW choice. With Wi-Fi off on a phone that never visited the venue →
    the picture names no bar (only the win + the app panel), and still shares.
42. **Partner box:** the "On shared pictures" box appears on Schedule → Review, the Prize wizard's Confirm screen
    and Game Settings. Change in one → the others show it. A bad handle ("my bar!") → a plain message, nothing
    saved. Turn Wi-Fi off, open Game Settings → "Couldn't load this setting" and a "Try again" button (9f.5); turn Wi-Fi on, tap it → the setting loads. Switch venue (if you have two) → the box shows that venue's choices, never the other's half-edited ones.

## K. Phase 5 — push notifications (Android now; iPhone after Phase 5.2)

Needs the web deploy of Phase 5.1 AND an app rebuilt from `main` after it (the old app has no push plugin, so
it simply never asks). Use a normal player account, not God Mode.

43. **(Changed by 5.3 — the first ask is now the full-screen welcome, section L.)** After the welcome's **Not
    now**, a venue where you have 0 points → no "Want to know when you win?" card. Play any game until you have
    points, come back to Venue Home on a LATER launch → the card appears under the Live Trivia box.
44. **The ask:** tap **Turn on** → the phone asks "Allow Hightop Challenge to send you notifications?" → Allow →
    the card disappears with a buzz. **Not now** instead → the card stays away for 30 days.
45. **Menu:** open the menu → a **Notifications** block with three switches (Group games starting, Prizes,
    Results), all on. Turn **Results** off, close and reopen the menu → still off.
46. **A real push:** win a prize (or have one awarded) with the app in the background → within about a minute a
    notification with a small "H" icon. Tap it → the app opens on Redeem Prizes. Swipe the app away first and
    repeat → it still opens on Redeem Prizes.
47. **Live Trivia reminder:** at a venue whose Live Trivia starts within 30 minutes (the 5-minute check runs
    then), the last venue you used on this phone → "Live Trivia starts soon — 8:00 PM at <bar>. Tap to play."
    once, never twice for the same game.
48. **Blocked in Settings:** turn notifications off for the app in the phone's Settings → the menu says they are
    turned off in Settings; no card nags.
49. **Sign Out:** sign out from the menu → pushes stop for that account on this phone; the next person to sign
    in here is asked again (after their first points).
50. **Website untouched:** in Safari/Chrome (not the app) → no card, no Notifications block, Sign Out unchanged.

## L. Phase 5.3 — the welcome ask (rebuild not needed; web deploy only)

Needs the web deploy of 5.3. To see it again on a phone that already had it: delete and reinstall the app.

51. **Our screen first:** a fresh install, sign in, pick a venue → once Venue Home has loaded, a full screen
    "Want to know the moment you win?" with four lines (prizes, results, Live Trivia, and — since 5.4 — new
    games and prizes at your bars) and **Turn on** / **Not now**. Apple's/Android's own question has NOT appeared yet.
52. **Turn on:** tap it → now the phone's own question appears → Allow → the screen closes with a buzz; open the
    menu right away (same launch) → the Notifications block shows the four switches on.
53. **Not now** (on another fresh install): the screen closes, no phone question. Close the app fully and open it
    again → no welcome; once you have points, the "Want to know when you win?" card appears on Venue Home.
54. **No ad in the same visit:** on the launch that showed the welcome, no popup ad appears anywhere until you close
    and reopen the app. (Only checkable once a popup ad is live.)
55. **Android Back** on the welcome = Not now. **Website** (Safari/Chrome): never a welcome; popup ads unchanged.

## M. Phase 5.4 — "News from your bars" (web deploy only; no rebuild)

Needs the web deploy of 5.4. Use a bar where your player account has played (Pacific Street). The partner steps
are on the website's Partner Dashboard (never in the app).

56. **The switch:** in the app, open the menu → Notifications has a 4th switch, **News from your bars**, on.
57. **New game:** on the Partner Dashboard, schedule a new Live Trivia game at that bar → within a few seconds the
    phone shows "New game at Pacific Street" / "Live Trivia Thu, Oct 30 at 8:00 PM. Tap to see it." (or "every
    Thursday at 8:00 PM" for a weekly game). Tap it → the app opens that bar's Venue Home.
58. **New prize:** create a new prize there → "New prize at Pacific Street" / "Win a $25 gift card. Tap to see how."
59. **Only new things:** edit or delete an existing game or prize → no push.
60. **The switch works:** turn News from your bars off → create another game → no push. Turn it back on.
61. **Daily cap:** the 6th new game or prize at one bar on the same day → no push (5 a day per bar).

## N. Phase 5.5 — partner messages (web deploy only; no rebuild)

Needs the web deploy of 5.5, migration `20261023145024` applied, and `NEXT_PUBLIC_PARTNER_MESSAGES_ENABLED=true` in
Vercel Production followed by a Redeploy (it is off until then). Use the bar where your player account has played.
The compose box is on the website's Partner Dashboard (never in the app).

62. **The row:** Partner Dashboard → menu → **Message Your Players** (after Results). It says "2 messages left today."
63. **The filter:** type a web address (e.g. "see pacificstreet.com") → "Messages can't include links…"; a swear word →
    "That message has words we can't send…". Send stays refused in both cases.
64. **Send:** type a short message → Send → "Send this to your players?" → Yes, send it → "Sent to N phones." and the
    message appears under **Sent**; "1 message left today."
65. **The phone:** within a few seconds the phone shows a push titled with the bar's name and your message. Tap it →
    the app opens that bar's Venue Home with the message on top ("Message from …") and no popup ad.
66. **Report:** tap **Report this message** → **Report it?** → "Thanks. We'll take a look." Close → Venue Home as usual.
67. **The admin:** admin → Venues → **Partner messages** lists the message with its phones and 1 report. **Pause
    venue** → the dashboard says messages are paused; **Un-pause** → it can send again.
68. **The cap:** a 3rd message the same day is refused ("No messages left today…").
69. **The switch:** turn News from your bars off on the phone → send a message the next day → no push.

## Results

| # | iPhone | Android | Notes |
|---|---|---|---|
| | | | |


## O. Phase 4c / Part B — passkeys and paid signing (2026-10-25)

The paid-team app is **com.hightopchallenge.app** (team **2U7HMXGQM3**), not the old spike. Its actual development
profile expires **2027-10-23T12:00:55Z**; the free-build warning at the top is historical for the spike.

70. **iPhone native setup — PASS:** Andrew signed in as appreview, menu -> Set Up Passkey, approved Apple prompt;
    server records one backed-up passkey created 2026-10-25T14:32:18Z.
71. **iPhone native login — PASS after fix:** sign out -> Face ID / Touch ID -> approve -> appreview signed in.
    Originally falsely said no passkey saved because the DB rejected an account-less authentication challenge.
    Andrew approved migration 20261025150000; it is applied. No app rebuild needed for this correction.
72. **iPhone Safari — PASS:** https://play.hightopchallenge.com -> Face ID / Touch ID -> same native-created passkey
    signs in. Andrew confirmed; last_used_at advanced to 2026-10-25T14:42:43.933Z.
73. **Android capability — PASS; release flow OPEN:** rebuilt emulator app enables WebView app-mode passkeys and
    shows the sign-in control. Play signing fingerprint + association + selected verifier are now live (7aacf153;
    Google DAL checks pass). Still need a Play-installed build's setup/sign-in and cross-browser checks. Do not treat an API/capability check as a
    completed native authentication ceremony.
74. **Still OPEN:** prompt cancellation, biometrics-disabled/PIN fallback, iPad native passkeys, browser-first
    enrollment -> native sign-in, and the rest of docs/PASSKEY_CROSS_DEVICE_MATRIX.md.
75. **Still OPEN:** stay signed in across 7+ days without reinstalling, clearing storage or signing out. The annual
    provisioning profile only removes the old free-build expiry problem; it does not prove session persistence.

Handoffs: `docs/native-app-store-plan_PHASE_4C_HANDOFF.md`, `docs/native-app-store-plan_PHASE_2B_HANDOFF.md`.

## P. Share Your Win — effects and Animated Story (web deploy only; no rebuild; added 2026-11-11)

Plan: `docs/share-win-celebration-plan.md` (Phases 1–2). Win any game (or open a won prize) → **Use a design**. Do
this in Safari / Chrome on the phone AND in the app. Note the phone model and how long step 79 takes.

76. **Effects:** the four chips (Fireworks, Lasers, Confetti, Clapping) start off. Tap each: the big picture and the
    three small designs redraw within a second or two; nothing covers the words, the QR or the bar's panel.
77. **Still / Animated:** shows only on **Story** (Post hides it). **Animated** is greyed out until an effect is on.
78. **Making it:** turn on Fireworks + Lasers → **Animated** → "Making your Story… N%" with a bar → **Cancel** goes
    back to Still. Tap **Animated** again and let it finish.
79. **The video:** it plays on the sheet (about 5 s, no sound): lasers sweep in, fireworks launch and burst,
    confetti falls, hands clap, and it ends on the still picture. Write down how long making it took.
80. **Instagram Story:** tap it → the phone's share sheet opens with the video → Instagram → Story → the video plays
    there. (In the app the one-tap Instagram button sends pictures only; a video uses the share sheet, Phase 3.)
81. **Save:** Safari/Chrome downloads `hightop-…mp4` ("Video saved."); in the app the share sheet → **Save Video**
    puts it in Photos / Gallery. It plays there.
82. **Selfie:** Take a victory selfie → take it → turn on Confetti → Animated → the video shows your photo still
    with the confetti moving over it, never over your face.
83. **Old phone:** on an older phone (or iOS below 16.4) Still / Animated doesn't appear at all — that's correct.

| # | iPhone | Android | Notes |
|---|---|---|---|
| 76–83 | | | |

## Q. Share Your Win — the app's Instagram Story button sends the video (NEEDS AN APP REBUILD; added 2026-11-11)

Plan: `docs/share-win-celebration-plan.md` Phases 3–3.2. Only a NEW app build (with this change) does this; until it is
installed, item 80 above still applies. Do §P first. Install the new build from TestFlight / Play internal testing.
Instagram must be installed and signed in.

84. **Video, one tap:** in the app, Use a design → Fireworks → **Animated** → wait for the video → **Instagram Story**.
    Instagram opens straight in the Story editor with the video playing as the background (no share sheet). It is
    5 s and silent. Note whether Instagram stretches or crops it.
85. **The link still pastes (iPhone):** in that Story editor, add a **Link** sticker → Paste. The caption + link from
    the sheet is there (same as the picture, 9f.2).
86. **Picture still works:** back on the sheet, tap **Still** → **Instagram Story** → the picture opens in the Story
    editor as before.
87. **No Instagram:** uninstall Instagram (or use a phone without it) → Animated → **Instagram Story** opens the
    phone's share sheet with the video, never an error.
88. **Old build:** on a phone still running the previous app build, Animated → **Instagram Story** opens the share
    sheet (item 80), never Instagram with a blank or broken Story.
89. **No crash on repeat (Android):** share an Animated Story 3 times in a row, alternating **Instagram Story** and
    **More**. No crash and no long freeze.
90. **One video in the cache (Android, for a developer; Andrew can skip):** on the same phone,
    `adb shell run-as com.hightopchallenge.app ls -la cache/hightop-share` shows at most one `.mp4`.

| # | iPhone | Android | Notes |
|---|---|---|---|
| 84–88 | | | |
| 89–90 | n/a | | |

## R. Victory selfie (web deploy; the iPhone's camera wording needs the A-Ship app build; added 2026-12-26)

Plan: `docs/instagram-growth-plan.md` A3. Use a bar whose @name is on its shared pictures. Do 91–97 after one game win and
once after a prize win, in the app and in Safari / Chrome.

91. **Take a victory selfie:** the camera opens with the filter already on it. First time only: the phone asks to use the
    camera. Write down how long it takes to open, and whether it moves smoothly.
92. **Filters:** swipe the picture, then tap the names → House Lights, Champion Card, Bar Print. It never flashes black.
93. **Flip** to the back camera and back. The front one acts like a mirror; the back one doesn't.
94. **3 sec** → the big button → 3, 2, 1, picture. Press again while it counts → it stops.
95. **The picture:** same as the camera showed, words the right way round. Change filter and size; **Retake** → live camera.
96. **Instagram Story** (first, in blue) → post a real Story. The hint says "Copied @bar and the link"; pasting tags the bar.
97. **Photo** → pick one from the phone (try a sideways one and a HEIC from an iPhone) → same filters, right way up.
98. **Refuse the camera** → "Camera is off", with "Choose a photo" and "Use a design" both working. Turn it back on in
    settings → the camera opens.
99. **Leave and come back:** open the camera, go to the home screen, return → the picture is moving again. Close the sheet →
    the phone's camera light goes off.
100. **Back (Android):** during the count → stops it. From the picture → the camera. From the camera → the sheet closes.
101. **Many retakes (an older iPhone if you have one):** take the picture and tap **Retake** 15 times, changing the filter each
     time. Every picture still draws. If one is blank or says "That didn't work", write down which one (plan finding F10).

| # | iPhone app | Android app | Safari | Chrome | Notes |
|---|---|---|---|---|---|
| 91–97, game win | | | | | |
| 91–97, prize win | | | | | |
| 98–100 | | | | | |
| 101 | | n/a | | n/a | |
