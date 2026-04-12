'use client'

import { useEditor, EditorContent } from '@tiptap/react'
import type { Content } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Table } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableHeader from '@tiptap/extension-table-header'
import TableCell from '@tiptap/extension-table-cell'
import { useRef, useState, useEffect } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { updateNote } from '@/actions/note'
import type { Database, Json } from '@/types/database.types'

type NoteRow = Database['public']['Tables']['notes']['Row']

interface NoteEditorProps {
  note: NoteRow
  workspaceId: string
  projectId: string
  profileMap: Record<string, { displayName: string }>
  currentUserId: string
  isFocusedRef?: React.MutableRefObject<boolean>
}

export function NoteEditor({
  note,
  workspaceId,
  projectId,
  profileMap,
  currentUserId,
  isFocusedRef,
}: NoteEditorProps) {
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [localUpdatedAt, setLocalUpdatedAt] = useState(note.updated_at)
  const [lastEdited, setLastEdited] = useState<{
    updatedBy: string | null
    updatedAt: string
  } | null>(
    note.updated_by ? { updatedBy: note.updated_by, updatedAt: note.updated_at } : null
  )

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: (note.content ?? null) as Content,
    onFocus: () => {
      if (isFocusedRef) {
        isFocusedRef.current = true
      }
    },
    onBlur: () => {
      if (isFocusedRef) {
        isFocusedRef.current = false
      }
    },
    onUpdate: ({ editor }) => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      saveTimerRef.current = setTimeout(async () => {
        await updateNote(
          note.id,
          workspaceId,
          projectId,
          editor.getJSON() as Json,
          localUpdatedAt
        )
        const now = new Date().toISOString()
        setLocalUpdatedAt(now)
        setLastEdited({ updatedBy: currentUserId, updatedAt: now })
      }, 500)
    },
  })

  // Supabase Realtime subscription — resubscribe when selected note changes
  useEffect(() => {
    const supabase = createBrowserClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )

    const channel = supabase
      .channel(`note:${note.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notes',
          filter: `id=eq.${note.id}`,
        },
        (payload) => {
          const remote = payload.new as NoteRow
          if (!editor?.isFocused && remote.content) {
            editor?.commands.setContent(remote.content as Content)
            setLocalUpdatedAt(remote.updated_at)
            setLastEdited({ updatedBy: remote.updated_by, updatedAt: remote.updated_at })
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [note.id]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex-1 flex flex-col bg-gray-800 rounded-lg overflow-hidden">
      <div className="px-4 py-2 border-b border-gray-700">
        <h2 className="text-white font-semibold text-sm">{note.title}</h2>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <EditorContent
          editor={editor}
          className="prose prose-invert prose-sm max-w-none focus:outline-none min-h-full"
        />
        {lastEdited && (
          <p className="text-xs text-gray-500 mt-2">
            Last edited by{' '}
            {profileMap[lastEdited.updatedBy ?? '']?.displayName ?? 'Someone'}{' '}
            at {new Date(lastEdited.updatedAt).toLocaleTimeString()}
          </p>
        )}
      </div>
    </div>
  )
}

export default NoteEditor
