import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock @/lib/supabase/server
const mockExchangeCodeForSession = vi.fn()

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(() => ({
    auth: {
      exchangeCodeForSession: mockExchangeCodeForSession,
    },
  })),
}))

// Mock next/server NextResponse
vi.mock('next/server', () => ({
  NextResponse: {
    redirect: vi.fn((url: string) => ({ type: 'redirect', url })),
  },
}))

describe('auth callback route', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('exchanges valid code and redirects to /', async () => {
    mockExchangeCodeForSession.mockResolvedValue({ error: null })

    const { GET } = await import('@/app/(auth)/auth/callback/route')
    const { NextResponse } = await import('next/server')

    const request = new Request('http://localhost:3000/auth/callback?code=valid-code')
    await GET(request)

    expect(mockExchangeCodeForSession).toHaveBeenCalledWith('valid-code')
    expect(NextResponse.redirect).toHaveBeenCalledWith('http://localhost:3000/')
  })

  it('exchanges valid code with ?next= and redirects to that path', async () => {
    mockExchangeCodeForSession.mockResolvedValue({ error: null })

    const { GET } = await import('@/app/(auth)/auth/callback/route')
    const { NextResponse } = await import('next/server')

    const request = new Request('http://localhost:3000/auth/callback?code=valid-code&next=/dashboard')
    await GET(request)

    expect(mockExchangeCodeForSession).toHaveBeenCalledWith('valid-code')
    expect(NextResponse.redirect).toHaveBeenCalledWith('http://localhost:3000/dashboard')
  })

  it('redirects to /login?error=auth_callback_failed when no code param', async () => {
    const { GET } = await import('@/app/(auth)/auth/callback/route')
    const { NextResponse } = await import('next/server')

    const request = new Request('http://localhost:3000/auth/callback')
    await GET(request)

    expect(mockExchangeCodeForSession).not.toHaveBeenCalled()
    expect(NextResponse.redirect).toHaveBeenCalledWith('http://localhost:3000/login?error=auth_callback_failed')
  })

  it('redirects to /login?error=auth_callback_failed when exchangeCodeForSession fails', async () => {
    mockExchangeCodeForSession.mockResolvedValue({ error: { message: 'Invalid code' } })

    const { GET } = await import('@/app/(auth)/auth/callback/route')
    const { NextResponse } = await import('next/server')

    const request = new Request('http://localhost:3000/auth/callback?code=invalid-code')
    await GET(request)

    expect(mockExchangeCodeForSession).toHaveBeenCalledWith('invalid-code')
    expect(NextResponse.redirect).toHaveBeenCalledWith('http://localhost:3000/login?error=auth_callback_failed')
  })
})
