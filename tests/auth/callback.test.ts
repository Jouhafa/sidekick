import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

// Mock @supabase/ssr — callback route now creates its own client directly
const mockExchangeCodeForSession = vi.fn()

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(() => ({
    auth: {
      exchangeCodeForSession: mockExchangeCodeForSession,
    },
  })),
}))

// Mock next/server NextResponse — redirect returns an object with a cookies map
vi.mock('next/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/server')>()
  return {
    ...actual,
    NextResponse: {
      redirect: vi.fn((url: string) => ({
        type: 'redirect',
        url,
        cookies: { set: vi.fn() },
      })),
    },
  }
})

describe('auth callback route', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.resetModules()
  })

  it('exchanges valid code and redirects to /', async () => {
    mockExchangeCodeForSession.mockResolvedValue({ error: null })

    const { GET } = await import('@/app/(auth)/auth/callback/route')
    const { NextResponse } = await import('next/server')

    const request = new NextRequest('http://localhost:3000/auth/callback?code=valid-code')
    await GET(request)

    expect(mockExchangeCodeForSession).toHaveBeenCalledWith('valid-code')
    expect(NextResponse.redirect).toHaveBeenCalledWith('http://localhost:3000/')
  })

  it('exchanges valid code with ?next= and redirects to that path', async () => {
    mockExchangeCodeForSession.mockResolvedValue({ error: null })

    const { GET } = await import('@/app/(auth)/auth/callback/route')
    const { NextResponse } = await import('next/server')

    const request = new NextRequest('http://localhost:3000/auth/callback?code=valid-code&next=/dashboard')
    await GET(request)

    expect(mockExchangeCodeForSession).toHaveBeenCalledWith('valid-code')
    expect(NextResponse.redirect).toHaveBeenCalledWith('http://localhost:3000/dashboard')
  })

  it('redirects to /login?error=auth_callback_failed when no code param', async () => {
    const { GET } = await import('@/app/(auth)/auth/callback/route')
    const { NextResponse } = await import('next/server')

    const request = new NextRequest('http://localhost:3000/auth/callback')
    await GET(request)

    expect(mockExchangeCodeForSession).not.toHaveBeenCalled()
    expect(NextResponse.redirect).toHaveBeenCalledWith('http://localhost:3000/login?error=auth_callback_failed')
  })

  it('redirects to /login?error=auth_callback_failed when exchangeCodeForSession fails', async () => {
    mockExchangeCodeForSession.mockResolvedValue({ error: { message: 'Invalid code' } })

    const { GET } = await import('@/app/(auth)/auth/callback/route')
    const { NextResponse } = await import('next/server')

    const request = new NextRequest('http://localhost:3000/auth/callback?code=invalid-code')
    await GET(request)

    expect(mockExchangeCodeForSession).toHaveBeenCalledWith('invalid-code')
    expect(NextResponse.redirect).toHaveBeenCalledWith('http://localhost:3000/login?error=auth_callback_failed')
  })
})
