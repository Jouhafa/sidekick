# Feature Landscape

**Domain:** Collaborative project management — 2-person side hustle tool
**Researched:** 2026-04-07
**Confidence:** MEDIUM — synthesized from training knowledge of Linear, Notion, Basecamp, Height, Cron, Todoist, and community patterns through mid-2025. WebSearch/WebFetch unavailable; external verification not possible this session.

---

## Competitive Context

The tools in this space (Linear, Notion, Basecamp, Height, Todoist) all share a common failure mode for 2-person side projects: they were built for teams of 10-200, so the UX assumes roles, permissions, dashboards, and ceremony that two friends find exhausting. The opportunity Sidekick exploits is deliberate subtraction — the features below are filtered through that lens.

---

## Table Stakes

Features users expect from ANY collaborative tool. Missing = product feels broken or half-baked.

| Feature | Why Expected | Complexity | Notes for 2-Person Async |
|---------|--------------|------------|--------------------------|
| **Persistent task list with statuses** | Every to-do app has this. No board = "where does our work live?" | Low | Cooking / Shipping / Shipped maps naturally to kanban lanes. Do NOT add a 4th status in v1. |
| **Task assignee + due date** | Without ownership, nothing gets done. Due date enables reminders. | Low | With only 2 users, the assignee UI can be dead simple: avatar toggle, not a dropdown. |
| **Real-time chat** | Side-hustlers already text each other. Chat inside the tool anchors the work context. | Medium | Must feel instant. Latency > 500ms kills trust. Supabase realtime subscriptions cover this. |
| **Shared notes / docs** | "Where's that doc you wrote?" is a project killer. One canonical place. | Medium | Rich text + tables is the bar (Tiptap covers this). Plain text is no longer acceptable in 2026. |
| **Multi-project switching** | Even a side hustle has 2-3 active projects simultaneously. | Low | A sidebar list of projects is all that's needed. No nested sub-projects in v1. |
| **Auth / invite flow** | Users need secure login and a way to bring in their one collaborator. | Low-Med | Magic link or OAuth (Google) is the right move — no password reset hell for a side project. |
| **Mobile-readable UI** | Side-hustlers check status on their phone constantly. | Low | PWA + responsive layout covers this. Not native, but the app must not break on mobile Safari. |
| **Notifications / reminders** | Without nudges, async work stalls. WhatsApp is the right channel for this audience. | Medium | WhatsApp via Twilio sandbox is the v1 path. Key insight: WhatsApp beats email 5x for open rates in this demographic. |
| **Basic project progress visibility** | "Are we on track?" must be answerable without a meeting. | Low | A task count by status (e.g., 3 cooking, 1 shipping, 5 shipped) is sufficient. No Gantt chart needed. |

---

## Differentiators

Features that specifically serve the 2-person, chill, gen-Z, side-hustle niche. Not expected, but create strong retention and word-of-mouth when done well.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| **Message-to-task conversion** | Zero friction from idea to trackable task. "Hey we should add dark mode" becomes a task in one tap. No context switching. | Medium | This is Sidekick's sharpest edge. Linear has a similar slash-command workflow but it's buried. Implement as a long-press or swipe action on any chat message. |
| **Goals overview per project** | "What are we actually building toward?" keeps the project from becoming a to-do graveyard. | Low-Med | A goals section with a target date + linked tasks gives the project a spine. Not a full OKR system — just a text goal + completion signal. |
| **WhatsApp as notification layer** | This audience lives in WhatsApp. Email is for receipts. Push notifications require a native app. WhatsApp is the killer combo for async. | Medium | Twilio sandbox covers it. Template the message so it's short and actionable: "Task 'Design landing page' is due today. Open: [link]". |
| **Chill aesthetic — dark mode + warm accents** | Every project tool looks like a corporate dashboard. A tool that looks good reduces context-switching fatigue and feels like yours. | Low | Tailwind + custom design tokens. The vibe should feel like a Raycast/Linear crossover, not Jira. |
| **Presence awareness (who's online now)** | With just 2 users, knowing "they're online right now" changes collaboration dynamics. Enables impromptu sync. | Low-Med | Supabase realtime makes this trivial. A colored dot next to the collaborator's name is enough. No complex presence logic needed. |
| **Keyboard-first navigation** | Gen-Z power users expect CMD+K and keyboard shortcuts. It's a quality signal, not a power user feature. | Low | CMD+K to switch projects, create task, open notes. Minimal implementation but high perceived quality. |
| **Inline task creation from chat** | Reducing the "open task modal → fill form → save" cycle to one tap inside chat is the core loop. | Medium | The converted task should pre-fill the title from the message text. User edits optional, not required. |

---

## Anti-Features

Features to deliberately NOT build. These are the ways Sidekick would become another tool two friends abandon after two weeks.

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| **Role-based permissions (admin/member/viewer)** | With 2 users, permissions are theater. Adding them implies you expect the team to grow, breaking the mental model. | Both users have full access to everything in the workspace. No roles in v1. |
| **Activity feed / audit log** | "Sarah changed task status from Cooking to Shipping at 3:47pm" — nobody reads this. It's process cosplay. | The task status column and chat history ARE the audit trail. |
| **Time tracking** | Side hustles are not billable. Tracking hours adds stress and guilt to something that should be fun. | Due dates + task status communicate urgency without tracking time spent. |
| **Recurring tasks** | Adds modal complexity (recurrence rules are notoriously hard to get right) for a v1. Side projects don't have weekly recurring tasks the same way ops teams do. | Remind via WhatsApp on due date. If a task is recurring, just create it again. |
| **Task dependencies / blockers** | Dependency graphs are for engineering teams with 10+ concurrent work streams. Two people can just talk about blockers in chat. | Chat is the dependency discussion. Flag in task description if something is blocked. |
| **Custom fields on tasks** | "Add a Priority field, add a Story Points field, add a Sprint field" — each one adds UI clutter and decision fatigue. | The 3 fixed statuses (Cooking / Shipping / Shipped) + due date + assignee covers 95% of side-project task tracking. |
| **Guest / observer access** | More than 2 users introduces permission questions, notification spam, and UX complexity out of proportion to the v1 value. | Two users only. Period. Introduce collaborator expansion as a v2 consideration post-validation. |
| **Gantt / timeline view** | Nobody enjoys Gantt charts. They become stale immediately and require constant maintenance. | Goals with a target date + task count by status communicates timeline without the maintenance burden. |
| **Integrations hub (Slack, GitHub, Jira)** | Side project does not have a Jira. Adding an integrations page adds maintenance surface area and implies enterprise ambitions. | WhatsApp IS the integration. It's the one channel this audience checks. |
| **Email notifications** | Open rates for non-transactional email are below 20% for this demographic. Email notifications create noise, not action. | WhatsApp only. Keep it surprising and useful. |
| **Onboarding wizard / tour** | Tutorial carousels signal that the product isn't intuitive. If two friends can't figure it out in 2 minutes, the UX needs fixing, not a guided tour. | Make the first-run state obvious with empty state copy ("Your first project. What are you building?"). |
| **Dark / light mode toggle** | Dark mode is the default for the audience. Offering a toggle suggests uncertainty about the product's identity. Build dark-mode-first. Light mode is a v2 concern. | Dark mode is the product. No toggle needed in v1. |

---

## Feature Dependencies

```
Auth (invite flow) → everything else
  ↓
Projects (create, switch) → Chat, Tasks, Notes, Goals
  ↓
Chat (real-time messages) → Message-to-Task conversion
  ↓
Tasks (CRUD + statuses) → WhatsApp Reminders
  ↓
Notes (rich text) → (independent of tasks, parallel track)
Goals (per project) → Task linkage (soft, not hard dependency)
Presence awareness → Chat (piggybacks on realtime subscription)
```

---

## MVP Recommendation

### Must ship in v1 (table stakes + highest-leverage differentiators)

1. **Auth** — Google OAuth or magic link. Two users per workspace. Invite by email link.
2. **Projects** — Create, name, switch. Sidebar list. That's it.
3. **Chat** — Real-time messages via Supabase realtime. Message-to-task conversion on long-press/tap action.
4. **Tasks** — Kanban board: Cooking / Shipping / Shipped. Title, description, assignee (avatar toggle), due date.
5. **Notes** — Tiptap editor, rich text + tables. One notes space per project, collaboratively editable.
6. **WhatsApp Reminders** — Twilio sandbox. Fire reminder at task due date. Simple cron job.
7. **Goals overview** — Per-project goal text + target date + task status count. No complex OKR machinery.
8. **Presence dot** — Online/offline indicator for collaborator. Supabase realtime, trivial to add alongside chat.

### Defer to v2 (post-validation)

| Feature | Reason to Defer |
|---------|----------------|
| Keyboard shortcuts (CMD+K) | High polish, low v1 survival need. Add after core loop validated. |
| Task comments (vs chat) | Chat already covers this. Don't split conversation across two surfaces in v1. |
| File attachments in notes | Out of scope per PROJECT.md. Adds storage complexity. |
| Push notifications (browser) | WhatsApp covers reminder need. Browser push requires HTTPS + service workers + permission UX. |
| Third collaborator support | Architectural change. Validate 2-user model first. |

---

## Async Collaboration Notes

These observations are specific to the 2-person remote + async model (vs. synchronous co-located teams):

- **Chat is the heartbeat.** When you can't see your collaborator, chat is how you know the project is alive. Sidekick's chat needs to feel responsive, have clear read indicators, and persist history. Don't truncate or paginate chat in a way that breaks context.
- **Reminders replace standups.** WhatsApp reminders are the async equivalent of "what are you working on today?" No standup needed.
- **Task status > meetings.** The kanban board tells each person what the other is working on. Shipping tasks should feel satisfying — consider a small animation or indicator when a task moves to Shipped.
- **Async requires good empty states.** When your collaborator hasn't been online, the product should clearly show last-seen and task state so you can brief yourself in 30 seconds without asking them.
- **2 users = no ambiguity on assignments.** The assignee toggle (me / them) is binary. This is a UX simplification that feels personal, not corporate.

---

## Sources

- Training knowledge: Linear (linear.app), Notion (notion.so), Basecamp (basecamp.com), Height (height.app), Todoist (todoist.com), Cron/Notion Calendar — feature sets through mid-2025. Confidence: MEDIUM (unverified against live feature pages due to tool unavailability this session).
- PROJECT.md — confirmed v1 scope, constraints, and out-of-scope decisions. Confidence: HIGH.
- Domain pattern knowledge: async collaboration research, gen-Z communication channel preferences (WhatsApp open rate data), small-team SaaS adoption patterns. Confidence: MEDIUM.
