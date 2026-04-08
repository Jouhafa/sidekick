# Roadmap: Sidekick

## Overview

Sidekick is built in eight phases that follow a strict dependency chain. The foundation (auth + schema + RLS) must be airtight before any feature work touches the database. The workspace shell comes next to establish the project-scoped URL structure that every subsequent feature routes through. Chat, tasks, notes, and goals then layer on top in dependency order — tasks depend on chat (message-to-task conversion), goals depend on tasks (progress bars from task completion), and WhatsApp reminders depend on both tasks (due dates) and profiles (phone numbers). A final polish phase closes the gap between "working" and "shippable."

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [ ] **Phase 1: Foundation** - Supabase schema, RLS policies, Next.js scaffold, and magic link auth
- [x] **Phase 2: Workspace Shell** - Workspace creation, invite flow, project CRUD, sidebar, and URL routing (completed 2026-04-07)
- [ ] **Phase 3: Chat** - Real-time MSN-style chat with typing indicator and message-to-task conversion
- [x] **Phase 4: Task Board** - Cooking/Shipping/Shipped kanban with full task CRUD and real-time sync (completed 2026-04-07)
- [x] **Phase 5: Notes** - Tiptap rich-text editor with tables, debounced auto-save, and last-write-wins sync (completed 2026-04-07)
- [x] **Phase 6: Goals** - Project goals with target dates, progress bars, and per-user task overview (completed 2026-04-08)
- [ ] **Phase 7: WhatsApp Reminders** - Twilio sandbox opt-in onboarding and Vercel Cron due-date alerts
- [ ] **Phase 8: Polish** - Dark mode tokens, loading states, error boundaries, empty states, responsive layout

## Phase Details

### Phase 1: Foundation
**Goal**: Both users can authenticate and the full secured data layer is in place before any feature is built
**Depends on**: Nothing (first phase)
**Requirements**: AUTH-01, AUTH-02, AUTH-03, AUTH-04
**Success Criteria** (what must be TRUE):
  1. User can enter their email, receive a magic link, click it, and land in the app with an active session
  2. Session survives a browser refresh — user is not logged out on reload
  3. Accessing any app route without a session redirects to login (middleware is protecting all routes)
  4. Two separate browser sessions with two different accounts cannot read each other's data (RLS verified manually)
  5. TypeScript types are generated from the Supabase schema with zero type errors in the codebase
**Plans**: 2 plans (2 waves)

Plans:
- [ ] 01-01-PLAN.md — Supabase CLI setup, full database migration (10 tables), RLS policies, triggers, TypeScript type generation
- [x] 01-02-PLAN.md — Next.js 14 scaffold, @supabase/ssr client helpers, middleware (getUser), magic link login, PKCE callback, test infrastructure

### Phase 2: Workspace Shell
**Goal**: Users can create a workspace, invite their collaborator, and navigate between multiple projects
**Depends on**: Phase 1
**Requirements**: WORK-01, WORK-02, WORK-03, WORK-04
**Success Criteria** (what must be TRUE):
  1. Owner can create a workspace on first login and is redirected to it automatically
  2. Owner can send an invite link to their collaborator; collaborator can click it and join the workspace
  3. User can create a named project and see it appear in the sidebar
  4. Switching projects in the sidebar changes the URL to /[projectId]/... and scopes all content to that project
  5. Chat, notes, tasks, and goals from Project A are never visible when Project B is active
**Plans**: TBD

Plans:
- [x] 02-01: Workspace creation on first login, invite flow (invites table + /api/invites/accept route handler)
- [x] 02-02: Project CRUD, app shell layout with sidebar, project switcher, and /[projectId] URL routing
**UI hint**: yes

### Phase 3: Chat
**Goal**: Both users can exchange messages in real time within a project, and any message can become a task in one tap
**Depends on**: Phase 2
**Requirements**: CHAT-01, CHAT-02, CHAT-03, CHAT-04, CHAT-05, CHAT-06
**Success Criteria** (what must be TRUE):
  1. Message sent by one user appears in the other user's chat window without a page refresh
  2. Each user's messages appear in a distinct color (MSN-style per-user bubbles)
  3. A typing indicator appears when the other user is composing a message
  4. Hovering over a message reveals its timestamp
  5. Tapping "Make task" on any message opens a pre-filled task creation panel with the message text
  6. Switching projects clears the chat window and loads only that project's messages
**Plans**: 2 plans (2 waves)

Plans:
- [x] 03-01-PLAN.md — Migration (supabase_realtime publication), ChatWindow with Realtime subscription + optimistic send, MSN-style per-user bubble colors, timestamp-on-hover
- [x] 03-02-PLAN.md — Typing indicator (Supabase Presence), ConvertToTaskButton with pre-filled panel, createTask server action
**UI hint**: yes

### Phase 4: Task Board
**Goal**: Users can manage tasks on a Cooking/Shipping/Shipped board; tasks created from chat appear here automatically
**Depends on**: Phase 3
**Requirements**: TASK-01, TASK-02, TASK-03, TASK-04, TASK-05, TASK-06
**Success Criteria** (what must be TRUE):
  1. User can create a task with title, description, assignee (self or collaborator), and due date
  2. Tasks appear in three columns: Cooking, Shipping, Shipped
  3. User can change a task's status via a dropdown and see the card move to the correct column immediately
  4. A task created from a chat message appears in the Cooking column pre-filled with the message content
  5. Tasks past their due date are visually highlighted as overdue
  6. User can edit or delete any task and see the change reflected for both users in real time
**Plans**: 2 plans (2 waves)

Plans:
- [x] 04-01-PLAN.md — updateTask + deleteTask server actions, TaskCard component, TaskBoard with Realtime subscription, AddTaskForm, ProjectPage wiring
- [x] 04-02-PLAN.md — Zustand taskStore keyed by projectId, overdue highlighting on TaskCard, TaskBoard migrated from useState to store
**UI hint**: yes

### Phase 5: Notes
**Goal**: Each project has one or more shared rich-text notes that both users can edit, with tables and last-write-wins conflict handling
**Depends on**: Phase 2
**Requirements**: NOTE-01, NOTE-02, NOTE-03, NOTE-04, NOTE-05
**Success Criteria** (what must be TRUE):
  1. User can create a named note within a project and see it listed alongside other project notes
  2. Notes support bold, italic, headings, and bullet lists (Tiptap StarterKit)
  3. Notes support inline tables (Tiptap table extension)
  4. Edits auto-save and the collaborator sees the updated content without refreshing the page
  5. A "Last edited by [name] at [time]" indicator is visible below the editor
  6. User can delete a note
**Plans**: 2 plans (2 waves)

Plans:
- [x] 05-01-PLAN.md — Tiptap install (StarterKit + table extensions), note server actions (createNote/updateNote/deleteNote with last-write-wins), NoteEditor with debounced auto-save, NotesList, ProjectPage wiring
- [x] 05-02-PLAN.md — Supabase Realtime subscription for remote-save propagation (skip if focused), last-edited indicator, Realtime migration for notes table
**UI hint**: yes

### Phase 6: Goals
**Goal**: Each project has a goals section that answers "are we on track?" with linked task progress and per-user assignment visibility
**Depends on**: Phase 4
**Requirements**: GOAL-01, GOAL-02, GOAL-03, GOAL-04
**Success Criteria** (what must be TRUE):
  1. User can create a project goal with a name and target date
  2. User can link existing tasks to a goal
  3. Each goal shows a progress bar that auto-calculates from the completion ratio of its linked tasks
  4. The goals overview shows each user's assigned tasks at a glance — your pile vs their pile
**Plans**: TBD

Plans:
- [x] 06-01: Goals CRUD (title, target date), task-to-goal linking, progress bar calculation
- [x] 06-02: Project overview page — goals list with progress bars and per-user task assignment summary
**UI hint**: yes

### Phase 7: WhatsApp Reminders
**Goal**: Both users receive a WhatsApp message on the morning a task assigned to them is due, after completing a one-time opt-in
**Depends on**: Phase 4
**Requirements**: REMIND-01, REMIND-02, REMIND-03, REMIND-04
**Success Criteria** (what must be TRUE):
  1. User can open a settings/onboarding screen and enter their WhatsApp number (E.164 format)
  2. The onboarding screen shows the exact Twilio sandbox opt-in instruction (what message to send to what number)
  3. A WhatsApp reminder message arrives for the task's assignee when a task is due (within 1-hour cron window)
  4. The reminder is sent only to the task's assignee, not both users
  5. A task that has already been reminded is not reminded again (reminder_sent flag prevents double-send)
**Plans**: TBD

Plans:
- [ ] 07-01: Profile settings page with WhatsApp number field and Twilio sandbox opt-in onboarding UI (is_whatsapp_connected gating)
- [ ] 07-02: /api/reminders/send route handler (Twilio integration, CRON_SECRET auth, reminder_sent flag), Vercel Cron hourly schedule in vercel.json

### Phase 8: Polish
**Goal**: The app feels complete and shippable — correct aesthetics, graceful loading/error states, and usable on mobile
**Depends on**: Phase 6, Phase 7
**Requirements**: UI-01, UI-02, UI-03, UI-04
**Success Criteria** (what must be TRUE):
  1. App is dark-mode by default with warm gradient accents and no light mode toggle
  2. Chat interface visually communicates MSN Messenger energy: per-user colored bubbles, typing indicator, timestamps on hover
  3. Task status labels read "Cooking / Shipping / Shipped" everywhere in the UI (no "todo/in-progress/done")
  4. App is usable on a mobile browser — no horizontal overflow, tap targets are sized correctly, key flows work on iOS Safari
**Plans**: TBD

Plans:
- [ ] 08-01: Dark mode Tailwind design tokens, warm gradient accents, MSN chat aesthetic refinement, "cooking/shipping/shipped" label audit
- [ ] 08-02: Loading skeletons, optimistic updates on task status changes, error boundaries on real-time components, empty states with guiding copy, responsive layout fixes
**UI hint**: yes

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8

Note: Phase 5 (Notes) is independent of Phase 3/4 once Phase 2 is complete and can be planned in parallel with Phase 4 if desired.

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 1/2 | In Progress|  |
| 2. Workspace Shell | 2/2 | Complete   | 2026-04-07 |
| 3. Chat | 1/2 | In Progress|  |
| 4. Task Board | 2/2 | Complete   | 2026-04-07 |
| 5. Notes | 2/2 | Complete   | 2026-04-07 |
| 6. Goals | 2/2 | Complete   | 2026-04-08 |
| 7. WhatsApp Reminders | 0/2 | Not started | - |
| 8. Polish | 0/2 | Not started | - |
