import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Database } from '@/types/database.types'

type Message = Database['public']['Tables']['messages']['Row']

// ---------------------------------------------------------------------------
// Mock Supabase client
// ---------------------------------------------------------------------------

// We keep references to mocked fns so tests can assert on them
// insert() now chains .select().single() — echo inserted data back as the "real" row
const mockSingle = vi.fn()
const mockSelectAfterInsert = vi.fn(() => ({ single: mockSingle }))
const mockInsert = vi.fn((insertData: Record<string, unknown>) => {
  mockSingle.mockResolvedValue({
    data: { id: 'real-msg-id', converted_to_task_id: null, created_at: new Date().toISOString(), ...insertData },
    error: null,
  })
  return { select: mockSelectAfterInsert }
})
const mockSubscribe = vi.fn()
const mockRemoveChannel = vi.fn()

// The channel on() callback registry — lets tests fire postgres_changes manually
let registeredCallback: ((payload: { new: Message }) => void) | null = null

// Presence sync callback registry — lets tests fire presence sync manually
let presenceSyncCallback: (() => void) | null = null

// Mock presence state — tests can populate this to simulate presence
let mockPresenceState: Record<string, Array<{ typing: boolean; userId: string }>> = {}

// Build mockChannel with subscribe referencing itself lazily
const mockChannel: {
  on: ReturnType<typeof vi.fn>
  subscribe: ReturnType<typeof vi.fn>
  track: ReturnType<typeof vi.fn>
  untrack: ReturnType<typeof vi.fn>
  presenceState: ReturnType<typeof vi.fn>
} = {
  on: vi.fn((_event: string, _filter: unknown, callback: (payload: { new: Message }) => void) => {
    // For postgres_changes events (string = 'postgres_changes'), capture callback
    // For presence events (string = 'presence'), capture as presenceSyncCallback
    if (_event === 'presence') {
      presenceSyncCallback = callback as unknown as () => void
    } else {
      registeredCallback = callback
    }
    return mockChannel // chainable
  }),
  subscribe: vi.fn(() => mockChannel),
  track: vi.fn(() => mockChannel),
  untrack: vi.fn(() => mockChannel),
  presenceState: vi.fn(() => mockPresenceState),
}

const mockSupabase = {
  channel: vi.fn(() => mockChannel),
  removeChannel: mockRemoveChannel,
  from: vi.fn((table: string) => {
    if (table === 'messages') {
      return {
        insert: mockInsert,
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
      }
    }
    return {}
  }),
}

vi.mock('@/lib/supabase/client', () => ({
  createClient: vi.fn(() => mockSupabase),
}))

// ---------------------------------------------------------------------------
// Import component AFTER mock registration
// ---------------------------------------------------------------------------
import { ChatWindow } from '@/components/chat/ChatWindow'

// ---------------------------------------------------------------------------
// Test data
// ---------------------------------------------------------------------------
const workspaceId = 'ws-1'
const projectId = 'proj-1'
const currentUserId = 'user-1'

const makeMessage = (overrides: Partial<Message> = {}): Message => ({
  id: 'msg-default',
  project_id: projectId,
  workspace_id: workspaceId,
  sender_id: 'user-2',
  content: 'Default message',
  converted_to_task_id: null,
  created_at: new Date().toISOString(),
  ...overrides,
})

const profileMap: Record<string, { displayName: string }> = {
  'user-1': { displayName: 'Alice' },
  'user-2': { displayName: 'Bob' },
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe('ChatWindow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useRealTimers()
    registeredCallback = null
    presenceSyncCallback = null
    mockPresenceState = {}
    // Re-wire mocks after clearAllMocks
    mockChannel.on.mockImplementation((_event: string, _filter: unknown, callback: (payload: { new: Message }) => void) => {
      if (_event === 'presence') {
        presenceSyncCallback = callback as unknown as () => void
      } else {
        registeredCallback = callback
      }
      return mockChannel
    })
    mockChannel.subscribe.mockReturnValue(mockChannel)
    mockChannel.track.mockReturnValue(mockChannel)
    mockChannel.untrack.mockReturnValue(mockChannel)
    mockChannel.presenceState.mockImplementation(() => mockPresenceState)
    mockSelectAfterInsert.mockReturnValue({ single: mockSingle })
    mockInsert.mockImplementation((insertData: Record<string, unknown>) => {
      mockSingle.mockResolvedValue({
        data: { id: 'real-msg-id', converted_to_task_id: null, created_at: new Date().toISOString(), ...insertData },
        error: null,
      })
      return { select: mockSelectAfterInsert }
    })
  })

  it('renders all initialMessages on mount', () => {
    const messages: Message[] = [
      makeMessage({ id: 'msg-1', content: 'First message', sender_id: 'user-2' }),
      makeMessage({ id: 'msg-2', content: 'Second message', sender_id: 'user-1' }),
    ]

    render(
      <ChatWindow
        projectId={projectId}
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        initialMessages={messages}
        profileMap={profileMap}
      />
    )

    expect(screen.getByText('First message')).toBeTruthy()
    expect(screen.getByText('Second message')).toBeTruthy()
  })

  it('submitting the input form calls supabase.from(messages).insert() with correct payload', async () => {
    render(
      <ChatWindow
        projectId={projectId}
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        initialMessages={[]}
        profileMap={profileMap}
      />
    )

    const input = screen.getByPlaceholderText(/message/i)
    fireEvent.change(input, { target: { value: 'Hello there' } })

    const form = input.closest('form')!
    await act(async () => {
      fireEvent.submit(form)
    })

    expect(mockSupabase.from).toHaveBeenCalledWith('messages')
    expect(mockInsert).toHaveBeenCalledWith({
      project_id: projectId,
      workspace_id: workspaceId,
      sender_id: currentUserId,
      content: 'Hello there',
    })
  })

  it('optimistic message appears in list immediately after submit before Realtime echo', async () => {
    render(
      <ChatWindow
        projectId={projectId}
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        initialMessages={[]}
        profileMap={profileMap}
      />
    )

    const input = screen.getByPlaceholderText(/message/i)
    fireEvent.change(input, { target: { value: 'Optimistic content' } })

    await act(async () => {
      fireEvent.submit(input.closest('form')!)
    })

    // Optimistic message should appear immediately
    expect(screen.getByText('Optimistic content')).toBeTruthy()
  })

  it('duplicate message from Realtime echo does not add a second bubble', async () => {
    const existingMsg = makeMessage({ id: 'echo-id', content: 'Echoed message', sender_id: 'user-2' })

    render(
      <ChatWindow
        projectId={projectId}
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        initialMessages={[existingMsg]}
        profileMap={profileMap}
      />
    )

    // Fire the postgres_changes callback with a message that has the same id
    await act(async () => {
      if (registeredCallback) {
        registeredCallback({ new: existingMsg })
      }
    })

    // Should still only show one instance of the message
    const elements = screen.getAllByText('Echoed message')
    expect(elements).toHaveLength(1)
  })

  it('resetting projectId clears messages from previous project', () => {
    const initialMessages = [
      makeMessage({ id: 'old-msg', content: 'Old project message', project_id: 'proj-old' }),
    ]

    const { rerender } = render(
      <ChatWindow
        projectId="proj-old"
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        initialMessages={initialMessages}
        profileMap={profileMap}
      />
    )

    expect(screen.getByText('Old project message')).toBeTruthy()

    // Switch to new project with empty initialMessages
    rerender(
      <ChatWindow
        projectId="proj-new"
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        initialMessages={[]}
        profileMap={profileMap}
      />
    )

    // Old project message should be gone
    expect(screen.queryByText('Old project message')).toBeNull()
  })

  // ---------------------------------------------------------------------------
  // Presence / Typing tests
  // ---------------------------------------------------------------------------

  it('calls channel.track with { typing: true } when the input value changes', () => {
    render(
      <ChatWindow
        projectId={projectId}
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        initialMessages={[]}
        profileMap={profileMap}
      />
    )

    const input = screen.getByPlaceholderText(/message/i)
    fireEvent.change(input, { target: { value: 'hello' } })

    expect(mockChannel.track).toHaveBeenCalledWith({ typing: true, userId: currentUserId })
  })

  it('calls channel.track with { typing: false } after the 2000ms debounce timeout fires', () => {
    vi.useFakeTimers()

    render(
      <ChatWindow
        projectId={projectId}
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        initialMessages={[]}
        profileMap={profileMap}
      />
    )

    const input = screen.getByPlaceholderText(/message/i)
    fireEvent.change(input, { target: { value: 'typing...' } })

    // Before timeout fires, only typing:true should have been called
    expect(mockChannel.track).toHaveBeenCalledWith({ typing: true, userId: currentUserId })
    expect(mockChannel.track).not.toHaveBeenCalledWith({ typing: false, userId: currentUserId })

    // Advance timers by 2000ms
    act(() => {
      vi.advanceTimersByTime(2000)
    })

    expect(mockChannel.track).toHaveBeenCalledWith({ typing: false, userId: currentUserId })

    vi.useRealTimers()
  })

  it('TypingIndicator receives otherTyping=true when presence state contains another user with typing:true', async () => {
    render(
      <ChatWindow
        projectId={projectId}
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        initialMessages={[]}
        profileMap={profileMap}
      />
    )

    // Set presence state for other user typing
    mockPresenceState = {
      'some-key': [{ typing: true, userId: 'user-2' }],
    }

    // Fire the presence sync callback
    await act(async () => {
      if (presenceSyncCallback) {
        presenceSyncCallback()
      }
    })

    // TypingIndicator should be visible with Bob's name
    expect(screen.getByText(/Bob is typing/i)).toBeTruthy()
  })

  it('TypingIndicator receives otherTyping=false when the other user typing field is false', async () => {
    render(
      <ChatWindow
        projectId={projectId}
        workspaceId={workspaceId}
        currentUserId={currentUserId}
        initialMessages={[]}
        profileMap={profileMap}
      />
    )

    // Set presence state for other user NOT typing
    mockPresenceState = {
      'some-key': [{ typing: false, userId: 'user-2' }],
    }

    // Fire the presence sync callback
    await act(async () => {
      if (presenceSyncCallback) {
        presenceSyncCallback()
      }
    })

    // TypingIndicator should NOT be visible
    expect(screen.queryByText(/Bob is typing/i)).toBeNull()
  })
})
