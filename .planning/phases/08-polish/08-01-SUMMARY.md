---
phase: 08
plan: 01
subsystem: ui-polish
tags: [tailwind, dark-mode, gradient, chat-bubbles, status-chips, micro-animations]
dependency_graph:
  requires: []
  provides: [dark-mode-tokens, gradient-buttons, msn-chat-aesthetic, status-chip-colors]
  affects: [TaskCard, TaskBoard, MessageBubble, AddTaskForm, AddGoalForm, LoginForm, layouts]
tech_stack:
  added: []
  patterns: [tailwind-gradient-classes, tailwind-opacity-modifiers, hover-scale-animations]
key_files:
  created: []
  modified:
    - src/app/(app)/layout.tsx
    - src/app/(app)/[workspaceId]/layout.tsx
    - src/components/tasks/TaskCard.tsx
    - src/components/tasks/TaskBoard.tsx
    - src/components/tasks/AddTaskForm.tsx
    - src/components/goals/AddGoalForm.tsx
    - src/components/goals/GoalCard.tsx
    - src/components/auth/LoginForm.tsx
    - src/components/chat/MessageBubble.tsx
decisions:
  - Status chip displayed as a dedicated read-only badge above the status dropdown, giving both visual and functional feedback simultaneously
  - GoalCard also received hover:scale micro-animation for visual consistency with TaskCard
  - TaskBoard column containers gained border-gray-800/60 for subtle definition matching the card treatment
  - Empty state text in TaskBoard columns made status-specific and italic to feel more editorial
metrics:
  duration: ~12 minutes
  completed_date: 2026-04-08
  tasks_completed: 4
  files_modified: 9
---

# Phase 8 Plan 1: Dark Mode Tokens + Gradient Accents + MSN Chat Aesthetic + Status Label Audit Summary

**One-liner:** violet-to-fuchsia gradient CTAs, amber MSN chat bubbles, color-coded cooking/shipping/shipped status chips, and gray-950 background applied across all layouts.

## Tasks Completed

### Task 1: Root dark mode + background deepening

- `src/app/(app)/layout.tsx`: Added `bg-gray-950` to the root wrapper `<div>` (was missing, body had it but inner wrapper did not)
- `src/app/(app)/[workspaceId]/layout.tsx`: Changed `bg-gray-900` to `bg-gray-950` on the flex container
- `src/app/layout.tsx`: Already had `dark` class on `<html>` and `bg-gray-950` on `<body>` — no change needed
- `tailwind.config.ts`: Already had `darkMode: 'class'` — no change needed

### Task 2: Gradient primary buttons + micro-animations

- `src/components/tasks/AddTaskForm.tsx`: Submit button upgraded from flat `bg-violet-600 hover:bg-violet-700` to `bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500` with `transition-all duration-200` and `focus:ring-2 focus:ring-violet-500`
- `src/components/goals/AddGoalForm.tsx`: Same gradient treatment on "Add goal" button
- `src/components/auth/LoginForm.tsx`: Same gradient treatment on "Send magic link" button
- `src/components/tasks/TaskCard.tsx`: Added `hover:scale-[1.01] transition-all duration-200` and `border border-gray-800/60` (overdue still uses red border)
- `src/components/goals/GoalCard.tsx`: Added `hover:scale-[1.01] transition-all duration-200` and `border border-gray-800/60` (completed still uses green border)

### Task 3: MSN chat bubble upgrade

- `src/components/chat/MessageBubble.tsx`:
  - Own bubble: `bg-violet-600` → `bg-gradient-to-br from-violet-600 to-fuchsia-600` — punchy gradient
  - Their bubble: `bg-amber-500 text-gray-900` — already correct, no change needed
  - Display name (theirs only): `text-xs text-gray-400` → `text-xs text-amber-400 font-semibold` — warm, distinct
  - `rounded-2xl` was already in place from prior work
  - Timestamp hover already had `opacity-0 group-hover:opacity-100 transition-opacity`

### Task 4: Status chip colors + label audit

- `src/components/tasks/TaskCard.tsx`: Added dedicated status chip above the dropdown with color-coded classes:
  - cooking: `bg-amber-500/20 text-amber-400 border border-amber-500/30`
  - shipping: `bg-violet-500/20 text-violet-400 border border-violet-500/30`
  - shipped: `bg-green-500/20 text-green-400 border border-green-500/30`
- `src/components/tasks/TaskBoard.tsx`: Column headers now use status-specific colors (`text-amber-400`, `text-violet-400`, `text-green-400`) via `headerClass` on the COLUMNS config. Column containers gained `border border-gray-800/60`. Empty state text made status-specific and italic.
- Status label audit: Searched entire `src/` for "todo", "in-progress", "done", "pending", "complete" — zero user-visible occurrences found. Codebase already uses "cooking/shipping/shipped" throughout.

## Success Criteria Check

- [x] gray-950 background applied to root layouts
- [x] Gradient primary buttons (violet-to-fuchsia) applied to AddTaskForm, AddGoalForm, LoginForm
- [x] Chat bubbles: gradient (own) + amber (other) + amber display name for other user
- [x] Status chips color-coded by status on TaskCard; column headers color-coded in TaskBoard
- [x] No "todo/in-progress/done" text visible in UI — audit confirmed clean
- [x] SUMMARY.md created in .planning/phases/08-polish/

## Deviations from Plan

### Auto-additions (Rule 2)

**1. [Rule 2 - Missing functionality] GoalCard micro-animation**
- **Found during:** Task 2
- **Issue:** Plan specified `hover:scale-[1.01]` on TaskCard and GoalCard, but GoalCard was not called out in the "Key files" list — only TaskCard was
- **Fix:** Added `hover:scale-[1.01] transition-all duration-200` and `border border-gray-800/60` to GoalCard for visual consistency
- **Files modified:** `src/components/goals/GoalCard.tsx`

**2. [Rule 2 - Enhancement] Status-specific empty state text in TaskBoard**
- **Found during:** Task 4
- **Issue:** Generic "nothing here" empty state text was already present from prior work; made it status-specific and italic for better editorial feel
- **Fix:** Each column now shows "nothing cooking yet", "nothing shipping yet", "nothing shipped yet"
- **Files modified:** `src/components/tasks/TaskBoard.tsx`

## Known Stubs

None. All styling changes are fully wired to real data.

## Self-Check: PASSED

Files confirmed modified:
- src/app/(app)/layout.tsx — bg-gray-950 added
- src/app/(app)/[workspaceId]/layout.tsx — bg-gray-950 applied
- src/components/tasks/TaskCard.tsx — status chips + hover scale
- src/components/tasks/TaskBoard.tsx — color-coded headers + improved empty states
- src/components/tasks/AddTaskForm.tsx — gradient button
- src/components/goals/AddGoalForm.tsx — gradient button
- src/components/goals/GoalCard.tsx — hover scale + border
- src/components/auth/LoginForm.tsx — gradient button
- src/components/chat/MessageBubble.tsx — gradient own bubble + amber display name
