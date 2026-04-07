import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createProject, updateProject, deleteProject } from '@/actions/project'

const mockRevalidatePath = vi.mocked(revalidatePath)
const mockRedirect = vi.mocked(redirect)
const mockCreateClient = vi.mocked(createClient)

function buildChainableMock(overrides: {
  getUserResult?: { data: { user: { id: string } | null } }
  insertResult?: { data: { id: string } | null; error: null | { message: string } }
  updateResult?: { error: null | { message: string } }
} = {}) {
  const getUserResult = overrides.getUserResult ?? { data: { user: { id: 'user-uuid' } } }
  const insertResult = overrides.insertResult ?? { data: { id: 'proj-uuid' }, error: null }
  const updateResult = overrides.updateResult ?? { error: null }

  const singleMock = vi.fn().mockResolvedValue(insertResult)
  const selectAfterInsertMock = vi.fn().mockReturnValue({ single: singleMock })
  const insertMock = vi.fn().mockReturnValue({ select: selectAfterInsertMock })

  const eqMock = vi.fn().mockResolvedValue(updateResult)
  const updateMock = vi.fn().mockReturnValue({ eq: eqMock })

  const fromMock = vi.fn().mockReturnValue({
    insert: insertMock,
    update: updateMock,
  })

  const mockClient = {
    auth: {
      getUser: vi.fn().mockResolvedValue(getUserResult),
    },
    from: fromMock,
  }

  return { mockClient, insertMock, updateMock, eqMock, singleMock, fromMock }
}

beforeEach(() => {
  vi.clearAllMocks()
  // Default: redirect throws so execution stops — matches Next.js internal behavior
  mockRedirect.mockImplementation((url: string) => { throw new Error(`REDIRECT:${url}`) })
})

describe('createProject', () => {
  it('authenticated: inserts project with correct fields, revalidates, redirects', async () => {
    const { mockClient, fromMock, insertMock } = buildChainableMock()
    mockCreateClient.mockReturnValue(mockClient as any)

    const formData = new FormData()
    formData.append('name', 'New Feature')

    // redirect throws internally — action will reject
    await expect(createProject('ws-uuid', formData)).rejects.toThrow('REDIRECT:/ws-uuid/proj-uuid')

    expect(fromMock).toHaveBeenCalledWith('projects')
    expect(insertMock).toHaveBeenCalledWith({
      workspace_id: 'ws-uuid',
      name: 'New Feature',
      created_by: 'user-uuid',
    })
    expect(mockRevalidatePath).toHaveBeenCalledWith('/ws-uuid', 'layout')
    expect(mockRedirect).toHaveBeenCalledWith('/ws-uuid/proj-uuid')
  })

  it('unauthenticated: calls redirect to /login', async () => {
    const { mockClient } = buildChainableMock({
      getUserResult: { data: { user: null } },
    })
    mockCreateClient.mockReturnValue(mockClient as any)

    const formData = new FormData()
    formData.append('name', 'New Feature')

    await expect(createProject('ws-uuid', formData)).rejects.toThrow('REDIRECT:/login')
    expect(mockRedirect).toHaveBeenCalledWith('/login')
  })
})

describe('updateProject', () => {
  it('authenticated: updates project name, calls revalidatePath', async () => {
    const { mockClient, fromMock, updateMock, eqMock } = buildChainableMock()
    mockCreateClient.mockReturnValue(mockClient as any)

    // updateProject does not redirect on success — no throw expected
    mockRedirect.mockImplementation(() => { throw new Error('unexpected redirect') })

    await updateProject('proj-uuid', 'ws-uuid', { name: 'Renamed' })

    expect(fromMock).toHaveBeenCalledWith('projects')
    expect(updateMock).toHaveBeenCalledWith({ name: 'Renamed' })
    expect(eqMock).toHaveBeenCalledWith('id', 'proj-uuid')
    expect(mockRevalidatePath).toHaveBeenCalledWith('/ws-uuid', 'layout')
    expect(mockRedirect).not.toHaveBeenCalled()
  })
})

describe('deleteProject', () => {
  it('authenticated: soft deletes (sets archived_at), revalidates, redirects', async () => {
    const { mockClient, fromMock, updateMock, eqMock } = buildChainableMock()
    mockCreateClient.mockReturnValue(mockClient as any)

    await expect(deleteProject('proj-uuid', 'ws-uuid')).rejects.toThrow('REDIRECT:/ws-uuid')

    expect(fromMock).toHaveBeenCalledWith('projects')
    // Soft delete — update sets archived_at, does NOT hard-delete the row
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ archived_at: expect.any(String) })
    )
    expect(eqMock).toHaveBeenCalledWith('id', 'proj-uuid')
    expect(mockRevalidatePath).toHaveBeenCalledWith('/ws-uuid', 'layout')
    expect(mockRedirect).toHaveBeenCalledWith('/ws-uuid')
  })
})
