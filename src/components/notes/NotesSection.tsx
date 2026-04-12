'use client'

import { useState } from 'react'
import { NotesList } from './NotesList'
import { NoteEditor } from './NoteEditor'
import type { Database } from '@/types/database.types'

type NoteRow = Database['public']['Tables']['notes']['Row']

interface NotesSectionProps {
  initialNotes: NoteRow[]
  projectId: string
  workspaceId: string
  profileMap: Record<string, { displayName: string }>
  currentUserId: string
}

export function NotesSection({
  initialNotes,
  projectId,
  workspaceId,
  profileMap,
  currentUserId,
}: NotesSectionProps) {
  const [selectedNote, setSelectedNote] = useState<NoteRow | null>(
    initialNotes[0] ?? null
  )

  return (
    <div className="flex flex-col h-full">
      <h2 className="text-white font-semibold text-sm mb-2 shrink-0">Notes</h2>
      <div className="flex gap-4 flex-1 min-h-0">
        <NotesList
          notes={initialNotes}
          projectId={projectId}
          workspaceId={workspaceId}
          onSelectNote={setSelectedNote}
          selectedNoteId={selectedNote?.id ?? null}
        />
        {selectedNote && (
          <NoteEditor
            note={selectedNote}
            workspaceId={workspaceId}
            projectId={projectId}
            profileMap={profileMap}
            currentUserId={currentUserId}
          />
        )}
        {!selectedNote && (
          <div className="flex-1 flex items-center justify-center bg-gray-800 rounded-lg">
            <p className="text-gray-400 text-sm">Select a note to start editing</p>
          </div>
        )}
      </div>
    </div>
  )
}
