import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Database } from '@/types/database.types'

type Message = Database['public']['Tables']['messages']['Row']

// ---------------------------------------------------------------------------
// Mock Supabase client
// ---------------------------------------------------------------------------

// We keep references to mocked fns so tests can assert on them
const mockInsert = vi.fn().mockResolvedValue({ error: null })
const mockSubscribe = vi.fn()
const mockRemoveChannel = vi.fn()

// The channel on() callback registry — lets tests fire postgres_changes manually
let registeredCallback: ((payload: { new: Message }) => void) | null = null

// Build mockChannel with subscribe referencing itself lazily
const mockChannel: {
  on: ReturnType<typeof vi.fn>
  subscribe: ReturnType<typeof vi.fn>
  track: ReturnType<typeof vi.fn>
} = {
  on: vi.fn((_event: string, _filter: unknown, callback: (payload: { new: Message }) => void) => {
    registeredCallback = callback
    return mockChannel // chainable
  }),
  subscribe: vi.fn(() => mockChannel),
  track: vi.fn(() => mockChannel),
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
    registeredCallback = null
    // Re-wire mocks after clearAllMocks
    mockChannel.on.mockImplementation((_event: string, _filter: unknown, callback: (payload: { new: Message }) => void) => {
      registeredCallback = callback
      return mockChannel
    })
    mockChannel.subscribe.mockReturnValue(mockChannel)
    mockChannel.track.mockReturnValue(mockChannel)
    mockInsert.mockResolvedValue({ error: null })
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
})
