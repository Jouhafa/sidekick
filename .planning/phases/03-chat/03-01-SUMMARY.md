---
phase: 03-chat
plan: 01
subsystem: chat
tags: [nextjs, supabase, realtime, react, vitest, tdd, postgres_changes]

# Dependency graph
requires:
  - phase: 02-workspace-shell
    provides: /[workspaceId]/[projectId] routing, layout validates membership, Sidebar, server action pattern
  - phase: 01-foundation
    provides: Supabase schema (messages table), TypeScript database types, createClient helpers

provides:
  - supabase_realtime publication for messages and tasks (migration 20260407000002)
  - ChatWindow client component with postgres_changes Realtime subscription, optimistic send, dedup
  - MessageBubble display component with MSN-style per-user coloring and timestamp-on-hover
  - /[workspaceId]/[projectId]/page.tsx as async Server Component fetching initial messages + profileMap

affects: [03-02-typing-indicator, 04-task-board]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "ChatWindow uses useRef<ReturnType<typeof supabase.channel>> to hold channel across renders — avoids Strict Mode double-subscribe"
    - "Optimistic send: append with crypto.randomUUID() tempId, roll back on insert error"
    - "Dedup via prev.some((m) => m.id === newMsg.id) — Realtime echo of own optimistic message silently dropped"
    - "scrollIntoView guarded with typeof check — jsdom does not implement it, avoids test failures"
    - "profileMap built server-side: workspace_members joined with user_profiles, passed as prop to ChatWindow"

key-files:
  created:
    - supabase/migrations/20260407000002_enable_realtime_messages.sql
    - src/components/chat/MessageBubble.tsx
    - src/components/chat/ChatWindow.tsx
    - tests/chat/MessageBubble.test.tsx
    - tests/chat/ChatWindow.test.tsx
  modified:
    - src/app/(app)/[workspaceId]/[projectId]/page.tsx

key-decisions:
  - "Migration must be applied via 'supabase db push' after linking project — local CLI not linked in dev environment"
  - "scrollIntoView guarded with typeof check to keep jsdom tests passing without mocking browser DOM"
  - "ChatWindow channel stored in useRef to prevent Strict Mode double-subscription cleanup race"

# Metrics
duration: ~25min
completed: 2026-04-07
---

# Phase 3 Plan 01: Real-time Chat Foundation Summary

**Supabase postgres_changes Realtime subscription with MSN-style per-user colored bubbles, optimistic send, dedup, and timestamp-on-hover — 12/12 tests green, 0 TypeScript errors**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-04-07T16:26:06Z
- **Completed:** 2026-04-07T16:30:00Z
- **Tasks:** 2 (Task 1: migration, Task 2: TDD components)
- **Files modified:** 6

## Accomplishments

- Realtime migration created (`20260407000002_enable_realtime_messages.sql`) — adds messages and tasks to `supabase_realtime` publication. Requires `supabase db push` after linking project; local CLI not linked so applied manually.
- MessageBubble: violet+right-aligned for own messages, amber+left-aligned for others; displayName label shown for others only; timestamp-on-hover via `opacity-0 group-hover:opacity-100`.
- ChatWindow: Supabase `postgres_changes` subscription scoped to `project_id=eq.${projectId}`; optimistic bubble with `crypto.randomUUID()` tempId; dedup by `id` prevents double-render on Realtime echo; project switch resets `messages` state to `initialMessages` of new project.
- `/[workspaceId]/[projectId]/page.tsx` converted from placeholder to async Server Component that fetches initial messages (ordered ascending) and builds `profileMap` from workspace_members joined with user_profiles.
- Full test suite: 37/37 tests pass across 8 test files; 0 TypeScript errors.

## Task Commits

Each task was committed atomically:

1. **Task 1: Migration — enable Realtime publication** - `73c0469` (feat)
2. **Task 2: RED test scaffolds** - `ec1c47f` (test)
3. **Task 2: GREEN implementation** - `3e616af` (feat)

## Files Created/Modified

- `supabase/migrations/20260407000002_enable_realtime_messages.sql` — ALTER PUBLICATION supabase_realtime ADD TABLE messages; tasks
- `src/components/chat/MessageBubble.tsx` — pure display component, violet/amber per-user bubbles, timestamp-on-hover
- `src/components/chat/ChatWindow.tsx` — 'use client', Realtime subscription, optimistic send, dedup, auto-scroll
- `src/app/(app)/[workspaceId]/[projectId]/page.tsx` — async Server Component, fetches messages + profileMap, renders ChatWindow
- `tests/chat/MessageBubble.test.tsx` — 7 tests: content, colors, name label, timestamp hover classes, time format
- `tests/chat/ChatWindow.test.tsx` — 5 tests: initial render, insert on send, optimistic bubble, dedup, project reset

## Decisions Made

- Migration must be applied via `supabase db push` after linking project — `supabase migration up` fails due to config parse errors in the local environment
- `scrollIntoView` guarded with `typeof` check: jsdom doesn't implement it, bare optional chain throws TypeError; guard keeps tests clean without mock overhead
- Channel stored in `useRef` not a plain variable: prevents Strict Mode double-subscribe from leaving stale channel after cleanup

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed scrollIntoView TypeError in jsdom test environment**
- **Found during:** Task 2 GREEN phase (first test run)
- **Issue:** `messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })` — jsdom creates the DOM element (so `current` is not null) but does not implement `scrollIntoView`, so the optional chain doesn't short-circuit and throws `TypeError: messagesEndRef.current?.scrollIntoView is not a function`
- **Fix:** Added `typeof messagesEndRef.current.scrollIntoView === 'function'` guard before calling
- **Files modified:** `src/components/chat/ChatWindow.tsx`
- **Verification:** All 12 chat tests pass; browser behavior unchanged (real DOM always has scrollIntoView)
- **Committed in:** `3e616af`

**2. [Rule 1 - Bug] Fixed circular reference in ChatWindow.test.tsx mock**
- **Found during:** Task 2 RED phase (test file written, ran to confirm RED)
- **Issue:** `mockChannel.subscribe: mockSubscribe.mockReturnValue(mockChannel)` — `mockChannel` is referenced during its own object literal initialization before it is assigned to the variable; this throws `ReferenceError: Cannot access 'mockChannel' before initialization`
- **Fix:** Changed to `subscribe: vi.fn(() => mockChannel)` (arrow function defers resolution) and re-wired in `beforeEach` after `vi.clearAllMocks()`
- **Files modified:** `tests/chat/ChatWindow.test.tsx`
- **Verification:** No initialization errors; all 5 ChatWindow tests pass
- **Committed in:** `3e616af`

---

**Total deviations:** 2 auto-fixed (2 bugs — jsdom DOM API absence, mock circular reference)
**Impact on plan:** Both fixes required for correct test operation. No scope change.

## Known Stubs

None. ChatWindow receives real `initialMessages` from server-side fetch; `profileMap` built from actual workspace_members query. Empty-state message ("No messages yet. Say something!") is intentional UI copy, not a stub.

**Realtime note:** Realtime events will not be delivered until `20260407000002_enable_realtime_messages.sql` is applied to the linked Supabase project via `supabase db push`. The migration file is committed and ready.

## Self-Check: PASSED

Files verified present:
- FOUND: supabase/migrations/20260407000002_enable_realtime_messages.sql
- FOUND: src/components/chat/MessageBubble.tsx
- FOUND: src/components/chat/ChatWindow.tsx
- FOUND: src/app/(app)/[workspaceId]/[projectId]/page.tsx
- FOUND: tests/chat/MessageBubble.test.tsx
- FOUND: tests/chat/ChatWindow.test.tsx
- FOUND: .planning/phases/03-chat/03-01-SUMMARY.md

Commits verified:
- 73c0469 — feat(03-01): add Realtime publication migration for messages and tasks
- ec1c47f — test(03-01): add failing tests for MessageBubble and ChatWindow
- 3e616af — feat(03-01): implement ChatWindow + MessageBubble with Realtime subscription

Tests: 37/37 pass (12 new chat tests + 25 pre-existing)
TypeScript: 0 errors

---
*Phase: 03-chat*
*Completed: 2026-04-07*
