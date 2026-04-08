'use client'

import { createNote, deleteNote } from '@/actions/note'
import type { Database } from '@/types/database.types'

type NoteRow = Database['public']['Tables']['notes']['Row']

interface NotesListProps {
  notes: NoteRow[]
  projectId: string
  workspaceId: string
  onSelectNote: (note: NoteRow) => void
  selectedNoteId: string | null
}

export function NotesList({
  notes,
  projectId,
  workspaceId,
  onSelectNote,
  selectedNoteId,
}: NotesListProps) {
  return (
    <div className="flex flex-col h-full bg-gray-900 w-64">
      {/* New Note button */}
      <div className="p-3 border-b border-gray-700">
        <form
          action={async (formData: FormData) => {
            await createNote(projectId, workspaceId, formData)
          }}
        >
          <input type="hidden" name="title" value="" />
          <button
            type="submit"
            className="w-full text-left px-3 py-2 rounded bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-sm font-medium transition-all duration-200"
          >
            New Note
          </button>
        </form>
      </div>

      {/* Notes list */}
      <div className="flex-1 overflow-y-auto">
        {notes.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-8">no notes. your thoughts live in your head rent-free</p>
        ) : (
          <ul>
            {notes.map((note) => (
              <li
                key={note.id}
                className={`flex items-center justify-between p-3 cursor-pointer hover:bg-gray-700 ${
                  note.id === selectedNoteId ? 'bg-gray-700' : 'bg-gray-800'
                }`}
              >
                <span
                  className="flex-1 text-sm text-white truncate"
                  onClick={() => onSelectNote(note)}
                >
                  {note.title}
                </span>
                <form
                  action={async () => {
                    await deleteNote(note.id, workspaceId, projectId)
                  }}
                >
                  <button
                    type="submit"
                    aria-label="Delete note"
                    className="ml-2 text-gray-400 hover:text-red-400 text-xs"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Delete
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
