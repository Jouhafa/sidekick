import React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock strategy: control isFocused and capture the Realtime UPDATE handler

const mockSetContent = vi.fn()
let mockIsFocused = false

vi.mock('@tiptap/react', () => ({
  useEditor: vi.fn(() => ({
    isFocused: mockIsFocused,
    commands: { setContent: mockSetContent },
    getJSON: vi.fn(() => ({})),
  })),
  EditorContent: ({ editor }: { editor: unknown }) => (
    <div data-testid="editor" />
  ),
}))

let capturedHandler: ((payload: { new: Record<string, unknown> }) => void) | null = null

vi.mock('@supabase/ssr', () => ({
  createBrowserClient: vi.fn(() => ({
    channel: vi.fn(() => ({
      on: vi.fn(
        (
          _event: string,
          _filter: unknown,
          handler: (payload: { new: Record<string, unknown> }) => void
        ) => {
          capturedHandler = handler
          return {
            subscribe: vi.fn(function (this: unknown) {
              return this
            }),
          }
        }
      ),
      subscribe: vi.fn(function (this: unknown) {
        return this
      }),
    })),
    removeChannel: vi.fn(),
  })),
}))

vi.mock('@/actions/note', () => ({
  updateNote: vi.fn().mockResolvedValue(undefined),
}))

// Import AFTER mocks are set up
import { NoteEditor } from '@/components/notes/NoteEditor'
import type { Database } from '@/types/database.types'

type NoteRow = Database['public']['Tables']['notes']['Row']

const baseNote: NoteRow = {
  id: 'note-123',
  project_id: 'proj-1',
  workspace_id: 'ws-1',
  title: 'Test Note',
  content: { type: 'doc', content: [] },
  updated_at: '2026-04-07T10:00:00Z',
  updated_by: 'user-abc',
}

const profileMap = {
  'user-abc': { displayName: 'Alice' },
  'user-xyz': { displayName: 'Bob' },
}

const defaultProps = {
  note: baseNote,
  workspaceId: 'ws-1',
  projectId: 'proj-1',
  profileMap,
  currentUserId: 'user-xyz',
}

describe('NoteEditor Realtime subscription', () => {
  beforeEach(() => {
    mockSetContent.mockClear()
    capturedHandler = null
    mockIsFocused = false
  })

  it('applies remote content when editor is NOT focused', () => {
    mockIsFocused = false
    render(<NoteEditor {...defaultProps} />)

    expect(capturedHandler).not.toBeNull()

    const remotePayload = {
      new: {
        id: 'note-123',
        content: { type: 'doc', content: [{ type: 'paragraph' }] },
        updated_by: 'user-abc',
        updated_at: '2026-04-07T11:00:00Z',
      },
    }

    capturedHandler!(remotePayload as { new: Record<string, unknown> })

    expect(mockSetContent).toHaveBeenCalledWith(remotePayload.new.content)
  })

  it('skips remote content when editor IS focused (no cursor jump)', () => {
    mockIsFocused = true
    render(<NoteEditor {...defaultProps} />)

    expect(capturedHandler).not.toBeNull()

    const remotePayload = {
      new: {
        id: 'note-123',
        content: { type: 'doc', content: [{ type: 'paragraph' }] },
        updated_by: 'user-abc',
        updated_at: '2026-04-07T11:00:00Z',
      },
    }

    capturedHandler!(remotePayload as { new: Record<string, unknown> })

    expect(mockSetContent).not.toHaveBeenCalled()
  })

  it('renders last-edited indicator with display name from profileMap', () => {
    const noteWithEditor: NoteRow = {
      ...baseNote,
      updated_by: 'user-abc',
      updated_at: '2026-04-07T10:00:00Z',
    }

    render(
      <NoteEditor
        {...defaultProps}
        note={noteWithEditor}
        profileMap={{ 'user-abc': { displayName: 'Alice' } }}
      />
    )

    expect(screen.getByText(/Last edited by Alice/i)).toBeInTheDocument()
  })

  it('renders "Someone" when updated_by is not in profileMap', () => {
    const noteWithUnknownEditor: NoteRow = {
      ...baseNote,
      updated_by: 'unknown-user-id',
      updated_at: '2026-04-07T10:00:00Z',
    }

    render(
      <NoteEditor
        {...defaultProps}
        note={noteWithUnknownEditor}
      />
    )

    expect(screen.getByText(/Last edited by Someone/i)).toBeInTheDocument()
  })
})
