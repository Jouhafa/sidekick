import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { deleteTask } from '@/actions/task'

const mockRevalidatePath = vi.mocked(revalidatePath)
const mockRedirect = vi.mocked(redirect)
const mockCreateClient = vi.mocked(createClient)

function buildSupabaseMock({
  user = { id: 'user-uuid' } as { id: string } | null,
  deleteResult = { error: null as null | { message: string } },
} = {}) {
  const eqMock = vi.fn().mockResolvedValue(deleteResult)
  const deleteMock = vi.fn().mockReturnValue({ eq: eqMock })

  const fromMock = vi.fn().mockImplementation((table: string) => {
    if (table === 'tasks') return { delete: deleteMock }
    return {}
  })

  const mockClient = {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user } }),
    },
    from: fromMock,
  }

  return { mockClient, fromMock, deleteMock, eqMock }
}

beforeEach(() => {
  vi.clearAllMocks()
  mockRedirect.mockImplementation((url: string) => { throw new Error(`REDIRECT:${url}`) })
})

describe('deleteTask', () => {
  it('deletes task row with correct id', async () => {
    const { mockClient, fromMock, deleteMock, eqMock } = buildSupabaseMock()
    mockCreateClient.mockReturnValue(mockClient as any)

    await deleteTask('task-123', 'ws-1', 'proj-1')

    expect(fromMock).toHaveBeenCalledWith('tasks')
    expect(deleteMock).toHaveBeenCalled()
    expect(eqMock).toHaveBeenCalledWith('id', 'task-123')
  })

  it('redirects to /login when unauthenticated', async () => {
    const { mockClient } = buildSupabaseMock({ user: null })
    mockCreateClient.mockReturnValue(mockClient as any)

    await expect(deleteTask('task-123', 'ws-1', 'proj-1')).rejects.toThrow('REDIRECT:/login')
    expect(mockRedirect).toHaveBeenCalledWith('/login')
  })

  it('calls revalidatePath with correct path', async () => {
    const { mockClient } = buildSupabaseMock()
    mockCreateClient.mockReturnValue(mockClient as any)

    await deleteTask('task-123', 'ws-1', 'proj-1')

    expect(mockRevalidatePath).toHaveBeenCalledWith('/ws-1/proj-1')
  })
})
