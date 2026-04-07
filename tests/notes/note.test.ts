import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createNote, updateNote, deleteNote } from '@/actions/note'

const mockRevalidatePath = vi.mocked(revalidatePath)
const mockRedirect = vi.mocked(redirect)
const mockCreateClient = vi.mocked(createClient)

beforeEach(() => {
  vi.clearAllMocks()
  mockRedirect.mockImplementation((url: string) => {
    throw new Error(`REDIRECT:${url}`)
  })
})

// ─── createNote ───────────────────────────────────────────────────────────────

describe('createNote', () => {
  it('inserts note row with correct project_id, workspace_id, title, updated_by', async () => {
    const singleMock = vi.fn().mockResolvedValue({ data: { id: 'note-1', title: 'My Note' }, error: null })
    const selectMock = vi.fn().mockReturnValue({ single: singleMock })
    const insertMock = vi.fn().mockReturnValue({ select: selectMock })
    const fromMock = vi.fn().mockReturnValue({ insert: insertMock })

    const mockClient = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-uuid' } } }) },
      from: fromMock,
    }
    mockCreateClient.mockReturnValue(mockClient as any)

    const formData = new FormData()
    formData.append('title', 'My Note')

    await createNote('proj-1', 'ws-1', formData)

    expect(fromMock).toHaveBeenCalledWith('notes')
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        project_id: 'proj-1',
        workspace_id: 'ws-1',
        title: 'My Note',
        updated_by: 'user-uuid',
      })
    )
    expect(mockRevalidatePath).toHaveBeenCalledWith('/ws-1/proj-1')
  })

  it("uses 'New Note' as title when formData title is empty", async () => {
    const singleMock = vi.fn().mockResolvedValue({ data: { id: 'note-1', title: 'New Note' }, error: null })
    const selectMock = vi.fn().mockReturnValue({ single: singleMock })
    const insertMock = vi.fn().mockReturnValue({ select: selectMock })
    const fromMock = vi.fn().mockReturnValue({ insert: insertMock })

    const mockClient = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-uuid' } } }) },
      from: fromMock,
    }
    mockCreateClient.mockReturnValue(mockClient as any)

    const formData = new FormData()
    formData.append('title', '')

    await createNote('proj-1', 'ws-1', formData)

    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'New Note' })
    )
  })

  it('redirects to /login when unauthenticated', async () => {
    const mockClient = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: vi.fn(),
    }
    mockCreateClient.mockReturnValue(mockClient as any)

    const formData = new FormData()
    formData.append('title', 'Test')

    await expect(createNote('proj-1', 'ws-1', formData)).rejects.toThrow('REDIRECT:/login')
    expect(mockRedirect).toHaveBeenCalledWith('/login')
  })
})

// ─── updateNote ───────────────────────────────────────────────────────────────

describe('updateNote', () => {
  it('updates content and updated_at when localUpdatedAt >= server updated_at', async () => {
    // Server has an older timestamp
    const serverTimestamp = '2024-01-01T10:00:00Z'
    const localTimestamp = '2024-01-01T10:00:01Z' // local is newer

    // Chain: .from('notes').select('updated_at').eq('id', noteId).single()
    const singleMock = vi.fn().mockResolvedValue({ data: { updated_at: serverTimestamp }, error: null })
    const selectEqMock = vi.fn().mockReturnValue({ single: singleMock })
    const selectQueryMock = vi.fn().mockReturnValue({ eq: selectEqMock })

    // Chain: .from('notes').update({...}).eq('id', noteId)
    const updateEqMock = vi.fn().mockResolvedValue({ error: null })
    const updateMock = vi.fn().mockReturnValue({ eq: updateEqMock })

    const fromMock = vi.fn().mockImplementation((table: string) => {
      if (table === 'notes') {
        return {
          select: selectQueryMock,
          update: updateMock,
        }
      }
      return {}
    })

    const mockClient = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-uuid' } } }) },
      from: fromMock,
    }
    mockCreateClient.mockReturnValue(mockClient as any)

    const content = { type: 'doc', content: [] }
    await updateNote('note-1', 'ws-1', 'proj-1', content, localTimestamp)

    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ content })
    )
    expect(updateEqMock).toHaveBeenCalledWith('id', 'note-1')
  })

  it('discards save (no update query) when server updated_at is newer than localUpdatedAt', async () => {
    // Server has a newer timestamp
    const serverTimestamp = '2024-01-01T10:00:02Z' // server is newer
    const localTimestamp = '2024-01-01T10:00:00Z'

    // Chain: .from('notes').select('updated_at').eq('id', noteId).single()
    const singleMock = vi.fn().mockResolvedValue({ data: { updated_at: serverTimestamp }, error: null })
    const selectEqMock = vi.fn().mockReturnValue({ single: singleMock })
    const selectQueryMock = vi.fn().mockReturnValue({ eq: selectEqMock })

    const updateMock = vi.fn()

    const fromMock = vi.fn().mockImplementation((table: string) => {
      if (table === 'notes') {
        return {
          select: selectQueryMock,
          update: updateMock,
        }
      }
      return {}
    })

    const mockClient = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-uuid' } } }) },
      from: fromMock,
    }
    mockCreateClient.mockReturnValue(mockClient as any)

    const content = { type: 'doc', content: [] }
    await updateNote('note-1', 'ws-1', 'proj-1', content, localTimestamp)

    // update should NOT be called when server is newer
    expect(updateMock).not.toHaveBeenCalled()
  })

  it('redirects to /login when unauthenticated', async () => {
    const mockClient = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: vi.fn(),
    }
    mockCreateClient.mockReturnValue(mockClient as any)

    const content = { type: 'doc', content: [] }
    await expect(
      updateNote('note-1', 'ws-1', 'proj-1', content, '2024-01-01T10:00:00Z')
    ).rejects.toThrow('REDIRECT:/login')
    expect(mockRedirect).toHaveBeenCalledWith('/login')
  })
})

// ─── deleteNote ───────────────────────────────────────────────────────────────

describe('deleteNote', () => {
  it('deletes note row with correct id', async () => {
    const eqMock = vi.fn().mockResolvedValue({ error: null })
    const deleteMock = vi.fn().mockReturnValue({ eq: eqMock })
    const fromMock = vi.fn().mockReturnValue({ delete: deleteMock })

    const mockClient = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-uuid' } } }) },
      from: fromMock,
    }
    mockCreateClient.mockReturnValue(mockClient as any)

    await deleteNote('note-1', 'ws-1', 'proj-1')

    expect(fromMock).toHaveBeenCalledWith('notes')
    expect(deleteMock).toHaveBeenCalled()
    expect(eqMock).toHaveBeenCalledWith('id', 'note-1')
  })

  it('calls revalidatePath with correct path', async () => {
    const eqMock = vi.fn().mockResolvedValue({ error: null })
    const deleteMock = vi.fn().mockReturnValue({ eq: eqMock })
    const fromMock = vi.fn().mockReturnValue({ delete: deleteMock })

    const mockClient = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-uuid' } } }) },
      from: fromMock,
    }
    mockCreateClient.mockReturnValue(mockClient as any)

    await deleteNote('note-1', 'ws-1', 'proj-1')

    expect(mockRevalidatePath).toHaveBeenCalledWith('/ws-1/proj-1')
  })

  it('redirects to /login when unauthenticated', async () => {
    const mockClient = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: vi.fn(),
    }
    mockCreateClient.mockReturnValue(mockClient as any)

    await expect(deleteNote('note-1', 'ws-1', 'proj-1')).rejects.toThrow('REDIRECT:/login')
    expect(mockRedirect).toHaveBeenCalledWith('/login')
  })
})
