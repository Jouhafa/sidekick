'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { DEV_BYPASS } from '@/lib/dev-auth'

export async function createGoal(
  projectId: string,
  workspaceId: string,
  formData: FormData
) {
  const title = formData.get('title') as string
  const targetDate = formData.get('target_date') as string | null

  if (!title?.trim()) throw new Error('Title is required')
  if (DEV_BYPASS) return

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase
    .from('goals')
    .insert({
      project_id: projectId,
      workspace_id: workspaceId,
      title: title.trim(),
      target_date: targetDate?.trim() || null,
      created_by: user.id,
    })

  if (error) throw new Error('Failed to create goal')

  revalidatePath(`/${workspaceId}/${projectId}`)
}

export async function deleteGoal(
  goalId: string,
  workspaceId: string,
  projectId: string
) {
  if (DEV_BYPASS) return
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // goal_tasks rows cascade-delete when the goal is deleted
  await supabase.from('goals').delete().eq('id', goalId)

  revalidatePath(`/${workspaceId}/${projectId}`)
}

export async function linkTask(
  goalId: string,
  taskId: string,
  workspaceId: string,
  projectId: string
) {
  if (DEV_BYPASS) return
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase
    .from('goal_tasks')
    .insert({
      goal_id: goalId,
      task_id: taskId,
      workspace_id: workspaceId,
    })

  if (error) throw new Error('Could not update task link — please try again')

  revalidatePath(`/${workspaceId}/${projectId}`)
}

export async function unlinkTask(
  goalId: string,
  taskId: string,
  workspaceId: string,
  projectId: string
) {
  if (DEV_BYPASS) return
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  await supabase
    .from('goal_tasks')
    .delete()
    .eq('goal_id', goalId)
    .eq('task_id', taskId)

  revalidatePath(`/${workspaceId}/${projectId}`)
}
