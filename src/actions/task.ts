'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'

export async function createTask(
  projectId: string,
  workspaceId: string,
  formData: FormData
) {
  const title = formData.get('title') as string
  const description = formData.get('description') as string | null
  const sourceMessageId = formData.get('sourceMessageId') as string | null

  if (!title?.trim()) throw new Error('Title is required')

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: task, error } = await supabase
    .from('tasks')
    .insert({
      project_id: projectId,
      workspace_id: workspaceId,
      title: title.trim(),
      description: description?.trim() || null,
      created_by: user.id,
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
