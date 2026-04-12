import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: vi.fn() }))

import { createClient } from '@/lib/supabase/server'

const mockCreateClient = vi.mocked(createClient)

function buildUserClient(
  user: { id: string; email: string } | null,
  rpcResult: { data: string | null; error: { message: string } | null } = { data: null, error: null }
) {
  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user } }),
    },
    rpc: vi.fn().mockResolvedValue(rpcResult),
  }
}

describe('GET /api/invites/accept', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.resetModules()
  })

  it('redirects to /login when no token param', async () => {
    mockCreateClient.mockReturnValue(buildUserClient({ id: 'user-1', email: 'u@e.com' }) as any)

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

    const { GET } = await import('@/app/api/invites/accept/route')
    const request = new NextRequest('http://localhost:3000/api/invites/accept?token=abc123')

    const response = await GET(request)

    expect(response.status).toBe(307)
    const location = response.headers.get('location')
    expect(location).toContain('/login')
    expect(location).toContain('next=')
    const decodedLocation = decodeURIComponent(location ?? '')
    expect(decodedLocation).toContain('/api/invites/accept')
  })

  it('calls rpc accept_workspace_invite and redirects to workspace on success', async () => {
    const client = buildUserClient(
      { id: 'user-collab', email: 'collab@example.com' },
      { data: 'ws-xyz', error: null }
    )
    mockCreateClient.mockReturnValue(client as any)

    const { GET } = await import('@/app/api/invites/accept/route')
    const request = new NextRequest('http://localhost:3000/api/invites/accept?token=validtoken123')

    const response = await GET(request)

    expect(response.status).toBe(307)
    const location = response.headers.get('location')
    expect(location).toContain('/ws-xyz')
    expect(client.rpc).toHaveBeenCalledWith('accept_workspace_invite', { invite_token: 'validtoken123' })
  })

  it('redirects to /login?error=invite_invalid when rpc returns error (expired or already accepted)', async () => {
    const client = buildUserClient(
      { id: 'user-1', email: 'u@e.com' },
      { data: null, error: { message: 'invite expired or not found' } }
    )
    mockCreateClient.mockReturnValue(client as any)

    const { GET } = await import('@/app/api/invites/accept/route')
    const request = new NextRequest('http://localhost:3000/api/invites/accept?token=expiredtoken')

    const response = await GET(request)

    expect(response.status).toBe(307)
    const location = response.headers.get('location')
    expect(location).toContain('/login')
    expect(location).toContain('error=invite_invalid')
  })

  it('redirects to /login?error=invite_invalid when rpc returns null workspaceId', async () => {
    const client = buildUserClient(
      { id: 'user-1', email: 'u@e.com' },
      { data: null, error: null }
    )
    mockCreateClient.mockReturnValue(client as any)

    const { GET } = await import('@/app/api/invites/accept/route')
    const request = new NextRequest('http://localhost:3000/api/invites/accept?token=alreadyaccepted')

    const response = await GET(request)

    expect(response.status).toBe(307)
    const location = response.headers.get('location')
    expect(location).toContain('/login')
    expect(location).toContain('error=invite_invalid')
  })
})
