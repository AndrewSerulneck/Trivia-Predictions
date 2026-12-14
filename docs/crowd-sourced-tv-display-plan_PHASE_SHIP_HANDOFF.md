# Crowd Sourced TV display — Ship handoff (2026-12-14)

**For Andrew:** the TV screens for Crowd Sourced are merged and deploy with the site. The game is still switched off, so no
bar sees a change. A TV whose screen was picked with the remote keeps that screen; Crowd Sourced shows on TVs set to Auto.
Nothing needed from you until the rehearsal.

**What the merge with TV remote control decided**
- `lib/venueScreen.ts`: Crowd Sourced lives only in `selectAutoScreen`. A picked screen ignores it, after the same Live
  Trivia rules as before. The remote's menu has no Crowd Sourced entry (`lib/tvView.ts`); adding one is new work.
- `VenueScreenClient.tsx`: both Realtime channels set the poll pace; a new pick is asked for at once; no twinkles on
  Crowd Sourced or the waiting screen.
- Tests: the precedence order pin reads `selectAutoScreen`; a new case covers picked screens.

**Verified:** `npm run test` 717 files passed, 1 skipped (10,236 tests); lint and `npx tsc --noEmit` clean; production
has every migration (`supabase migration list`, 2026-12-14). No native shell change, so no store release.
**Not verified:** the merged screens in a browser or on a real TV.

**Next: Phase 8**, real-TV rehearsal (Sonnet 5.5 / medium; Andrew watches). First steps: set the hidden venue's TV to
**Auto**; turn sound on with one update of its `venues.screen_sound_enabled` to `true` (undo: `false`); check that the
remote's menu and Live Trivia pop-ups sit properly over the full-screen lobby and round.
