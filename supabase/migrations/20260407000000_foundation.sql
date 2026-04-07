-- ═══════════════════════════════════════════════════════════════
-- FOUNDATION MIGRATION
-- Creates all 10 tables, RLS helper function, triggers and all policies
-- Phase 1 Plan 1 — Sidekick
-- ═══════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────
-- WORKSPACES
-- ─────────────────────────────────────────────────────────────
create table workspaces (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  created_at  timestamptz default now()
);

-- ─────────────────────────────────────────────────────────────
-- WORKSPACE MEMBERS (exactly 2 rows per workspace in v1)
-- ─────────────────────────────────────────────────────────────
create table workspace_members (
  workspace_id  uuid references workspaces(id) on delete cascade,
  user_id       uuid references auth.users(id) on delete cascade,
  role          text not null default 'member', -- 'owner' | 'member'
  joined_at     timestamptz default now(),
  primary key (workspace_id, user_id)
);

-- ─────────────────────────────────────────────────────────────
-- USER PROFILES (public-facing metadata, 1:1 with auth.users)
-- ─────────────────────────────────────────────────────────────
create table user_profiles (
  id                    uuid primary key references auth.users(id) on delete cascade,
  display_name          text,
  whatsapp_number       text,     -- E.164 format, e.g. +12025551234
  is_whatsapp_connected boolean default false,
  avatar_url            text,
  updated_at            timestamptz default now()
);

-- ─────────────────────────────────────────────────────────────
-- NOTIFICATION SETTINGS (per-user WhatsApp reminder prefs)
-- ─────────────────────────────────────────────────────────────
create table notification_settings (
  user_id           uuid primary key references auth.users(id) on delete cascade,
  reminders_enabled boolean default true,
  updated_at        timestamptz default now()
);

-- ─────────────────────────────────────────────────────────────
-- PROJECTS (scoped to workspace)
-- ─────────────────────────────────────────────────────────────
create table projects (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid references workspaces(id) on delete cascade not null,
  name          text not null,
  description   text,
  target_date   date,
  created_by    uuid references auth.users(id),
  created_at    timestamptz default now(),
  archived_at   timestamptz
);

-- ─────────────────────────────────────────────────────────────
-- TASKS
-- ─────────────────────────────────────────────────────────────
create type task_status as enum ('cooking', 'shipping', 'shipped');

create table tasks (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid references projects(id) on delete cascade not null,
  workspace_id  uuid references workspaces(id) on delete cascade not null,  -- denormalized for RLS
  title         text not null,
  description   text,
  assignee_id   uuid references auth.users(id),
  due_date      timestamptz,
  status        task_status not null default 'cooking',
  reminder_sent boolean default false,
  created_by    uuid references auth.users(id),
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

create index tasks_due_reminder_idx
  on tasks(due_date, reminder_sent)
  where status != 'shipped' and due_date is not null;

-- ─────────────────────────────────────────────────────────────
-- MESSAGES (chat)
-- ─────────────────────────────────────────────────────────────
create table messages (
  id                    uuid primary key default gen_random_uuid(),
  project_id            uuid references projects(id) on delete cascade not null,
  workspace_id          uuid references workspaces(id) on delete cascade not null,  -- denormalized for RLS
  sender_id             uuid references auth.users(id),
  content               text not null,
  converted_to_task_id  uuid references tasks(id),  -- null = not converted
  created_at            timestamptz default now()
);

create index messages_project_created_idx
  on messages(project_id, created_at desc);

-- ─────────────────────────────────────────────────────────────
-- NOTES (rich text, Tiptap JSON, per project)
-- ─────────────────────────────────────────────────────────────
create table notes (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid references projects(id) on delete cascade not null,
  workspace_id  uuid references workspaces(id) on delete cascade not null,  -- denormalized for RLS
  title         text not null default 'Notes',
  content       jsonb,   -- Tiptap JSON document (not HTML)
  updated_at    timestamptz default now(),
  updated_by    uuid references auth.users(id)
);

-- ─────────────────────────────────────────────────────────────
-- GOALS (project-level milestones)
-- ─────────────────────────────────────────────────────────────
create table goals (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid references projects(id) on delete cascade not null,
  workspace_id  uuid references workspaces(id) on delete cascade not null,  -- denormalized for RLS
  title         text not null,
  target_date   date,
  completed_at  timestamptz,
  created_by    uuid references auth.users(id),
  created_at    timestamptz default now()
);

-- ─────────────────────────────────────────────────────────────
-- INVITES (collaborator join flow)
-- ─────────────────────────────────────────────────────────────
create table invites (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid references workspaces(id) on delete cascade not null,
  invited_email text not null,
  token         text unique not null default encode(gen_random_bytes(32), 'hex'),
  invited_by    uuid references auth.users(id),
  accepted_at   timestamptz,
  expires_at    timestamptz default now() + interval '7 days',
  created_at    timestamptz default now()
);

-- ═══════════════════════════════════════════════════════════════
-- RLS HELPER FUNCTION
-- security definer runs as function owner (bypasses RLS on
-- workspace_members itself, preventing circular dependency)
-- ═══════════════════════════════════════════════════════════════
create or replace function is_workspace_member(wid uuid)
returns boolean as $$
  select exists (
    select 1 from workspace_members
    where workspace_id = wid
      and user_id = auth.uid()
  );
$$ language sql security definer stable;

-- ═══════════════════════════════════════════════════════════════
-- ENABLE RLS ON ALL TABLES
-- ═══════════════════════════════════════════════════════════════
alter table workspaces            enable row level security;
alter table workspace_members     enable row level security;
alter table user_profiles         enable row level security;
alter table notification_settings enable row level security;
alter table projects              enable row level security;
alter table tasks                 enable row level security;
alter table messages              enable row level security;
alter table notes                 enable row level security;
alter table goals                 enable row level security;
alter table invites               enable row level security;

-- ═══════════════════════════════════════════════════════════════
-- RLS POLICIES
-- ═══════════════════════════════════════════════════════════════

-- WORKSPACES: see workspaces you belong to
create policy "workspace members can read their workspace"
  on workspaces for select
  using (is_workspace_member(id));

-- WORKSPACE MEMBERS: see members of workspaces you belong to
create policy "workspace members can see other members"
  on workspace_members for select
  using (is_workspace_member(workspace_id));

create policy "service role can insert workspace members"
  on workspace_members for insert
  with check (true);  -- Restricted to service role via Route Handler

-- USER PROFILES: anyone authenticated can read; users write their own
create policy "authenticated users can read profiles"
  on user_profiles for select
  using (auth.uid() is not null);

create policy "users can insert their own profile"
  on user_profiles for insert
  with check (auth.uid() = id);

create policy "users can update their own profile"
  on user_profiles for update
  using (auth.uid() = id);

-- NOTIFICATION SETTINGS: users manage their own
create policy "users can read their own notification settings"
  on notification_settings for select
  using (auth.uid() = user_id);

create policy "users can insert their own notification settings"
  on notification_settings for insert
  with check (auth.uid() = user_id);

create policy "users can update their own notification settings"
  on notification_settings for update
  using (auth.uid() = user_id);

-- PROJECTS: full CRUD within workspace
create policy "workspace members can read projects"
  on projects for select
  using (is_workspace_member(workspace_id));

create policy "workspace members can insert projects"
  on projects for insert
  with check (is_workspace_member(workspace_id));

create policy "workspace members can update projects"
  on projects for update
  using (is_workspace_member(workspace_id));

create policy "workspace members can delete projects"
  on projects for delete
  using (is_workspace_member(workspace_id));

-- TASKS
create policy "workspace members can read tasks"
  on tasks for select
  using (is_workspace_member(workspace_id));

create policy "workspace members can insert tasks"
  on tasks for insert
  with check (is_workspace_member(workspace_id));

create policy "workspace members can update tasks"
  on tasks for update
  using (is_workspace_member(workspace_id));

create policy "workspace members can delete tasks"
  on tasks for delete
  using (is_workspace_member(workspace_id));

-- MESSAGES: insert only as yourself
create policy "workspace members can read messages"
  on messages for select
  using (is_workspace_member(workspace_id));

create policy "workspace members can send messages as themselves"
  on messages for insert
  with check (
    is_workspace_member(workspace_id)
    and sender_id = auth.uid()
  );

-- NOTES: read/write within workspace
create policy "workspace members can read notes"
  on notes for select
  using (is_workspace_member(workspace_id));

create policy "workspace members can insert notes"
  on notes for insert
  with check (is_workspace_member(workspace_id));

create policy "workspace members can update notes"
  on notes for update
  using (is_workspace_member(workspace_id));

-- GOALS
create policy "workspace members can read goals"
  on goals for select
  using (is_workspace_member(workspace_id));

create policy "workspace members can insert goals"
  on goals for insert
  with check (is_workspace_member(workspace_id));

create policy "workspace members can update goals"
  on goals for update
  using (is_workspace_member(workspace_id));

create policy "workspace members can delete goals"
  on goals for delete
  using (is_workspace_member(workspace_id));

-- INVITES: owner manages; unauthenticated can read by token (for accept flow)
create policy "workspace members can read their workspace invites"
  on invites for select
  using (is_workspace_member(workspace_id));

create policy "workspace members can create invites"
  on invites for insert
  with check (is_workspace_member(workspace_id));

-- ═══════════════════════════════════════════════════════════════
-- TRIGGER: auto-create user_profile on new auth.users row
-- ═══════════════════════════════════════════════════════════════
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into public.user_profiles (id)
  values (new.id);

  insert into public.notification_settings (user_id)
  values (new.id);

  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();
