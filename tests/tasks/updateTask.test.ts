import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { updateTask } from '@/actions/task'

const mockRevalidatePath = vi.mocked(revalidatePath)
const mockRedirect = vi.mocked(redirect)
const mockCreateClient = vi.mocked(createClient)

function buildSupabaseMock({
  user = { id: 'user-uuid' } as { id: string } | null,
  updateResult = { error: null as null | { message: string } },
} = {}) {
  const eqMock = vi.fn().mockResolvedValue(updateResult)
  const updateMock = vi.fn().mockReturnValue({ eq: eqMock })

  const fromMock = vi.fn().mockImplementation((table: string) => {
    if (table === 'tasks') return { update: updateMock }
    return {}
  })

  const mockClient = {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user } }),
    },
    from: fromMock,
  }

  return { mockClient, fromMock, updateMock, eqMock }
}

beforeEach(() => {
  vi.clearAllMocks()
  mockRedirect.mockImplementation((url: string) => { throw new Error(`REDIRECT:${url}`) })
})

describe('updateTask', () => {
  it('updates task row with correct id and fields', async () => {
    const { mockClient, fromMock, updateMock, eqMock } = buildSupabaseMock()
    mockCreateClient.mockReturnValue(mockClient as any)

    const formData = new FormData()
    formData.append('status', 'shipping')
    formData.append('title', 'Updated title')

    await updateTask('task-123', 'ws-1', 'proj-1', formData)

    expect(fromMock).toHaveBeenCalledWith('tasks')
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'shipping', title: 'Updated title' })
    )
    expect(eqMock).toHaveBeenCalledWith('id', 'task-123')
  })

  it('rejects unknown status value', async () => {
    const { mockClient } = buildSupabaseMock()
    mockCreateClient.mockReturnValue(mockClient as any)

    const formData = new FormData()
    formData.append('status', 'invalid-status')

    await expect(updateTask('task-123', 'ws-1', 'proj-1', formData)).rejects.toThrow()
  })

  it('redirects to /login when unauthenticated', async () => {
    const { mockClient } = buildSupabaseMock({ user: null })
    mockCreateClient.mockReturnValue(mockClient as any)

    const formData = new FormData()
    formData.append('status', 'shipping')

    await expect(updateTask('task-123', 'ws-1', 'proj-1', formData)).rejects.toThrow('REDIRECT:/login')
    expect(mockRedirect).toHaveBeenCalledWith('/login')
  })

  it('calls revalidatePath with correct path', async () => {
    const { mockClient } = buildSupabaseMock()
    mockCreateClient.mockReturnValue(mockClient as any)

    const formData = new FormData()
    formData.append('status', 'shipped')

    await updateTask('task-123', 'ws-1', 'proj-1', formData)

    expect(mockRevalidatePath).toHaveBeenCalledWith('/ws-1/proj-1')
  })
})
