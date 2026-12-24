# Expenses, Phase 5 handoff: part-way (2026-12-24)

## For Andrew

Your three keys are saved in Vercel. The page is not live yet. It is waiting for Google, whose billing data so far only
reaches November 2. Nothing is needed from you for the release.

## For the next agent

### 1. Goal and scope
Finish **Phase 5** in `docs/expenses-plan.md`. Step 1 (keys) is done. Left: Phase 2 step 0 (Google's table), then steps 2
to 6 (release, live check, handoff). Out of scope: Phase 6, and moving any `tracked_from` back (D16, D17).

### 2. Starting state
- Branch `feat/expenses`, worktree `.claude/worktrees/expenses`. Local commits only; nothing pushed or deployed. On
  2026-12-24 it held everything in `origin/main`; merge `main` again before pushing.
- The database is as Phase B2 left it (`docs/expenses-plan_PHASE_B2_HANDOFF.md`, sections 2 and 5, including the undo).
- **Vercel Production env, added by Andrew on 2026-12-24**, all type Secret: `VERCEL_BILLING_TOKEN`, `OPENAI_ADMIN_KEY`,
  `GITHUB_BILLING_TOKEN`. With the five settings from Phase 2, all eight are there. They take effect at the next deploy.

### 3. Decisions
- Don't release until Google's table has all of November and matches the bill: November closes on its first read (F7).
- Agents never handle key values (D4). Andrew made and pasted them; the agent only filled in the rest of the forms.

### 4. Files
Only this note and the plan's status changed. No code.

### 5. Keys

| Name | Access | Expires |
|---|---|---|
| `VERCEL_BILLING_TOKEN` | His team, all projects | 2027-12-24 |
| `OPENAI_ADMIN_KEY` | Restricted: Usage API, read | Never |
| `GITHUB_BILLING_TOKEN` | Meant to be Plan: Read-only, no private repositories | About 2027-12-24; not seen by the agent, so confirm at github.com/settings/personal-access-tokens |

Google's table at 12:48 New York time on 2026-12-24: usage up to 2026-11-02 19:00 UTC, last export 2026-11-02 23:53 UTC.

### 6. Verified and not verified
- Verified: the three names are listed for Production as hidden secrets (`vercel env ls production`).
- **Not verified: that any key works.** The first test is the live page after release. If one is refused, its line says
  Unavailable and the rest still work; Andrew makes that key again.
- Tests were not run again: no code changed since Phase B2, where they all passed. Run `npm run test`,
  `npm run test:expenses-sql`, `npm run lint` and `npx tsc --noEmit` after merging `main`.

### 7. Waiting on
- Google, to finish filling the table. Past data can take up to 5 days, so by about 2026-12-29.
- Andrew: the questions in the private `backfill-findings.md`. They don't stop the release.

### 8. First steps, model and effort
**Opus 5.6 / medium.** `bq` on this Mac is signed in and can read the table. Its name is in the private findings file:

```
bq --project_id=hightop-challenge query --use_legacy_sql=false --maximum_bytes_billed=1000000000 \
  "SELECT invoice.month, MAX(usage_end_time), MAX(export_time) FROM \`<table>\` WHERE _PARTITIONTIME >= '2026-10-25' GROUP BY 1"
```

When usage runs past November 30, run the query in `lib/expenses/providers/google.ts` for `202611` and compare it with the
private file. If it matches, do steps 2 to 6. If the table hasn't filled by 2026-12-30, look at Google Cloud, Billing, Billing
export, and the end of step 1 in section 8 of `docs/expenses-plan_PHASE_2_HANDOFF.md`.
