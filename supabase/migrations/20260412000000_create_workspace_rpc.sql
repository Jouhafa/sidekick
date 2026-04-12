-- Creates a workspace + owner membership in one atomic transaction.
-- SECURITY DEFINER runs as the function owner, bypassing RLS on workspaces.
-- auth.uid() still reflects the calling user's JWT, so we can verify identity
-- and record ownership safely.

create or replace function create_workspace_for_user(workspace_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_workspace_id uuid;
  current_user_id  uuid;
begin
  current_user_id := auth.uid();

  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;

  insert into workspaces (name)
    values (workspace_name)
    returning id into new_workspace_id;

  insert into workspace_members (workspace_id, user_id, role)
    values (new_workspace_id, current_user_id, 'owner');

  return new_workspace_id;
end;
$$;
