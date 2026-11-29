# Fire TV plan — Phase 8 handoff (store link)

**For Andrew:** Venue Display now has "Get the Fire TV app", and the Fire Stick help lists the app first.

**For the next agent:** 2026-11-29, Opus 5.5 (plan named Haiku 5.5 / low; Andrew ran it in the open Opus session). Andrew
moved it ahead of Phase 5, so no real stick has been checked. Changed: `app/owner/display/page.tsx` and
`FIRE_TV_APPSTORE_URL` in `lib/tvApp.ts` (`https://www.amazon.com/dp/B0HSPFY1VD`, checked live). The Display URL, Connect
pages and app shell are unchanged; no cost, data or store release. Verified: tests, lint, typecheck, and the page in
Chromium at 350 and 1280 px (mocked data). Branch `feat/fire-tv-store-link`, one PR; check with `gh pr list --state all --head feat/fire-tv-store-link`.

**Facts from Amazon's API (2026-11-29):** 1.0.0 LIVE (release date 2026-11-28), 1.0.1 in REVIEW. Not targeted:
Stick 4K Select, Stick HD (2nd gen) and one of two "Stick 4K" entries (`error_supported_asset_type_incompatibility`;
apparently Vega), and Stick Gen 1 / Gen 2 (minSdk 25). 12 Fire tablets are targeted by mistake. Keywords were stored as single words without "hightop" or
"challenge". New apps can take 72 h to appear in search.

**Waiting on Andrew:** Phase 8c (keywords, tablets; Sonnet 5.5 / medium, after 1.0.1 clears review) and starting Phase 13
early were proposed, not approved. **Next:** Phase 5 (Sonnet 5.5 / medium): confirm 1.0.1 is live, then section G of
`docs/tv-display-physical-device-checklist.md` with the tester.
