# Phase 3: Chat - Research

**Researched:** 2026-04-07
**Domain:** Supabase Realtime (postgres_changes + Presence), Next.js 14 App Router, Tailwind CSS chat UI
**Confidence:** HIGH

---

## Summary

Phase 3 adds real-time two-person chat to project pages. The schema is already complete — the `messages` table exists with `project_id`, `workspace_id`, `sender_id`, `content`, and `converted_to_task_id` columns and correct RLS policies. The foundation work means nothing about the data layer needs to change.

The primary technical challenge is wiring a Supabase Realtime `postgres_changes` subscription in a client component, handling React Strict Mode's double-invoke side effect, and using Supabase Presence for a typing indicator on the same channel. The `ConvertToTaskButton` is a UI-only concern: it reads the message content from props, opens a slide-in panel, and calls the existing `createTask` server action (which follows the same pattern already established in Phase 2). No new server infrastructure is needed beyond that action.

The MSN-style bubble layout is pure Tailwind: right-aligned opaque bubble for the current user, left-aligned different-color bubble for the other user. Colour assignment is deterministic from the `user_id` string — pick two fixed palette colors and assign by comparing `sender_id` to `currentUserId`. Display names come from a single join on `user_profiles` included in the initial messages query.

**Primary recommendation:** Use `supabase.channel()` with a `postgres_changes` listener filtered to `project_id=eq.{projectId}` for message delivery; use a second Presence track on the **same channel** for the typing indicator. Send optimistically: append the message to local state immediately on submit, then rely on the Realtime echo (which will arrive for the sender too) to produce the authoritative row — deduplicate by `id`.

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| CHAT-01 | Both users see messages in real time (Supabase Realtime) | `postgres_changes` with `project_id=eq.{id}` filter on `messages` table; `supabase_realtime` publication must include `messages` |
| CHAT-02 | Chat is scoped to the active project | Filter `project_id=eq.{projectId}` on subscription + initial load; channel name includes `projectId`; effect re-runs on `projectId` change |
| CHAT-03 | Each user's messages appear in a distinct color (MSN-style per-user bubbles) | Two fixed Tailwind color classes; deterministic assignment by comparing `sender_id` to current user id |
| CHAT-04 | Typing indicator shows when the other person is composing a message | Supabase Presence `channel.track({ typing: true })` with debounced untrack; rendered when `presenceState` contains the other user with `typing: true` |
| CHAT-05 | Any message has a "Make task" button — tapping it opens a pre-filled task creation panel | `ConvertToTaskButton` client component; slide-in panel with controlled form pre-filled from `message.content`; calls `createTask` server action |
| CHAT-06 | Timestamps shown on message hover | Tailwind `group/group-hover:opacity-100 opacity-0` pattern; `new Date(created_at).toLocaleTimeString()` |
</phase_requirements>

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @supabase/supabase-js | 2.102.1 (installed) | Realtime channel API | Already in project; provides `channel()`, `postgres_changes`, Presence |
| @supabase/ssr | 0.10.0 (installed) | Browser client for client components | Already in project; `createBrowserClient` used in `src/lib/supabase/client.ts` |
| next | 14.2.35 (installed) | App Router, server actions | Locked in; `useOptimistic` available via React 18.3.1 |
| react | 18.3.1 (installed) | `useEffect`, `useRef`, `useState`, `useOptimistic` | `useOptimistic` is React 18 canary-promoted |
| tailwindcss | 3.4.19 (installed) | Chat bubble layout, group-hover timestamps | No additional component library needed |
| typescript | 5.9.3 (installed) | Type safety | Locked in |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| vitest | 4.1.3 (installed) | Unit tests | All tests |
| @testing-library/react | 16.3.2 (installed) | Component rendering tests | ChatWindow + ConvertToTaskButton |
| @testing-library/jest-dom | 6.9.1 (installed) | DOM matchers | All component tests |

No additional npm installs are needed for Phase 3. All required libraries are already in the project.

**Installation:** None required.

---

## Architecture Patterns

### Recommended Project Structure
```
src/
├── actions/
│   └── message.ts          # sendMessage, convertMessageToTask server actions
├── components/
│   └── chat/
│       ├── ChatWindow.tsx   # 'use client' — main chat component
│       ├── MessageBubble.tsx # pure display, accepts message + isOwn + displayName
│       ├── TypingIndicator.tsx # reads presenceState, renders "... is typing"
│       └── ConvertToTaskButton.tsx # slide-in panel, calls createTask
├── app/(app)/[workspaceId]/[projectId]/
│   └── page.tsx            # replace placeholder with <ChatWindow>
tests/
└── chat/
    ├── ChatWindow.test.tsx
    ├── MessageBubble.test.tsx
    └── ConvertToTaskButton.test.tsx
```

### Pattern 1: Supabase Realtime postgres_changes subscription

**What:** Subscribe to INSERT events on the `messages` table filtered by `project_id` using a Supabase channel in a `useEffect`. Clean up by calling `supabase.removeChannel(channel)` on unmount.

**When to use:** Any client component that needs live database rows without polling.

**Critical prerequisite:** The `messages` table must be added to the `supabase_realtime` Postgres publication. This must happen in a migration, not in application code:

```sql
-- Add to a new migration: supabase/migrations/YYYYMMDDXXXXXX_enable_realtime_messages.sql
alter publication supabase_realtime add table messages;
-- Also needed for tasks (Phase 4 will need it):
alter publication supabase_realtime add table tasks;
```

Without this, no events are ever delivered even if the channel subscribes successfully.

**Example:**
```typescript
// Source: Supabase official docs — postgres-changes guide
// https://supabase.com/docs/guides/realtime/postgres-changes

'use client'
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/types/database.types'

type Message = Database['public']['Tables']['messages']['Row']

export function useChatMessages(projectId: string, initialMessages: Message[]) {
  const [messages, setMessages] = useState<Message[]>(initialMessages)
  const supabase = createClient()

  useEffect(() => {
    // Reset messages when projectId changes (CHAT-02)
    setMessages(initialMessages)

    const channel = supabase
      .channel(`chat:${projectId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `project_id=eq.${projectId}`,
        },
        (payload) => {
          const newMsg = payload.new as Message
          setMessages((prev) => {
            // Deduplicate: optimistic message already appended locally
            if (prev.some((m) => m.id === newMsg.id)) return prev
            return [...prev, newMsg]
          })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [projectId])  // Re-subscribe when project changes

  return messages
}
```

**React Strict Mode pitfall:** In development, Next.js runs with React Strict Mode, which double-invokes `useEffect`. The cleanup (`supabase.removeChannel`) fires between the two invocations so the channel is in a CLOSED state when the second subscription fires. This is benign in production (Strict Mode is dev-only) but can produce confusing "CLOSED" log messages in development. The pattern above handles this correctly because `removeChannel` is called before the re-subscription.

### Pattern 2: Supabase Presence for Typing Indicator

**What:** Track a `{ typing: boolean, userId: string }` payload on the same channel using `channel.track()`. Debounce clearing the typing state after keystroke inactivity with `setTimeout`.

**When to use:** Any ephemeral user-state signal that does not need to be persisted.

**Presence shares the channel with postgres_changes.** Both listeners coexist on a single `supabase.channel('chat:projectId')` instance — you do not need a second channel.

**Example:**
```typescript
// Source: Supabase Presence docs
// https://supabase.com/docs/guides/realtime/presence

// Inside ChatWindow, after the channel from Pattern 1 is created:
const [otherTyping, setOtherTyping] = useState(false)
const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

// Add to the channel chain BEFORE .subscribe():
channel
  .on('presence', { event: 'sync' }, () => {
    const state = channel.presenceState<{ typing: boolean; userId: string }>()
    const others = Object.values(state)
      .flat()
      .filter((p) => p.userId !== currentUserId)
    setOtherTyping(others.some((p) => p.typing))
  })

// Called on every input keystroke:
function handleInputChange(value: string) {
  setInput(value)
  channel.track({ typing: true, userId: currentUserId })
  
  // Clear typing indicator after 2s of inactivity
  if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
  typingTimeoutRef.current = setTimeout(() => {
    channel.track({ typing: false, userId: currentUserId })
  }, 2000)
}
```

**Note on Broadcast vs Presence for typing:** Both approaches work. Presence is slightly heavier (CRDT-based) but gives you automatic cleanup when the user disconnects. Broadcast is lighter but requires explicit untrack. For a two-person app, Presence is recommended — the overhead is negligible and disconnect cleanup is automatic.

### Pattern 3: MSN-Style Per-User Bubble Colors

**What:** Assign a fixed color class to each user based on whether `sender_id === currentUserId`. Right-align the current user's bubbles; left-align the other user's.

**When to use:** Any chat UI with exactly two participants.

```typescript
// MessageBubble.tsx
interface Props {
  message: Message
  isOwn: boolean          // sender_id === currentUserId
  displayName: string
}

export function MessageBubble({ message, isOwn, displayName }: Props) {
  return (
    <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} mb-2`}>
      <div className="group relative">
        {/* Sender label */}
        {!isOwn && (
          <p className="text-xs text-gray-400 mb-1 ml-1">{displayName}</p>
        )}
        
        {/* Bubble */}
        <div
          className={`
            max-w-xs lg:max-w-md px-4 py-2 rounded-2xl text-sm
            ${isOwn
              ? 'bg-violet-600 text-white rounded-br-sm'
              : 'bg-amber-500 text-gray-900 rounded-bl-sm'}
          `}
        >
          {message.content}
        </div>
        
        {/* Timestamp on hover — CHAT-06 */}
        <span className="absolute bottom-full mb-1 text-xs text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
          {new Date(message.created_at).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
        
        {/* Convert to task — CHAT-05 */}
        <ConvertToTaskButton messageContent={message.content} messageId={message.id} />
      </div>
    </div>
  )
}
```

**Color palette:** Violet (`bg-violet-600 text-white`) for the current user; Amber (`bg-amber-500 text-gray-900`) for the other user. These are warm-toned and project "MSN energy" without being garish. The Phase 8 polish pass can refine these if needed.

### Pattern 4: Optimistic Message Send

**What:** Append the message to local state immediately on submit with a temporary `id` (e.g. `crypto.randomUUID()`). The Realtime echo will deliver the authoritative row, which the deduplication logic in Pattern 1 will handle by matching on `id`. Discard the optimistic row in favor of the authoritative one when it arrives.

**When to use:** Any message send where round-trip latency would produce a "laggy" feeling.

```typescript
async function sendMessage(content: string) {
  if (!content.trim()) return

  const tempId = crypto.randomUUID()
  const optimisticMsg: Message = {
    id: tempId,
    project_id: projectId,
    workspace_id: workspaceId,
    sender_id: currentUserId,
    content,
    converted_to_task_id: null,
    created_at: new Date().toISOString(),
  }

  // 1. Append optimistically
  setMessages((prev) => [...prev, optimisticMsg])
  setInput('')

  // 2. Insert into DB — the Realtime echo will arrive and deduplicate cleanly
  const supabase = createClient()
  const { error } = await supabase.from('messages').insert({
    project_id: projectId,
    workspace_id: workspaceId,
    sender_id: currentUserId,
    content,
  })

  if (error) {
    // Roll back optimistic message on failure
    setMessages((prev) => prev.filter((m) => m.id !== tempId))
  }
}
```

**Why not use a server action for send?** The established project pattern uses server actions for mutations that need `revalidatePath`. Chat messages are pushed to connected clients via Realtime — they do not need `revalidatePath` because they are never fetched by Server Components on every render. A direct `supabase.from('messages').insert()` from the client component is cleaner and faster here. The `sendMessage` from client pattern is consistent with how Supabase recommends real-time chat.

**Alternative: Wait for Realtime echo (no optimistic).** Simpler code, no deduplication needed. The downside is 50-200ms visual lag after the send. For two users on decent connections this may be acceptable, but the optimistic approach is better UX.

### Pattern 5: ConvertToTaskButton and createTask Server Action

**What:** A button on each message bubble that opens a controlled panel (slide-in drawer or inline modal). The panel contains a form pre-filled with `messageContent`. On submit, calls `createTask` server action.

**When to use:** Message-to-task conversion (CHAT-05, TASK-04).

```typescript
// src/actions/task.ts — new file following the established project pattern
'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import type { Database } from '@/types/database.types'

export async function createTask(
  projectId: string,
  workspaceId: string,
  formData: FormData
) {
  const title = formData.get('title') as string
  const description = formData.get('description') as string | null
  const sourceMessageId = formData.get('sourceMessageId') as string | null

  if (!title?.trim()) throw new Error('Title is required')

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: task, error } = await supabase
    .from('tasks')
    .insert({
      project_id: projectId,
      workspace_id: workspaceId,
      title: title.trim(),
      description: description?.trim() || null,
      created_by: user.id,
    })
    .select('id')
    .single()

  if (error || !task) throw new Error('Failed to create task')

  // Optionally mark the source message as converted
  if (sourceMessageId) {
    await supabase
      .from('messages')
      .update({ converted_to_task_id: task.id })
      .eq('id', sourceMessageId)
  }

  revalidatePath(`/${workspaceId}/${projectId}`)
}
```

The `ConvertToTaskButton` is a `'use client'` component that maintains `isOpen` state. No additional libraries (e.g. headlessui, radix) are needed for Phase 3 — a simple `position: fixed` overlay with Tailwind works. Phase 8 polish can refine the drawer animation.

### Pattern 6: Fetching Display Names for Both Users

**What:** At chat load time (Server Component or initial data fetch), fetch both workspace members with their `user_profiles` in a single query. Pass a `profileMap: Record<string, string>` (userId → displayName) to the client component.

```typescript
// In the page.tsx server component (or a loader function):
const { data: members } = await supabase
  .from('workspace_members')
  .select('user_id, user_profiles(display_name)')
  .eq('workspace_id', workspaceId)

const profileMap: Record<string, string> = {}
for (const m of members ?? []) {
  const profile = Array.isArray(m.user_profiles) ? m.user_profiles[0] : m.user_profiles
  profileMap[m.user_id] = profile?.display_name ?? 'Someone'
}
```

Pass `profileMap` and `currentUserId` as props to `ChatWindow`. The component uses these to determine `isOwn` and to display the other user's name above their bubbles.

### Anti-Patterns to Avoid

- **Creating a new Supabase client inside the subscription callback:** The client is a singleton in `createBrowserClient`; create it once outside the effect.
- **Not cleaning up the channel:** `useEffect` MUST return `() => supabase.removeChannel(channel)` or channels accumulate (Supabase has a TooManyChannels limit per connection).
- **Using `supabase.from('messages').select()` in a polling loop instead of Realtime:** Realtime is already set up — polling wastes free-tier quota.
- **Separate channels for postgres_changes and Presence:** Both can (and should) use the same `chat:${projectId}` channel to save connections.
- **Using `revalidatePath` after message send:** This triggers a full Server Component re-render and fetch. Realtime delivers the new message; do not also call `revalidatePath`.
- **Not resetting messages state on projectId change:** If `messages` state is not cleared when `projectId` changes, old project's messages flash before the new subscription loads.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Real-time message delivery | WebSocket server, polling loop | Supabase Realtime postgres_changes | Already in the stack; handles reconnect, auth, RLS enforcement |
| Typing indicator state sync | Custom broadcast system | Supabase Presence track/untrack | CRDT-based, auto-cleanup on disconnect, built into the same channel |
| Duplicate message prevention | Complex state machine | `id`-based deduplication in one `Array.some` check | The authoritative row always arrives with the same `id` |
| User display names | Extra table or join table | `user_profiles` already exists | Schema already has `display_name` in `user_profiles` |
| Task creation from message | Custom data transformation | Existing `createTask` server action pattern | Same pattern as `createProject` already established |

**Key insight:** This phase is almost entirely frontend wiring. The hard parts (schema, RLS, auth, routing) are already done. Resist adding new tables or migrations beyond enabling the `supabase_realtime` publication.

---

## Common Pitfalls

### Pitfall 1: messages table not in supabase_realtime publication
**What goes wrong:** The channel subscribes successfully (STATUS: SUBSCRIBED) but no events are ever delivered. No error is thrown.
**Why it happens:** Supabase postgres_changes requires the table to be explicitly added to the `supabase_realtime` Postgres publication. New tables are not added automatically.
**How to avoid:** Add `alter publication supabase_realtime add table messages;` in a migration file BEFORE writing the subscription code. Verify in the Supabase Dashboard under Database > Publications.
**Warning signs:** Subscription status shows SUBSCRIBED, messages insert correctly (visible in DB), but `onPayload` callback never fires.

### Pitfall 2: React Strict Mode double-subscribe
**What goes wrong:** In development, two channels are created for the same topic. You see "TooManyChannels" warnings or duplicate messages.
**Why it happens:** React Strict Mode invokes effects twice. The first invocation creates and subscribes a channel; the cleanup fires; then the second invocation creates another channel. If cleanup is missing, two live channels coexist.
**How to avoid:** Always return `() => supabase.removeChannel(channel)` from the `useEffect`. The cleanup fires between the two dev invocations, preventing accumulation.
**Warning signs:** Receiving duplicate message events in development only; Supabase dashboard shows two WS connections from the same client.

### Pitfall 3: Presence sync fires before subscribe completes
**What goes wrong:** `channel.presenceState()` returns an empty object on the first sync event.
**Why it happens:** The `sync` event fires once immediately on subscribe with empty state, then fires again when the server's full state is delivered.
**How to avoid:** The `sync` handler in Pattern 2 above already reads from `channel.presenceState()` on every sync event — this self-heals after the first real sync. No special workaround needed; the typing indicator will simply not appear during that brief window.

### Pitfall 4: Optimistic messages rendered with wrong stable key
**What goes wrong:** React "key" prop conflict warning; messages jump or re-render when the real row arrives.
**Why it happens:** Optimistic message uses a temp `id`; the authoritative row arrives with a different UUID; both are briefly in state simultaneously.
**How to avoid:** The deduplication in Pattern 1 checks `prev.some((m) => m.id === newMsg.id)` — this only catches the case where the authoritative row has the SAME id as the optimistic one. It doesn't. The correct approach: remove the optimistic row when the authoritative echo arrives by replacing the row whose `sender_id === currentUserId && created_at` is close and has no server-assigned UUID pattern. Simpler alternative: don't deduplicate — just don't add the echo for the sender's OWN messages. Check `if (payload.new.sender_id === currentUserId) return` in the subscription callback; the sender already appended the message optimistically.
**Warning signs:** Duplicate messages appearing for the sender only.

**Corrected deduplication for sender:**
```typescript
// In the postgres_changes callback:
(payload) => {
  const newMsg = payload.new as Message
  setMessages((prev) => {
    // Skip the echo for messages the current user sent (already shown optimistically)
    // For messages from others, always append
    if (newMsg.sender_id === currentUserId) {
      // Replace the temp optimistic entry (same content, latest entry) with authoritative row
      // Find the optimistic entry: no real id, same content
      const tempIdx = prev.findIndex(
        (m) => m.sender_id === currentUserId && m.content === newMsg.content && !m.id.includes('-')
      )
      if (tempIdx !== -1) {
        const updated = [...prev]
        updated[tempIdx] = newMsg
        return updated
      }
      return prev // already replaced or not found
    }
    // Message from other user — append if not already present
    if (prev.some((m) => m.id === newMsg.id)) return prev
    return [...prev, newMsg]
  })
}
```

The cleanest approach for a 2-person app: use `crypto.randomUUID()` for the temp ID and replace by matching `sender_id === currentUserId && content === newMsg.content` in the array. Since messages are not edited in v1, duplicate content is not a concern in normal usage.

### Pitfall 5: Missing REPLICA IDENTITY FULL for UPDATE events
**What goes wrong:** If UPDATE events are needed (e.g., to mark `converted_to_task_id`), the old row data is not included in the payload.
**Why it happens:** Postgres default replica identity only includes the primary key in UPDATE/DELETE payloads.
**How to avoid:** Phase 3 only subscribes to INSERT events for the chat. `converted_to_task_id` updates are visible immediately to the user who clicked "Make task" (they set local state). The other user sees the task on the Task Board (Phase 4). No UPDATE subscription is needed here — this pitfall does not block Phase 3 but is noted for Phase 4.

### Pitfall 6: ConvertToTaskButton panel not clearing after submit
**What goes wrong:** The task creation panel stays open with stale content after a successful submit.
**Why it happens:** `isOpen` state not reset on successful server action completion.
**How to avoid:** Use the form `action` callback pattern: wrap the `createTask` server action in a client-side handler using `useTransition`, and `setIsOpen(false)` after the action resolves.

---

## Code Examples

### Full ChatWindow skeleton

```typescript
// src/components/chat/ChatWindow.tsx
'use client'
import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/types/database.types'
import { MessageBubble } from './MessageBubble'
import { TypingIndicator } from './TypingIndicator'

type Message = Database['public']['Tables']['messages']['Row']

interface Props {
  projectId: string
  workspaceId: string
  currentUserId: string
  initialMessages: Message[]
  profileMap: Record<string, string>  // userId -> displayName
}

export function ChatWindow({
  projectId,
  workspaceId,
  currentUserId,
  initialMessages,
  profileMap,
}: Props) {
  const [messages, setMessages] = useState<Message[]>(initialMessages)
  const [input, setInput] = useState('')
  const [otherTyping, setOtherTyping] = useState(false)
  const channelRef = useRef<ReturnType<typeof createClient>['channel'] | null>(null)
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const supabase = createClient()

  useEffect(() => {
    setMessages(initialMessages)
  }, [projectId])

  useEffect(() => {
    const channel = supabase
      .channel(`chat:${projectId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `project_id=eq.${projectId}`,
        },
        (payload) => {
          const newMsg = payload.new as Message
          setMessages((prev) => {
            if (newMsg.sender_id === currentUserId) {
              const tempIdx = prev.findIndex(
                (m) => m.sender_id === currentUserId && m.content === newMsg.content && m.id.startsWith('temp-')
              )
              if (tempIdx !== -1) {
                const updated = [...prev]
                updated[tempIdx] = newMsg
                return updated
              }
              return prev
            }
            if (prev.some((m) => m.id === newMsg.id)) return prev
            return [...prev, newMsg]
          })
        }
      )
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<{ typing: boolean; userId: string }>()
        const others = Object.values(state)
          .flat()
          .filter((p) => p.userId !== currentUserId)
        setOtherTyping(others.some((p) => p.typing))
      })
      .subscribe()

    channel.track({ typing: false, userId: currentUserId })
    channelRef.current = channel

    return () => {
      supabase.removeChannel(channel)
    }
  }, [projectId])

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function sendMessage() {
    const content = input.trim()
    if (!content) return

    const tempId = `temp-${crypto.randomUUID()}`
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        project_id: projectId,
        workspace_id: workspaceId,
        sender_id: currentUserId,
        content,
        converted_to_task_id: null,
        created_at: new Date().toISOString(),
      },
    ])
    setInput('')

    const { error } = await supabase.from('messages').insert({
      project_id: projectId,
      workspace_id: workspaceId,
      sender_id: currentUserId,
      content,
    })

    if (error) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId))
    }
  }

  function handleInputChange(value: string) {
    setInput(value)
    channelRef.current?.track({ typing: true, userId: currentUserId })
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    typingTimeoutRef.current = setTimeout(() => {
      channelRef.current?.track({ typing: false, userId: currentUserId })
    }, 2000)
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-1">
        {messages.map((msg) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            isOwn={msg.sender_id === currentUserId}
            displayName={profileMap[msg.sender_id ?? ''] ?? 'Someone'}
          />
        ))}
        {otherTyping && <TypingIndicator name={Object.values(profileMap).find((_, i) => Object.keys(profileMap)[i] !== currentUserId) ?? 'Someone'} />}
        <div ref={bottomRef} />
      </div>

      <form
        className="p-4 border-t border-gray-700 flex gap-2"
        onSubmit={(e) => { e.preventDefault(); sendMessage() }}
      >
        <input
          value={input}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder="Message..."
          className="flex-1 bg-gray-800 text-white rounded-lg px-4 py-2 text-sm outline-none"
        />
        <button type="submit" className="px-4 py-2 bg-violet-600 text-white rounded-lg text-sm">
          Send
        </button>
      </form>
    </div>
  )
}
```

### Vitest mock pattern for Supabase channel

```typescript
// tests/chat/ChatWindow.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import React from 'react'

// Mock the Supabase client module
vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }))

import { createClient } from '@/lib/supabase/client'
import { ChatWindow } from '@/components/chat/ChatWindow'

function buildMockSupabase() {
  const mockPresenceState = vi.fn().mockReturnValue({})
  const mockTrack = vi.fn().mockResolvedValue('ok')
  const mockSubscribe = vi.fn().mockReturnValue({ presenceState: mockPresenceState })
  const mockOn = vi.fn().mockReturnThis()
  const mockRemoveChannel = vi.fn()

  const mockChannel = {
    on: mockOn,
    subscribe: vi.fn().mockReturnValue({
      presenceState: mockPresenceState,
      track: mockTrack,
    }),
    track: mockTrack,
    presenceState: mockPresenceState,
  }

  const mockInsert = vi.fn().mockResolvedValue({ error: null })
  const mockFrom = vi.fn().mockReturnValue({ insert: mockInsert })

  const mockClient = {
    channel: vi.fn().mockReturnValue(mockChannel),
    removeChannel: mockRemoveChannel,
    from: mockFrom,
  }

  vi.mocked(createClient).mockReturnValue(mockClient as any)
  return { mockClient, mockChannel, mockInsert, mockOn }
}

describe('ChatWindow', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('renders initial messages', () => {
    buildMockSupabase()
    const msgs = [
      { id: 'msg-1', sender_id: 'user-a', content: 'Hello', project_id: 'p1', workspace_id: 'w1', converted_to_task_id: null, created_at: '2026-01-01T00:00:00Z' },
    ]
    render(
      <ChatWindow
        projectId="p1"
        workspaceId="w1"
        currentUserId="user-a"
        initialMessages={msgs}
        profileMap={{ 'user-a': 'Alice' }}
      />
    )
    expect(screen.getByText('Hello')).toBeDefined()
  })

  it('sends a message on form submit', async () => {
    const { mockInsert } = buildMockSupabase()
    render(
      <ChatWindow
        projectId="p1"
        workspaceId="w1"
        currentUserId="user-a"
        initialMessages={[]}
        profileMap={{ 'user-a': 'Alice' }}
      />
    )
    const input = screen.getByPlaceholderText('Message...')
    fireEvent.change(input, { target: { value: 'Hey there' } })
    fireEvent.submit(input.closest('form')!)
    await waitFor(() => {
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({ content: 'Hey there', project_id: 'p1' })
      )
    })
  })
})
```

The key insight: mock the entire `createClient` return value with a chainable mock. The `channel.on` mock returns `this` (the channel object) so the chain `.on(...).on(...).subscribe()` works without extra setup.

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `supabase.from().on()` (v1 API) | `supabase.channel().on('postgres_changes')` | supabase-js v2 (2022) | Entirely different API — v1 patterns from tutorials will not work |
| `channel.removeSubscription()` | `supabase.removeChannel(channel)` | supabase-js v2 | Old cleanup method is gone |
| Separate Realtime and REST clients | Single `createBrowserClient` handles both | @supabase/ssr 0.x | @supabase/ssr unifies auth cookie handling for both |
| `useOptimistic` (React canary) | `useOptimistic` is stable in React 18.3+ | React 18.3 | Safe to use without feature flag |

**Deprecated/outdated:**
- `supabase.from('messages').on('INSERT', callback)` — this is the v1 supabase-js API. All tutorials predating 2022 use this. It does not exist in v2.
- `realtime-js` direct import — use the supabase client's `.channel()` method instead.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Build | Yes | 25.2.1 | — |
| @supabase/supabase-js | Realtime channel API | Yes (installed) | 2.102.1 | — |
| @supabase/ssr | Browser client | Yes (installed) | 0.10.0 | — |
| tailwindcss | Chat bubble styling | Yes (installed) | 3.4.19 | — |
| vitest | Tests | Yes (installed) | 4.1.3 | — |
| @testing-library/react | Component tests | Yes (installed) | 16.3.2 | — |
| Supabase Realtime service | Live message delivery | Must verify | — | Polling (fallback, poor UX) |
| supabase_realtime publication | postgres_changes delivery | Requires migration | — | Messages invisible to subscribers |

**Missing dependencies with no fallback:**
- `supabase_realtime` publication must include `messages` table. This requires a new migration. Without it, the subscription subscribes but receives zero events — silent failure.

**Missing dependencies with fallback:**
- None — all npm packages are installed.

**Supabase Dashboard action required (or migration):**
The plan MUST include a Wave 0 task to add `alter publication supabase_realtime add table messages;` in a migration. This is the single most likely silent failure point in the entire phase.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.3 |
| Config file | `vitest.config.ts` (exists) |
| Quick run command | `npm test -- --reporter=dot` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CHAT-01 | postgres_changes callback appends new message to state | unit | `npm test -- tests/chat/ChatWindow.test.tsx` | ❌ Wave 0 |
| CHAT-02 | projectId change resets messages and resubscribes | unit | `npm test -- tests/chat/ChatWindow.test.tsx` | ❌ Wave 0 |
| CHAT-03 | isOwn=true → violet bubble; isOwn=false → amber bubble | unit | `npm test -- tests/chat/MessageBubble.test.tsx` | ❌ Wave 0 |
| CHAT-04 | typing indicator renders when otherTyping=true | unit | `npm test -- tests/chat/TypingIndicator.test.tsx` | ❌ Wave 0 |
| CHAT-05 | ConvertToTaskButton opens panel pre-filled with message content | unit | `npm test -- tests/chat/ConvertToTaskButton.test.tsx` | ❌ Wave 0 |
| CHAT-06 | Timestamp span has correct opacity-0 class (hover via CSS, not testable in jsdom) | unit (class check) | `npm test -- tests/chat/MessageBubble.test.tsx` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `npm test -- tests/chat/`
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `tests/chat/ChatWindow.test.tsx` — covers CHAT-01, CHAT-02
- [ ] `tests/chat/MessageBubble.test.tsx` — covers CHAT-03, CHAT-06
- [ ] `tests/chat/TypingIndicator.test.tsx` — covers CHAT-04
- [ ] `tests/chat/ConvertToTaskButton.test.tsx` — covers CHAT-05
- [ ] `src/actions/task.ts` test: `tests/chat/task-actions.test.ts` — covers the createTask server action (same pattern as existing project-actions.test.ts)

---

## Open Questions

1. **Messages table needs to be in supabase_realtime publication — is it already?**
   - What we know: The foundation migration does not include `alter publication supabase_realtime add table messages;`. It is not present in `20260407000000_foundation.sql`.
   - What's unclear: Whether it was added via the Supabase Dashboard manually.
   - Recommendation: Include a migration that adds it regardless, using `IF NOT EXISTS` equivalent (`DO $$ BEGIN ... EXCEPTION WHEN duplicate_object THEN NULL; END $$`) to make it idempotent.

2. **initialMessages load strategy — server component query or client fetch?**
   - What we know: The project-level page.tsx is a Server Component. Messages should be loaded server-side for initial render (fast, no flash).
   - What's unclear: Whether to embed the query in page.tsx or create a dedicated loader.
   - Recommendation: Fetch in `page.tsx` as a Server Component before passing `initialMessages` to `<ChatWindow>`. Follow the same pattern as `WorkspaceLayout` passing `projects` to `<Sidebar>`.

3. **messages UPDATE subscription for converted_to_task_id — Phase 3 or Phase 4?**
   - What we know: When "Make task" is clicked and a task is created, the message's `converted_to_task_id` is set. This should visually change the message bubble (e.g. badge "→ Task").
   - What's unclear: Whether to add an UPDATE subscription in Phase 3 or defer to Phase 4.
   - Recommendation: Defer to Phase 4. In Phase 3, the "Make task" button can optimistically update local state for the sender only. The other user sees the badge after their next page load or when Phase 4 adds the UPDATE subscription. Keep Phase 3 scope tight.

---

## Project Constraints (from CLAUDE.md)

No `CLAUDE.md` was found in the working directory. The following constraints are derived from established project patterns in prior phase summaries and must be treated as equivalent to CLAUDE.md directives:

1. **Server action pattern:** `getUser()` guard → DB operation → `revalidatePath` → `redirect` (outside try/catch). Follow for `createTask`.
2. **Next.js 14 params:** `params` is synchronous — no `await` on params destructuring in layouts or pages.
3. **createBrowserClient singleton:** Use `@/lib/supabase/client` (already typed with `Database`); do not create a new `createBrowserClient` call inline.
4. **createServerClient:** Use `@/lib/supabase/server` for Server Components and server actions.
5. **Vitest mock pattern:** `vi.mock('@/lib/supabase/server', ...)` at the top of test files, before imports. Mock `createClient` as a factory returning the mock client object. Follow `buildChainableMock` pattern from `project-actions.test.ts`.
6. **Soft delete:** Not applicable to messages in v1 (no delete feature). All message rows are permanent.
7. **TypeScript:** Zero `any` casts except for the mock client in tests where the full type is impractical. `as any` is acceptable only in test mocks.
8. **Tailwind dark mode:** Workspace layout uses `bg-gray-900` — all new components must be dark-mode-first with no light fallback.

---

## Sources

### Primary (HIGH confidence)
- [Supabase Realtime Postgres Changes Docs](https://supabase.com/docs/guides/realtime/postgres-changes) — channel setup, filter syntax, subscription lifecycle
- [Supabase Presence Docs](https://supabase.com/docs/guides/realtime/presence) — track/untrack pattern, sync/join/leave events
- [Supabase removeChannel reference](https://supabase.com/docs/reference/javascript/removechannel) — cleanup pattern
- Project source files: `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/types/database.types.ts`, `src/actions/project.ts`, `vitest.config.ts` — confirmed patterns directly from codebase
- `supabase/migrations/20260407000000_foundation.sql` — confirmed messages table schema and RLS policies

### Secondary (MEDIUM confidence)
- [Supabase realtime-js GitHub](https://github.com/supabase/realtime) — confirmed v2 API shape
- [Supabase React Strict Mode issue #169](https://github.com/supabase/realtime-js/issues/169) — double-subscribe pitfall confirmed
- [Next.js Server Actions docs](https://nextjs.org/docs/14/app/building-your-application/data-fetching/server-actions-and-mutations) — createTask server action pattern
- [Supabase Realtime + RLS blog post](https://supabase.com/blog/realtime-row-level-security-in-postgresql) — confirmed RLS enforcement for Realtime subscribers

### Tertiary (LOW confidence)
- Community patterns for optimistic chat message deduplication — not from official docs; derived from general React optimistic update patterns
- MSN-style color palette (violet/amber) — aesthetic recommendation, not from official source

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all packages confirmed from `package.json` with live npm versions
- Architecture (Realtime channel): HIGH — pattern confirmed against official Supabase docs
- Architecture (Presence): HIGH — pattern confirmed against official docs
- Pitfalls: HIGH for supabase_realtime publication gap (confirmed by migration file review); MEDIUM for optimistic deduplication complexity
- Test patterns: HIGH — directly derived from existing passing tests in the codebase

**Research date:** 2026-04-07
**Valid until:** 2026-05-07 (Supabase v2 API is stable; no expected breaking changes in 30 days)
