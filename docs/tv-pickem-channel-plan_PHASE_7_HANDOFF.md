# Pick 'Em TV channel, Phase 7 handoff (the app offer), 2026-12-26

**For Andrew:** a player in a phone browser now sees "Get the app" with the store badge under the games, on both Pick 'Em
screens, once they have a saved pick. The × removes it for good. **The general app banner no longer shows on the two Pick 'Em
screens**, so nothing asks before the first pick. **Nothing is live yet** (Phase 9).

**For the next agent** (small phase, so a short note):

- **Changed:** `lib/appStorePromotion.ts` (`pickem` and `nfl-pickem` added to `PLAYER_PROMOTION_PATH_PATTERN`; new
  `pickEmOfferStore`), `components/native/AppStorePromotion.tsx` (`PickEmAppOffer`; the dismiss write is shared with the
  banner), `components/pickem/PickEmGameList.tsx`, `components/nfl-pickem/NFLPickEmGameList.tsx`,
  `tests/lib.app-store-promotion.test.ts`. No server change, request, migration or env var.
- **Rules as built:** "a saved pick" is one saved in this visit or one the server already had, so a returning player sees it
  too. It uses the banner's dismiss key, so dismissing either hides both on Android. Only where a banner would have shown:
  Android, or Safari on iPhone and iPad. Never in the app or an installed web app.
- **Placement:** under the games, not above them (above would push the games down under the player's thumb). On a full NFL
  week that is below the last game. Move it if Andrew wants it seen sooner.
- **Verified:** `npm run test`, `npm run lint`, `npx tsc --noEmit`. In headless Chrome from a scratch copy with no `.env*`
  and mocked routes, both screens, Android 390 px and iPhone 350 px: no offer or banner before a pick, offer after it, gone
  after × and after a reload, no sideways scroll, no page errors. **Not checked:** a real phone (Phase 10).
- **Existing, not from this phase:** on NFL Pick 'Em a first pick moves the tapped game down about 36 px (the week summary
  above it grows). Same with the offer switched off.
- **For Phase 8:** on iPhone, arriving from Venue Home without a page load, Safari may keep showing its own banner that it
  drew on the earlier page. Not checked on a device; Crowd Sourced has the same.
- **Branch:** `feat/tv-pickem-channel`, committed locally, not pushed. Phase 4's migration is still not applied.
- **Next:** Phase 8, the code review (`/code-review high`, Opus 5.6 / high).
