---
phase: 05-notes
plan: 01
subsystem: ui
tags: [tiptap, notes, rich-text, debounced-autosave, last-write-wins, server-actions]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: Supabase schema (notes table), RLS policies, TypeScript types
  - phase: 02-workspace-shell
    provides: ProjectPage URL routing, createClient server helper, revalidatePath pattern
provides:
  - createNote/updateNote/deleteNote server actions with last-write-wins concurrency guard
  - NoteEditor Tiptap component (StarterKit + Table extensions, debounced 500ms auto-save)
  - NotesList component (create/delete, note selection, empty state)
  - NotesSection client wrapper managing selectedNote state
  - ProjectPage wired with server-side notes fetch and NotesSection rendered below chat/tasks grid
affects: [05-02-notes, any phase touching ProjectPage]

# Tech tracking
tech-stack:
  added:
    - "@tiptap/react ^3.22.2"
    - "@tiptap/starter-kit ^3.22.2"
    - "@tiptap/extension-table ^3.22.2"
    - "@tiptap/extension-table-row ^3.22.2"
    - "@tiptap/extension-table-header ^3.22.2"
    - "@tiptap/extension-table-cell ^3.22.2"
  patterns:
    - "Debounced auto-save via saveTimerRef (useRef<ReturnType<typeof setTimeout>>) — no lodash dependency"
    - "Last-write-wins: SELECT updated_at before UPDATE, discard if serverRow.updated_at > localUpdatedAt"
    - "isFocusedRef optional prop on NoteEditor for plan 05-02 Realtime skip-if-focused pattern"
    - "NotesSection client wrapper holds selectedNote state, passes to NotesList + NoteEditor"

key-files:
  created:
    - src/actions/note.ts
    - src/components/notes/NoteEditor.tsx
    - src/components/notes/NotesList.tsx
    - src/components/notes/NotesSection.tsx
    - tests/notes/note.test.ts
    - tests/notes/NotesList.test.tsx
  modified:
    - src/app/(app)/[workspaceId]/[projectId]/page.tsx
    - package.json
    - package-lock.json

key-decisions:
  - "No lodash.debounce — use setTimeout/clearTimeout via useRef directly (lodash not installed)"
  - "isFocusedRef as optional MutableRefObject prop on NoteEditor — plan 05-02 reads it to skip Realtime re-render when user is actively editing"
  - "updateNote does NOT call revalidatePath — auto-save is silent; Realtime handles collaborator sync in 05-02"
  - "NotesSection is a separate 'use client' wrapper component — keeps ProjectPage as a Server Component"
  - "content stored and loaded as Tiptap JSON (jsonb) not HTML — JSON is diff-friendly for future Yjs upgrade if needed"

patterns-established:
  - "Debounced save pattern: saveTimerRef.current clears previous timer, new setTimeout fires updateNote after 500ms idle"
  - "Last-write-wins guard: fetch serverRow.updated_at before UPDATE, compare ISO strings directly (timestamptz ISO comparison is lexicographic-correct)"
  - "Form action pattern for server actions in Client Components: async (formData) => { await createNote(projectId, workspaceId, formData) }"

requirements-completed: [NOTE-01, NOTE-02, NOTE-03, NOTE-04, NOTE-05]

# Metrics
duration: 25min
completed: 2026-04-07
---

# Phase 5 Plan 01: Notes Summary

**Tiptap-powered NoteEditor (StarterKit + Table extensions) with 500ms debounced auto-save and last-write-wins concurrency guard, wired into ProjectPage via NotesList/NotesSection components and three note server actions**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-04-07T18:20:00Z
- **Completed:** 2026-04-07T18:45:00Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments
- Installed all 6 Tiptap packages (@tiptap/react, @tiptap/starter-kit, 4 table extensions)
- Built 3 note server actions: createNote (title defaults to 'New Note'), updateNote with last-write-wins check, deleteNote with revalidatePath
- Built NoteEditor with Tiptap StarterKit + Table/TableRow/TableHeader/TableCell, 500ms debounced auto-save, optional isFocusedRef prop for plan 05-02
- Built NotesList with per-note delete buttons, New Note form, selectedNote highlighting, and empty state
- Built NotesSection client wrapper managing selectedNote state (initialized to first note)
- Updated ProjectPage: server-side notes fetch ordered by updated_at DESC, NotesSection rendered below existing chat/tasks grid
- 14 new tests: 9 note action tests + 5 NotesList component tests, all passing
- Full test suite: 91/91 tests passing; `npm run build` exits 0

## Task Commits

Each task was committed atomically:

1. **Task 1: Install Tiptap + note server actions** - `(pending)` (feat)
2. **Task 2: NoteEditor + NotesList components + ProjectPage wiring** - `(pending)` (feat)

**Plan metadata:** `(pending)` (docs: complete plan)

_Note: TDD tasks have test commit (RED) followed by implementation commit (GREEN)._

## Files Created/Modified
- `src/actions/note.ts` - createNote, updateNote (last-write-wins), deleteNote server actions
- `src/components/notes/NoteEditor.tsx` - Tiptap editor with 6 extensions, 500ms debounce, isFocusedRef prop
- `src/components/notes/NotesList.tsx` - Note list with create/delete forms and selection highlighting
- `src/components/notes/NotesSection.tsx` - Client wrapper managing selectedNote state
- `src/app/(app)/[workspaceId]/[projectId]/page.tsx` - Added notes fetch + NotesSection below grid
- `tests/notes/note.test.ts` - 9 note action tests (createNote/updateNote/deleteNote)
- `tests/notes/NotesList.test.tsx` - 5 NotesList component tests
- `package.json` - Added 6 Tiptap packages
- `package-lock.json` - Updated lockfile

## Decisions Made
- No lodash.debounce: used `saveTimerRef` with native `setTimeout`/`clearTimeout` (lodash not installed in project)
- `updateNote` does NOT call `revalidatePath` — auto-save is silent; Realtime subscription in plan 05-02 handles live sync
- `isFocusedRef?: React.MutableRefObject<boolean>` as optional NoteEditor prop — plan 05-02 passes a ref to skip Realtime re-renders while user types
- `NotesSection` is a separate `'use client'` wrapper to keep ProjectPage as a pure Server Component
- Content stored/loaded as Tiptap JSON (jsonb), not HTML — JSON is lossless and diff-friendly

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None. All tests passed on first run; build compiled cleanly with zero TypeScript errors.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Plan 05-01 complete: NoteEditor, NotesList, NotesSection, and all server actions are in place
- Plan 05-02 (Realtime sync) can proceed: `isFocusedRef` prop already added to NoteEditor for skip-if-focused pattern
- `updateNote` intentionally omits `revalidatePath` — 05-02 Realtime subscription handles live propagation
- No blockers

---
*Phase: 05-notes*
*Completed: 2026-04-07*
