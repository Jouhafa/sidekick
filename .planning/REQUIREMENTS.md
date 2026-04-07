# Requirements: Sidekick

**Defined:** 2026-04-07
**Core Value:** Two people can go from "hey let's do this" to a shared task in seconds — without switching apps.

## v1 Requirements

### Workspace

- [ ] **WORK-01**: User can create a named workspace (one workspace per account in v1)
- [ ] **WORK-02**: User can create multiple projects within a workspace
- [ ] **WORK-03**: User can switch between projects via sidebar
- [ ] **WORK-04**: Each project has its own chat, notes, tasks, and goals — no cross-project bleed

### Authentication

- [ ] **AUTH-01**: User can sign in via magic link (email — no password)
- [ ] **AUTH-02**: Owner can invite one collaborator via invite token link
- [ ] **AUTH-03**: Invited collaborator can join by clicking the invite link (creates account if new)
- [ ] **AUTH-04**: User session persists across browser refreshes

### Chat

- [ ] **CHAT-01**: Both users see messages in real time (Supabase Realtime)
- [ ] **CHAT-02**: Chat is scoped to the active project
- [ ] **CHAT-03**: Each user's messages appear in a distinct color (MSN-style per-user bubbles)
- [ ] **CHAT-04**: Typing indicator shows when the other person is composing a message
- [ ] **CHAT-05**: Any message has a "Make task" button — tapping it opens a pre-filled task creation panel
- [ ] **CHAT-06**: Timestamps shown on message hover

### Tasks

- [ ] **TASK-01**: User can create a task with title, description, assignee (self or collaborator), and due date
- [ ] **TASK-02**: Tasks are displayed in a 3-column status board: Cooking / Shipping / Shipped
- [ ] **TASK-03**: User can move a task between statuses (tap or drag)
- [ ] **TASK-04**: Tasks created from chat messages are pre-filled with the message content
- [ ] **TASK-05**: Tasks past their due date are visually highlighted as overdue
- [ ] **TASK-06**: User can edit or delete any task in their workspace

### Notes

- [ ] **NOTE-01**: User can create multiple named notes per project
- [ ] **NOTE-02**: Notes support rich text: bold, italic, headings, bullet lists (Tiptap)
- [ ] **NOTE-03**: Notes support inline tables (Tiptap table extension)
- [ ] **NOTE-04**: Both users can edit notes (last-write-wins with `updated_at` conflict detection)
- [ ] **NOTE-05**: User can delete a note

### Goals

- [ ] **GOAL-01**: User can create a project goal with a name and target date
- [ ] **GOAL-02**: Tasks can be linked to a goal
- [ ] **GOAL-03**: Each goal shows a progress bar auto-calculated from linked task completion
- [ ] **GOAL-04**: Goals overview shows each user's assigned tasks at a glance (your pile vs their pile)

### Reminders

- [ ] **REMIND-01**: User can connect their WhatsApp number via an in-app onboarding screen
- [ ] **REMIND-02**: Onboarding screen shows the Twilio sandbox opt-in instructions (user must message the sandbox number first)
- [ ] **REMIND-03**: A WhatsApp reminder is sent the morning a task is due (Vercel Cron + Twilio)
- [ ] **REMIND-04**: Reminder is sent to the task's assignee only

### UI / Design

- [ ] **UI-01**: App is dark-mode by default with warm gradient accents
- [ ] **UI-02**: Chat interface has MSN Messenger aesthetic: per-user colored bubbles, typing indicator, timestamps on hover
- [ ] **UI-03**: Status labels use "cooking / shipping / shipped" (not corporate "todo/in-progress/done")
- [ ] **UI-04**: App is responsive and usable on mobile browser

## v2 Requirements

### Chat Extras

- **CHAT-V2-01**: Message reactions / nudge button (MSN throwback)
- **CHAT-V2-02**: Message editing and deletion
- **CHAT-V2-03**: File / image sharing in chat

### Reminders Extra

- **REMIND-V2-01**: 1-day early warning reminder
- **REMIND-V2-02**: User can configure reminder time preference

### Notes Extras

- **NOTE-V2-01**: Conflict indicator toast when collaborator saved while you were editing
- **NOTE-V2-02**: Note version history

### Platform

- **PLAT-V2-01**: PWA manifest for "Add to Home Screen" on mobile
- **PLAT-V2-02**: File import (Markdown, PDF)

## Out of Scope

| Feature | Reason |
|---------|--------|
| Native mobile app | Web PWA is sufficient for v1; native doubles the build effort |
| More than 2 users per workspace | Adds role/permission complexity; not the use case |
| OAuth login (Google, GitHub) | Magic link is simpler and sufficient |
| Real-time collaborative editing (CRDT/Yjs) | Requires stateful server Vercel can't run; last-write-wins is fine for 2 async users |
| File import (Word, PDF, Excel) | Core value is live collaboration, not document migration |
| Third-party integrations (Notion, Jira, Slack) | Not needed for a 2-person side hustle |
| Time tracking | Anti-feature — adds ceremony, wrong for this vibe |
| Recurring tasks | Complexity not justified for v1 |
| Billing / payments | Free to use |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| WORK-01–04 | Phase 2 | Pending |
| AUTH-01–04 | Phase 1 | Pending |
| CHAT-01–06 | Phase 3 | Pending |
| TASK-01–06 | Phase 4 | Pending |
| NOTE-01–05 | Phase 5 | Pending |
| GOAL-01–04 | Phase 6 | Pending |
| REMIND-01–04 | Phase 7 | Pending |
| UI-01–04 | Phase 8 | Pending |

**Coverage:**
- v1 requirements: 36 total
- Mapped to phases: 36
- Unmapped: 0 ✓

---
*Requirements defined: 2026-04-07*
*Last updated: 2026-04-07 after initial definition*
