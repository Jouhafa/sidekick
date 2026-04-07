---
phase: 03-chat
plan: 02
subsystem: chat
tags: [nextjs, supabase, realtime, presence, react, vitest, tdd, server-actions]

# Dependency graph
requires:
  - phase: 03-chat/03-01
    provides: ChatWindow with postgres_changes channel, MessageBubble, project page

provides:
  - TypingIndicator component (otherTyping=true renders '... {name} is typing')
  - Supabase Presence tracking on same channel as postgres_changes
  - createTask server action (inserts task, optionally marks source message with converted_to_task_id)
  - ConvertToTaskButton component (pre-filled slide-in panel, isConverted badge)
  - MessageBubble updated with ConvertToTaskButton integration

affects: [04-task-board]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Presence listener added to the SAME channel chain as postgres_changes — prevents TooManyChannels errors"
    - "handleInputChange debounce: clearTimeout + setTimeout(2000) for typing:false track call"
    - "ConvertToTaskButton uses createTask.bind(null, projectId, workspaceId) as form action — per established bind pattern"
    - "createTask server action: revalidatePath(`/${workspaceId}/${projectId}`) after successful insert"
    - "isConverted badge: message.converted_to_task_id !== null drives conditional render"

key-files:
  created:
    - src/components/chat/TypingIndicator.tsx
    - src/components/chat/ConvertToTaskButton.tsx
    - src/actions/task.ts
    - tests/chat/TypingIndicator.test.tsx
    - tests/chat/ConvertToTaskButton.test.tsx
    - tests/chat/createTask.test.ts
  modified:
    - src/components/chat/ChatWindow.tsx
    - src/components/chat/MessageBubble.tsx
    - tests/chat/ChatWindow.test.tsx
    - tests/chat/MessageBubble.test.tsx
    - .gitignore

key-decisions:
  - "Presence .on('presence', sync) handler added to same channel chain before .subscribe() — single channel per project avoids connection limit"
  - "channelRef.current?.track() used in handleInputChange — deferred ref access avoids stale closure on debounce timeout"
  - "MessageBubble required props expanded to include projectId/workspaceId — needed to pass down to ConvertToTaskButton without prop drilling through ChatWindow"

# Metrics
duration: ~43min
completed: 2026-04-07
---

# Phase 3 Plan 02: Typing Indicator + Task Conversion Summary

**Supabase Presence typing indicator (2s debounce) and ConvertToTaskButton with createTask server action — 55/55 tests green, 0 TypeScript errors**

## Performance

- **Duration:** ~43 min
- **Started:** 2026-04-07T12:39:13Z
- **Completed:** 2026-04-07T13:22:41Z
- **Tasks:** 2 (Task 1: TypingIndicator + Presence, Task 2: ConvertToTaskButton + createTask)
- **Files modified:** 11

## Accomplishments

- TypingIndicator: renders animated '...' dots + '{name} is typing...' text when `otherTyping=true`; returns null otherwise.
- ChatWindow updated with Presence: `.on('presence', { event: 'sync' }, ...)` handler on the SAME channel chain as `postgres_changes`. `handleInputChange` calls `channelRef.current?.track({ typing: true, userId })` on each keystroke and schedules `track({ typing: false })` via a 2s debounce timeout. Cleanup untrack()s and clears the timeout.
- otherName derived from profileMap by finding the userId that is NOT currentUserId — deterministic for 2-person workspace.
- createTask server action: validates title, requires auth, inserts into tasks table, optionally marks source message with `converted_to_task_id` if `sourceMessageId` is provided.
- ConvertToTaskButton: 'Make task' button (opacity-0 group-hover:opacity-100) opens fixed overlay panel pre-filled with message content. Cancel closes panel. isConverted=true renders 'Task created' badge instead.
- MessageBubble updated to accept and pass `projectId`/`workspaceId` to ConvertToTaskButton.
- All 6 Phase 3 CHAT requirements now satisfied.
- Full suite: 55/55 tests pass (30 new chat tests + 25 pre-existing); 0 TypeScript errors.

## Task Commits

Each task committed atomically:

1. **Task 1: Typing indicator + Presence** - `a2dbecc` (feat)
2. **Task 2: ConvertToTaskButton + createTask + message converted state** - `0fc022e` (feat)
3. **Chore: gitignore next-env.d.ts** - `a25959f` (chore)

## Files Created/Modified

- `src/components/chat/TypingIndicator.tsx` — 'use client', renders animated dots + name when otherTyping=true
- `src/components/chat/ConvertToTaskButton.tsx` — 'use client', Make task button + pre-filled slide-in panel, isConverted badge
- `src/actions/task.ts` — 'use server', createTask action with tasks insert + optional messages.converted_to_task_id update
- `src/components/chat/ChatWindow.tsx` — added Presence .on handler, handleInputChange with debounce, TypingIndicator render, MessageBubble gets projectId/workspaceId
- `src/components/chat/MessageBubble.tsx` — added projectId/workspaceId props, renders ConvertToTaskButton
- `tests/chat/TypingIndicator.test.tsx` — 3 tests: null when false, renders when true, includes otherName
- `tests/chat/ConvertToTaskButton.test.tsx` — 5 tests: Make task button, opens panel, pre-filled title, cancel closes, isConverted badge
- `tests/chat/createTask.test.ts` — 5 tests: empty title throws, whitespace throws, correct insert args, messages update when sourceMessageId, no update when null
- `tests/chat/ChatWindow.test.tsx` — extended with 4 Presence tests: track on change, debounce timeout, otherTyping true/false
- `tests/chat/MessageBubble.test.tsx` — updated to pass new projectId/workspaceId required props
- `.gitignore` — added next-env.d.ts (Next.js auto-generated, should not be tracked)

## Decisions Made

- Presence listener added to same channel chain as postgres_changes: prevents TooManyChannels errors and aligns with plan requirement
- `channelRef.current?.track()` used inside `handleInputChange`: deferred ref access avoids stale closure when the debounce timeout fires
- MessageBubble required props expanded (projectId, workspaceId): cleanest way to pass context down to ConvertToTaskButton without adding extra context or prop drilling through intermediate layers

## Deviations from Plan

None — plan executed exactly as written.

## Known Stubs

None. ConvertToTaskButton calls the real `createTask` server action bound to real `projectId`/`workspaceId`. `isConverted` reflects actual `message.converted_to_task_id !== null` from the database row. No placeholder values or hardcoded empty state.

## Self-Check: PASSED

Files verified present:
- FOUND: src/components/chat/TypingIndicator.tsx
- FOUND: src/components/chat/ConvertToTaskButton.tsx
- FOUND: src/actions/task.ts
- FOUND: tests/chat/TypingIndicator.test.tsx
- FOUND: tests/chat/ConvertToTaskButton.test.tsx
- FOUND: tests/chat/createTask.test.ts

Commits verified:
- a2dbecc — feat(03-02): add typing indicator with Supabase Presence and update MessageBubble props
- 0fc022e — feat(03-02): add ConvertToTaskButton, createTask server action, and message converted state
- a25959f — chore: add next-env.d.ts to .gitignore

Tests: 55/55 pass
TypeScript: 0 errors

---
*Phase: 03-chat*
*Completed: 2026-04-07*
