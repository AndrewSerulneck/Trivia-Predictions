# Official store badges

Downloaded unchanged 2026-10-25; do not redraw, recolor, crop or distort.

- `app-store.svg`: https://developer.apple.com/assets/elements/badges/download-on-the-app-store.svg
- `google-play.png`: https://play.google.com/intl/en_us/badges/static/images/badges/en_badge_web_generic.png

Usage: [Apple guidelines](https://developer.apple.com/app-store/marketing/guidelines/),
[Google guidelines](https://partnermarketinghub.withgoogle.com/brands/google-play/google-play/lockups-icons-badges/).
Apple artwork displays at 40 px high; Google PNG includes clear space and displays at 60 px high.
Components provide additional space around badges. Mobile shows its device's store only; desktop Apple first.
Promotion stays disabled until both apps are available and verified listing URLs are configured.

## Amazon Appstore badge (added 2026-12-06, for the Hightop Challenge TV app)

- `amazon-appstore.png` (572×168): Amazon's official US "available at amazon appstore" badge, black version, downloaded
  unchanged from https://developer.amazon.com/support/legal/tuabg (source copies, black + white, PNG + EPS:
  `assets/partner-src/amazon-appstore-badge-english-*`). Use on dark backgrounds; the white version suits light ones.
- Link it only to the app's own listing, `FIRE_TV_APPSTORE_URL` in `lib/tvApp.ts` (never the store home page or
  anywhere else). Amazon requires the link to go to the store or to the app's detail page.
- Amazon's rules (Trademark Guidelines, last updated 2021-12-21): own website only (not social posts); show it by
  itself with reasonable space on every side; never change proportion, colour, font or contents; no background that
  hurts readability; never imply Amazon sponsors or endorses us (no "official partner"); use the latest version on that
  page; stop using it if the app leaves the store; not in print, TV ads, merch or inside an app.
- No numeric minimum size or clear space is published for this badge. Display it at least 40 px high (2× its smallest
  sensible size) with at least 12 px clear on every side.
- Wording near it: "Amazon Fire TV", "Fire TV Stick", "Amazon Appstore"; never "Firestick". Amazon asks that its
  trademarks be credited, so the page footer already carries the Amazon trademark notice if present; Phase 2 checks.
