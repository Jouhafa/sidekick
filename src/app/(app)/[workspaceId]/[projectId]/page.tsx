import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { ProjectTabs } from '@/components/project/ProjectTabs'
import {
  DEV_BYPASS,
  DEV_USER,
  DEV_COLLABORATOR_ID,
} from '@/lib/dev-auth'

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ workspaceId: string; projectId: string }>
}) {
  const { workspaceId, projectId } = await params

  let currentUserId: string
  let messages: any[] = []
  let tasks: any[] = []
  let notes: any[] = []
  let goals: any[] = []
  let goalTasks: any[] = []
  let profileMap: Record<string, { displayName: string }> = {}
  let collaboratorId: string | null = null

  if (DEV_BYPASS) {
    currentUserId = DEV_USER.id
    collaboratorId = DEV_COLLABORATOR_ID
    profileMap = {
      [DEV_USER.id]: { displayName: 'Dev User' },
      [DEV_COLLABORATOR_ID]: { displayName: 'Collaborator' },
    }
  } else {
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) redirect('/login')

    currentUserId = user.id

    // Limit to last 50 messages for performance
    const { data: msgData } = await supabase
      .from('messages')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })
      .limit(50)
    messages = (msgData ?? []).reverse()

    const { data: members } = await supabase
      .from('workspace_members')
      .select('user_id, user_profiles(display_name)')
      .eq('workspace_id', workspaceId)

    for (const m of members ?? []) {
      const profile = Array.isArray(m.user_profiles)
        ? m.user_profiles[0]
        : m.user_profiles
      profileMap[m.user_id] = {
        displayName: profile?.display_name ?? 'Someone',
      }
    }

    const { data: taskData } = await supabase
      .from('tasks')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: true })
    tasks = taskData ?? []

    collaboratorId =
      (members ?? []).find((m) => m.user_id !== user.id)?.user_id ?? null

    const { data: noteData } = await supabase
      .from('notes')
      .select('*')
      .eq('project_id', projectId)
      .order('updated_at', { ascending: false })
    notes = noteData ?? []

    const { data: goalData } = await supabase
      .from('goals')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: true })
    goals = goalData ?? []

    if (goals.length > 0) {
      const goalIds = goals.map((g: { id: string }) => g.id)
      const { data: goalTaskData } = await supabase
        .from('goal_tasks')
        .select('*')
        .in('goal_id', goalIds)
      goalTasks = goalTaskData ?? []
    }
  }

  return (
    <ProjectTabs
      projectId={projectId}
      workspaceId={workspaceId}
      currentUserId={currentUserId}
      collaboratorId={collaboratorId}
      profileMap={profileMap}
      messages={messages}
      tasks={tasks}
      notes={notes}
      goals={goals}
      goalTasks={goalTasks}
    />
  )
}
