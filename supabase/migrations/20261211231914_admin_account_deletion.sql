-- Admin account deletion (docs/admin-simplification-plan.md CR-A.3, finding F2).
--
-- The admin Players page deletes by ACCOUNT id. It used a plain `delete from accounts`, which skips everything
-- delete_player_account (20261008044524) cleans up: ad interactions, presence and story-share events, passkeys,
-- username logs, Category Blitz score maps, winner slots. This function gives the admin the same cleanup:
--
--   * The account has a venue profile (`users` row): hand off to delete_player_account with that profile. It removes
--     the WHOLE account (every profile of it) in the same transaction, so the result is exactly a player's own delete.
--   * The account has no venue profile (signed up, never joined a venue: 80 of 276 accounts on 2026-12-11):
--     delete_player_account can't find it (it starts from a users row), so the bare account is cleaned up here.
--     Its only data outside the accounts row: passkeys and WebAuthn challenges (account_id CASCADEs, deleted
--     explicitly anyway), username-change attempts made by its auth id, and the username-moderation cost log.
--
-- Same contract as delete_player_account: one transaction, all-or-nothing; never touches auth.users; reports the
-- auth ids nothing references any more (the same seven consumers), and lib/playerAccountDeletion.ts deletes only those
-- that have no email, after re-checking. Locking the account row FOR UPDATE blocks a concurrent venue join (a users
-- insert takes FOR KEY SHARE on the account), so the "no profile" branch can't miss a profile created mid-delete.
--
-- Additive only: one new function. delete_player_account is unchanged. No data changes on apply.

create or replace function public.delete_player_account_by_account(p_account_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_auth_id uuid;
  v_username text;
  v_unreferenced_auth_ids uuid[] := '{}';
begin
  if p_account_id is null then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  select a.auth_id, a.username into v_auth_id, v_username
  from accounts a
  where a.id = p_account_id
  for update;

  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  select u.id into v_user_id
  from users u
  where u.account_id = p_account_id
  order by u.id
  limit 1;

  if v_user_id is not null then
    return public.delete_player_account(v_user_id);
  end if;

  -- No venue profile: the account row and what hangs off it alone.
  delete from user_passkeys where account_id = p_account_id;
  delete from webauthn_challenges where account_id = p_account_id;
  if v_auth_id is not null then
    delete from username_change_attempts where requester_auth_id = v_auth_id;
  end if;
  if v_username is not null and v_username <> '' then
    delete from llm_usage_logs
    where feature = 'username_moderation'
      and lower(left(metadata ->> 'username', 50)) = lower(left(v_username, 50));
  end if;

  delete from accounts where id = p_account_id;

  -- The seven auth.users consumers, as in delete_player_account (tests/lib.auth-users-fk-guard.test.ts).
  if v_auth_id is not null
     and not exists (select 1 from accounts where auth_id = v_auth_id)
     and not exists (select 1 from users where auth_id = v_auth_id)
     and not exists (select 1 from venue_owners where auth_id = v_auth_id)
     and not exists (select 1 from username_change_attempts where requester_auth_id = v_auth_id)
     and not exists (select 1 from username_change_audit where changed_by_auth_id = v_auth_id)
     and not exists (select 1 from category_blitz_submissions where auth_id = v_auth_id)
     and not exists (select 1 from category_blitz_session_participants where auth_id = v_auth_id)
  then
    v_unreferenced_auth_ids := array[v_auth_id];
  end if;

  return jsonb_build_object(
    'outcome', 'deleted',
    'users_deleted', 0,
    'account_deleted', true,
    'winner_rows_blanked', 0,
    'unreferenced_auth_ids', to_jsonb(v_unreferenced_auth_ids)
  );
end;
$$;

-- Server only: the admin route calls it through lib/playerAccountDeletion.ts after requireAdminAuth.
revoke all on function public.delete_player_account_by_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_player_account_by_account(uuid) to service_role;
