# Architecture Patterns: Sidekick

**Domain:** Real-time collaborative project management (2-user workspace)
**Researched:** 2026-04-07
**Confidence:** MEDIUM — based on training knowledge of Next.js 14 App Router + Supabase patterns. WebSearch and WebFetch were unavailable. Core patterns for this stack are stable and well-established as of knowledge cutoff (Aug 2025). Verify Supabase Realtime v2 API signatures before coding.

---

## Recommended Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Vercel Edge                          │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Next.js 14 App Router                   │   │
│  │                                                      │   │
│  │  ┌──────────────┐    ┌────────────────────────────┐  │   │
│  │  │ Server       │    │ Client Components           │  │   │
│  │  │ Components   │    │ (real-time, interactive)    │  │   │
│  │  │              │    │                             │  │   │
│  │  │ - Page shell │    │ - ChatWindow                │  │   │
│  │  │ - Auth gate  │    │ - TaskBoard                 │  │   │
│  │  │ - Initial    │    │ - NoteEditor (Tiptap)       │  │   │
│  │  │   data fetch │    │ - ProjectSwitcher           │  │   │
│  │  │              │    │ - PresenceIndicator         │  │   │
│  │  └──────┬───────┘    └────────────┬───────────────┘  │   │
│  │         │                         │                   │   │
│  │  ┌──────▼─────────────────────────▼───────────────┐  │   │
│  │  │              Route Handlers (API)               │  │   │
│  │  │  /api/reminders/send  /api/reminders/schedule   │  │   │
│  │  └──────────────────────┬──────────────────────────┘  │   │
│  └─────────────────────────│────────────────────────────┘   │
└────────────────────────────│────────────────────────────────┘
                             │
              ┌──────────────▼──────────────┐
              │           Supabase           │
              │  ┌────────────────────────┐  │
              │  │    PostgreSQL DB        │  │
              │  │  + RLS Policies        │  │
              │  │  + pg_cron             │  │
              │  └────────────────────────┘  │
              │  ┌────────────────────────┐  │
              │  │  Realtime Server       │  │
              │  │  (WebSocket gateway)   │  │
              │  └────────────────────────┘  │
              │  ┌────────────────────────┐  │
              │  │  Auth (magic link /    │  │
              │  │  email invite)         │  │
              │  └────────────────────────┘  │
              └─────────────────────────────┘
                             │
              ┌──────────────▼──────────────┐
              │         Twilio               │
              │  WhatsApp API (sandbox)      │
              │  Triggered by pg_cron or     │
              │  Vercel cron → Route Handler │
              └─────────────────────────────┘
```

---

## Database Schema

### Design Principles
- All tables are scoped to a `workspace`. For v1, exactly one workspace with 2 members.
- RLS enforces that all reads/writes are scoped to `workspace_members` the user belongs to.
- No soft multi-tenancy complexity — one workspace record per pair of users.

### Tables

```sql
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
-- USER PROFILES (public-facing metadata)
-- ─────────────────────────────────────────────────────────────
create table profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text,
  whatsapp_number text,  -- E.164 format, e.g. +12025551234
  avatar_url    text,
  updated_at    timestamptz default now()
);

-- ─────────────────────────────────────────────────────────────
-- PROJECTS (scoped to workspace)
-- ─────────────────────────────────────────────────────────────
create table projects (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid references workspaces(id) on delete cascade,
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
  project_id    uuid references projects(id) on delete cascade,
  workspace_id  uuid references workspaces(id) on delete cascade, -- denormalized for RLS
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

-- Index for reminder cron job efficiency
create index tasks_due_reminder_idx
  on tasks(due_date, reminder_sent)
  where status != 'shipped' and due_date is not null;

-- ─────────────────────────────────────────────────────────────
-- MESSAGES (chat)
-- ─────────────────────────────────────────────────────────────
create table messages (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid references projects(id) on delete cascade,
  workspace_id  uuid references workspaces(id) on delete cascade, -- denormalized for RLS
  sender_id     uuid references auth.users(id),
  content       text not null,
  converted_to_task_id uuid references tasks(id), -- null = not converted
  created_at    timestamptz default now()
);

-- Index for chat pagination (latest first per project)
create index messages_project_created_idx
  on messages(project_id, created_at desc);

-- ─────────────────────────────────────────────────────────────
-- NOTES (rich text, one per project initially)
-- ─────────────────────────────────────────────────────────────
create table notes (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid references projects(id) on delete cascade,
  workspace_id  uuid references workspaces(id) on delete cascade, -- denormalized for RLS
  title         text not null default 'Notes',
  content       jsonb,  -- Tiptap JSON document
  updated_at    timestamptz default now(),
  updated_by    uuid references auth.users(id)
);

-- ─────────────────────────────────────────────────────────────
-- GOALS (project-level milestones)
-- ─────────────────────────────────────────────────────────────
create table goals (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid references projects(id) on delete cascade,
  workspace_id  uuid references workspaces(id) on delete cascade,
  title         text not null,
  target_date   date,
  completed_at  timestamptz,
  created_by    uuid references auth.users(id),
  created_at    timestamptz default now()
);

-- ─────────────────────────────────────────────────────────────
-- INVITES (for the collaborator join flow)
-- ─────────────────────────────────────────────────────────────
create table invites (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid references workspaces(id) on delete cascade,
  invited_email text not null,
  token         text unique not null default encode(gen_random_bytes(32), 'hex'),
  invited_by    uuid references auth.users(id),
  accepted_at   timestamptz,
  expires_at    timestamptz default now() + interval '7 days',
  created_at    timestamptz default now()
);
```

### Schema Notes

- `workspace_id` is denormalized onto `tasks`, `messages`, and `notes` to make RLS policies simple and efficient — no JOIN required to check membership.
- `reminder_sent` flag on tasks prevents double-sends from cron jobs.
- Notes stores Tiptap JSON in `jsonb` — the full document is overwritten on save (last-write-wins for 2 users). No operational transform needed.
- One note per project in v1. Multiple notes can be added later by making `notes` a list.

---

## RLS Policies

### Core Helper Function

```sql
-- Returns true if the current user is a member of the given workspace
create or replace function is_workspace_member(wid uuid)
returns boolean as $$
  select exists (
    select 1 from workspace_members
    where workspace_id = wid
      and user_id = auth.uid()
  );
$$ language sql security definer stable;
```

### Policies Pattern (applied to each table)

```sql
-- WORKSPACES: see workspaces you belong to
create policy "workspace_members_can_read_workspace"
  on workspaces for select
  using (is_workspace_member(id));

-- PROJECTS: full access within your workspace
create policy "workspace_members_can_read_projects"
  on projects for select
  using (is_workspace_member(workspace_id));

create policy "workspace_members_can_insert_projects"
  on projects for insert
  with check (is_workspace_member(workspace_id));

create policy "workspace_members_can_update_projects"
  on projects for update
  using (is_workspace_member(workspace_id));

-- TASKS: same pattern
create policy "workspace_members_can_read_tasks"
  on tasks for select
  using (is_workspace_member(workspace_id));

create policy "workspace_members_can_insert_tasks"
  on tasks for insert
  with check (is_workspace_member(workspace_id));

create policy "workspace_members_can_update_tasks"
  on tasks for update
  using (is_workspace_member(workspace_id));

-- MESSAGES: insert only from self
create policy "workspace_members_can_read_messages"
  on messages for select
  using (is_workspace_member(workspace_id));

create policy "workspace_members_can_send_messages"
  on messages for insert
  with check (
    is_workspace_member(workspace_id)
    and sender_id = auth.uid()
  );

-- NOTES: read/write within workspace
create policy "workspace_members_can_read_notes"
  on notes for select
  using (is_workspace_member(workspace_id));

create policy "workspace_members_can_write_notes"
  on notes for update
  using (is_workspace_member(workspace_id));
```

### Enable RLS on All Tables

```sql
alter table workspaces enable row level security;
alter table workspace_members enable row level security;
alter table profiles enable row level security;
alter table projects enable row level security;
alter table tasks enable row level security;
alter table messages enable row level security;
alter table notes enable row level security;
alter table goals enable row level security;
alter table invites enable row level security;
```

### Key RLS Design Decisions

1. **Denormalize workspace_id** — every leaf table carries `workspace_id`. This lets RLS call `is_workspace_member(workspace_id)` directly without subqueries across foreign keys, which would be slow and complex.

2. **`security definer` on helper function** — the `is_workspace_member` function runs as the function owner (superuser), bypassing RLS on `workspace_members` itself. This avoids circular RLS dependency.

3. **Realtime subscriptions and RLS** — Supabase Realtime respects RLS for `postgres_changes` subscriptions (as of Supabase v2). The client must pass the user's JWT, and only rows matching RLS policies are delivered. This means your chat subscription automatically filters to project members.

4. **Invites table** — the `invites` table is readable only by the workspace owner before acceptance, and the invite token URL is sent via email. After the invitee accepts, a `workspace_members` row is inserted via a Route Handler (not client-side, to prevent abuse).

---

## Component Architecture: Server vs Client

### Decision Rule

- **Server Component** — anything that can be fetched once at request time, has no interactivity, no subscriptions, no browser APIs.
- **Client Component** — anything with `useState`, `useEffect`, Supabase subscriptions, event handlers, or third-party UI libraries that require a browser.

### Component Map

```
app/
├── layout.tsx                     [SERVER] Root layout, auth session check
├── (auth)/
│   ├── login/page.tsx             [SERVER] Renders magic link form
│   └── invite/[token]/page.tsx    [SERVER] Validates token, shows accept UI
│
├── (app)/
│   ├── layout.tsx                 [SERVER] Workspace shell, sidebar data fetch
│   │
│   ├── [projectId]/
│   │   ├── page.tsx               [SERVER] Project overview — goals + task summary
│   │   │
│   │   ├── chat/
│   │   │   └── page.tsx           [SERVER] Fetches initial 50 messages
│   │   │       └── ChatWindow     [CLIENT] Supabase Realtime subscription, send message
│   │   │           └── MessageList
│   │   │           └── MessageInput
│   │   │           └── ConvertToTaskButton
│   │   │
│   │   ├── tasks/
│   │   │   └── page.tsx           [SERVER] Fetches tasks for project
│   │   │       └── TaskBoard      [CLIENT] Status drag/drop or click-to-update
│   │   │           └── TaskCard
│   │   │           └── TaskCreateModal
│   │   │
│   │   ├── notes/
│   │   │   └── page.tsx           [SERVER] Fetches note document
│   │   │       └── NoteEditor     [CLIENT] Tiptap instance, presence awareness
│   │   │
│   │   └── goals/
│   │       └── page.tsx           [SERVER] Fetches goals + linked tasks
│   │           └── GoalList       [CLIENT] Progress updates, add goal
│   │
│   └── settings/
│       └── page.tsx               [SERVER] Profile settings form shell
│           └── ProfileForm        [CLIENT] WhatsApp number, display name update
│
├── api/
│   ├── reminders/
│   │   └── route.ts               Route Handler — called by cron, sends Twilio WA message
│   ├── invites/
│   │   └── accept/route.ts        Route Handler — validates token, inserts workspace_member
│   └── tasks/
│       └── from-message/route.ts  Route Handler — creates task from message (optional, or client)
```

### Key Server/Client Boundaries

| Component | Type | Reason |
|-----------|------|--------|
| `app/layout.tsx` | Server | Auth check via `supabase.auth.getUser()`, no interactivity |
| `ChatWindow` | Client | Realtime subscription, input state, scroll behavior |
| `TaskBoard` | Client | Click handlers, optimistic updates, status mutation |
| `NoteEditor` | Client | Tiptap requires browser DOM, editor state |
| `ProjectSwitcher` | Client | Router navigation, active state |
| `PresenceIndicator` | Client | Supabase Presence channel subscription |
| Page-level `page.tsx` files | Server | Initial data fetch, passed as props to Client children |

### Data Passing Pattern

```typescript
// app/(app)/[projectId]/chat/page.tsx  — Server Component
export default async function ChatPage({ params }) {
  const supabase = createServerClient()
  const { data: initialMessages } = await supabase
    .from('messages')
    .select('*, profiles(display_name, avatar_url)')
    .eq('project_id', params.projectId)
    .order('created_at', { ascending: false })
    .limit(50)

  return <ChatWindow
    projectId={params.projectId}
    initialMessages={initialMessages.reverse()}
  />
}

// components/ChatWindow.tsx — Client Component
'use client'
export function ChatWindow({ projectId, initialMessages }) {
  const [messages, setMessages] = useState(initialMessages)
  const supabase = createBrowserClient()

  useEffect(() => {
    const channel = supabase
      .channel(`chat:${projectId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `project_id=eq.${projectId}`
      }, (payload) => {
        setMessages(prev => [...prev, payload.new])
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [projectId])
  // ...
}
```

---

## Real-time Subscription Patterns

### Decision: Real-time vs Polling

**Use Supabase Realtime (WebSocket) for:**
- Chat messages — users expect instant delivery; polling at even 2s feels laggy
- Task status changes — both users need to see board updates immediately
- Note presence — show "collaborator is editing" indicator

**Use polling (or server fetch on navigation) for:**
- Goals list — low-frequency updates, navigating to the page fetches fresh data
- Project list — changes rarely, navigate to settings to add a project

**Never use polling for chat.** At 2 users, a single WebSocket connection is negligible cost. Polling would introduce 1-5s delay and waste Supabase bandwidth quotas.

### Channel Strategy

One channel per active context, torn down on unmount:

```
chat:{projectId}         — postgres_changes INSERT on messages
tasks:{projectId}        — postgres_changes INSERT/UPDATE on tasks
notes:{projectId}        — broadcast (custom) for presence awareness
workspace:{workspaceId}  — postgres_changes on projects (project list updates)
```

### Presence Pattern (NoteEditor)

Supabase Presence is built on Broadcast channels and tracks who is "online" in a channel. Use for the note editor to show "Jouhan is editing."

```typescript
// In NoteEditor client component
const presenceChannel = supabase.channel(`notes:${noteId}`)

presenceChannel
  .on('presence', { event: 'sync' }, () => {
    const state = presenceChannel.presenceState()
    setCollaboratorPresence(Object.values(state).flat())
  })
  .subscribe(async (status) => {
    if (status === 'SUBSCRIBED') {
      await presenceChannel.track({
        user_id: currentUser.id,
        display_name: currentUser.display_name,
        online_at: new Date().toISOString()
      })
    }
  })
```

---

## Collaborative Notes: Tiptap Approach for 2 Users

### Chosen Approach: Periodic Persistence (Last-Write-Wins with Debounce)

**Not Yjs/HocusPocus.** Full CRDT-based collaboration (Tiptap Collaboration extension with Yjs) requires a persistent WebSocket server — not available on Vercel serverless. HocusPocus is a separate stateful server.

**The 2-user reality:** Sidekick has exactly 2 users. True simultaneous editing conflict is rare. A simpler approach is sufficient and avoids server infrastructure.

**Pattern:**

1. Notes content is stored as Tiptap JSON in the `notes.content` jsonb column.
2. Each editor instance fetches the current document on mount.
3. On every change, debounce 1500ms, then `UPDATE notes SET content = $doc, updated_by = $uid`.
4. Subscribe to `postgres_changes UPDATE` on `notes` filtered by `id`. When the collaborator saves, fetch the new version and reload the editor content if the local editor is not actively focused (or has been idle).
5. Display a "Last edited by [name] at [time]" indicator using `updated_by` + `updated_at`.

**Conflict behavior:** If both users type simultaneously, the last `UPDATE` wins. For a 2-person side-project tool, this is acceptable. The note is not a high-stakes conflict surface.

**Implementation:**

```typescript
// Simplified NoteEditor pattern
const editor = useEditor({
  extensions: [StarterKit, Table, TableRow, TableCell, TableHeader],
  content: initialContent,
  onUpdate: ({ editor }) => {
    debouncedSave(editor.getJSON())
  }
})

// Subscribe to remote saves
useEffect(() => {
  const channel = supabase
    .channel(`note-changes:${noteId}`)
    .on('postgres_changes', {
      event: 'UPDATE',
      schema: 'public',
      table: 'notes',
      filter: `id=eq.${noteId}`
    }, (payload) => {
      // Only apply remote changes if this user didn't just save
      if (payload.new.updated_by !== currentUserId) {
        editor?.commands.setContent(payload.new.content)
      }
    })
    .subscribe()

  return () => supabase.removeChannel(channel)
}, [noteId, editor])
```

**Confidence:** MEDIUM. This pattern works but has an edge case: if user A saves, user B gets the update and overwrites their local edits silently. Mitigate by showing a toast: "Notes updated by [name] — your unsaved changes may have been overwritten." For a 2-person async team this is fine.

**Do not pursue Yjs unless:** simultaneous editing becomes a real user complaint. Adding HocusPocus later is a clean upgrade path — just swap the Tiptap extension.

---

## Auth: Invite-Based Magic Link

### Recommended: Magic Link + Invite Token

**Why magic link over password auth:**
- No password management for a 2-person tool
- Supabase ships magic link auth out of the box
- No additional library needed

**Flow:**

```
Owner signs up:
  1. owner@email.com → enters email on /login
  2. Supabase sends magic link → owner clicks → session created
  3. Workspace created for owner → workspace_members row inserted
  4. Owner goes to Settings → enters collaborator's email
  5. Server creates invites row → sends invite email (Supabase transactional email or Resend)

Collaborator joins:
  1. Collaborator receives email with link: /invite/[token]
  2. Route Handler validates token (not expired, not accepted)
  3. If collaborator has no account → redirect to /login with ?invite=[token]
     After magic link auth, redirect back to /invite/[token] to complete
  4. If collaborator is authenticated → POST /api/invites/accept
  5. Route Handler inserts workspace_members row, marks invite accepted
  6. Redirect to workspace
```

**Database enforcement:** The `invites` table has `expires_at` (7 days) and `accepted_at`. Route Handler checks both. `workspace_members` has a unique constraint on `(workspace_id, user_id)` — double-acceptance is a no-op.

**Why not OAuth (Google/GitHub):** Magic link is simpler for a private 2-person tool. OAuth adds callback complexity and provider dependency.

---

## WhatsApp Reminders: Scheduling Approach

### Recommended: Supabase pg_cron + Route Handler

**Options evaluated:**

| Approach | Pros | Cons | Decision |
|----------|------|------|----------|
| Vercel Cron Jobs | Native Vercel, no extra config | 1-hour minimum on free tier; can't do "send at due time" | Rejected for free tier |
| Supabase pg_cron | Runs inside DB, has access to task data, 1-minute granularity on free tier | SQL-only — can't call Twilio directly from pg_cron | Use as trigger |
| pg_cron + HTTP extension | pg_cron calls Route Handler via `net.http_post` | `pg_net` extension availability varies; adds complexity | Optional enhancement |
| Client-side polling | Simple | Requires app to be open; unreliable | Rejected |

**Recommended Pattern: pg_cron polls → Route Handler sends**

```sql
-- pg_cron runs every minute, finds due tasks, marks them for sending
select cron.schedule(
  'check-due-tasks',
  '* * * * *',  -- every minute
  $$
    select net.http_post(
      url := 'https://your-app.vercel.app/api/reminders/send',
      headers := '{"Authorization": "Bearer YOUR_CRON_SECRET"}'::jsonb,
      body := '{}'::jsonb
    )
    from tasks
    where due_date <= now()
      and due_date >= now() - interval '2 minutes'
      and reminder_sent = false
      and status != 'shipped'
    limit 1;  -- trigger once; handler processes all due tasks
  $$
);
```

**Simpler alternative: Vercel Cron at fixed times**

If `pg_net` is unavailable or pg_cron setup is complex, use Vercel Cron at a schedule that matches your use case:

```json
// vercel.json
{
  "crons": [{
    "path": "/api/reminders/send",
    "schedule": "0 * * * *"
  }]
}
```

This runs every hour. The Route Handler queries `tasks` where `due_date` is within the past hour and `reminder_sent = false`. **Acceptable for a side project** — reminder precision is ±1 hour, which is fine for WhatsApp task reminders.

**Route Handler: `/api/reminders/send`**

```typescript
// app/api/reminders/send/route.ts
export async function POST(request: Request) {
  // Verify cron secret to prevent abuse
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 })
  }

  const supabase = createServiceRoleClient() // bypass RLS for cron
  const now = new Date()
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000)

  const { data: dueTasks } = await supabase
    .from('tasks')
    .select('*, assignee:profiles(whatsapp_number, display_name), projects(name)')
    .lte('due_date', now.toISOString())
    .gte('due_date', oneHourAgo.toISOString())
    .eq('reminder_sent', false)
    .neq('status', 'shipped')

  for (const task of dueTasks ?? []) {
    if (!task.assignee?.whatsapp_number) continue

    await twilioClient.messages.create({
      from: 'whatsapp:+14155238886',  // Twilio sandbox number
      to: `whatsapp:${task.assignee.whatsapp_number}`,
      body: `Reminder: "${task.title}" in project ${task.projects.name} is due now.`
    })

    await supabase
      .from('tasks')
      .update({ reminder_sent: true })
      .eq('id', task.id)
  }

  return Response.json({ sent: dueTasks?.length ?? 0 })
}
```

**Recommendation:** Start with Vercel Cron (hourly) for v1. It requires zero Supabase extension setup, is sufficient for the use case, and can be tightened to pg_cron later if needed.

---

## Message-to-Task Conversion

This is a key UX feature ("one tap"). Keep it simple:

```typescript
// Client-side — no Route Handler needed
async function convertToTask(message: Message) {
  const { data: task } = await supabase
    .from('tasks')
    .insert({
      project_id: message.project_id,
      workspace_id: message.workspace_id,
      title: message.content.slice(0, 100),  // truncate to task title
      created_by: currentUserId,
      status: 'cooking'
    })
    .select()
    .single()

  // Mark message as converted
  await supabase
    .from('messages')
    .update({ converted_to_task_id: task.id })
    .eq('id', message.id)
}
```

The task board subscription will pick up the new task automatically via the `tasks:{projectId}` Realtime channel.

---

## Build Order (Dependency Chain)

Build in this exact order. Each phase unblocks the next.

```
Phase 1: Foundation (unblocks everything)
├── Supabase project setup
├── Database schema + RLS policies
├── Next.js project scaffolding
├── Supabase client helpers (server + browser)
└── Auth: Magic link login page

Phase 2: Workspace Shell (unblocks project-scoped features)
├── Workspace creation on first login
├── Project CRUD (create, list, switch)
├── App layout with sidebar + project switcher
└── Invite flow (invites table + /api/invites/accept)

Phase 3: Chat (validates real-time + core value)
├── messages table + RLS
├── ChatWindow client component
├── Supabase Realtime subscription
└── Message send + display

Phase 4: Tasks (dependent on chat for convert-to-task)
├── tasks table + RLS
├── TaskBoard client component
├── Task CRUD + status changes
└── Convert message to task

Phase 5: Notes (independent of chat/tasks)
├── notes table + RLS
├── Tiptap editor setup
├── Periodic save + Realtime reload
└── Presence indicator

Phase 6: Goals & Overview (dependent on tasks)
├── goals table
├── Goals list with linked tasks
└── Project overview page (goals + task progress)

Phase 7: WhatsApp Reminders (dependent on tasks + profiles)
├── Profile: WhatsApp number field
├── /api/reminders/send Route Handler
├── Twilio integration
└── Vercel cron job setup

Phase 8: Polish
├── Dark mode + Tailwind theme
├── Loading states + optimistic updates
├── Error boundaries
└── PWA manifest
```

### Critical Dependency Chain

```
Schema + RLS → Auth → Workspace → Projects → [Chat, Tasks, Notes in parallel] → Goals → Reminders
```

Never start Chat before RLS is in place — Realtime subscriptions bypass RLS if not configured. Test RLS with two separate browser sessions before building UI.

---

## Scalability Considerations

This is a 2-user tool. Scalability is not a concern for v1. Documenting for awareness:

| Concern | At 2 users (now) | At 100 users (hypothetical) |
|---------|------------------|------------------------------|
| Real-time connections | 1 WebSocket per browser tab | Supabase free tier: 200 concurrent — fine |
| RLS policy performance | Negligible | Add index on `workspace_members(user_id)` |
| Tiptap last-write-wins | No real conflict risk | Would need Yjs + HocusPocus |
| pg_cron reminder load | Trivial | Batch with pg_cron + pg_net |
| Supabase free tier | 500MB DB, 2GB bandwidth | Well within limits for 2 users |

---

## Sources

- Training knowledge of Next.js 14 App Router patterns (HIGH confidence — stable API)
- Training knowledge of Supabase Realtime v2, RLS, Auth (MEDIUM confidence — verify pg_net and cron extension availability in current Supabase dashboard)
- Training knowledge of Tiptap v2 editor API and collaboration extension (MEDIUM confidence — verify current Collaboration extension docs before implementing)
- Twilio WhatsApp sandbox API (HIGH confidence — sandbox number and message format are stable)
- Vercel Cron Jobs free tier constraints (MEDIUM confidence — verify current schedule minimum on free tier before committing to hourly vs more frequent)

**Verify before coding:**
1. Supabase: confirm `pg_net` extension is available in your project region (Dashboard → Database → Extensions)
2. Supabase: confirm Realtime RLS enforcement is enabled for your project (Dashboard → Realtime → settings)
3. Tiptap: check current `@tiptap/extension-collaboration` docs — Yjs integration may have changed
4. Vercel Cron: confirm free tier minimum schedule (was 1 hour as of 2024 — may have changed)
