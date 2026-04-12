# Phase 6 — UI Review

**Audited:** 2026-04-08
**Baseline:** 06-UI-SPEC.md (approved)
**Screenshots:** not captured (no dev server detected)

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 4/4 | Every contracted string matched exactly |
| 2. Visuals | 3/4 | Hierarchy and focal point correct; assignee badge color introduces an uncontracted accent use |
| 3. Color | 3/4 | One uncontracted violet use: `bg-violet-700` assignee badge in checklist |
| 4. Typography | 4/4 | Exactly 2 sizes (xs, sm) and 2 weights (medium, semibold) — matches spec |
| 5. Spacing | 3/4 | One off-scale value: `py-0.5` (2px) on assignee badge; spec required `py-1` |
| 6. Experience Design | 3/4 | Link/unlink errors silently swallowed in GoalCard; task-link error copy contracted but never surfaced |

**Overall: 20/24**

---

## Top 3 Priority Fixes

1. **Silent task-link error** — If `linkTask` or `unlinkTask` throws, the checkbox snaps back with no feedback. The user has no idea the action failed. Fix: wrap `handleCheckboxChange` in a try/catch and surface the contracted error string "Could not update task link — please try again" as a transient `<p>` below the checklist, mirroring how `AddGoalForm` surfaces its error. (`GoalCard.tsx` line 68.)

2. **Uncontracted `bg-violet-700` on assignee badge** — The spec reserves violet for: submit button, focus rings, checkbox accent, and the "Show tasks" link. The assignee badge inside the expanded checklist uses `bg-violet-700 text-white` (GoalCard.tsx line 155), drawing accent weight onto what the spec treats as metadata. This inflates the 10% accent budget and dilutes the "Show tasks" affordance. Fix: change to `bg-gray-600 text-gray-300` to match the progress badge's non-accent treatment.

3. **`py-0.5` spacing on assignee badge** — The spec explicitly locked `py-0.5` out during the checker sign-off ("py-0.5 replaced with py-1; all values multiples of 4"). The assignee badge in GoalCard line 155 still uses `py-0.5` (2px, not a multiple of 4). Fix: change to `py-1` to match the contracted spacing scale.

---

## Detailed Findings

### Pillar 1: Copywriting (4/4)

All contracted strings are present verbatim:

- "Goals" — GoalsSection.tsx:32
- "Add goal" — AddGoalForm.tsx:54
- "Show tasks" / "Hide tasks" — GoalCard.tsx:107
- "Tap to link or unlink tasks" — GoalCard.tsx:124
- "Linked to another goal" — GoalCard.tsx:142 (tooltip title)
- "Already linked to another goal" — GoalCard.tsx:149 (aria-label)
- "Link tasks to track progress" — GoalProgressBar.tsx:28
- "{N}/{M} tasks done" — GoalCard.tsx:94
- "Done" (100% badge) — GoalCard.tsx:94
- "No goals yet" — GoalsSection.tsx:38
- "Add a goal to start tracking your progress" — GoalsSection.tsx:39
- "All clear!" — TaskOverviewPanel.tsx:41, 61
- "Delete" — GoalCard.tsx:116
- "Could not save goal — please try again" — AddGoalForm.tsx:20
- "Target: {date}" — GoalCard.tsx:89

The one comment-level string "Submit" at GoalCard.tsx:49 is a JSX comment (`{/* Submit */}`), not rendered text — not a flag.

The contracted "Could not update task link — please try again" copy exists in `src/actions/goal.ts:69` as a thrown error message, but the component never catches or renders it (see Pillar 6).

### Pillar 2: Visuals (3/4)

Hierarchy is implemented as specified. The section header → goal card list → progress bars → AddGoalForm priority order is correct. GoalCard uses `text-sm font-medium text-gray-100` for titles to pull weight above metadata labels.

One issue: the assignee badge inside the expanded checklist uses `bg-violet-700` (a filled, colored pill), creating a second focal accent inside an area that should read as a neutral task list. Per spec, the "Show tasks" text link at `text-violet-400` is the sole interactive affordance using violet in the card. The badge competes with it visually and signals interactivity where there is none.

No icon-only buttons exist; all actions are labeled text. No missing alt text. Progress bar is purely decorative (no text label needed alongside it).

### Pillar 3: Color (3/4)

Contracted colors all present and correctly scoped:

- `bg-gray-800` — GoalCard surface (GoalCard.tsx:80)
- `bg-gray-700` — inputs, progress track, badge surface (AddGoalForm.tsx:34, 41; GoalProgressBar.tsx:13; GoalCard.tsx:93)
- `bg-violet-600 hover:bg-violet-700` — submit button (AddGoalForm.tsx:52)
- `focus:ring-violet-500` — both inputs (AddGoalForm.tsx:34, 41)
- `accent-violet-500` — checkbox (GoalCard.tsx:152)
- `text-violet-400 hover:text-violet-300` — "Show tasks" link (GoalCard.tsx:105)
- `text-red-400 hover:text-red-300` — Delete button (GoalCard.tsx:114)
- `border-green-700 bg-green-900/20` — completion tint (GoalCard.tsx:81)
- `bg-green-500` — progress fill at 100% (GoalProgressBar.tsx:22)

Uncontracted use: `bg-violet-700` on the assignee badge (GoalCard.tsx:155). The spec lists violet-700 only as the hover state of the submit button. Using it as a filled badge background creates a sixth violet usage not in the spec's reserved list.

No hardcoded hex or rgb() values found.

### Pillar 4: Typography (4/4)

Font sizes in use: `text-xs`, `text-sm` — exactly 2, matching the spec's Body (text-sm) and Label/Section-header (text-xs) tiers.

Font weights in use: `font-medium`, `font-semibold` — exactly 2, matching the spec's declared max of 2 weights (400 mapped to medium in context, 600 to semibold).

Section header at GoalsSection.tsx:32 uses `text-sm font-semibold` matching the spec's Heading row. All metadata (dates, badges, hints) use `text-xs` as specified.

### Pillar 5: Spacing (3/4)

Spacing values in use across the five components:

| Value | Tailwind | Multiple of 4? | Spec status |
|-------|----------|---------------|-------------|
| 2px | py-0.5 | No (2px) | Explicitly rejected in spec sign-off |
| 4px | py-1, gap-1 | Yes | Contracted xs |
| 8px | p-2, gap-2, mb-2, mt-2, px-2, py-1 (6px via py-1.5 combined) | Mostly yes | Contracted sm |
| 12px | p-3, px-3 | Yes (3 x 4) | Contracted pattern |
| 16px | p-4, gap-4, mt-4, mb-3 | Yes | Contracted md |

`py-1.5` (6px) used in AddGoalForm.tsx:34 and :52 for input and button padding. This is a half-step value, but it was declared in the spec's interaction contract verbatim (`px3 py-1.5`), so it is intentional and not a deviation.

`py-0.5` at GoalCard.tsx:155 is the sole violation. The checker sign-off in the spec explicitly states "py-0.5 replaced with py-1" — this replacement was not applied in the implementation.

No arbitrary `[Npx]` or `[Nrem]` values found.

### Pillar 6: Experience Design (3/4)

State coverage:

| State | Covered | Where |
|-------|---------|-------|
| Empty goals list | Yes | GoalsSection.tsx:36-42 |
| Empty task column (overview) | Yes | TaskOverviewPanel.tsx:40-41, 60-61 |
| Empty task list in checklist | Yes | GoalCard.tsx:125-126 |
| 0% progress (no linked tasks) | Yes | GoalProgressBar.tsx:27-29 |
| 100% completion tint | Yes | GoalCard.tsx:81-82 |
| Add goal error (create fails) | Yes | AddGoalForm.tsx:19-20, 45-46 |
| Task link/unlink error | No | GoalCard.tsx:67-73 — errors thrown by action are not caught |
| Pending/loading (checkbox) | Partial | `isPending` disables checkboxes during transition (GoalCard.tsx:147) but no spinner or visual loading indicator is shown — the UI freezes silently |
| Delete pending state | No | Delete is a form action with no pending feedback |

The most impactful gap is the unhandled task-link error. `handleCheckboxChange` calls `linkTask`/`unlinkTask` inside `startTransition` with no try/catch. If the server action throws (the action itself throws at `goal.ts:69`), the error propagates into the transition silently and the checkbox state reverts with no explanation to the user.

`isPending` suppressing checkboxes during transition is correct defensive behavior but does not give positive feedback (e.g., no opacity change on the card or spinner). For a v1 side project this is acceptable.

---

## Registry Safety

Registry audit: shadcn not initialized (`components.json` absent). No third-party blocks. Gate not required.

---

## Files Audited

- `.planning/phases/06-goals/06-UI-SPEC.md`
- `src/components/goals/GoalProgressBar.tsx`
- `src/components/goals/GoalCard.tsx`
- `src/components/goals/AddGoalForm.tsx`
- `src/components/goals/GoalsSection.tsx`
- `src/components/goals/TaskOverviewPanel.tsx`
- `src/actions/goal.ts` (referenced for error string verification)
