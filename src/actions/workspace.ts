'use server'

import { createClient } from '@/lib/supabase/server'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'

export async function createWorkspace(formData: FormData) {
  const name = formData.get('name') as string
  if (!name?.trim()) throw new Error('Workspace name is required')

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: workspace, error: wsError } = await supabase
    .from('workspaces')
    .insert({ name: name.trim() })
    .select('id')
    .single()

  if (wsError || !workspace) throw new Error('Failed to create workspace')

  const { error: memberError } = await supabase
    .from('workspace_members')
    .insert({ workspace_id: workspace.id, user_id: user.id, role: 'owner' })

  if (memberError) throw new Error('Failed to create workspace membership')

  revalidatePath('/')
  redirect(`/${workspace.id}`)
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

  // Derive host from request headers — avoids hardcoding
  const headersList = headers()
  const host = headersList.get('host') ?? 'localhost:3000'
  const protocol = host.startsWith('localhost') ? 'http' : 'https'
  return `${protocol}://${host}/api/invites/accept?token=${invite.token}`
}
