# Instagram growth plan — Phase D-CR.1 handoff (late location, carried link)

**For Andrew:** four of the ten review findings are fixed. **Not live yet**; they ship with the rest of part D. No database change and no new cost.
- **A bar's pin no longer jumps.** If the phone's location arrives after the partner has moved the pin, picked another address or left the screen, it is ignored. This also covers
  the admin forms and Venue Location, which share the map. If nothing has changed, a slow answer still counts.
- **A link copied from Instagram works in a tab that already has sign-up open.** The answers appear and leave the address bar.
- "Copied" goes away when the answers change, so nobody pastes an old link.

**Needs you:** a yes to D-CR.2. Please still don't paste the Instagram answer "What does my bar need?": D-CR.2 corrects it.

## For the next agent

### 1. Next phase
**D-CR.2 (Sonnet 5.6 / medium), after Andrew's OK:** F28–F31, F33, F34. Findings: plan §6e. Fixes and tests: plan §7. Then **D-Ship** (Sonnet 5.6 / medium).
Out of scope: a DM bot (D4), opening Instagram to other bars (C-Ship, M2), any new screen.

### 2. Starting state
- Branch `feat/instagram-signup`, worktree `.claude/worktrees/instagram-signup`. This phase is one commit on top of `b4cc504a`. **Not pushed, no PR.**
- No migration, env var, data change or deploy. Production was neither read nor changed. D1's migration `20261228040000` was already in production.
- `origin/main` was at `cc6eac93` at the review; D-Ship merges it first (only the plan file conflicted in a trial).

### 3. Decisions
- **Pins are compared; requests aren't cancelled** (planned in D-CR). `lib/positionRequest.ts` is unchanged.
- **A resized circle doesn't make an answer late:** the pin moves and the new size stays.
- **A link that arrives while the sign-up is being sent is dropped,** but still removed from the address.
- **Added to the plan:** a carried link also cancels an "is this email taken?" check still running for the earlier answers. Otherwise its result moved the person past the email step,
  which a carried link must always stop at.

### 4. Files
- `components/admin/GeofenceEditor.tsx`: `currentRef` (pin and circle now); `useCurrentLocation` compares with it; closing the editor raises `gpsRequestRef`.
- `components/signup/steps/AddressStep.tsx`: `pinRef` and `openRef`, the same rule.
- `components/signup/SignupWizard.tsx`: `restore` is used on load and on `hashchange`; `sendingRef` (a submit is running); `answersRef` (which answers an email check was for).
- `components/owner/OpenInBrowser.tsx`: remembers the copied link itself.
- `components/signup/signupDraft.ts` (three arrow functions), `lib/signupSource.ts` (comment): F35.
- Tests: `tests/components.late-location.test.ts`, `tests/components.signup-carried-link.test.ts`, and a pasted-link step (2b) in `tests/browser/signup-in-app.mjs`.

### 5. Traps
- "Open in browser" needs an `https` page: `tests/components.signup-carried-link.test.ts` shows the jsdom setting D-CR.2's F29 test needs.
- In `tests/owner-setup.test.ts` the fake venue row needs `hidden: false`, or F28's fix makes every test there answer null.
- The browser keeps each venue's brand for the visit (`lib/venueBrandClient.ts`): a test that wants another brand needs another venue id.
- The lint rules refuse reassigning an outer variable inside a test component; keep the state outside and re-render, as `late-location` does.
- The browser walks start their own `next dev` and refuse to run where `.env.local` exists. Don't run one beside a build.

### 6. Checks
- New tests: 15. Before the fix 12 failed; the other 3 pin behaviour that must stay.
- `npm run test` (11,786 passed, 13 skipped), `npm run lint`, `npx tsc --noEmit` and `npm run build` pass. After the full run only a test's setup and one comment changed; the
  affected tests, lint and typecheck were run again.
- `node tests/browser/signup-in-app.mjs` passes in Safari's and Chrome's engines, pasted link included.
- **Not checked:** a real phone, Instagram itself, a real late location answer (faked in the tests).

### 7. Open questions for Andrew
1. OK to do D-CR.2?
2. Still waiting: his phone test (D1 handoff §8, 1–9 work on the live site now), and the Instagram texts (D2), minus the one answer above.

### 8. First steps
1. With his yes, D-CR.2: write its tests first and see them fail. Start with F28, the one that matters most.
2. Then D-Ship: merge `origin/main`, one push, one PR.
