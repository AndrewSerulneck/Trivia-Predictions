# Partner Dashboard cleanup, Phase 1 handoff (mockups, 2026-12-25)

## For Andrew

The mockups are ready: <https://claude.ai/artifact/3AFhxjraJ72wf2NnVrL32U> (private to you). Nothing in the app has changed
and nothing is live. **Needs you (Phase 2):** approve them, and pick A or B for four things. A is my suggestion each time.

| # | Choice | A (suggested) | B |
|---|---|---|---|
| 1 | Bell | Quiet outline button | Solid cyan, like the menu button |
| 2 | Billing, payment due | "Update your card below." | Next payment date |
| 3 | Billing, check payers | "Active" | "Active — billed offline" (today) |
| 4 | Account Settings, TVs | With "Get the Fire TV app" link | Code and web address only |

## For the next agent

**Do not start Phase 3 until Andrew has answered.** Record the answers in the plan's decision table first, then Phase 3
(Billing), Sonnet 5.6 / medium.

**Starting state:** worktree `.claude/worktrees/partner-cleanup`, branch `feat/partner-dashboard-cleanup` from
`origin/main` `a8989756`, one local commit, nothing pushed, no upstream set. No data, env or database change. The main
folder still holds an older untracked copy of the plan: the branch's copy is the current one.

**Files:** `docs/partner-dashboard-cleanup-plan_PHASE_1_MOCKUPS.src.html` (the artifact's source; edit it and republish to
the same link), the plan, this note.

**Verified:** rendered in Playwright Chromium with 390 px and 350 px frames: no text under 12 px, nothing outside a frame.
Docs only, so tests, lint and typecheck were not run. Not tried on a real phone.

**Drawn in the mockups, beyond the plan's words (build these once approved):**
- Billing card: plain hairline border (no indigo border), sentence-case status badge (the uppercase one doesn't fit beside
  the title at 350 px), Resume / Resubscribe full width at the bottom of the card. Cancelled cards keep the lower
  "You'll keep access until…" line, so the date shows twice.
- Game Results: a Lucide `Trophy` before the winner instead of 🏆, and hairline dividers between rows.
- Account Settings: rows that expand use a down/up chevron; Venue Location, which navigates, uses a right chevron.
- Alerts: the prize, redeemed, contest and payment icons are `Gift`, `CircleCheck`, `Trophy`, `CreditCard`; only payment
  icons are rose.
- Menu: Partner Manual sits on its own line above the legal links.

**Traps found:**
- `app/globals.css` styles every bare `<button>` (1 px border, 12 px radius, weight 600), unlayered, so it beats Tailwind
  utilities. Today the menu's button rows (Results, Merch, Messages, POS, Manual) have a border and its link rows don't.
  The mockups show none: Phase 5 must strip it. Phase 4's expanding rows and Phase 6's list rows need the same
  (see `BARE_BUTTON_CLASS` in `components/owner/results/resultsUi.tsx`).
- Invoice descriptions come from `invoice.description ?? "Subscription"` in the Stripe webhook, so they are not where the
  nickname shows. Phase 3's Stripe product-name check is still to do.
