import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { DEV_BYPASS } from '@/lib/dev-auth'

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { workspaceId: string; projectId: string }
}) {
  if (DEV_BYPASS) {
    return <>{children}</>
  }

  const { workspaceId, projectId } = params

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: project } = await supabase
    .from('projects')
    .select('id, name')
    .eq('id', projectId)
    .eq('workspace_id', workspaceId)
    .is('archived_at', null)
    .single()

  if (!project) redirect(`/${workspaceId}`)

  return <>{children}</>
}
