import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { workspaceId: string; projectId: string }
}) {
  const { workspaceId, projectId } = params // synchronous in Next.js 14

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
