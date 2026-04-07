# Research Summary: Sidekick

**Synthesized:** 2026-04-07
**Source files:** STACK.md, FEATURES.md, ARCHITECTURE.md, PITFALLS.md, PROJECT.md

---

## Recommended Stack

The chosen stack is validated without changes. No swaps needed.

| Layer | Technology | Notes |
|-------|-----------|-------|
| Framework | Next.js 14 (App Router, TypeScript) | Server Components for data fetching; Client Components for real-time and interactive UI |
| Styling | Tailwind CSS v3 + shadcn/ui | Dark-mode-first via `class` strategy; shadcn components are owned code, not a dependency |
| Auth + DB + Real-Time | Supabase (`@supabase/supabase-js` v2 + `@supabase/ssr`) | One platform replaces WebSocket server, auth service, and object store. **Use `@supabase/ssr`, not the deprecated `@supabase/auth-helpers-nextjs`** |
| Rich-text editor | Tiptap v2 (no Collaboration extension in v1) | Tables via `@tiptap/extension-table`. Skip Y.js/HocusPocus — use last-write-wins with conflict detection instead |
| Forms + Validation | React Hook Form v7 + Zod v3 | Validates forms, API payloads, and Twilio webhooks from a single schema definition |
| State | Zustand v4 | Lightweight client state keyed by `projectId` to handle project switching correctly |
| WhatsApp reminders | Twilio SDK v4 (Node.js) | Called from a Route Handler triggered by Vercel Cron (hourly on free tier) |
| Scheduling | Vercel Cron (hourly) | One cron job, free on Vercel hobby tier. Sufficient precision for task-due reminders |
| Dates | date-fns v3 | Store all dates as `timestamptz` UTC; display in local timezone via `date-fns/format` |
| Icons + Toasts | Lucide React + Sonner | Matched pair for shadcn/ui; no second icon library needed |
| Testing | Vitest + React Testing Library | Set up from day one; skip Playwright until core loop is stable |

**Deferred additions (v2+):** dnd-kit (drag-and-drop), TanStack Query (complex data fetching), `@ducanh2912/next-pwa` (PWA manifest), CMD+K command palette.

**Do not add:** Redux Toolkit, Prisma, react-beautiful-dnd, Socket.io, next-auth/Auth.js, Inngest/BullMQ, MUI/Chakra/Ant Design.

---

## Table Stakes Features

Features users expect from any collaborative tool. Missing any of these makes the product feel broken.

| Feature | Implementation note |
|---------|-------------------|
| Persistent task list with statuses (Cooking / Shipping / Shipped) | Three fixed statuses. No 4th status in v1. Status change via dropdown, not drag-and-drop |
| Task assignee (binary: me / them) + due date | Avatar toggle not a dropdown. Binary choice is a UX simplification that feels personal |
| Real-time chat | Supabase Realtime `postgres_changes` INSERT subscription. Must feel instant; no polling |
| Shared rich-text notes with tables | Tiptap + `@tiptap/extension-table`. Saved as Tiptap JSON (not HTML) in a `jsonb` column |
| Multi-project switching | Sidebar project list. Project ID in URL is source of truth, not separate state |
| Auth + invite flow | Magic link login (Supabase). Invite collaborator by email via a token-based invite table |
| Mobile-readable UI | Responsive layout. Must not break on mobile Safari. PWA manifest is a bonus, not v1 blocker |
| WhatsApp reminders on task due date | Twilio sandbox. Both users must complete opt-in flow before reminders work |
| Basic project progress visibility | Task count by status per project. No Gantt chart |

**Must-have differentiators to ship in v1** (create retention beyond table stakes):
- Message-to-task conversion: one tap on any chat message creates a task pre-filled with the message text. This is Sidekick's sharpest UX edge.
- Goals overview per project: text goal + target date + linked task count. Not an OKR system.
- Presence dot: online/offline indicator for collaborator. Trivial with Supabase Realtime Presence; high perceived value.

**Confirmed anti-features, do not build in v1:** role-based permissions, time tracking, recurring tasks, task dependencies, custom fields, guest access, Gantt/timeline, integrations hub, email notifications, onboarding wizard, light mode toggle (dark mode is the product identity).

---

## Build Order

Each phase unblocks the next. Do not start Phase N+1 until Phase N data layer and RLS are verified with two separate browser sessions.

### Phase 1 — Foundation
**Deliverable:** Authenticated user can log in and be redirected to the workspace.

- Supabase project setup
- Full database schema migration (all 8 tables: workspaces, workspace_members, profiles, projects, tasks, messages, notes, goals, invites)
- RLS enabled on every table from day one — the `is_workspace_member(workspace_id)` helper function plus policies for all tables
- Supabase CLI type generation (`supabase gen types typescript`) wired into the workflow
- Next.js project scaffold with `@supabase/ssr` client helpers (server client + browser client)
- Magic link login page
- Middleware with correct `getUser()` pattern (not `getSession()`) matching ALL routes

**Why first:** Everything depends on auth and a secured data layer. RLS gaps found here are cheap; found in Phase 5 are expensive.

---

### Phase 2 — Workspace Shell
**Deliverable:** User can create a workspace, invite their collaborator, and switch between projects.

- Workspace creation on first login
- Invite flow (`/api/invites/accept` Route Handler; token validated server-side before inserting `workspace_members`)
- Project CRUD (create, name, list)
- App layout: sidebar + project switcher
- URL routing: `app/[projectId]/...` — project ID in URL as source of truth

**Why second:** All subsequent features are scoped to a project. Cannot build chat, tasks, or notes without a project context.

---

### Phase 3 — Chat + Message-to-Task
**Deliverable:** Both users can chat in real time; any message can be converted to a task in one tap.

- `ChatWindow` client component with Supabase Realtime subscription (namespaced `chat:${projectId}`)
- Message send + display with sender avatars
- Reconnect handler: on re-subscribe, fetch last 50 messages from DB to fill gaps from tab sleep
- `ConvertToTaskButton`: client-side insert into `tasks` table + update `messages.converted_to_task_id`
- Presence dot (Supabase Presence channel; piggybacks on chat phase with minimal extra code)

**Why third:** Chat is the heartbeat of async collaboration and validates the real-time architecture. Message-to-task conversion belongs here because it depends on messages but creates tasks (board built in Phase 4).

---

### Phase 4 — Task Board
**Deliverable:** Full task CRUD with Cooking / Shipping / Shipped kanban board; tasks created from chat appear here in real time.

- `TaskBoard` client component with Supabase Realtime subscription (`tasks:${projectId}`)
- Task status changes via dropdown (no drag-and-drop in v1)
- Assignee toggle (me / collaborator — binary avatar toggle)
- Due date picker using date-fns
- State keyed by `projectId` in Zustand so project switching clears correctly

**Why fourth:** Depends on messages existing (for convert-to-task). Delivers the core work-tracking loop.

---

### Phase 5 — Notes
**Deliverable:** Each project has one shared rich-text note editable by both users.

- Tiptap editor with `StarterKit` + table extensions
- Tiptap JSON stored in `notes.content jsonb` — never HTML
- Debounced auto-save (1500ms) with `updated_at` version check on the save endpoint (return 409 on stale write)
- Supabase Realtime subscription on `notes` UPDATE — apply remote changes only if `updated_by !== currentUserId`
- Toast warning when a remote save overwrites local unsaved edits
- "Last edited by [name] at [time]" indicator

**Why fifth:** Independent of chat and tasks. The collaborative conflict detection pattern must be correct before shipping.

---

### Phase 6 — Goals + Project Overview
**Deliverable:** Each project has a goals section with a target date; the overview page answers "are we on track?" in one glance.

- Goals CRUD (title, target date, `completed_at`)
- Project overview page: goals list + task count by status (Cooking / Shipping / Shipped)
- No complex OKR machinery — a text goal and a completion signal are the entire feature

**Why sixth:** Depends on tasks being stable (shows task counts). Low implementation complexity; high perceived value.

---

### Phase 7 — WhatsApp Reminders
**Deliverable:** Both users receive a WhatsApp message when a task assigned to them is due.

- Profile settings page: WhatsApp number field (E.164 format), `is_whatsapp_connected` boolean
- Onboarding prompt for Twilio sandbox opt-in ("Send this message to [number] to enable reminders")
- `/api/reminders/send` Route Handler: verifies `CRON_SECRET` header, queries due tasks, calls Twilio, marks `reminder_sent = true`
- `vercel.json` cron entry: hourly schedule (`0 * * * *`)
- Twilio credentials as server-only env vars (never `NEXT_PUBLIC_*`)
- Optional: `/api/twilio/status` webhook handler for delivery confirmation

**Why seventh:** Depends on profiles (WhatsApp number) and tasks (due date + assignee). Requires users to complete opt-in — must build the UI around that constraint.

---

### Phase 8 — Polish
**Deliverable:** Shippable product that feels complete.

- Dark mode theme finalized (Tailwind design tokens, warm gradient accents)
- Loading skeletons and optimistic updates on task status changes
- Error boundaries on real-time components
- Empty states with copy that guides first use ("Your first project. What are you building?")
- PWA manifest (verify `@ducanh2912/next-pwa` is still the correct fork before installing)
- Security audit: `grep -r "service_role" ./app ./components` before any public deploy

---

## Critical Pitfalls

The five mistakes most likely to cause silent data loss, security holes, or hours of debugging on this exact stack.

### 1. Wrong Supabase client in Server Components
Using `createClient` from `@supabase/supabase-js` in Server Components creates an anonymous session. RLS blocks all queries silently, or if RLS is not yet configured, exposes all data. Always use `createServerClient` from `@supabase/ssr` in server context and `createBrowserClient` from `@supabase/ssr` in client components. Never import from `@supabase/auth-helpers-nextjs` (deprecated pre-App Router package).

### 2. Supabase Realtime subscription leaks
Every `useEffect` that creates a channel must return `() => supabase.removeChannel(channel)`. Without cleanup, re-renders and project switches accumulate zombie subscriptions: duplicate chat messages, memory growth, and eventually hitting the free tier 200-connection limit with just 2 users. Always namespace channel names with the scoping entity (`chat:${projectId}`, not `chat`). Channel name collisions cause data from one project to appear in another.

### 3. Tiptap collaboration without a Y.js provider
`@tiptap/extension-collaboration` does not sync between users on its own. It requires a persistent WebSocket server (HocusPocus, Liveblocks, y-websocket). Vercel serverless cannot host stateful WebSocket servers. For Sidekick skip the Collaboration extension. Use standard Tiptap with debounced auto-save and an `updated_at` version check on the save endpoint (return 409 on conflict, show a toast). This is sufficient for 2 async users and has no infrastructure requirement.

### 4. Twilio sandbox silent failures
The Twilio sandbox requires every recipient to opt in by messaging the sandbox number before they can receive messages. If skipped, the Twilio API returns HTTP 200 but the message is never delivered — no error visible in the app or logs. Build the opt-in as a required onboarding step, not optional settings, and gate reminder delivery behind an `is_whatsapp_connected` flag. The WhatsApp 24-hour session window is a secondary failure mode: surface delivery failures via a Twilio status webhook so users know when to re-opt-in.

### 5. Global state not cleared on project switch
When a user switches projects, Zustand or React state from the previous project persists. Messages from Project A flash in Project B; subscriptions from the old project continue firing. Fix: key all project-scoped state by `projectId` (e.g., `messages: { [projectId]: Message[] }`) and tear down + re-create Realtime subscriptions on project change. Design this in Phase 2 when building the project switcher — retrofitting it later breaks multiple components.

---

## Key Decisions from Research

Lock these in before any code is written. Revisiting mid-build is expensive.

| Decision | Recommendation | Rationale |
|----------|---------------|-----------|
| Supabase auth client package | Use `@supabase/ssr` exclusively | `@supabase/auth-helpers-nextjs` is deprecated; wrong client in server context causes silent auth failures |
| Middleware token refresh | Call `getUser()` in middleware, match ALL routes | `getSession()` uses cached token and will not refresh; sessions silently expire after 1 hour |
| Tiptap collaboration strategy | Last-write-wins + `updated_at` conflict detection, no Y.js | Y.js requires a stateful server incompatible with Vercel serverless; pragmatic for 2 async users |
| Notes storage format | Tiptap JSON in `jsonb`, not HTML | HTML is not reliably round-trippable back into Tiptap; JSON is stable and the native format |
| Reminder scheduling | Vercel Cron (hourly) calling a Route Handler | `setTimeout` is fatal on serverless; Vercel Cron is free and sufficient precision for task reminders |
| RLS design | Denormalize `workspace_id` onto all leaf tables; `security definer` on helper | Enables `is_workspace_member(workspace_id)` in every RLS policy without cross-table JOINs |
| Project routing | `app/[projectId]/...` URL structure from day one | Project ID in URL is the source of truth; prevents state and URL mismatch on navigation |
| State architecture | Zustand state keyed by `projectId` | Prevents stale data from bleeding between projects on switch |
| Channel naming | Always namespace: `chat:${projectId}`, `tasks:${projectId}` | Generic channel names cause cross-project data leakage |
| Type generation | `supabase gen types typescript` after every schema migration | Catches renamed or removed columns at compile time; prevents type drift |
| WhatsApp opt-in | Required onboarding step, not optional settings | Silent delivery failures are the primary Twilio sandbox failure mode |
| Task board interactions | Dropdown for status change, no drag-and-drop in v1 | dnd-kit adds complexity without enough v1 value; 3 linear statuses work fine with a select |
| Dark mode | Dark-mode-first, no light mode toggle in v1 | Dark mode is the product identity; a toggle implies uncertainty about the aesthetic |

---

## Open Questions

Verify before or during the relevant phase. All flagged MEDIUM confidence due to unavailability of live docs during research.

| Question | Phase to resolve | How to verify |
|----------|-----------------|---------------|
| Is `@supabase/ssr` still the correct package and API for Next.js 14 App Router? | Phase 1 | https://supabase.com/docs/guides/auth/server-side/nextjs |
| What is the current minimum Vercel Cron schedule on the hobby tier — still 1 hour? | Phase 7 | https://vercel.com/docs/cron-jobs |
| Is `pg_net` extension available in the free tier for this project region? | Phase 7 | Dashboard > Database > Extensions. Enables pg_cron as alternative for finer scheduling |
| Is Supabase Realtime RLS enforcement enabled by default on new projects, or opt-in? | Phase 1 | Dashboard > Realtime > settings. Must be on before any subscription is trusted |
| Is `@ducanh2912/next-pwa` still the maintained fork for Next.js 14 App Router? | Phase 8 | Check npm for recent activity before installing |
| Do Tiptap table extension imports still work the same way in current v2? | Phase 5 | https://tiptap.dev/docs/editor/extensions/nodes/table |
| Does the Twilio sandbox 24-hour session window apply to all outbound messages? | Phase 7 | https://www.twilio.com/docs/whatsapp/sandbox |
| Are Vercel Edge Middleware env vars available without special configuration? | Phase 1 | Test in a preview deploy, not local dev |
