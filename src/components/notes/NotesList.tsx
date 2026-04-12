'use client'

import { useState } from 'react'
import { createNote, deleteNote, renameNote } from '@/actions/note'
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
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')

  function startRename(note: NoteRow, e: React.MouseEvent) {
    e.stopPropagation()
    setRenamingId(note.id)
    setRenameValue(note.title || '')
  }

  async function commitRename(note: NoteRow) {
    setRenamingId(null)
    const trimmed = renameValue.trim()
    if (trimmed && trimmed !== note.title) {
      await renameNote(note.id, workspaceId, projectId, trimmed)
    }
  }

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
                onClick={() => renamingId !== note.id && onSelectNote(note)}
              >
                {renamingId === note.id ? (
                  <input
                    autoFocus
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onBlur={() => commitRename(note)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename(note)
                      if (e.key === 'Escape') setRenamingId(null)
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 bg-gray-600 text-white text-sm rounded px-2 py-0.5 outline-none focus:ring-1 focus:ring-violet-500 mr-2"
                  />
                ) : (
                  <span
                    className="flex-1 text-sm text-white truncate"
                    onDoubleClick={(e) => startRename(note, e)}
                    title="Double-click to rename"
                  >
                    {note.title || 'Untitled'}
                  </span>
                )}
                <form
                  action={async () => {
                    await deleteNote(note.id, workspaceId, projectId)
                  }}
                >
                  <button
                    type="submit"
                    aria-label="Delete note"
                    className="ml-2 text-gray-400 hover:text-red-400 text-xs shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    ×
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
