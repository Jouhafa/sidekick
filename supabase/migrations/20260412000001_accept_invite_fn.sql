-- Accepts a workspace invite atomically, bypassing RLS.
-- SECURITY DEFINER runs as the function owner so it can read invites
-- and insert workspace_members without the caller needing direct table access.
-- auth.uid() still reflects the calling user's JWT.

create or replace function accept_workspace_invite(invite_token text)
returns uuid   -- returns workspace_id on success
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invite  record;
  v_user_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- Find a valid, unused, non-expired invite
  select * into v_invite
  from invites
  where token       = invite_token
    and accepted_at is null
    and expires_at  > now()
  limit 1;

  if not found then
    raise exception 'Invite not found or expired';
  end if;

  -- Add user to workspace; silently skip if already a member
  insert into workspace_members (workspace_id, user_id, role)
  values (v_invite.workspace_id, v_user_id, 'member')
  on conflict (workspace_id, user_id) do nothing;

  -- Mark invite consumed
  update invites
  set accepted_at = now()
  where id = v_invite.id;

  return v_invite.workspace_id;
end;
$$;
