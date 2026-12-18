# TV app smoothness: CR1.3 handoff

**For Andrew:** if a screen picked with the remote fails to load ahead of time, the TV's second try now gets the full
10 seconds instead of what was left over. Not live yet (goes out with Ship); no TV app update needed. Nothing needs you.

**For the next agent:** F3 fixed in `components/venue-screen/VenueScreenClient.tsx` `load`: the 10 s abort timer is
armed only just before the fallback `requestVenueScreenState`, not before `await preloaded`; `activeController` is
still set before the await. Inline, no new helper. Test added in `tests/tv-screen-switching.test.ts` ("a preload that
fails late…"), seen failing before the fix. `npm run test` (10,270 passed, 13 skipped), `npm run lint`,
`npx tsc --noEmit` clean; not tried on a TV (Phase 11). Branch `feat/tv-smoothness`, committed locally, not pushed; no
shell, data, env or cost change. **Next: Ship** (Sonnet 5.5 / medium): push, one PR for Phases 3–8 + CR1.1–CR1.3 to
`main`, `gh pr checks <n> --watch`, merge. Then Release (vc6 stays as is; Vega b4 needs no rebuild), then Phase 11.
