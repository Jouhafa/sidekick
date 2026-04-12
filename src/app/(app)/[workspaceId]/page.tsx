import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { DEV_BYPASS, DEV_PROJECT_ID } from '@/lib/dev-auth'

export default async function WorkspacePage({
  params,
}: {
  params: Promise<{ workspaceId: string }>
}) {
  const { workspaceId } = await params

  if (DEV_BYPASS) {
    redirect(`/${workspaceId}/${DEV_PROJECT_ID}`)
  }

  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: projects } = await supabase
    .from('projects')
    .select('id')
    .eq('workspace_id', workspaceId)
    .is('archived_at', null)
    .order('created_at', { ascending: true })
    .limit(1)

  if (projects && projects.length > 0) {
    redirect(`/${workspaceId}/${projects[0].id}`)
  }

  return (
    <div className="flex flex-col items-center justify-center h-full text-center p-8">
      <p className="text-4xl mb-4">🚀</p>
      <h2 className="text-xl font-semibold text-gray-100 mb-2">no projects yet</h2>
      <p className="text-sm text-gray-400">add your first project in the sidebar to get started</p>
    </div>
  )
}
