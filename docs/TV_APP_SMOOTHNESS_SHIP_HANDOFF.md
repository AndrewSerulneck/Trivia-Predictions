# TV app smoothness: Ship handoff

**For Andrew:** the new intro video, the faster remote menu and the faster screen switching are on the website (you
approved the video, 2026-12-18). The TVs load them from the live site. The store update is the next step.

**For the next agent:** Phases 3–7 and CR1.1–CR1.3 went to `main` in one PR from `feat/tv-smoothness` (2026-12-18); no
data, env or cron change. **Next: Release** (Sonnet 5.5 / medium), steps in `docs/tv-app-smoothness-plan.md` under
"CR1, Ship, 11, 12": check Fire OS vc6 (1.1.1) review status; no new Fire OS version, since CR1.x didn't change
`native-tv/`. Submit Vega 1.1.2 (b4) as built (`~/Library/Application Support/Hightop Challenge/releases/fire-tv/`);
Andrew may need to open the Amazon console page (`docs/TV_APP_SMOOTHNESS_PHASE_5_HANDOFF.md`). Record versions in the
plan. Then Phase 11 (real-TV check on the Fire OS stick, not yet done) and Phase 12 (cost compare ~2026-12-25).
