import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { ChatWindow } from '@/components/chat/ChatWindow'
import { TaskBoard } from '@/components/tasks/TaskBoard'
import { NotesSection } from '@/components/notes/NotesSection'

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

  // Fetch initial tasks ordered ascending by created_at
  const { data: tasks } = await supabase
    .from('tasks')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: true })

  // Determine collaboratorId: the workspace member that is NOT the current user
  const collaboratorId =
    (members ?? []).find((m) => m.user_id !== user.id)?.user_id ?? null

  // Fetch initial notes ordered by updated_at descending
  const { data: notes } = await supabase
    .from('notes')
    .select('*')
    .eq('project_id', projectId)
    .order('updated_at', { ascending: false })

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="grid grid-cols-2 gap-4 flex-1">
        <ChatWindow
          projectId={projectId}
          workspaceId={workspaceId}
          currentUserId={user.id}
          initialMessages={messages ?? []}
          profileMap={profileMap}
        />
        <TaskBoard
          projectId={projectId}
          workspaceId={workspaceId}
          currentUserId={user.id}
          initialTasks={tasks ?? []}
          profileMap={profileMap}
          collaboratorId={collaboratorId}
        />
      </div>
      <NotesSection
        initialNotes={notes ?? []}
        projectId={projectId}
        workspaceId={workspaceId}
        profileMap={profileMap}
        currentUserId={user.id}
      />
    </div>
  )
}
