-- Category Blitz answers and session participants are read and written by the server only (service_role, which keeps its
-- access). Nothing in the browser reads either table: tests/question-tables-server-only-contract.test.ts.

drop policy if exists "players can view submissions at their venue" on public.category_blitz_submissions;
revoke all on table public.category_blitz_submissions from anon, authenticated;

drop policy if exists "players can view participants at their venue" on public.category_blitz_session_participants;
revoke all on table public.category_blitz_session_participants from anon, authenticated;
