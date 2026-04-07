'use client'

import { useEditor, EditorContent } from '@tiptap/react'
import type { Content } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Table } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableHeader from '@tiptap/extension-table-header'
import TableCell from '@tiptap/extension-table-cell'
import { useRef, useState } from 'react'
import { updateNote } from '@/actions/note'
import type { Database, Json } from '@/types/database.types'

type NoteRow = Database['public']['Tables']['notes']['Row']

interface NoteEditorProps {
  note: NoteRow
  workspaceId: string
  projectId: string
  isFocusedRef?: React.MutableRefObject<boolean>
}

export function NoteEditor({ note, workspaceId, projectId, isFocusedRef }: NoteEditorProps) {
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [localUpdatedAt, setLocalUpdatedAt] = useState(note.updated_at)

  const editor = useEditor({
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
        setLocalUpdatedAt(new Date().toISOString())
      }, 500)
    },
  })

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
      </div>
    </div>
  )
}

export default NoteEditor
