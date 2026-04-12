'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import type { Database } from '@/types/database.types'
import { DEV_BYPASS } from '@/lib/dev-auth'

type TaskUpdate = Database['public']['Tables']['tasks']['Update']

export async function createTask(
  projectId: string,
  workspaceId: string,
  formData: FormData
) {
  if (DEV_BYPASS) return
  const title = formData.get('title') as string
  const description = formData.get('description') as string | null
  const sourceMessageId = formData.get('sourceMessageId') as string | null

  if (!title?.trim()) throw new Error('Title is required')

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const assigneeId = formData.get('assignee_id') as string | null
  const dueDate = formData.get('due_date') as string | null

  const { data: task, error } = await supabase
    .from('tasks')
    .insert({
      project_id: projectId,
      workspace_id: workspaceId,
      title: title.trim(),
      description: description?.trim() || null,
      created_by: user.id,
      assignee_id: assigneeId?.trim() || null,
      due_date: dueDate?.trim() || null,
      // status defaults to 'cooking' via DB DEFAULT — do not pass it here
    })
    .select('id')
    .single()

  if (error || !task) throw new Error('Failed to create task')

  if (sourceMessageId) {
    await supabase
      .from('messages')
      .update({ converted_to_task_id: task.id })
      .eq('id', sourceMessageId)
  }

  revalidatePath(`/${workspaceId}/${projectId}`)
}

export async function updateTask(
  taskId: string,
  workspaceId: string,
  projectId: string,
  formData: FormData
) {
  if (DEV_BYPASS) return
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const status = formData.get('status') as string | null
  const title = formData.get('title') as string | null
  const assigneeId = formData.get('assignee_id') as string | null
  const dueDate = formData.get('due_date') as string | null

  const validStatuses = ['cooking', 'shipping', 'shipped'] as const
  type TaskStatus = typeof validStatuses[number]

  if (status && !validStatuses.includes(status as TaskStatus)) {
    throw new Error(`Invalid status: ${status}`)
  }

  const fields: TaskUpdate = {}
  if (status) fields.status = status as Database['public']['Enums']['task_status']
  if (title?.trim()) fields.title = title.trim()
  if (assigneeId) fields.assignee_id = assigneeId
  if (dueDate) fields.due_date = dueDate

  await supabase.from('tasks').update(fields).eq('id', taskId)

  revalidatePath(`/${workspaceId}/${projectId}`)
}

export async function deleteTask(
  taskId: string,
  workspaceId: string,
  projectId: string
) {
  if (DEV_BYPASS) return
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  await supabase.from('tasks').delete().eq('id', taskId)

  revalidatePath(`/${workspaceId}/${projectId}`)
}
