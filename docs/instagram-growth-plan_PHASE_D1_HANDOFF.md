# Instagram growth plan — Phase D1 handoff (sign-up inside Instagram's browser)

**For Andrew:** a link tapped in a DM opens inside Instagram, not in Safari or Chrome. Sign-up now copes with that. **Not live**, and **your phone test (§8) is still to do**: only a
real phone shows what Instagram allows.
- **"Open in browser"** appears inside Instagram when location fails, on the payment page (for Apple Pay or Google Pay), and where a bar connects Instagram. Their answers
  come along; the password is typed again.
- **"Use my current location" can't hang any more.** Before, if Instagram never asked for the location, it said "Getting a fix…" forever.
- **We record who came from Instagram:** use `hightopchallenge.com/owner/signup?ref=instagram` in the bio and in messages.
- **Worth knowing:** their answers (name, email, address) travel inside the "Open in browser" link, so Instagram handles that link. Our server never sees or logs that part.

## For the next agent

### 1. What's next
D1's phone test (§8), then fix what it shows. Next to build: **D2** (Sonnet 5.6 / low): the texts Andrew pastes into Meta's own tool; no code. **D3** (Sonnet 5.6 / high) builds on this phase.
Out of scope here: D2's texts, the after-payment screens (D3), a DM bot (D4), shipping (D-Ship).

### 2. State
- Branch `feat/instagram-signup`, worktree `.claude/worktrees/instagram-signup`, local and **not pushed**. It was cut from `feat/social-autopost` (`67ac2b5c`), so it also carries that
  branch's two unpushed commits (C-Ship notes, L2). Whichever ships first takes them along.
- **Migration `20261228040000_venue_signup_source.sql`: not in production when this was committed** (the permission check stopped the push). The dry run listed only this file. Check with
  `supabase migration list --remote=pkmxupsayzshvpirkaav`; if it's missing, run `supabase db push --remote=pkmxupsayzshvpirkaav`. It adds one empty column. Undo is in the file's header.
- **It must be in production before this code ships.** Without the column, a sign-up that came with `?ref=instagram` fails (one without `?ref=` still works).
- No env var, cron, new API route or running cost. No data was changed.

### 3. Decisions
- **"Open in browser" shows only where Instagram gets in the way**, as the plan says, not on every screen: each trip out costs people.
- **The answers travel in the link after `#`**, not through our database: nothing about a person is stored before the last step (signup plan §3). Never the password. The page removes them
  from the address at once.
- A carried-over sign-up starts at the email step at the latest, so a prepared link can't slip someone else's email past the person.
- **From the payment page the link goes to sign-in**, then back to payment. No automatic sign-in link: whoever held it would be in the account.
- Inside these browsers, "Leave signup" no longer asks first; it keeps the answers in the tab. Some in-app browsers never show such a question, and the button would then do nothing.
- `?ref=` is `instagram` or `facebook`; anything else is ignored, never refused. On a claimed venue the first answer stays.
- `venues.signup_source` can be read by players' browsers, like most of `venues`. It isn't sensitive.

### 4. Files
- `lib/inAppBrowser.ts`: the only place that recognises Instagram, Threads and Facebook (`inAppBrowserOf`) and builds the links out (`openInBrowserHref`).
- `components/owner/OpenInBrowser.tsx`: the button and "Copy link instead"; `useInAppBrowser`. **D3 should reuse it** next to Connect.
- `components/signup/signupDraft.ts`: `signupHandoffPath`, `takeSignupHandoff`, `readSignupSource`. Used by `SignupWizard.tsx`, `AddressStep`, `GeofenceStep`.
- `lib/positionRequest.ts`: `requestPosition`, a location request that gives up after 25 seconds but still takes a late answer. Used by `AddressStep` and the shared `GeofenceEditor`
  (admin and Venue Location too), which also has a new `locateHelp` prop.
- `lib/signupSource.ts`, `lib/admin.ts` (`createAdminVenue`), `app/api/owner/signup/route.ts` (step 4c for a claimed venue).
- `app/owner/billing/setup/page.tsx` and `components/owner/advertise/AdvertiseAccounts.tsx`: the button.
- Tests: `tests/signup-in-app-browser.test.ts`, additions to `tests/api.owner.signup.test.ts`, `tests/browser/signup-in-app.mjs`.

### 5. Facts and traps
- **The links out are undocumented** and were reported working by other developers, not by Meta or Apple: iPhone `instagram://extbrowser/?url=…`
  ([test report, updated 2026-12-23](https://plugwith.me/blog/what-escapes-instagram-in-app-browser-in-2026/)); Android `intent://…;package=com.android.chrome`. `x-safari-https://` is
  reported as blocked by Instagram ([report](https://dev.to/jplogix/escaping-instagrams-in-app-browser-on-ios-and-why-its-so-hard-58om)); we use it only for Facebook.
- They work only from a real tap on a real link. Instagram silently drops one opened from code. Keep it an `<a href>`.
- Apple Pay and Google Pay are reported missing in Instagram's browser ([discussion](https://github.com/stripe/stripe-node/discussions/2775), not answered by Stripe). Typing a card should work.
- Meta stopped supporting Facebook Login in Android web views in 2021. We found nothing about Instagram's own browser.
- The Instagram browser and Safari or Chrome don't share a sign-in. A bar that signs up inside Instagram signs in again later, with its password.
- "Check ↗" on the map step opens Google Maps in a new tab; inside Instagram it may replace the page. Untested.
- A Vercel preview is no good for the phone test: it asks for a Vercel sign-in inside Instagram, and it uses the production database.
- The Supabase CLI needs `--remote=pkmxupsayzshvpirkaav` in this worktree.

### 6. Checks
- `npm run test` (11,746 passed, 13 skipped), `npm run lint`, `npx tsc --noEmit`, `npm run build`: pass. `/verify` covers game pages only, so the browser walk below stands in for it.
- `node tests/browser/signup-in-app.mjs [folder]` (about 30 seconds; starts its own `next dev` on port 3417, fakes every API answer, needs a worktree without `.env.local`): the whole sign-up
  with Instagram's iPhone and Android user agents, in Safari's and Chrome's engines: location fails → link → the other browser → same answers, no password, clean address → payment page.
- **Not checked:** a real phone, Instagram itself, Stripe's page, a real payment, connecting Facebook.

### 7. Open for Andrew
1. The phone test (§8).
2. Ship D1 on its own once the test's first half is done, or wait for D2 and D3? The new buttons can only be tried on the live site.

### 8. Andrew's phone test (about 10 minutes per phone; one iPhone, one Android)
Send yourself `https://hightopchallenge.com/owner/signup?ref=instagram` in an Instagram DM and tap it. **Stop at Stripe's page: don't pay.** Use an email that isn't a partner's.

**Works today, on the live site as it is:**
- [ ] 1. Typing a bar's name shows suggestions, and picking one fills in the address.
- [ ] 2. The map shows, and the pin can be dragged. The Next button stays above the keyboard and above Instagram's own bar.
- [ ] 3. "Use my current location": does Instagram ask? What happens after yes, and after no?
- [ ] 4. The password can be typed and shown. Does the phone offer to save it?
- [ ] 5. "Leave signup" (the arrow at the top): does a question appear?
- [ ] 6. On Stripe's page: is there a card form? Is there an Apple Pay or Google Pay button?
- [ ] 7. Go back from Stripe: are you still signed in, on "Set Up Your Subscription"?
- [ ] 8. Close Instagram's browser halfway through and tap the link again: are the answers still there? (We expect not.)
- [ ] 9. Finish with "Cancel and start over". It deletes the test sign-up.

**Only once D1 is live:**
- [ ] 10. Say no to location, then tap "Open in browser": does Safari or Chrome open, with your answers?
- [ ] 11. If nothing opens, "Copy link instead" and paste it in Safari or Chrome: same answers?
- [ ] 12. On the payment page, "Open in browser" → sign in → payment page, with Apple Pay or Google Pay on Stripe's page.

Paying and coming back needs Stripe's test mode off production, or a real payment you approve. Connecting Facebook inside Instagram waits on C2's live test.

### 9. First steps
1. Read Andrew's answers to §8; fix what broke; add each finding to §5.
2. If the links out don't work, change `lib/inAppBrowser.ts` only. "Copy link" already works without them.
3. Then D2.
