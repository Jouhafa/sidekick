---
phase: 04-task-board
plan: "02"
subsystem: task-board
tags: [tasks, zustand, overdue, realtime, tdd]
dependency_graph:
  requires: [04-01]
  provides: [task-store, overdue-highlighting, project-keyed-task-state]
  affects: [task-board-ui, project-switching]
tech_stack:
  added:
    - zustand ^5.0.12
  patterns:
    - TDD (RED/GREEN for overdue highlighting)
    - Zustand store keyed by projectId for isolated per-project task state
    - mockNow prop pattern for deterministic date-comparison tests
key_files:
  created:
    - src/store/taskStore.ts
    - tests/tasks/taskStore.test.ts
    - tests/tasks/TaskCard.overdue.test.tsx
  modified:
    - src/components/tasks/TaskCard.tsx
    - src/components/tasks/TaskBoard.tsx
    - package.json
    - package-lock.json
decisions:
  - "Use mockNow optional prop on TaskCard (defaults to new Date()) for deterministic overdue tests — avoids vi.setSystemTime and keeps component API simple"
  - "TaskBoard useEffect dependencies updated to [projectId, initialTasks] so switching projects seeds the store immediately with the new project's tasks"
  - "Zustand store uses Record<string, TaskRow[]> keyed by projectId — complete isolation, switching projects never shows stale tasks from prior project"
metrics:
  duration_seconds: 480
  completed_date: "2026-04-07"
  tasks_completed: 2
  files_created: 3
  files_modified: 4
---

# Phase 04 Plan 02: Zustand Task Store + Overdue Highlighting Summary

**One-liner:** Zustand store with projectId-keyed task slices replaces useState in TaskBoard, and TaskCard gains deterministic overdue highlighting (border-red-500 + text-red-400) using a mockNow prop for TDD.

## What Was Built

### Task 1: Install Zustand + create taskStore

Installed `zustand ^5.0.12` and created `src/store/taskStore.ts`:

- `useTaskStore` with `tasks: Record<string, TaskRow[]>` keyed by projectId
- Actions: `setTasks`, `addTask`, `updateTaskInStore`, `removeTask`
- Full projectId isolation — modifying proj-b never affects proj-a's slice
- 5 unit tests pass via `useTaskStore.getState()` (no React render needed)

### Task 2: Overdue highlighting in TaskCard + migrate TaskBoard to Zustand (TDD)

**RED:** Wrote 3 failing tests in `tests/tasks/TaskCard.overdue.test.tsx` with fixed `mockNow = new Date('2026-04-07T12:00:00Z')`.

**GREEN — TaskCard updates:**
- Added optional `mockNow?: Date` prop (defaults to `new Date()` in production)
- Computed `isOverdue = task.due_date !== null && new Date(task.due_date) < now`
- Applied `border border-red-500` to card container when overdue
- Applied `text-red-400` to due date text when overdue (vs `text-gray-400`)

**TaskBoard migration (refactor):**
- Removed `useState<TaskRow[]>` 
- Added `const tasks = useTaskStore((state) => state.tasks[projectId] ?? [])`
- Destructured `{ setTasks, addTask, updateTaskInStore, removeTask }` from store
- `useEffect` now calls `setTasks(projectId, initialTasks)` — dependency `[projectId, initialTasks]` ensures clean state on project switch
- Realtime handlers updated: INSERT → `addTask`, UPDATE → `updateTaskInStore`, DELETE → `removeTask`
- All 3 existing TaskBoard tests still pass (no API change)

## Verification Results

```
npm test: 77 passed, 0 failed (17 test files)
npm run build: exits 0, no TypeScript errors
```

### TASK-04 chat integration trace (confirmed by code review):
`ConvertToTaskButton` → `createTask` server action → `INSERT INTO tasks (status='cooking')` → Supabase Realtime INSERT event on `tasks:${projectId}` channel → `addTask(projectId, payload.new)` → Zustand store update → TaskBoard re-renders with new card in Cooking column. No additional wiring needed.

## Deviations from Plan

None - plan executed exactly as written.

## Known Stubs

None — all data flows are wired end-to-end: Zustand store seeded from `initialTasks`, Realtime subscription updates store live, overdue logic computed from real `due_date` field.

## Self-Check: PASSED
