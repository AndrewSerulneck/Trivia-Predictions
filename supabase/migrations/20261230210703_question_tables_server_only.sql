-- The question bank and each game's question list are used by the server only (service_role, which keeps its access).
-- Nothing in the browser reads either table: tests/question-tables-server-only-contract.test.ts.

drop policy if exists "Public can view trivia questions" on public.trivia_questions;
revoke all on table public.trivia_questions from anon, authenticated;

drop policy if exists "Authenticated can view trivia session questions" on public.trivia_session_questions;
revoke all on table public.trivia_session_questions from anon, authenticated;
