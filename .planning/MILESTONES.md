# Milestones

## v1.0 v1.0 (Shipped: 2026-04-08)

**Phases completed:** 8 phases, 16 plans, 42 tasks

**Key accomplishments:**

- One-liner:
- Next.js 14 App Router with @supabase/ssr magic link auth, PKCE callback, getUser() middleware, and 8 passing Vitest tests
- Workspace creation flow and invite accept route using service role client for RLS bypass — both entry paths bring users into a shared workspace
- Project CRUD server actions, nested /[workspaceId]/[projectId] routing, and persistent sidebar with usePathname active-link highlighting — all 25 tests green
- Supabase postgres_changes Realtime subscription with MSN-style per-user colored bubbles, optimistic send, dedup, and timestamp-on-hover — 12/12 tests green, 0 TypeScript errors
- Supabase Presence typing indicator (2s debounce) and ConvertToTaskButton with createTask server action — 55/55 tests green, 0 TypeScript errors
- One-liner:
- One-liner:
- Tiptap-powered NoteEditor (StarterKit + Table extensions) with 500ms debounced auto-save and last-write-wins concurrency guard, wired into ProjectPage via NotesList/NotesSection components and three note server actions
- Supabase Realtime subscription on notes table with focus-guarded remote content updates and a "Last edited by [name] at [time]" attribution indicator
- goal_tasks junction table migration + server actions + GoalProgressBar/GoalCard/AddGoalForm components with accordion checklist and violet/green progress tracking
- GoalsSection and TaskOverviewPanel assembled and wired into ProjectPage with server-side goals/goal_tasks fetching
- One-liner:
- One-liner:
- Created:

---
