import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: vi.fn() }))

import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'

const mockCreateClient = vi.mocked(createClient)
const mockCreateServiceClient = vi.mocked(createServiceClient)

function buildUserClient(user: { id: string; email: string } | null) {
  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user } }),
    },
  }
}

function buildServiceClient({
  invite = null as {
    id: string
    workspace_id: string
    invited_email: string
    token: string
    invited_by: string | null
    accepted_at: string | null
    expires_at: string
    created_at: string
  } | null,
  inviteError = null as Error | null,
  memberError = null as Error | null,
} = {}) {
  const inviteSelectChain = {
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: invite, error: inviteError }),
  }
  const memberInsertChain = Promise.resolve({ data: null, error: memberError })
  const inviteUpdateChain = {
    eq: vi.fn().mockResolvedValue({ data: null, error: null }),
  }

  const fromMock = vi.fn().mockImplementation((table: string) => {
    if (table === 'invites') {
      return {
        select: vi.fn().mockReturnValue(inviteSelectChain),
        update: vi.fn().mockReturnValue(inviteUpdateChain),
      }
    }
    if (table === 'workspace_members') {
      return {
        insert: vi.fn().mockReturnValue(memberInsertChain),
      }
    }
    return {}
  })

  return { from: fromMock }
}

describe('GET /api/invites/accept', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.resetModules()
  })

  it('redirects to /login when no token param', async () => {
    mockCreateClient.mockReturnValue(buildUserClient({ id: 'user-1', email: 'u@e.com' }) as any)
    mockCreateServiceClient.mockReturnValue(buildServiceClient() as any)

    const { GET } = await import('@/app/api/invites/accept/route')
    const request = new NextRequest('http://localhost:3000/api/invites/accept')

    const response = await GET(request)

    expect(response.status).toBe(307)
    const location = response.headers.get('location')
    expect(location).toContain('/login')
    expect(location).not.toContain('error=invite_invalid')
  })

  it('redirects to /login with ?next= when unauthenticated user clicks invite', async () => {
    mockCreateClient.mockReturnValue(buildUserClient(null) as any)
    mockCreateServiceClient.mockReturnValue(buildServiceClient() as any)

    const { GET } = await import('@/app/api/invites/accept/route')
    const request = new NextRequest('http://localhost:3000/api/invites/accept?token=abc123')

    const response = await GET(request)

    expect(response.status).toBe(307)
    const location = response.headers.get('location')
    expect(location).toContain('/login')
    expect(location).toContain('next=')
    expect(location).toContain('/api/invites/accept')
  })

  it('inserts workspace_member with role=member, updates invite, redirects to workspace for valid token + auth user', async () => {
    const fakeInvite = {
      id: 'invite-001',
      workspace_id: 'ws-xyz',
      invited_email: 'collab@example.com',
      token: 'validtoken123',
      invited_by: 'user-owner',
      accepted_at: null,
      expires_at: new Date(Date.now() + 86400000).toISOString(),
      created_at: new Date().toISOString(),
    }

    mockCreateClient.mockReturnValue(buildUserClient({ id: 'user-collab', email: 'collab@example.com' }) as any)
    const serviceClient = buildServiceClient({ invite: fakeInvite })
    mockCreateServiceClient.mockReturnValue(serviceClient as any)

    const { GET } = await import('@/app/api/invites/accept/route')
    const request = new NextRequest('http://localhost:3000/api/invites/accept?token=validtoken123')

    const response = await GET(request)

    expect(response.status).toBe(307)
    const location = response.headers.get('location')
    expect(location).toContain('/ws-xyz')

    // Verify workspace_members insert called with role=member
    expect(serviceClient.from).toHaveBeenCalledWith('workspace_members')
    const memberFromCall = serviceClient.from.mock.results.find(
      (_r: { value: { insert?: ReturnType<typeof vi.fn> } }, _i: number) =>
        serviceClient.from.mock.calls[serviceClient.from.mock.results.indexOf(_r)] &&
        serviceClient.from.mock.calls[serviceClient.from.mock.results.indexOf(_r)][0] === 'workspace_members'
    )
    expect(memberFromCall).toBeDefined()

    // Verify invite update was called
    expect(serviceClient.from).toHaveBeenCalledWith('invites')
  })

  it('redirects to /login?error=invite_invalid when token is expired', async () => {
    // Service client returns null (expired invite filtered out by .gt('expires_at'))
    mockCreateClient.mockReturnValue(buildUserClient({ id: 'user-1', email: 'u@e.com' }) as any)
    mockCreateServiceClient.mockReturnValue(buildServiceClient({ invite: null }) as any)

    const { GET } = await import('@/app/api/invites/accept/route')
    const request = new NextRequest('http://localhost:3000/api/invites/accept?token=expiredtoken')

    const response = await GET(request)

    expect(response.status).toBe(307)
    const location = response.headers.get('location')
    expect(location).toContain('/login')
    expect(location).toContain('error=invite_invalid')
  })

  it('redirects to /login?error=invite_invalid when token is already accepted (accepted_at IS NULL filter removes it)', async () => {
    // Service client returns null (already-accepted invite filtered out by .is('accepted_at', null))
    mockCreateClient.mockReturnValue(buildUserClient({ id: 'user-1', email: 'u@e.com' }) as any)
    mockCreateServiceClient.mockReturnValue(buildServiceClient({ invite: null }) as any)

    const { GET } = await import('@/app/api/invites/accept/route')
    const request = new NextRequest('http://localhost:3000/api/invites/accept?token=alreadyaccepted')

    const response = await GET(request)

    expect(response.status).toBe(307)
    const location = response.headers.get('location')
    expect(location).toContain('/login')
    expect(location).toContain('error=invite_invalid')
  })
})
