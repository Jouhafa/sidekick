import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { WorkspaceShell } from '@/components/shell/WorkspaceShell'
import { DEV_BYPASS, DEV_PROJECT_ID } from '@/lib/dev-auth'

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { workspaceId: string }
}) {
  const { workspaceId } = params

  let projects: { id: string; name: string }[] = []

  if (DEV_BYPASS) {
    projects = [{ id: DEV_PROJECT_ID, name: 'Demo Project' }]
  } else {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')

    const { data: membership } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', user.id)
      .single()

    if (!membership) redirect('/')

    const { data } = await supabase
      .from('projects')
      .select('id, name')
      .eq('workspace_id', workspaceId)
      .is('archived_at', null)
      .order('created_at', { ascending: true })

    projects = data ?? []
  }

  return (
    <WorkspaceShell workspaceId={workspaceId} projects={projects}>
      {children}
    </WorkspaceShell>
  )
}
