import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Sidebar } from '@/components/shell/Sidebar'

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { workspaceId: string }
}) {
  const { workspaceId } = params // Next.js 14: synchronous — no await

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

  const { data: projects } = await supabase
    .from('projects')
    .select('id, name')
    .eq('workspace_id', workspaceId)
    .is('archived_at', null)
    .order('created_at', { ascending: true })

  return (
    <div className="flex h-screen bg-gray-900">
      <Sidebar workspaceId={workspaceId} projects={projects ?? []} />
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  )
}
