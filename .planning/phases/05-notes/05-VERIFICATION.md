---
phase: 05-notes
verified: 2026-04-07T18:50:00Z
status: passed
score: 10/10 must-haves verified
re_verification: false
---

# Phase 5: Notes Verification Report

**Phase Goal:** Each project has one or more shared rich-text notes that both users can edit, with tables and last-write-wins conflict handling.
**Verified:** 2026-04-07T18:50:00Z
**Status:** passed
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | User can create a named note within a project and see it appear in the notes list | VERIFIED | `createNote` in `src/actions/note.ts` inserts with title (defaults to 'New Note'), calls `revalidatePath`; NotesList renders the list via `initialNotes` prop |
| 2 | Notes support bold, italic, headings, and bullet lists via Tiptap StarterKit | VERIFIED | `NoteEditor.tsx` imports and uses `StarterKit` as a Tiptap extension; all 6 packages present in `package.json` |
| 3 | Notes support inline tables via Tiptap table extension | VERIFIED | `NoteEditor.tsx` imports `Table`, `TableRow`, `TableHeader`, `TableCell`; `Table.configure({ resizable: true })` present in extensions array |
| 4 | Edits auto-save after 500ms idle via debounced updateNote — content stored as Tiptap JSON in notes.content jsonb | VERIFIED | `saveTimerRef` + `setTimeout(async () => { await updateNote(..., editor.getJSON() as Json, ...) }, 500)` in `NoteEditor.tsx` lines 63-76; JSON type confirmed |
| 5 | User can delete a note — it disappears from the list immediately | VERIFIED | `deleteNote` in `src/actions/note.ts` DELETEs by id and calls `revalidatePath`; NotesList renders per-note delete buttons |
| 6 | If the server's updated_at is newer than the local updated_at at save time, the save is discarded (last-write-wins) | VERIFIED | `updateNote` fetches `serverRow.updated_at`, returns early if `serverRow.updated_at > localUpdatedAt` (line 61); test confirms update is NOT called when server is newer |
| 7 | When the collaborator saves a note, the current user's editor updates to show the new content without a page refresh | VERIFIED | `NoteEditor.tsx` subscribes to `note:${note.id}` channel on Supabase Realtime `postgres_changes UPDATE`; calls `editor.commands.setContent(remote.content)` in handler |
| 8 | If the current user is actively typing (editor is focused), the remote update is skipped — no cursor jump | VERIFIED | Handler checks `!editor?.isFocused` before calling `setContent` (line 98); test confirms `setContent` NOT called when `mockIsFocused = true` |
| 9 | A "Last edited by [name] at [time]" indicator is visible below the editor | VERIFIED | `lastEdited` state rendered as `<p>Last edited by {profileMap[...] ?? 'Someone'} at {toLocaleTimeString()}</p>` below `<EditorContent>` |
| 10 | The last-edited indicator updates in real time when a collaborator saves | VERIFIED | Realtime handler calls `setLastEdited({ updatedBy: remote.updated_by, updatedAt: remote.updated_at })` on each remote UPDATE |

**Score:** 10/10 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/actions/note.ts` | createNote, updateNote (last-write-wins), deleteNote server actions | VERIFIED | All three exports present, substantive (91 lines), `'use server'` directive, DB queries real |
| `src/components/notes/NoteEditor.tsx` | Tiptap editor (StarterKit + Table + TableRow + TableHeader + TableCell), debounced auto-save, Realtime subscription, last-edited indicator | VERIFIED | 134 lines, all 6 extensions, debounce via `saveTimerRef`, `useEffect` with Realtime subscription, `lastEdited` state rendered |
| `src/components/notes/NotesList.tsx` | List of project notes, New Note button, per-note delete button | VERIFIED | 82 lines, renders notes list, "No notes yet" empty state, "New Note" form, per-note delete forms |
| `src/components/notes/NotesSection.tsx` | Client wrapper managing selectedNote state, passes profileMap + currentUserId to NoteEditor | VERIFIED | 57 lines, `useState<NoteRow | null>`, wires NotesList + NoteEditor with correct props |
| `src/app/(app)/[workspaceId]/[projectId]/page.tsx` | ProjectPage with notes section: server-side initial fetch, NotesList + NoteEditor wired in | VERIFIED | Notes fetch on line 55-59 (`SELECT * FROM notes WHERE project_id`), `<NotesSection initialNotes={notes ?? []} ... />` rendered |
| `supabase/migrations/20260407000003_enable_realtime_notes.sql` | Adds notes to supabase_realtime publication | VERIFIED | Contains `alter publication supabase_realtime add table notes` — exact required SQL |
| `tests/notes/note.test.ts` | 9 tests for createNote, updateNote, deleteNote | VERIFIED | 9 tests, all passing |
| `tests/notes/NotesList.test.tsx` | 5 NotesList component tests | VERIFIED | 5 tests, all passing |
| `tests/notes/NoteEditor.realtime.test.tsx` | 4 realtime tests | VERIFIED | 4 tests covering setContent guard, focus skip, display name, "Someone" fallback — all passing |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/components/notes/NoteEditor.tsx` | `src/actions/note.ts` | debounced `updateNote` called with `editor.getJSON()` and `localUpdatedAt` | WIRED | `import { updateNote }` line 12; called in `setTimeout` callback lines 65-72 |
| `src/components/notes/NotesList.tsx` | `src/actions/note.ts` | `createNote` on New Note button; `deleteNote` on per-note delete | WIRED | `import { createNote, deleteNote }` line 3; form actions at lines 29 and 63 |
| `src/app/(app)/[workspaceId]/[projectId]/page.tsx` | `src/components/notes/NotesSection.tsx` | `initialNotes` prop passed from server-side SELECT on notes table | WIRED | `import { NotesSection }` line 5; `<NotesSection initialNotes={notes ?? []} ... />` lines 80-86 |
| `src/components/notes/NoteEditor.tsx` | `supabase.channel('notes')` | `postgres_changes` on notes table filtered by id, UPDATE handler skips if focused | WIRED | `channel(`note:${note.id}`)` at line 87; `postgres_changes` with `filter: id=eq.${note.id}` lines 88-95; `!editor?.isFocused` guard line 98 |
| `supabase/migrations/20260407000003_enable_realtime_notes.sql` | supabase_realtime publication | `alter publication supabase_realtime add table notes` | WIRED | Exact SQL present in file |
| `src/components/notes/NoteEditor.tsx` | `notes.updated_by + notes.updated_at` | lastEdited state updated from Realtime payload and local save confirmation | WIRED | `setLastEdited(...)` called at line 74 (local save) and line 101 (remote UPDATE) |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `NotesSection.tsx` | `initialNotes` | `ProjectPage` server-side `SELECT * FROM notes WHERE project_id` (line 55-59) | Yes — real DB query with `project_id` filter | FLOWING |
| `NoteEditor.tsx` | `note.content` | Passed via `selectedNote` from `NotesSection`, sourced from DB query | Yes — Tiptap JSON stored in `notes.content jsonb` | FLOWING |
| `NoteEditor.tsx` | `lastEdited` | Initialized from `note.updated_by`/`note.updated_at`; updated from Realtime `payload.new` | Yes — from DB row values, not hardcoded | FLOWING |
| `NoteEditor.tsx` | `profileMap` | `ProjectPage` fetches `workspace_members` join `user_profiles`, builds map server-side | Yes — real DB query for display names | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| 9 note action tests pass | `npx vitest run tests/notes/note.test.ts` | 9/9 passed | PASS |
| 5 NotesList component tests pass | `npx vitest run tests/notes/NotesList.test.tsx` | 5/5 passed | PASS |
| 4 Realtime NoteEditor tests pass | `npx vitest run tests/notes/NoteEditor.realtime.test.tsx` | 4/4 passed | PASS |
| Full notes test suite: 18 tests | `npx vitest run tests/notes/` | 18/18 passed | PASS |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| NOTE-01 | 05-01 | User can create multiple named notes per project | SATISFIED | `createNote` inserts with `project_id`, NotesList renders list, empty state handled |
| NOTE-02 | 05-01 | Notes support rich text: bold, italic, headings, bullet lists (Tiptap) | SATISFIED | `StarterKit` extension in NoteEditor provides all standard rich-text formatting |
| NOTE-03 | 05-01 | Notes support inline tables (Tiptap table extension) | SATISFIED | `Table`, `TableRow`, `TableHeader`, `TableCell` extensions all present and configured |
| NOTE-04 | 05-01, 05-02 | Both users can edit notes (last-write-wins with `updated_at` conflict detection) | SATISFIED | `updateNote` implements last-write-wins guard; Realtime subscription syncs remote edits to both users |
| NOTE-05 | 05-01 | User can delete a note | SATISFIED | `deleteNote` action DELETEs and calls `revalidatePath`; per-note delete button in NotesList |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `tests/notes/NotesList.test.tsx` | (stderr) | `Invalid value for prop action on <form>` — async function passed as form action | Info | Test-only warning; cosmetic, does not affect functionality or test correctness |
| `tests/notes/NoteEditor.realtime.test.tsx` | (stderr) | `act(...)` warnings for async state updates in Realtime handler tests | Info | Cosmetic warnings acknowledged in 05-02 SUMMARY; tests pass correctly |

No blocker or warning-level anti-patterns found in production code.

### Human Verification Required

#### 1. Rich-text formatting toolbar

**Test:** Open a project page, create a note, and apply bold, italic, a heading, and a bullet list.
**Expected:** Text renders with the correct formatting (bold/italic text, heading sizes, bullet points).
**Why human:** Tiptap StarterKit provides formatting commands but CSS `prose` classes must render visually — cannot verify visual output programmatically.

#### 2. Table insertion and editing

**Test:** In the Tiptap editor, insert a table (via keyboard shortcut or toolbar if available), type in cells, navigate between cells with Tab.
**Expected:** Table renders inline with editable cells; Tab moves focus to next cell.
**Why human:** Table extension behavior and keyboard navigation are UI interactions that cannot be checked statically.

#### 3. Auto-save debounce timing

**Test:** Type in the editor, wait 500ms, then inspect network requests in browser DevTools.
**Expected:** Exactly one `updateNote` server action call fires approximately 500ms after the last keystroke.
**Why human:** Debounce timing requires real browser interaction; cannot be triggered by static file inspection.

#### 4. Real-time collaboration round-trip

**Test:** Open the same project in two browser sessions (two users), type in one session's editor (without focusing the other), and observe the other session's editor.
**Expected:** Content updates appear in the unfocused session's editor within ~1 second without a page refresh.
**Why human:** Requires two live authenticated sessions with Supabase Realtime active.

#### 5. Focus guard prevents cursor jump

**Test:** Open the project in two browser sessions. While actively typing in session A, have session B save a note update.
**Expected:** Session A's cursor does not jump or the content does not refresh while A is focused.
**Why human:** Requires concurrent live sessions to trigger the focus guard.

### Gaps Summary

No gaps. All 10 observable truths are verified against the actual codebase. All 9 artifacts exist and are substantive. All 6 key links are wired. Data flows from real DB queries through the component chain. 18 tests pass (9 action tests + 5 component tests + 4 realtime tests). Both commits (`ddcbb7b`, `e9b8d27`) from the 05-02 summary are confirmed real. The only items requiring human verification are UI/behavioral checks that cannot be asserted statically.

---

_Verified: 2026-04-07T18:50:00Z_
_Verifier: Claude (gsd-verifier)_
