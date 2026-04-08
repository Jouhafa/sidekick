import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { NotesList } from '@/components/notes/NotesList'
import type { Database } from '@/types/database.types'

vi.mock('@/actions/note', () => ({
  createNote: vi.fn(),
  updateNote: vi.fn(),
  deleteNote: vi.fn(),
}))

type NoteRow = Database['public']['Tables']['notes']['Row']

function makeNote(overrides: Partial<NoteRow> = {}): NoteRow {
  return {
    id: 'note-1',
    project_id: 'proj-1',
    workspace_id: 'ws-1',
    title: 'Test Note',
    content: null,
    updated_at: '2026-04-01T00:00:00Z',
    updated_by: null,
    ...overrides,
  }
}

describe('NotesList', () => {
  it('renders all note titles from the notes prop', () => {
    const notes = [
      makeNote({ id: 'note-1', title: 'First Note' }),
      makeNote({ id: 'note-2', title: 'Second Note' }),
      makeNote({ id: 'note-3', title: 'Third Note' }),
    ]

    render(
      <NotesList
        notes={notes}
        projectId="proj-1"
        workspaceId="ws-1"
        onSelectNote={vi.fn()}
        selectedNoteId={null}
      />
    )

    expect(screen.getByText('First Note')).toBeInTheDocument()
    expect(screen.getByText('Second Note')).toBeInTheDocument()
    expect(screen.getByText('Third Note')).toBeInTheDocument()
  })

  it('calls onSelectNote with the correct note when a title is clicked', () => {
    const note = makeNote({ id: 'note-1', title: 'Clickable Note' })
    const onSelectNote = vi.fn()

    render(
      <NotesList
        notes={[note]}
        projectId="proj-1"
        workspaceId="ws-1"
        onSelectNote={onSelectNote}
        selectedNoteId={null}
      />
    )

    fireEvent.click(screen.getByText('Clickable Note'))
    expect(onSelectNote).toHaveBeenCalledWith(note)
  })

  it('renders "No notes yet" when notes array is empty', () => {
    render(
      <NotesList
        notes={[]}
        projectId="proj-1"
        workspaceId="ws-1"
        onSelectNote={vi.fn()}
        selectedNoteId={null}
      />
    )

    expect(screen.getByText('no notes. your thoughts live in your head rent-free')).toBeInTheDocument()
  })

  it('"New Note" button is present', () => {
    render(
      <NotesList
        notes={[]}
        projectId="proj-1"
        workspaceId="ws-1"
        onSelectNote={vi.fn()}
        selectedNoteId={null}
      />
    )

    expect(screen.getByText('New Note')).toBeInTheDocument()
  })

  it('delete button is present for each note', () => {
    const notes = [
      makeNote({ id: 'note-1', title: 'Note A' }),
      makeNote({ id: 'note-2', title: 'Note B' }),
    ]

    render(
      <NotesList
        notes={notes}
        projectId="proj-1"
        workspaceId="ws-1"
        onSelectNote={vi.fn()}
        selectedNoteId={null}
      />
    )

    // Each note should have a delete button
    const deleteButtons = screen.getAllByRole('button', { name: /delete/i })
    expect(deleteButtons).toHaveLength(2)
  })
})
