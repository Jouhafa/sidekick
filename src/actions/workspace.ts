'use server'

import { createClient } from '@/lib/supabase/server'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { DEV_BYPASS, DEV_WORKSPACE_ID } from '@/lib/dev-auth'

export async function createWorkspace(formData: FormData) {
  if (DEV_BYPASS) redirect(`/${DEV_WORKSPACE_ID}`)
  const name = formData.get('name') as string
  if (!name?.trim()) throw new Error('Workspace name is required')

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: workspaceId, error } = await (supabase as any)
    .rpc('create_workspace_for_user', { workspace_name: name.trim() })

  if (error || !workspaceId) throw new Error(`Failed to create workspace: ${error?.message ?? 'no data returned'}`)

  revalidatePath('/')
  redirect(`/${workspaceId}`)
  // redirect() throws internally — unreachable code below
}

export async function createInvite(workspaceId: string, invitedEmail: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: invite, error } = await supabase
    .from('invites')
    .insert({ workspace_id: workspaceId, invited_email: invitedEmail, invited_by: user.id })
    .select('token')
    .single()

  if (error || !invite) throw new Error('Failed to create invite')

  // Use explicit site URL env var if set (production), otherwise derive from headers (dev)
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : null) ??
    (() => {
      const headersList = headers()
      const host = headersList.get('host') ?? 'localhost:3000'
      const protocol = host.startsWith('localhost') ? 'http' : 'https'
      return `${protocol}://${host}`
    })()

  return `${siteUrl}/api/invites/accept?token=${invite.token}`
}
