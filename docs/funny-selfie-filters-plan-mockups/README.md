# Funny selfie filters: example art

The pictures behind [the look page](https://claude.ai/artifact/WodNGZaQMwAki4ybZfh3wk) (private), 2026-12-29. Not shipped code.

- `art.js`: Nerd, Brainiac and Dunce, each cartoon (`real = 0`) and realistic (`real = 1`), drawn from face points.
- `face-solo.json`: the real tracker's 478 points for `../instagram-growth-plan-mockups/photos/solo.jpg` (AI-made; nobody real), in photo pixels.
- `shoot.mjs`: draws them all: `node docs/funny-selfie-filters-plan-mockups/shoot.mjs`, then open `out/sheet.jpg`.

- `evil.js` + `faces-evil.json` + `shoot-evil.mjs`: the evil-genius Brainiac (needs `art.js` too). Head `mode` 1 = Veiny, 2 = Glass dome.
  `node docs/funny-selfie-filters-plan-mockups/shoot-evil.mjs`, then open `out/veiny.jpg` and `out/dome.jpg`.

- `props.js` + `heads.js` + `shoot-props.mjs`: Nerd (`kind` 0, whole scene), Crown (`kind` 1, on the real photo), Empty Head (`kind` 2, whole scene) and
  Brain Loading (`kind` 3, on the real photo). `heads.js` holds the last two's flat parts: desert, shirt, moths, sign, screen, window. Needs `art.js` and `evil.js`.
  `node docs/funny-selfie-filters-plan-mockups/shoot-props.mjs`, then open the pictures in `out/`. Add `<folder> all 12` for moving frames (Empty Head and Brain Loading use 24).

Current picks, 2026-12-30: `dome`, `crown`, `nerd` (from `props.js`), `empty`, `dunce-toon`. Mad Genius has no mockup: it was drawn straight in the app (`lib/faceFilters/wildHair.ts`). Rejected or replaced: `loading` (Andrew: "creepy"; the swipe demo still shows it), `veiny`, and `art.js`'s own `brain` and `nerd`.

The swipe tray (G21a) is a working model at the top of the look page: `swipe-demo.html` here is that page's source (its pictures are on the page, not in the repo).

**Don't copy straight into the app.** It uses canvas `filter = "blur()"`, which Safari can't be relied on for and `tests/selfie-filters.test.ts`
forbids, and two Mac fonts (Chalkduster, Marker Felt) that phones don't have.
