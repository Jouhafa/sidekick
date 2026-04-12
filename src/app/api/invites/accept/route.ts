import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token')
  if (!token) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Require the user to be logged in first
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('next', request.nextUrl.pathname + '?' + request.nextUrl.searchParams.toString())
    return NextResponse.redirect(loginUrl)
  }

  // Accept the invite via SECURITY DEFINER RPC — bypasses RLS, no service key needed
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: workspaceId, error } = await (supabase as any)
    .rpc('accept_workspace_invite', { invite_token: token })

  if (error || !workspaceId) {
    return NextResponse.redirect(new URL('/login?error=invite_invalid', request.url))
  }

  return NextResponse.redirect(new URL(`/${workspaceId}`, request.url))
}
