# Phase 4: Task Board - Research

**Researched:** 2026-04-07
**Domain:** Supabase Realtime (postgres_changes), Zustand v5, Next.js 14 App Router server actions, Tailwind CSS kanban UI
**Confidence:** HIGH

---

## Summary

Phase 4 adds a three-column kanban board (Cooking / Shipping / Shipped) on top of the foundation already established. The schema is complete: the `tasks` table with the `task_status` enum (`'cooking' | 'shipping' | 'shipped'`) exists, RLS is active, and — critically — `tasks` was already added to the `supabase_realtime` publication in the Phase 3 migration `20260407000002_enable_realtime_messages.sql`. No additional migration is needed for Phase 4. The `createTask` server action exists in `src/actions/task.ts` and handles the chat-to-task conversion flow. Phase 4 only needs to add the board UI, remaining CRUD actions (update status, update fields, delete), and the Zustand store.

The main technical decisions are: (1) Supabase Realtime with `postgres_changes` for INSERT, UPDATE, and DELETE events — same pattern as messages, but this time all three event types are needed so status changes and deletions propagate in real time; (2) Zustand v5 keyed by projectId so switching projects replaces the entire task slice atomically; (3) server actions for mutations (consistency with the existing `createTask` pattern) with optimistic local state applied immediately before the action resolves; (4) no drag-and-drop — status changes via a `<select>` dropdown on the card.

The `projectId` page (`src/app/(app)/[workspaceId]/[projectId]/page.tsx`) currently renders only `<ChatWindow>`. Phase 4 must restructure it to render both `<ChatWindow>` and `<TaskBoard>` side by side, with the board receiving `initialTasks` from the server component.

**Primary recommendation:** Fetch initial tasks server-side in `page.tsx`, pass as props to a `'use client'` `<TaskBoard>` component, subscribe to all three `postgres_changes` events filtered by `project_id`, apply changes to Zustand store state, and render three column components that derive their tasks from the store by filtering on `status`.

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| TASK-01 | User can create a task with title, description, assignee (self or collaborator), and due date | Add `assignee_id` and `due_date` fields to create form; extend `createTask` server action to accept them, or create a separate `createTaskFull` action |
| TASK-02 | Tasks displayed in 3-column status board: Cooking / Shipping / Shipped | `<TaskBoard>` client component renders 3 `<TaskColumn>` components; each filters `tasks` from Zustand store by `status` |
| TASK-03 | User can move a task between statuses (tap or drag) | Status `<select>` dropdown on each `<TaskCard>`; calls `updateTaskStatus` server action; Realtime UPDATE event propagates change to collaborator |
| TASK-04 | Tasks created from chat messages are pre-filled with message content | `createTask` action (already exists) inserts with `status: 'cooking'` default; Realtime INSERT event catches new task and adds it to the Cooking column automatically |
| TASK-05 | Tasks past their due date are visually highlighted as overdue | Client-side: `new Date(task.due_date) < new Date()` check in `<TaskCard>`; apply `ring-red-500` or `border-red-500` Tailwind class when true |
| TASK-06 | User can edit or delete any task and see change reflected in real time | `updateTask` and `deleteTask` server actions; Realtime UPDATE/DELETE events propagate to both users; Zustand store updated on each event |
</phase_requirements>

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @supabase/supabase-js | 2.102.0 (installed) | Realtime channel API — INSERT, UPDATE, DELETE events | Already in project; proven in Phase 3 for INSERT |
| @supabase/ssr | 0.10.0 (installed) | Browser client (`createBrowserClient`) | Already in project; same pattern as ChatWindow |
| next | 14.2.35 (installed) | App Router, server actions, `revalidatePath` | Locked in |
| react | 18.3.1 (installed) | `useEffect`, `useState`, `useRef` | Locked in; Zustand v5 requires React 18 minimum |
| tailwindcss | 3.4.19 (installed) | Column layout, card styling, overdue highlight | No component library needed |
| typescript | 5.9.3 (installed) | Type safety | Locked in |
| **zustand** | **5.0.12** | Task state keyed by projectId | Roadmap specifies Zustand; v5 is the current major |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| vitest | 4.1.2 (installed) | Unit tests | All tests |
| @testing-library/react | 16.3.2 (installed) | Component tests | TaskBoard, TaskCard |
| @testing-library/jest-dom | 6.9.1 (installed) | DOM matchers | All component tests |

**New install required — Zustand only:**
```bash
npm install zustand
```

Zustand has no peer dependencies beyond React 18. Version verified: 5.0.12 (published ~22 days before research date).

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Zustand | useState + prop drilling | useState is simpler but prop drilling becomes painful once TaskBoard, TaskColumn, TaskCard all need to call update functions |
| Zustand | React Context + useReducer | Context causes full subtree re-renders; Zustand selectors are more precise |
| Server actions for mutations | Direct Supabase client calls | Server actions are consistent with existing `createTask`; they also automatically revalidate the Next.js cache via `revalidatePath` |

---

## Architecture Patterns

### Recommended Project Structure
```
src/
├── actions/
│   └── task.ts              # createTask (exists) + updateTask + deleteTask
├── components/
│   └── tasks/
│       ├── TaskBoard.tsx     # 'use client' — Realtime subscription + Zustand init
│       ├── TaskColumn.tsx    # Renders a single status column
│       ├── TaskCard.tsx      # Individual task card: title, assignee, due date, overdue highlight
│       └── TaskForm.tsx      # Inline create form (not modal) inside each column
├── stores/
│   └── taskStore.ts          # Zustand store: tasks[] keyed conceptually by projectId
└── app/(app)/[workspaceId]/[projectId]/
    └── page.tsx              # Fetch initialTasks + initialMessages server-side; render ChatWindow + TaskBoard
tests/
└── tasks/
    ├── TaskBoard.test.tsx
    ├── TaskCard.test.tsx
    └── task-actions.test.ts
```

### Pattern 1: Supabase Realtime — All Three Events on tasks Table

**What:** Subscribe to INSERT, UPDATE, and DELETE events on `tasks` filtered by `project_id`. Apply each event to the Zustand store.

**When to use:** Any client component that needs live database rows where rows can change or be removed (not just appended).

**Critical prerequisite:** `tasks` is already in the `supabase_realtime` publication (added in migration `20260407000002_enable_realtime_messages.sql`). No further migration needed.

**Example:**
```typescript
// Source: Supabase postgres-changes docs
// Pattern mirrors ChatWindow.tsx useEffect from Phase 3

'use client'
import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useTaskStore } from '@/stores/taskStore'
import type { Database } from '@/types/database.types'

type Task = Database['public']['Tables']['tasks']['Row']

export function TaskBoard({
  projectId,
  workspaceId,
  currentUserId,
  collaboratorId,
  initialTasks,
}: TaskBoardProps) {
  const supabase = createClient()
  const { setTasks, addTask, updateTask, removeTask } = useTaskStore()

  useEffect(() => {
    // Replace store state when projectId changes (clean project switch)
    setTasks(initialTasks)

    const channel = supabase
      .channel(`tasks:${projectId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'tasks',
          filter: `project_id=eq.${projectId}`,
        },
        (payload) => {
          const task = payload.new as Task
          addTask(task)   // store deduplicates by id
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'tasks',
          filter: `project_id=eq.${projectId}`,
        },
        (payload) => {
          const task = payload.new as Task
          updateTask(task)
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'tasks',
          filter: `project_id=eq.${projectId}`,
        },
        (payload) => {
          removeTask(payload.old.id as string)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [projectId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Derive columns from store
  const tasks = useTaskStore((s) => s.tasks)
  const cooking  = tasks.filter((t) => t.status === 'cooking')
  const shipping = tasks.filter((t) => t.status === 'shipping')
  const shipped  = tasks.filter((t) => t.status === 'shipped')

  return (
    <div className="flex gap-4 p-4 h-full overflow-x-auto">
      <TaskColumn status="cooking"  tasks={cooking}  {...sharedProps} />
      <TaskColumn status="shipping" tasks={shipping} {...sharedProps} />
      <TaskColumn status="shipped"  tasks={shipped}  {...sharedProps} />
    </div>
  )
}
```

**Payload shape for DELETE:** The `payload.old` object only contains the primary key (`id`) by default unless `REPLICA IDENTITY FULL` is set on the table. The `tasks` table uses Postgres default REPLICA IDENTITY (primary key only), so `payload.old.id` is the only reliable field. The `removeTask(id)` pattern handles this correctly.

### Pattern 2: Zustand v5 Store Keyed by ProjectId

**What:** A single Zustand store holds the current project's task array plus CRUD operations. When `projectId` changes, `setTasks(initialTasks)` is called from the TaskBoard `useEffect`, which replaces the entire array atomically — no stale tasks from the previous project leak into the new view.

**Why not a map keyed by projectId:** The roadmap says "keyed by projectId for clean project switching." The cleanest interpretation for a 2-user app is a single active-project slice that gets replaced on navigation, not a map of all projects. A full map wastes memory for a 2-user app where the previous project's data is no longer needed.

**Example (Zustand v5 syntax):**
```typescript
// src/stores/taskStore.ts
// Source: Zustand v5 docs — https://zustand.docs.pmnd.rs/
import { create } from 'zustand'
import type { Database } from '@/types/database.types'

type Task = Database['public']['Tables']['tasks']['Row']

interface TaskState {
  tasks: Task[]
  setTasks: (tasks: Task[]) => void
  addTask: (task: Task) => void
  updateTask: (task: Task) => void
  removeTask: (id: string) => void
}

export const useTaskStore = create<TaskState>()((set) => ({
  tasks: [],

  setTasks: (tasks) => set({ tasks }),

  addTask: (task) =>
    set((state) => ({
      tasks: state.tasks.some((t) => t.id === task.id)
        ? state.tasks          // deduplicate: optimistic insert may already exist
        : [...state.tasks, task],
    })),

  updateTask: (updated) =>
    set((state) => ({
      tasks: state.tasks.map((t) => (t.id === updated.id ? updated : t)),
    })),

  removeTask: (id) =>
    set((state) => ({
      tasks: state.tasks.filter((t) => t.id !== id),
    })),
}))
```

**Zustand v5 import:** Use `import { create } from 'zustand'` — same as v4. The double-parentheses TypeScript pattern `create<State>()((set) => ...)` is the correct v5 TypeScript form and avoids the "contravariant" type inference issue.

### Pattern 3: Server Actions for Task CRUD

**What:** Extend `src/actions/task.ts` with `updateTask` and `deleteTask` server actions. These follow the exact pattern of `createTask`: authenticate, call Supabase, `revalidatePath`.

**When to use:** All mutations. Consistent with existing `createTask` pattern. Server actions run in the server context so the service-role key is never exposed client-side.

**Key insight — existing `createTask` limitation:** The current `createTask` action does NOT accept `assignee_id` or `due_date`. TASK-01 requires these. Options:
1. Extend `createTask` to read `assignee_id` and `due_date` from `FormData` (preferred — keeps one action)
2. Create a separate `createTaskFull` action

Extending `createTask` is preferred. The existing tests mock the insert and do not assert on the absence of `assignee_id`, so adding it is non-breaking.

**Example — updateTask:**
```typescript
// src/actions/task.ts (addition)
'use server'
export async function updateTask(
  taskId: string,
  workspaceId: string,
  projectId: string,
  fields: {
    title?: string
    description?: string | null
    status?: Database['public']['Enums']['task_status']
    assignee_id?: string | null
    due_date?: string | null
  }
) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase
    .from('tasks')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('id', taskId)

  if (error) throw new Error('Failed to update task')
  revalidatePath(`/${workspaceId}/${projectId}`)
}

export async function deleteTask(
  taskId: string,
  workspaceId: string,
  projectId: string
) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId)

  if (error) throw new Error('Failed to delete task')
  revalidatePath(`/${workspaceId}/${projectId}`)
}
```

### Pattern 4: Assignee Toggle

**What:** There are exactly 2 users per workspace. The `collaboratorId` is the other member's user ID (derived from `workspace_members` where `user_id != currentUserId`). The assignee toggle cycles: unassigned → self → collaborator → unassigned (or simplified: self / collaborator toggle).

**Implementation:** Pass both `currentUserId` and `collaboratorId` as props to `<TaskCard>`. Render a button that cycles `assignee_id` through `[null, currentUserId, collaboratorId]` and calls `updateTask`. Display the assignee's display name from `profileMap`.

**Example:**
```tsx
// Inside TaskCard
function nextAssignee(
  current: string | null,
  currentUserId: string,
  collaboratorId: string
): string | null {
  if (current === null) return currentUserId
  if (current === currentUserId) return collaboratorId
  return null
}

<button
  onClick={() =>
    updateTask(task.id, workspaceId, projectId, {
      assignee_id: nextAssignee(task.assignee_id, currentUserId, collaboratorId),
    })
  }
  className="text-xs text-gray-400 hover:text-gray-200"
>
  {task.assignee_id
    ? profileMap[task.assignee_id]?.displayName ?? 'Someone'
    : 'Unassigned'}
</button>
```

### Pattern 5: Overdue Highlighting

**What:** Compare `task.due_date` (a `timestamptz` stored as ISO string) to `Date.now()` client-side. Apply a red highlight class when overdue and the task is not in `'shipped'` status.

**Example:**
```tsx
// Inside TaskCard
const isOverdue =
  task.due_date !== null &&
  task.status !== 'shipped' &&
  new Date(task.due_date) < new Date()

<div
  className={`rounded-lg p-3 bg-gray-800 ${
    isOverdue ? 'ring-1 ring-red-500' : ''
  }`}
>
```

**Note:** `due_date` in the schema is `timestamptz`. The native HTML `<input type="date">` produces `YYYY-MM-DD` strings. When inserting, treat the user's selected date as end-of-day in local time: `new Date(dateInput + 'T23:59:59').toISOString()` — or simply accept midnight UTC and document the behavior. This is fine for v1.

### Pattern 6: Page Layout — Chat + Board Side by Side

**What:** `page.tsx` currently returns only `<ChatWindow>`. Phase 4 restructures it to a two-panel layout.

**Example:**
```tsx
// src/app/(app)/[workspaceId]/[projectId]/page.tsx
export default async function ProjectPage({ params }) {
  // ... existing auth + messages + members fetch ...

  // Add: fetch initial tasks
  const { data: tasks } = await supabase
    .from('tasks')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: true })

  return (
    <div className="flex h-full">
      {/* Left panel: Chat (existing) */}
      <div className="w-80 shrink-0 border-r border-gray-800">
        <ChatWindow
          projectId={projectId}
          workspaceId={workspaceId}
          currentUserId={user.id}
          initialMessages={messages ?? []}
          profileMap={profileMap}
        />
      </div>
      {/* Right panel: Task Board (new) */}
      <div className="flex-1 overflow-hidden">
        <TaskBoard
          projectId={projectId}
          workspaceId={workspaceId}
          currentUserId={user.id}
          collaboratorId={collaboratorId}
          initialTasks={tasks ?? []}
          profileMap={profileMap}
        />
      </div>
    </div>
  )
}
```

`collaboratorId` is derived from `members` (already fetched): `Object.keys(profileMap).find(id => id !== user.id) ?? null`.

### Anti-Patterns to Avoid

- **Subscribing to all tasks then filtering client-side without the RLS filter:** The Supabase Realtime `filter` option should mirror the RLS scope — use `project_id=eq.${projectId}`. Without it, a single Realtime channel receives all workspace tasks, which is noisy and incorrect.
- **Using `postgres_changes` without the publication alter:** `tasks` is already in the publication from Phase 3's migration. Do not attempt to add it again — Postgres will error with "relation already exists in publication."
- **Setting `REPLICA IDENTITY FULL` on tasks:** Not needed. Only `payload.old.id` is needed for DELETE events, and that's available with default REPLICA IDENTITY.
- **Drag-and-drop:** Out of scope. Status is changed via dropdown. Do not introduce `dnd-kit` or `react-beautiful-dnd`.
- **Calling `revalidatePath` in Realtime callbacks:** `revalidatePath` is a server-only function. Never call it in a client component. It is called in server actions only.
- **One Zustand store per column:** A single store with a `tasks[]` array filtered per column is correct. Separate stores per column break cross-column updates.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Global task state | Custom event bus or window-level state | Zustand store | Zustand provides typed selectors, memoized re-renders, no prop drilling |
| Real-time task sync | Polling (`setInterval` + fetch) | Supabase `postgres_changes` | Polling is wasteful; Supabase WebSocket events are instant and already in the project |
| Assignee display | Separate API call per card | Pass `profileMap` down from page server component | profileMap is already fetched in `page.tsx` for ChatWindow |
| Status enum validation | Manual string checks | `Database['public']['Enums']['task_status']` type | TypeScript enum from generated types enforces valid values at compile time |

**Key insight:** The Realtime plumbing already works — Phase 3 proved the subscription pattern and added `tasks` to the publication. Phase 4 is an incremental addition, not a new architecture.

---

## Runtime State Inventory

> Phase 4 is a new feature addition (not a rename/refactor/migration), so this section applies only to verifying existing state.

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | `tasks` table — empty in dev, will be written by Phase 4 | No migration needed; schema already exists |
| Live service config | `supabase_realtime` publication — `tasks` already added | None — confirmed in `20260407000002_enable_realtime_messages.sql` |
| OS-registered state | None | None |
| Secrets/env vars | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — already in use | None |
| Build artifacts | None | None |

---

## Common Pitfalls

### Pitfall 1: Stale Tasks on Project Switch
**What goes wrong:** User switches from Project A to Project B. Tasks from Project A remain visible until the Realtime subscription re-fires.
**Why it happens:** The Zustand store is global and doesn't know about project context changes until `setTasks` is called.
**How to avoid:** Call `setTasks(initialTasks)` as the first line inside the `useEffect(() => { ... }, [projectId])` in `TaskBoard`. This clears the old project's tasks synchronously before the new subscription is established.
**Warning signs:** Old column cards still visible for 1-2 seconds after switching projects in the sidebar.

### Pitfall 2: Duplicate Tasks from Optimistic + Realtime INSERT
**What goes wrong:** User creates a task; the task is immediately added to the Zustand store optimistically (before the server action completes); the Realtime INSERT event arrives and adds the same task a second time.
**Why it happens:** The Realtime INSERT fires for all clients including the author.
**How to avoid:** The `addTask` store action must deduplicate by `id` (see Pattern 2 code example). Since optimistic tasks are added with `crypto.randomUUID()` as a temp id and the real row has a different UUID, deduplication by id alone is insufficient for optimistic inserts. **Recommended approach:** skip client-side optimistic insert entirely for task creation — the Realtime INSERT event arrives quickly enough (< 200ms on local Supabase, < 500ms on hosted) that the delay is imperceptible on a board that doesn't have a loading cursor. This is simpler and eliminates the deduplication problem. If optimistic inserts are desired, use a `tempId` field on the store item and replace on Realtime arrival.
**Warning signs:** Tasks appearing twice in the same column.

### Pitfall 3: DELETE Payload Contains Only `id`
**What goes wrong:** `payload.old` on a DELETE event is used to access fields like `title` or `status`, causing runtime errors.
**Why it happens:** Supabase Realtime sends `payload.old` with only the primary key columns unless `REPLICA IDENTITY FULL` is set on the table. The `tasks` table uses default REPLICA IDENTITY.
**How to avoid:** In the DELETE handler, only use `payload.old.id`. The Zustand `removeTask(id)` pattern is correct. Never access `payload.old.title` etc. on DELETE.
**Warning signs:** `undefined` errors when logging `payload.old` on task deletion.

### Pitfall 4: `updated_at` Not Auto-Updated
**What goes wrong:** Calling `updateTask` with a partial update does not update `updated_at` automatically because no trigger exists on the `tasks` table.
**Why it happens:** The foundation migration created the `updated_at` column but did not add a `BEFORE UPDATE` trigger to auto-set it (unlike some Supabase templates). Verify by inspecting the migration — no trigger is present on `tasks`.
**How to avoid:** Explicitly set `updated_at: new Date().toISOString()` in the `updateTask` server action's `fields` payload (as shown in Pattern 3).
**Warning signs:** `updated_at` frozen at creation time despite edits.

### Pitfall 5: `<select>` for Status in a Server Action Form
**What goes wrong:** Using a `<form action={updateTask.bind(...)}` with a `<select name="status">` causes a full page refresh because the form submission navigates. For a board where the card should update in place, this is jarring.
**Why it happens:** HTML form submission is navigational by default.
**How to avoid:** Call the server action programmatically from an `onChange` handler using `startTransition`:
```tsx
import { useTransition } from 'react'

const [isPending, startTransition] = useTransition()

<select
  value={task.status}
  onChange={(e) => {
    const newStatus = e.target.value as Database['public']['Enums']['task_status']
    startTransition(async () => {
      await updateTask(task.id, workspaceId, projectId, { status: newStatus })
    })
  }}
  disabled={isPending}
>
  <option value="cooking">Cooking</option>
  <option value="shipping">Shipping</option>
  <option value="shipped">Shipped</option>
</select>
```
The Realtime UPDATE event then moves the card to the correct column for both users.
**Warning signs:** Page reloading on every status dropdown change.

---

## Code Examples

### Verified Realtime Subscription Pattern (all 3 events)
```typescript
// Source: Supabase postgres-changes — https://supabase.com/docs/guides/realtime/postgres-changes
// Pattern proven in Phase 3 (ChatWindow.tsx) for INSERT, extended here for UPDATE + DELETE

const channel = supabase
  .channel(`tasks:${projectId}`)
  .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tasks', filter: `project_id=eq.${projectId}` },
    (payload) => addTask(payload.new as Task))
  .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'tasks', filter: `project_id=eq.${projectId}` },
    (payload) => updateTask(payload.new as Task))
  .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'tasks', filter: `project_id=eq.${projectId}` },
    (payload) => removeTask(payload.old.id as string))
  .subscribe()
```

### Zustand v5 Store (complete)
```typescript
// Source: Zustand v5 docs — https://zustand.docs.pmnd.rs/
import { create } from 'zustand'
import type { Database } from '@/types/database.types'

type Task = Database['public']['Tables']['tasks']['Row']

interface TaskState {
  tasks: Task[]
  setTasks: (tasks: Task[]) => void
  addTask: (task: Task) => void
  updateTask: (task: Task) => void
  removeTask: (id: string) => void
}

export const useTaskStore = create<TaskState>()((set) => ({
  tasks: [],
  setTasks: (tasks) => set({ tasks }),
  addTask: (task) =>
    set((s) => ({
      tasks: s.tasks.some((t) => t.id === task.id) ? s.tasks : [...s.tasks, task],
    })),
  updateTask: (updated) =>
    set((s) => ({ tasks: s.tasks.map((t) => (t.id === updated.id ? updated : t)) })),
  removeTask: (id) =>
    set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),
}))
```

### Overdue Highlight
```tsx
// Client-side — no server involvement needed
const isOverdue =
  task.due_date !== null &&
  task.status !== 'shipped' &&
  new Date(task.due_date) < new Date()

<div className={`rounded-lg p-3 bg-gray-800 ${isOverdue ? 'ring-1 ring-red-500' : ''}`}>
```

### Status Dropdown with useTransition (no page reload)
```tsx
import { useTransition } from 'react'
import { updateTask } from '@/actions/task'

const [isPending, startTransition] = useTransition()

<select
  value={task.status}
  disabled={isPending}
  onChange={(e) => {
    const status = e.target.value as Database['public']['Enums']['task_status']
    startTransition(async () => {
      await updateTask(task.id, workspaceId, projectId, { status })
    })
  }}
  className="text-xs bg-gray-700 text-gray-100 rounded px-2 py-1"
>
  <option value="cooking">Cooking</option>
  <option value="shipping">Shipping</option>
  <option value="shipped">Shipped</option>
</select>
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Zustand `create` (v4 TS) | `create<State>()((set) => ...)` double-parens in v5 | Zustand v5.0 (Oct 2024) | TypeScript inference fixed; old single-parens still works but emits deprecation hint |
| `payload.new as any` | `payload.new as Task` (typed) | @supabase/supabase-js v2 + Database types | Full type safety on Realtime payloads when Database generic is passed to createClient |
| Drag-and-drop for status changes | Dropdown select + `useTransition` | Project decision | Simpler; no dependency on `dnd-kit` or `react-beautiful-dnd` |

**Deprecated/outdated:**
- `zustand/middleware` `immer` middleware: Not needed for this use case — the immutable array operations in `set()` are simple enough without Immer.
- Zustand's `createContext` function (removed in v4, not applicable to v5): Use a single exported store for this app's scale.

---

## Open Questions

1. **`createTask` extension vs. new action for assignee + due date**
   - What we know: `createTask` currently accepts `title`, `description`, `sourceMessageId`
   - What's unclear: Whether extending `createTask` breaks existing tests (it does not — tests assert on `insertMock` with `expect.objectContaining` and don't assert on absence of `assignee_id`)
   - Recommendation: Extend `createTask` to read optional `assignee_id` and `due_date` from FormData. The planner should include a task for this extension.

2. **Two-panel layout proportions**
   - What we know: Chat is in the left panel, board is in the right panel
   - What's unclear: Exact width split — the roadmap says nothing specific
   - Recommendation: `w-80` (320px) for chat, `flex-1` for board. Adjust in Phase 8 polish if needed.

3. **Inline create form vs. modal**
   - What we know: `ConvertToTaskButton` uses a modal (overlay). TASK-01 requires a dedicated create form.
   - What's unclear: Whether the board's own create form should be a modal or inline in each column
   - Recommendation: Inline "+" button at the bottom of each column that expands a small inline form. Simpler than a modal; consistent with kanban conventions.

---

## Environment Availability

> Step 2.6: External dependencies for Phase 4 are npm packages only (Zustand). No new external services, CLIs, or databases are required.

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| zustand (npm) | Task state management | Not installed | 5.0.12 available | None — must install |
| Supabase project | Realtime subscription | Assumed active (Phase 3 depends on it) | — | — |
| Node.js / npm | Package install | Present (project runs) | — | — |

**Missing dependencies with no fallback:**
- `zustand` — must be installed with `npm install zustand` before implementing the store.

---

## Validation Architecture

> `nyquist_validation` is `true` in `.planning/config.json` — this section is required.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.2 |
| Config file | `vitest.config.ts` |
| Quick run command | `npm test -- --reporter=verbose tests/tasks/` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| TASK-01 | `createTask` accepts `assignee_id` + `due_date` from FormData | unit | `npm test -- tests/tasks/task-actions.test.ts` | ❌ Wave 0 |
| TASK-01 | `updateTask` server action updates task fields | unit | `npm test -- tests/tasks/task-actions.test.ts` | ❌ Wave 0 |
| TASK-01 | `deleteTask` server action deletes task by id | unit | `npm test -- tests/tasks/task-actions.test.ts` | ❌ Wave 0 |
| TASK-02 | TaskBoard renders 3 columns with correct status labels | unit | `npm test -- tests/tasks/TaskBoard.test.tsx` | ❌ Wave 0 |
| TASK-03 | Status dropdown calls updateTask with new status | unit | `npm test -- tests/tasks/TaskCard.test.tsx` | ❌ Wave 0 |
| TASK-04 | Realtime INSERT adds task to correct column (via store) | unit | `npm test -- tests/tasks/taskStore.test.ts` | ❌ Wave 0 |
| TASK-05 | TaskCard applies overdue ring class when due_date < now | unit | `npm test -- tests/tasks/TaskCard.test.tsx` | ❌ Wave 0 |
| TASK-06 | Realtime UPDATE replaces task in store | unit | `npm test -- tests/tasks/taskStore.test.ts` | ❌ Wave 0 |
| TASK-06 | Realtime DELETE removes task from store | unit | `npm test -- tests/tasks/taskStore.test.ts` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `npm test -- tests/tasks/`
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `tests/tasks/task-actions.test.ts` — covers TASK-01 (createTask extension, updateTask, deleteTask)
- [ ] `tests/tasks/TaskBoard.test.tsx` — covers TASK-02 (3-column render, column labels)
- [ ] `tests/tasks/TaskCard.test.tsx` — covers TASK-03 (status dropdown), TASK-05 (overdue highlight)
- [ ] `tests/tasks/taskStore.test.ts` — covers TASK-04, TASK-06 (addTask dedup, updateTask, removeTask)

No framework gaps — Vitest, jsdom, @testing-library/react, and setup.ts all exist. Only test files are missing.

---

## Sources

### Primary (HIGH confidence)
- Supabase `postgres_changes` guide (pattern proven in Phase 3 `ChatWindow.tsx`) — INSERT, UPDATE, DELETE events, filter syntax, payload shape
- `supabase/migrations/20260407000002_enable_realtime_messages.sql` — confirms `tasks` is in `supabase_realtime` publication
- `src/types/database.types.ts` — authoritative schema: `task_status` enum (`cooking | shipping | shipped`), `tasks` table shape, `due_date` as `timestamptz`
- `src/actions/task.ts` — existing `createTask` action; base pattern for `updateTask` and `deleteTask`
- `src/components/chat/ChatWindow.tsx` — proven Realtime subscription pattern to replicate for tasks
- `package.json` — installed library versions (Zustand not yet installed confirmed)
- Zustand npm registry — version 5.0.12 verified as current (npm view zustand version)

### Secondary (MEDIUM confidence)
- Zustand v5 documentation (WebSearch verified) — `create<State>()((set) => ...)` syntax, no Provider needed, `useSyncExternalStore` internals, React 18 minimum
- Zustand migration guide — v5 is a cleanup release; core API unchanged from v4; double-parens TS pattern is the canonical form

### Tertiary (LOW confidence)
- None — all key claims are verified against project source files or official npm registry

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — versions confirmed from `package.json` and `npm view zustand version`
- Architecture: HIGH — patterns are direct extensions of Phase 3 code already in the repository
- Pitfalls: HIGH — sourced from the actual project code (publication already exists, schema confirmed, Phase 3 patterns documented)
- Zustand v5 API: MEDIUM — verified from WebSearch against official docs; no Context7 available for direct verification

**Research date:** 2026-04-07
**Valid until:** 2026-05-07 (Supabase Realtime API is stable; Zustand v5 is a current major)
