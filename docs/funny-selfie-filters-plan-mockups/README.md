# Funny selfie filters: example art

The pictures behind [the look page](https://claude.ai/artifact/WodNGZaQMwAki4ybZfh3wk) (private), 2026-12-29. Not shipped code.

- `art.js`: Nerd, Brainiac and Dunce, each cartoon (`real = 0`) and realistic (`real = 1`), drawn from face points.
- `face-solo.json`: the real tracker's 478 points for `../instagram-growth-plan-mockups/photos/solo.jpg` (AI-made; nobody real), in photo pixels.
- `shoot.mjs`: draws them all: `node docs/funny-selfie-filters-plan-mockups/shoot.mjs`, then open `out/sheet.jpg`.

- `evil.js` + `faces-evil.json` + `shoot-evil.mjs`: the evil-genius Brainiac (needs `art.js` too). Head `mode` 1 = Veiny, 2 = Glass dome.
  `node docs/funny-selfie-filters-plan-mockups/shoot-evil.mjs`, then open `out/veiny.jpg` and `out/dome.jpg`.

- `props.js` + `shoot-props.mjs`: the redrawn Nerd (`kind` 0, whole scene) and the Crown (`kind` 1, on the real photo). Needs `art.js` and `evil.js`.
  `node docs/funny-selfie-filters-plan-mockups/shoot-props.mjs`, then open `out/nerd.jpg` and `out/crown.jpg`. Add `<folder> all 12` for moving frames.

Current picks, 2026-12-30: `dome`, `crown`, `nerd` (from `props.js`), `dunce-toon`. Rejected or replaced: `veiny`, and `art.js`'s own `brain` and `nerd`.

**Don't copy straight into the app.** It uses canvas `filter = "blur()"`, which Safari can't be relied on for and `tests/selfie-filters.test.ts`
forbids, and two Mac fonts (Chalkduster, Marker Felt) that phones don't have.
