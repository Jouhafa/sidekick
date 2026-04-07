import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token')
  if (!token) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // 1. Authenticate the requesting user
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('next', request.nextUrl.pathname + '?' + request.nextUrl.searchParams.toString())
    return NextResponse.redirect(loginUrl)
  }

  // 2. Look up invite via service role client (bypasses RLS — user is not yet a member)
  const serviceClient = createServiceClient()
  const { data: invite } = await serviceClient
    .from('invites')
    .select('*')
    .eq('token', token)
    .is('accepted_at', null)
    .gt('expires_at', new Date().toISOString())
    .single()

  if (!invite) {
    return NextResponse.redirect(new URL('/login?error=invite_invalid', request.url))
  }

  // 3. Add user to workspace
  const { error: memberError } = await serviceClient
    .from('workspace_members')
    .insert({ workspace_id: invite.workspace_id, user_id: user.id, role: 'member' })

  // Ignore memberError — user may already be a member (duplicate key); redirect to workspace anyway
  void memberError

  // 4. Mark invite as accepted (service role — invites UPDATE has no RLS policy for non-members)
  await serviceClient
    .from('invites')
    .update({ accepted_at: new Date().toISOString() })
    .eq('id', invite.id)

  return NextResponse.redirect(new URL(`/${invite.workspace_id}`, request.url))
}
