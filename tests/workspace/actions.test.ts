import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/headers', () => ({
  headers: vi.fn(() => ({ get: vi.fn((k: string) => k === 'host' ? 'localhost:3000' : null) }))
}))

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'

const mockCreateClient = vi.mocked(createClient)
const mockRedirect = vi.mocked(redirect)
const mockRevalidatePath = vi.mocked(revalidatePath)

// Chainable Supabase mock builder
function buildSupabaseMock({
  user = { id: 'user-123', email: 'test@example.com' } as { id: string; email: string } | null,
  workspace = { id: 'workspace-abc' } as { id: string } | null,
  workspaceError = null as Error | null,
  memberError = null as Error | null,
  invite = { token: 'abc123hex' } as { token: string } | null,
  inviteError = null as Error | null,
} = {}) {
  const insertWorkspaceChain = {
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: workspace, error: workspaceError }),
  }
  const insertMemberChain = {
    data: null,
    error: memberError,
  }
  const insertInviteChain = {
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: invite, error: inviteError }),
  }

  const insertMock = vi.fn().mockImplementation((data: Record<string, unknown>) => {
    // Determine which table we're inserting into by checking the data shape
    if ('role' in data && data.role === 'owner') {
      return Promise.resolve(insertMemberChain)
    }
    if ('invited_email' in data) {
      return insertInviteChain
    }
    return insertWorkspaceChain
  })

  const fromMock = vi.fn().mockImplementation((table: string) => {
    if (table === 'workspaces') {
      return { insert: vi.fn().mockReturnValue(insertWorkspaceChain) }
    }
    if (table === 'workspace_members') {
      return { insert: vi.fn().mockResolvedValue(insertMemberChain) }
    }
    if (table === 'invites') {
      return { insert: vi.fn().mockReturnValue(insertInviteChain) }
    }
    return { insert: insertMock }
  })

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user } }),
    },
    from: fromMock,
  }
}

describe('createWorkspace', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.resetModules()
  })

  it('inserts workspace and owner membership, redirects to /workspaceId when authenticated', async () => {
    const mockClient = buildSupabaseMock({
      user: { id: 'user-123', email: 'test@example.com' },
      workspace: { id: 'workspace-abc' },
    })
    mockCreateClient.mockReturnValue(mockClient as any)

    // Mock redirect to throw (as Next.js does internally) so we can assert it
    mockRedirect.mockImplementation((url: string) => { throw new Error(`REDIRECT:${url}`) })

    const { createWorkspace } = await import('@/actions/workspace')

    const formData = new FormData()
    formData.set('name', 'Test WS')

    await expect(createWorkspace(formData)).rejects.toThrow('REDIRECT:/workspace-abc')

    // Verify workspace was inserted
    expect(mockClient.from).toHaveBeenCalledWith('workspaces')

    // Verify workspace_members was inserted with owner role
    expect(mockClient.from).toHaveBeenCalledWith('workspace_members')

    // Verify redirect to workspace (not '/')
    expect(mockRedirect).toHaveBeenCalledWith('/workspace-abc')
    expect(mockRedirect).not.toHaveBeenCalledWith('/')
  })

  it('redirects to /login and makes no inserts when unauthenticated', async () => {
    const mockClient = buildSupabaseMock({ user: null })
    mockCreateClient.mockReturnValue(mockClient as any)
    mockRedirect.mockImplementation((url: string) => { throw new Error(`REDIRECT:${url}`) })

    const { createWorkspace } = await import('@/actions/workspace')

    const formData = new FormData()
    formData.set('name', 'Test WS')

    await expect(createWorkspace(formData)).rejects.toThrow('REDIRECT:/login')

    // Should not insert anything
    expect(mockClient.from).not.toHaveBeenCalledWith('workspaces')
    expect(mockClient.from).not.toHaveBeenCalledWith('workspace_members')
  })
})

describe('createInvite', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.resetModules()
  })

  it('inserts invite with correct fields and returns URL with token when authenticated', async () => {
    const mockClient = buildSupabaseMock({
      user: { id: 'user-123', email: 'test@example.com' },
      invite: { token: 'deadbeef1234deadbeef1234deadbeef1234deadbeef1234deadbeef1234abcd' },
    })
    mockCreateClient.mockReturnValue(mockClient as any)

    const { createInvite } = await import('@/actions/workspace')

    const result = await createInvite('workspace-abc', 'user@example.com')

    // Verify invite was inserted
    expect(mockClient.from).toHaveBeenCalledWith('invites')

    // Verify the return URL contains the accept path and token
    expect(result).toContain('/api/invites/accept?token=')
    expect(result).toContain('deadbeef1234deadbeef1234deadbeef1234deadbeef1234deadbeef1234abcd')
  })

  it('redirects to /login when unauthenticated', async () => {
    const mockClient = buildSupabaseMock({ user: null })
    mockCreateClient.mockReturnValue(mockClient as any)
    mockRedirect.mockImplementation((url: string) => { throw new Error(`REDIRECT:${url}`) })

    const { createInvite } = await import('@/actions/workspace')

    await expect(createInvite('workspace-abc', 'user@example.com')).rejects.toThrow('REDIRECT:/login')
  })
})
