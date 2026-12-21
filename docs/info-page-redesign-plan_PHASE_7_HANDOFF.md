# /info redesign: Phase 7 handoff (2026-12-21)

## For Andrew
I checked the whole new /info page at phone, tablet and desktop widths, with only a keyboard, and with "reduce motion" on.
It held up. I fixed three small things: the footer email wrapped mid-word on phones; the hero background video kept
playing for people who asked their device to reduce motion (now it shows the still picture); and some grey footer/price
text was too faint (now lighter). Accessibility score went 95 → 100; speed stays about 99 on the page. Nothing is pushed
or live. Screenshots: `~/Desktop/info-redesign-phase7/` (390, 768, 1440 px, full page; Crowd Sourced card is off in
those because the switch is off in a plain build). Dev-server URL: none running (I stopped mine); run `npm run dev` and open
`/info`. Tell me anything you want changed; otherwise next is the code review.

## For the next agent
**Next:** CR1 (code review of Phases 3–7), Opus 5.5 / high. Then Phase 8 (ship, after Andrew's OK). Phase 5 (Snatchphrase card) still waits on the rename on `main`.
Out of scope: new copy, Snatchphrase.

**State:** branch `feat/info-fire-tv-mention`, local, unpushed; Phase 7 is the newest commit. No data, migration, env or native changes. `data/crowd-sourced/boards.json` is untracked and not ours.

**Changed:** `app/info/page.tsx` (footer Contact column `col-span-2 md:col-span-1`; every `text-slate-500` → `text-slate-400`);
`components/info/HeroVideo.tsx` (skips `play()` under `prefers-reduced-motion`, removed `autoPlay` attribute, added `<link rel="preload" as="image" fetchPriority="high">` for the poster);
new `tests/info-page-lookfeel-contract.test.ts` (2 tests).

**Facts and traps:**
- Poster preload matters: without it Lighthouse (mobile, simulated) picked the CSS-background poster as LCP at 4.9 s (perf 0.70–0.82); with it 2.2 s, perf 0.99. The old page's LCP was the h1 (1.2 s) because the poster was an inline style. Real (observed) LCP was ~160 ms either way.
- Lighthouse numbers are noisy run to run (main alone scored 1, 1, 0.76). Use medians.
- Axe contrast: `#64748b` on `#020617` is 4.23:1 and fails at 13 px; slate-400 passes. Don't reintroduce slate-500 text (test pins it).
- `<dialog>` focus: `closest('[role=dialog]')` is false for a native dialog; use `closest('dialog')`. Tab leaves the page to browser chrome (native behaviour), never to the background.
- Scratchpad clone: `git archive HEAD | tar -x` with only `--exclude` of anchored top-level paths (an unanchored `native` also removes `components/native`); `cp -cR node_modules` (a symlink breaks Turbopack); no `.env*`; `next build` works without env.
- Dev servers I started were stopped (ports 3462–3465). Scripts: scratchpad `audit.cjs`, `slice.cjs`, `kb.cjs`, `kb2.cjs` (not kept).

**Verified (production build of branch vs `main`, headless Chrome):**
- 360/390/768/1024/1440 px: no sideways scroll, no overflowing element, no console error, no text under 12 px, every image has alt. Slices at 390 and 1440 viewed by eye.
- Keyboard: 69 tab stops in a sensible order, a visible focus ring on every one; FAQ opens/closes with Enter/Space; games tabs move with arrows; card opens the dialog, focus enters it, stays in it, Escape closes it and returns focus to the card.
- Reduced motion: video paused, no running animations, nothing left invisible in view.
- Lighthouse mobile, 3 runs each — before (`main`): perf 1/1/0.76, a11y 0.95, best-practices 1, SEO 1; after: perf 0.99 ×3, a11y 1, best-practices 1, SEO 1, TBT ≤ 6 ms, CLS 0.
- `npm run test` (733 files, 10 392 tests) passed before the three fixes; after them `tsc`, `lint` and the info tests (5 files) pass. Full suite not re-run after the fixes (only `/info` files touched).

**Unverified:** a real phone; Crowd Sourced card at 768/1024 (flag was on only in the dev pass at 360–1440, looked fine); light mode (page is dark only).

**Open questions:** none.

**First steps for CR1:** `/code-review` of the branch vs `main`, record findings as CR1.x rows in `docs/info-page-redesign-plan.md`; confirm the whole-page `npm run test` again before Phase 8.
