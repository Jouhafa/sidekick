'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { DEV_BYPASS, DEV_PROJECT_ID } from '@/lib/dev-auth'

export async function createProject(workspaceId: string, formData: FormData) {
  if (DEV_BYPASS) {
    redirect(`/${workspaceId}/${DEV_PROJECT_ID}`)
  }
  const name = formData.get('name') as string
  if (!name?.trim()) throw new Error('Project name is required')

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: project, error } = await supabase
    .from('projects')
    .insert({ workspace_id: workspaceId, name: name.trim(), created_by: user.id })
    .select('id')
    .single()

  if (error || !project) throw new Error('Failed to create project')

  revalidatePath(`/${workspaceId}`, 'layout')
  redirect(`/${workspaceId}/${project.id}`)
}

export async function updateProject(
  projectId: string,
  workspaceId: string,
  updates: { name?: string; description?: string | null }
) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase
    .from('projects')
    .update(updates)
    .eq('id', projectId)

  if (error) throw new Error('Failed to update project')

  revalidatePath(`/${workspaceId}`, 'layout')
}

export async function deleteProject(projectId: string, workspaceId: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Soft delete: set archived_at — workspace layout filters .is('archived_at', null) so it disappears
  const { error } = await supabase
    .from('projects')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', projectId)

  if (error) throw new Error('Failed to delete project')

  revalidatePath(`/${workspaceId}`, 'layout')
  redirect(`/${workspaceId}`)
}
