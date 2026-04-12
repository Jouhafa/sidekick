'use server'

import { createClient } from '@/lib/supabase/server'
import { DEV_BYPASS } from '@/lib/dev-auth'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import type { Json } from '@/types/database.types'

export async function createNote(
  projectId: string,
  workspaceId: string,
  formData: FormData
) {
  if (DEV_BYPASS) return null
  const titleRaw = formData.get('title') as string | null
  const title = titleRaw?.trim() || 'New Note'

  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: note, error } = await supabase
    .from('notes')
    .insert({
      project_id: projectId,
      workspace_id: workspaceId,
      title,
      updated_by: user.id,
    })
    .select()
    .single()

  if (error || !note) throw new Error('Failed to create note')

  revalidatePath(`/${workspaceId}/${projectId}`)

  return note
}

export async function updateNote(
  noteId: string,
  workspaceId: string,
  projectId: string,
  content: Json,
  localUpdatedAt: string
) {
  if (DEV_BYPASS) return
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Last-write-wins: fetch current updated_at from DB
  const { data: serverRow } = await supabase
    .from('notes')
    .select('updated_at')
    .eq('id', noteId)
    .single()

  // If server has a newer timestamp, discard this stale save
  if (serverRow && serverRow.updated_at > localUpdatedAt) {
    return
  }

  await supabase
    .from('notes')
    .update({
      content,
      updated_at: new Date().toISOString(),
      updated_by: user.id,
    })
    .eq('id', noteId)

  // No revalidatePath — auto-save is silent; Realtime handles collaborator sync in plan 05-02
}

export async function renameNote(
  noteId: string,
  workspaceId: string,
  projectId: string,
  title: string
) {
  if (DEV_BYPASS) return
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  await supabase
    .from('notes')
    .update({ title: title.trim() || 'Untitled' })
    .eq('id', noteId)

  revalidatePath(`/${workspaceId}/${projectId}`)
}

export async function deleteNote(
  noteId: string,
  workspaceId: string,
  projectId: string
) {
  if (DEV_BYPASS) return
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  await supabase.from('notes').delete().eq('id', noteId)

  revalidatePath(`/${workspaceId}/${projectId}`)
}
