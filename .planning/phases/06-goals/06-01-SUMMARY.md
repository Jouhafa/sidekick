---
phase: 06-goals
plan: 01
subsystem: ui
tags: [goals, goal-tasks, progress-bar, accordion, server-actions, supabase-migration]

# Dependency graph
requires:
  - phase: 04-task-board
    provides: tasks table schema, TaskCard pattern, AddTaskForm useActionState pattern
  - phase: 01-foundation
    provides: database.types.ts, createClient(), RLS helper is_workspace_member()
provides:
  - supabase/migrations/20260408000000_add_goal_tasks.sql — goal_tasks junction table with RLS
  - goal_tasks TypeScript type in database.types.ts
  - src/actions/goal.ts — createGoal, deleteGoal, linkTask, unlinkTask server actions
  - GoalProgressBar — presentational progress bar with violet/green fill and ARIA attributes
  - GoalCard — accordion Client Component with task checklist and link/unlink checkboxes
  - AddGoalForm — inline form with useActionState error handling
affects: [src/app/(app)/[workspaceId]/[projectId]/page.tsx — must wire goals data fetch in plan 06-02]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "goal_tasks junction table: UNIQUE(task_id) enforces one-task-per-goal at DB level; cascade DELETE propagates from goals and tasks"
    - "useTransition for optimistic checkbox handling in GoalCard — server action called inside startTransition"
    - "useActionState in AddGoalForm — same pattern as would apply to AddTaskForm if it needed error states"
    - "GoalProgressBar: pct = total===0 ? 0 : Math.round(completed/total*100); green fill only when total>0 && pct===100"

key-files:
  created:
    - supabase/migrations/20260408000000_add_goal_tasks.sql
    - src/actions/goal.ts
    - src/components/goals/GoalProgressBar.tsx
    - src/components/goals/GoalCard.tsx
    - src/components/goals/AddGoalForm.tsx
  modified:
    - src/types/database.types.ts

key-decisions:
  - "goal_tasks uses workspace_id denormalization — consistent with tasks/messages/notes, enables efficient RLS without cross-table JOINs"
  - "Progress counts only 'shipped' tasks as completed — matches CONTEXT.md decision; completed_at field unused in v1"
  - "GoalCard groups tasks: linked-to-this-goal first, then unlinked, then linked-to-other-goals (disabled) — UX priority order"
  - "useTransition wraps linkTask/unlinkTask calls in GoalCard — keeps UI responsive during server round-trip"

# Metrics
duration: 3min
completed: 2026-04-08
---

# Phase 6 Plan 01: Goals CRUD + Task Linking + Progress Bar Summary

**goal_tasks junction table migration + server actions + GoalProgressBar/GoalCard/AddGoalForm components with accordion checklist and violet/green progress tracking**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-04-08T04:00:10Z
- **Completed:** 2026-04-08T04:03:23Z
- **Tasks:** 5
- **Files modified:** 6

## Accomplishments

- Created `supabase/migrations/20260408000000_add_goal_tasks.sql` — `goal_tasks` junction table with `UNIQUE(task_id)` constraint and 3 RLS policies (read/insert/delete for workspace members); cascade DELETE on goal or task removal
- Added `goal_tasks` table type to `src/types/database.types.ts` with proper FK Relationships metadata
- Created `src/actions/goal.ts` with 4 server actions following `'use server' + createClient() + redirect('/login')` pattern from task.ts: `createGoal`, `deleteGoal`, `linkTask`, `unlinkTask`
- Created `GoalProgressBar` — purely presentational, `role="progressbar"` ARIA, violet fill < 100%, green at 100%, hint text when 0 linked tasks
- Created `GoalCard` — Client Component with accordion expand/collapse, task checklist sorted linked-first, `useTransition` for async link/unlink, completion tint at 100%, `aria-label` on delete button
- Created `AddGoalForm` — `useActionState` for error handling, title + date inputs matching UI-SPEC Tailwind tokens exactly

## Task Commits

1. **Task 1: goal_tasks migration and TypeScript types** - `0dc8369` (feat)
2. **Task 2: server actions for goals CRUD and task linking** - `2428344` (feat)
3. **Task 3: GoalProgressBar presentational component** - `f58bbf6` (feat)
4. **Task 4: GoalCard Client Component with accordion checklist** - `0db7888` (feat)
5. **Task 5: AddGoalForm Client Component** - `2139f3e` (feat)

## Files Created/Modified

- `supabase/migrations/20260408000000_add_goal_tasks.sql` — goal_tasks table, RLS policies. Apply with: `supabase db push`
- `src/types/database.types.ts` — added goal_tasks Row/Insert/Update/Relationships types
- `src/actions/goal.ts` — createGoal, deleteGoal, linkTask, unlinkTask server actions
- `src/components/goals/GoalProgressBar.tsx` — presentational progress bar
- `src/components/goals/GoalCard.tsx` — accordion goal card with task checklist
- `src/components/goals/AddGoalForm.tsx` — inline form with useActionState error handling

## Decisions Made

- `workspace_id` denormalized on `goal_tasks` — consistent with other leaf tables; enables RLS without JOIN to goals
- Progress counts only `status === 'shipped'` tasks — per CONTEXT.md; `completed_at` field left unused for v1
- GoalCard task ordering: linked-to-this-goal first, then unlinked, then linked-to-other-goals (disabled) — highest-value info first
- `useTransition` wraps server action calls for checkbox changes — prevents UI freeze during server round-trip

## Deviations from Plan

None - plan executed exactly as written.

## Known Stubs

None — GoalCard and GoalProgressBar receive real data as props. GoalsSection integration (wiring server-side data fetch into ProjectPage) is deferred to plan 06-02, which is the intended scope split.

## Self-Check: PASSED
