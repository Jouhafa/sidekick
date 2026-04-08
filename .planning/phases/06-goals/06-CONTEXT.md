# Phase 6: Goals - Context

**Gathered:** 2026-04-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Each project gets a Goals section that answers "are we on track?" — users can create goals with target dates, link existing tasks to goals, and see a progress bar auto-calculated from linked task completion. A per-user task overview ("your pile vs their pile") shows both collaborators' non-shipped tasks at a glance.

</domain>

<decisions>
## Implementation Decisions

### Goals UI Placement
- Goals section renders below TaskBoard on the existing project page (same page, scrollable) — consistent with how NotesSection was added
- "Add Goal" button opens an inline form within the Goals section — same pattern as AddTaskForm
- Section has a "Goals" header with a subtle section divider — consistent with existing Chat/Tasks/Notes sections
- Per-user task overview ("your pile vs their pile") appears inside the Goals section, below the goals list, as a two-column summary panel

### Task-to-Goal Linking UX
- Clicking/expanding a goal card reveals a checklist of all project tasks — user ticks to link
- One task can only belong to one goal (UNIQUE constraint on goal_tasks junction table)
- Unchecking a task in the checklist unlinks it from the goal
- Collapsed goal card shows a "X/Y tasks done" badge for at-a-glance progress

### Progress Bar Logic
- Only tasks with status `shipped` count as complete for progress calculation
- When a goal has 0 linked tasks: progress bar shows 0% with "Link tasks to track progress" hint text
- When all linked tasks are shipped (100%): card gets a subtle green tint to signal completion
- No manual "mark complete" button — progress is fully computed from linked task states; `completed_at` field in schema is unused for v1

### Overview Layout
- Two-column layout: left = current user's assigned tasks, right = collaborator's assigned tasks
- Only non-shipped tasks appear (shipped tasks are done — excluded from overview)
- Empty column shows "All clear!" empty state text
- Overview is always visible (not collapsible) — minimal vertical footprint

### Claude's Discretion
- Exact Tailwind styling, color tokens, spacing — follow existing dark-mode component conventions
- Animation/transition on progress bar fill — subtle is fine, none is also fine
- Whether goal card uses accordion or a separate expanded state

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `TaskBoard` / `TaskCard` — existing task data structures and status types (`cooking | shipping | shipped`)
- `AddTaskForm` — inline form pattern with `useActionState` / server actions; replicate for AddGoalForm
- `NotesSection` — section-with-header pattern added below TaskBoard in ProjectPage; Goals follows same pattern
- Server actions in `src/actions/task.ts` — pattern for `createGoal`, `deleteGoal`, `linkTask`, `unlinkTask`
- `src/lib/supabase/server.ts` — createClient() for server actions and server components

### Established Patterns
- State management: Zustand store keyed by `projectId` (see taskStore) — use same pattern for goalsStore
- Styling: Dark-mode Tailwind, no light mode — follow existing component class conventions
- Server actions: `'use server'` + `createClient()` + `revalidatePath()` — replicate for goals actions
- Database types: `Database['public']['Tables']['goals']['Row']` already defined in `database.types.ts`

### Integration Points
- `src/app/(app)/[workspaceId]/[projectId]/page.tsx` — fetch goals + goal_tasks + task assignments server-side, pass as props to GoalsSection
- `src/types/database.types.ts` — needs `goal_tasks` junction table type added (migration required)
- Supabase migration needed: `goal_tasks` table (goal_id FK, task_id FK, UNIQUE(task_id)), RLS policy

</code_context>

<specifics>
## Specific Ideas

No specific design references — standard dark-mode card/accordion pattern. Match the visual density of TaskBoard (compact cards, not spacious).

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>
