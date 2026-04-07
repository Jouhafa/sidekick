import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createTask } from '@/actions/task'

const mockRevalidatePath = vi.mocked(revalidatePath)
const mockRedirect = vi.mocked(redirect)
const mockCreateClient = vi.mocked(createClient)

// ---------------------------------------------------------------------------
// Helper to build a chainable Supabase mock for this test
// ---------------------------------------------------------------------------
function buildSupabaseMock({
  user = { id: 'user-uuid' } as { id: string } | null,
  taskInsertResult = { data: { id: 'task-uuid' }, error: null as null | { message: string } },
  messageUpdateResult = { error: null as null | { message: string } },
} = {}) {
  const singleMock = vi.fn().mockResolvedValue(taskInsertResult)
  const selectAfterInsertMock = vi.fn().mockReturnValue({ single: singleMock })
  const insertMock = vi.fn().mockReturnValue({ select: selectAfterInsertMock })

  const eqMock = vi.fn().mockResolvedValue(messageUpdateResult)
  const updateMock = vi.fn().mockReturnValue({ eq: eqMock })

  const fromMock = vi.fn().mockImplementation((table: string) => {
    if (table === 'tasks') return { insert: insertMock }
    if (table === 'messages') return { update: updateMock }
    return {}
  })

  const mockClient = {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user } }),
    },
    from: fromMock,
  }

  return { mockClient, fromMock, insertMock, updateMock, eqMock, singleMock }
}

beforeEach(() => {
  vi.clearAllMocks()
  mockRedirect.mockImplementation((url: string) => { throw new Error(`REDIRECT:${url}`) })
})

describe('createTask', () => {
  it('throws if title is empty', async () => {
    const { mockClient } = buildSupabaseMock()
    mockCreateClient.mockReturnValue(mockClient as any)

    const formData = new FormData()
    formData.append('title', '')

    await expect(createTask('proj-1', 'ws-1', formData)).rejects.toThrow('Title is required')
  })

  it('throws if title is whitespace only', async () => {
    const { mockClient } = buildSupabaseMock()
    mockCreateClient.mockReturnValue(mockClient as any)

    const formData = new FormData()
    formData.append('title', '   ')

    await expect(createTask('proj-1', 'ws-1', formData)).rejects.toThrow('Title is required')
  })

  it('inserts task with correct project_id, workspace_id, title, created_by', async () => {
    const { mockClient, fromMock, insertMock } = buildSupabaseMock()
    mockCreateClient.mockReturnValue(mockClient as any)

    const formData = new FormData()
    formData.append('title', 'Fix login bug')

    await createTask('proj-1', 'ws-1', formData)

    expect(fromMock).toHaveBeenCalledWith('tasks')
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        project_id: 'proj-1',
        workspace_id: 'ws-1',
        title: 'Fix login bug',
        created_by: 'user-uuid',
      })
    )
  })

  it('updates messages with converted_to_task_id when sourceMessageId is provided', async () => {
    const { mockClient, fromMock, updateMock, eqMock } = buildSupabaseMock()
    mockCreateClient.mockReturnValue(mockClient as any)

    const formData = new FormData()
    formData.append('title', 'Fix login bug')
    formData.append('sourceMessageId', 'msg-123')

    await createTask('proj-1', 'ws-1', formData)

    expect(fromMock).toHaveBeenCalledWith('messages')
    expect(updateMock).toHaveBeenCalledWith({ converted_to_task_id: 'task-uuid' })
    expect(eqMock).toHaveBeenCalledWith('id', 'msg-123')
  })

  it('does NOT update messages when sourceMessageId is null', async () => {
    const { mockClient, fromMock } = buildSupabaseMock()
    mockCreateClient.mockReturnValue(mockClient as any)

    const formData = new FormData()
    formData.append('title', 'Fix login bug')
    // no sourceMessageId appended

    await createTask('proj-1', 'ws-1', formData)

    // messages table should never be queried
    expect(fromMock).not.toHaveBeenCalledWith('messages')
  })

  it('redirects to /login when user is unauthenticated', async () => {
    const { mockClient } = buildSupabaseMock({ user: null })
    mockCreateClient.mockReturnValue(mockClient as any)

    const formData = new FormData()
    formData.append('title', 'Fix login bug')

    await expect(createTask('proj-1', 'ws-1', formData)).rejects.toThrow('REDIRECT:/login')
    expect(mockRedirect).toHaveBeenCalledWith('/login')
  })
})
