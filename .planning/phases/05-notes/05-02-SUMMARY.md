---
phase: 05-notes
plan: 02
subsystem: ui
tags: [supabase-realtime, notes, tiptap, collaboration, last-edited-indicator, focus-guard]

# Dependency graph
requires:
  - phase: 05-01
    provides: NoteEditor (isFocusedRef prop), NotesSection, updateNote server action, notes schema
  - phase: 02-workspace-shell
    provides: ProjectPage with profileMap already computed for ChatWindow
provides:
  - Supabase Realtime publication for notes table (UPDATE events broadcast)
  - NoteEditor with Realtime subscription (channel note:{id}, focus-guard, last-edited state)
  - "Last edited by [name] at [time]" indicator below the editor
  - NotesSection and ProjectPage wired with profileMap + currentUserId props
  - 4 realtime tests covering remote update propagation and indicator rendering
affects: [any phase touching NoteEditor or NotesSection props]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Supabase Realtime postgres_changes subscription: channel per note id, UPDATE event, filter by id=eq.{noteId}"
    - "Focus guard: !editor?.isFocused check before calling editor.commands.setContent — prevents cursor jump while typing"
    - "lastEdited state: initialized from note.updated_by/updated_at, updated on remote UPDATE and after local save confirmation"
    - "profileMap[updatedBy]?.displayName ?? 'Someone' — graceful fallback for unknown collaborators"

key-files:
  created:
    - supabase/migrations/20260407000003_enable_realtime_notes.sql
    - tests/notes/NoteEditor.realtime.test.tsx
  modified:
    - src/components/notes/NoteEditor.tsx
    - src/components/notes/NotesSection.tsx
    - src/app/(app)/[workspaceId]/[projectId]/page.tsx

key-decisions:
  - "useEffect dependency [note.id] only — resubscribes when selected note changes; editor ref is stable via Tiptap's useEditor"
  - "setContent called only when !editor?.isFocused AND remote.content is non-null — prevents empty-content overwrites"
  - "lastEdited updated both from remote Realtime payload and from local save confirmation — keeps indicator accurate for both users"
  - "createBrowserClient instantiated inside useEffect (not at module level) — avoids SSR issues with browser-only client"

# Metrics
duration: 9min
completed: 2026-04-07
---

# Phase 5 Plan 02: Realtime Notes Sync Summary

**Supabase Realtime subscription on notes table with focus-guarded remote content updates and a "Last edited by [name] at [time]" attribution indicator**

## Performance

- **Duration:** ~9 min
- **Started:** 2026-04-07T14:32:59Z
- **Completed:** 2026-04-07T14:40:13Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments
- Created migration `20260407000003_enable_realtime_notes.sql` — adds notes to `supabase_realtime` publication so UPDATE events are broadcast
- Extended NoteEditor with `profileMap` and `currentUserId` props
- Added Supabase Realtime subscription in `useEffect([note.id])` — subscribes to `note:{id}` channel on UPDATE events filtered by `id=eq.{note.id}`
- Implemented focus guard: `!editor?.isFocused` check skips `setContent` when user is actively typing (no cursor jump)
- Added `lastEdited` state — initialized from `note.updated_by/updated_at`, updated from Realtime payload and after local save
- Rendered `"Last edited by [name] at [time]"` indicator below EditorContent using `profileMap` with `"Someone"` fallback
- Updated NotesSection to accept and pass `profileMap` + `currentUserId` to NoteEditor
- Updated ProjectPage to pass `profileMap` and `user.id` to NotesSection (profileMap was already computed for ChatWindow — zero duplication)
- Wrote 4 realtime tests covering all scenarios: setContent called when not focused, skipped when focused, indicator shows display name, fallback to "Someone"
- Full test suite: 186/186 tests passing; `npm run build` exits 0

## Task Commits

1. **Task 1: Realtime migration + NoteEditor subscription + last-edited indicator** - `ddcbb7b` (feat)
2. **Task 2: Test remote update propagation + last-edited indicator** - `e9b8d27` (test)

## Files Created/Modified
- `supabase/migrations/20260407000003_enable_realtime_notes.sql` — ALTER PUBLICATION supabase_realtime ADD TABLE notes
- `src/components/notes/NoteEditor.tsx` — Added Realtime subscription, focus guard, lastEdited state, last-edited indicator, profileMap/currentUserId props
- `src/components/notes/NotesSection.tsx` — Added profileMap + currentUserId props, passed to NoteEditor
- `src/app/(app)/[workspaceId]/[projectId]/page.tsx` — Added profileMap + currentUserId to NotesSection JSX
- `tests/notes/NoteEditor.realtime.test.tsx` — 4 Realtime tests (setContent guard, focus skip, display name, Someone fallback)

## Decisions Made
- `useEffect` dependency array is `[note.id]` only — resubscribes when selected note changes; `editor` ref stable via Tiptap
- `setContent` called only when `!editor?.isFocused` AND `remote.content` is non-null — prevents accidental content erasure
- `lastEdited` updated on both remote payload and local save — keeps attribution accurate from both user perspectives
- `createBrowserClient` instantiated inside `useEffect` (not at module level) — avoids SSR issues

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None. All 4 tests passed immediately (GREEN) because Task 1 implementation was complete before Task 2 tests were written. The `act(...)` warnings in tests are cosmetic and do not affect test correctness — they arise from async state updates after handler invocation.

## Known Stubs

None — all props are wired through from the server component (profileMap comes from live DB query, currentUserId from auth).

## Self-Check: PASSED
