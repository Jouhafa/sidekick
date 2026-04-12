import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { WorkspaceShell } from '@/components/shell/WorkspaceShell'
import { DEV_BYPASS, DEV_PROJECT_ID, DEV_USER, DEV_COLLABORATOR_ID } from '@/lib/dev-auth'

type Member = { userId: string; displayName: string }

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { workspaceId: string }
}) {
  const { workspaceId } = params

  let projects: { id: string; name: string }[] = []
  let workspaceName = 'Workspace'
  let members: Member[] = []

  if (DEV_BYPASS) {
    projects = [{ id: DEV_PROJECT_ID, name: 'Demo Project' }]
    workspaceName = 'Dev Workspace'
    members = [
      { userId: DEV_USER.id, displayName: 'Dev User' },
      { userId: DEV_COLLABORATOR_ID, displayName: 'Collaborator' },
    ]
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

    // Fetch workspace name, projects, and members in parallel
    const [workspaceResult, projectsResult, membersResult] = await Promise.all([
      supabase
        .from('workspaces')
        .select('name')
        .eq('id', workspaceId)
        .single(),
      supabase
        .from('projects')
        .select('id, name')
        .eq('workspace_id', workspaceId)
        .is('archived_at', null)
        .order('created_at', { ascending: true }),
      supabase
        .from('workspace_members')
        .select('user_id, user_profiles(display_name)')
        .eq('workspace_id', workspaceId),
    ])

    workspaceName = workspaceResult.data?.name ?? 'Workspace'
    projects = projectsResult.data ?? []

    for (const m of membersResult.data ?? []) {
      const profile = Array.isArray(m.user_profiles)
        ? m.user_profiles[0]
        : m.user_profiles
      members.push({
        userId: m.user_id,
        displayName: profile?.display_name ?? 'Someone',
      })
    }
  }

  return (
    <WorkspaceShell
      workspaceId={workspaceId}
      workspaceName={workspaceName}
      projects={projects}
      members={members}
    >
      {children}
    </WorkspaceShell>
  )
}
