# Expenses, Phase 3 handoff (2026-12-24)

## For Andrew

The Expenses page is built (Admin, Operations, Expenses). You can add a cost and change one. It is **not live**: it goes
out in Phase 5. Players and partners see no change.

- A new price applies from the month you are looking at. Earlier months keep the old price. Filling in an unknown price
  fills the earlier months too.
- Your server price is entered, converted from euros at the 2026-12-24 rate. To match your card exactly, edit the line
  once the page is live.

**Needs you:** nothing for Phase 4.

## For the next agent

### 1. Goal and scope
Do **Phase 4** in `docs/expenses-plan.md`: code review of the whole branch (`git diff main...feat/expenses`). Findings
become phases 4.1 onward in that plan. Out of scope: keys, pushing, releasing (Phase 5).

### 2. Starting state
- Branch `feat/expenses`, worktree `.claude/worktrees/expenses`. Local commits only; nothing pushed or deployed.
- Database: as in the Phase 2 handoff, plus one change on 2026-12-24: the one fixed cost that had no price now has a
  name and price (script in the session scratchpad; guarded to rows with a null price). The private `seed.json` and
  findings file are updated to match. Undo: set that row's `amount_cents` back to null.
- Google's export table had still not arrived on 2026-12-24 at 10:37 New York time.

### 3. Decisions (Phase 3)
- A changed price, billing cycle or group splits the row at the month on screen (`startsNewPrice`). A name or end month
  edits it in place, as does a changed start month (a correction) or filling in an unknown price.
- Starts and Ends are month lists, using native `<select>`: the shared `AdminSelect` list was cut off inside the sheet.
- There is no delete. A wrongly added line can be ended, but still shows in its first month.

### 4. Files
| File | What it does |
|---|---|
| `app/api/admin/expenses/route.ts` | GET a month; GET `?refresh=1` reads stale services; POST adds; PATCH edits |
| `lib/expenses/fixedCostInput.ts` | Price parsing and input checks, shared by form and route |
| `lib/expenses/summary.ts` | Added `startsNewPrice`, `planFixedCostEdit` |
| `lib/expenses/store.ts` | Added `saveFixedCosts` (one upsert) |
| `components/admin/sections/ExpensesSection.tsx` | The page |
| `components/admin/expenses/{FixedCostForm.tsx,format.ts}` | Add/edit sheet, money and date text |
| `components/admin/{AdminShell.tsx,adminSectionMeta.ts,adminSectionComponents.tsx}` | Menu entry |
| `tests/api.admin.expenses.test.ts`, `tests/admin-nav-contract.test.ts` | 17 new tests; menu pin |

### 5. Facts and traps
- PATCH sends `loadedEndsMonth`; if the row's end has changed since, it answers 409, so an old tab can't count a cost
  twice.
- **For the review:** editing an already-ended row from an old month lets the admin move its Ends later, overlapping
  the row that replaced it. Nothing blocks that.
- `next dev` in the worktree prints a `tailwind.config.ts` "Module not found" warning for `lib/textSizeFloor`. Styles
  rendered correctly; not investigated.
- The repo is public: no prices, ids or Business B's name.

### 6. Verified and not verified
- `npx tsc --noEmit`, `npm run lint`, `npm run test` (10,626 passed, 13 skipped) all pass.
- Browser, 1280 px, mocked APIs, no `.env.local`, both `/admin` and `/admin/expenses`: page, edit, save, month arrows.
- Not verified: the route against the real database (the dev server uses production, so it is left to Phase 5).
- Cost: opening the page is two requests (saved figures, then refresh) plus a reload if anything was read. No timer.

### 7. Waiting on Andrew
Nothing.

### 8. First steps
**Model / effort:** Opus 5.6 / high. Run `/code-review high` with the extra checks listed in Phase 4.
