import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock @supabase/ssr
const mockGetUser = vi.fn()
const mockCreateServerClient = vi.fn()

vi.mock('@supabase/ssr', () => ({
  createServerClient: mockCreateServerClient,
}))

// Mock next/server
const mockRedirect = vi.fn()
const mockNextResponseNext = vi.fn()

vi.mock('next/server', () => {
  class MockNextResponse {
    static redirect = mockRedirect
    static next = mockNextResponseNext
    cookies = {
      set: vi.fn(),
    }
  }

  class MockNextRequest {
    nextUrl: { pathname: string; clone: () => { pathname: string } }
    cookies: { getAll: () => []; set: (name: string, value: string) => void }

    constructor(url: string) {
      const pathname = new URL(url).pathname
      this.nextUrl = {
        pathname,
        clone: () => ({ pathname }),
      }
      this.cookies = {
        getAll: () => [],
        set: vi.fn(),
      }
    }
  }

  return {
    NextResponse: MockNextResponse,
    NextRequest: MockNextRequest,
  }
})

describe('middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    // Default: return a mock "next" response
    mockNextResponseNext.mockReturnValue({
      cookies: { set: vi.fn() },
    })

    // Default: unauthenticated user
    mockGetUser.mockResolvedValue({ data: { user: null } })

    // Default: createServerClient returns mock supabase
    mockCreateServerClient.mockImplementation((_url, _key, { cookies }) => {
      // Simulate cookie handling
      const cookieStore = {
        auth: {
          getUser: mockGetUser,
        },
      }
      return cookieStore
    })
  })

  it('redirects unauthenticated request to /dashboard to /login', async () => {
    const { middleware } = await import('@/middleware')
    const { NextRequest } = await import('next/server')

    const request = new NextRequest('http://localhost:3000/dashboard')

    await middleware(request as any)

    expect(mockRedirect).toHaveBeenCalled()
  })

  it('allows unauthenticated request to /login through without redirect', async () => {
    const { middleware } = await import('@/middleware')
    const { NextRequest } = await import('next/server')

    const request = new NextRequest('http://localhost:3000/login')

    await middleware(request as any)

    expect(mockRedirect).not.toHaveBeenCalled()
  })

  it('allows unauthenticated request to /auth/callback through without redirect', async () => {
    const { middleware } = await import('@/middleware')
    const { NextRequest } = await import('next/server')

    const request = new NextRequest('http://localhost:3000/auth/callback')

    await middleware(request as any)

    expect(mockRedirect).not.toHaveBeenCalled()
  })

  it('allows authenticated request through without redirect', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'test-user-id' } } })

    const { middleware } = await import('@/middleware')
    const { NextRequest } = await import('next/server')

    const request = new NextRequest('http://localhost:3000/dashboard')

    await middleware(request as any)

    expect(mockRedirect).not.toHaveBeenCalled()
  })
})
