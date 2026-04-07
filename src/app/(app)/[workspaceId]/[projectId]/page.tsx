import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { ChatWindow } from '@/components/chat/ChatWindow'

export default async function ProjectPage({
  params,
}: {
  params: { workspaceId: string; projectId: string }
}) {
  const { workspaceId, projectId } = params

  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Fetch initial messages ordered ascending (oldest first)
  const { data: messages } = await supabase
    .from('messages')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: true })

  // Fetch workspace members with display names for profileMap
  const { data: members } = await supabase
    .from('workspace_members')
    .select('user_id, user_profiles(display_name)')
    .eq('workspace_id', workspaceId)

  const profileMap: Record<string, { displayName: string }> = {}
  for (const m of members ?? []) {
    const profile = Array.isArray(m.user_profiles)
      ? m.user_profiles[0]
      : m.user_profiles
    profileMap[m.user_id] = {
      displayName: profile?.display_name ?? 'Someone',
    }
  }

  return (
    <ChatWindow
      projectId={projectId}
      workspaceId={workspaceId}
      currentUserId={user.id}
      initialMessages={messages ?? []}
      profileMap={profileMap}
    />
  )
}
