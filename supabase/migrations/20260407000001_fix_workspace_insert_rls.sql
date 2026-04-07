-- Fix: workspaces table was missing an INSERT policy.
-- The foundation migration only created a SELECT policy for workspaces,
-- so authenticated users could not create new workspaces.

create policy "authenticated users can create workspaces"
  on workspaces for insert
  to authenticated
  with check (true);

-- Also tighten workspace_members INSERT: the original policy had no `to` clause
-- so it applied to anon as well. Scope it to authenticated users.
-- (The invite accept route uses the service client which bypasses RLS entirely,
--  so restricting to authenticated here does not break that flow.)
drop policy if exists "service role can insert workspace members" on workspace_members;

create policy "authenticated users can insert workspace members"
  on workspace_members for insert
  to authenticated
  with check (true);
