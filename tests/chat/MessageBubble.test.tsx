import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { MessageBubble } from '@/components/chat/MessageBubble'
import type { Database } from '@/types/database.types'

// Prevent any accidental network calls from supabase imports
vi.mock('@/lib/supabase/client', () => ({
  createClient: vi.fn(() => ({})),
}))

type Message = Database['public']['Tables']['messages']['Row']

const baseMessage: Message = {
  id: 'msg-1',
  project_id: 'proj-1',
  workspace_id: 'ws-1',
  sender_id: 'user-1',
  content: 'Hello, world!',
  converted_to_task_id: null,
  created_at: '2026-04-07T10:30:00.000Z',
}

// Default required props for MessageBubble (projectId, workspaceId added in 03-02)
const defaultBubbleProps = {
  projectId: 'proj-1',
  workspaceId: 'ws-1',
}

describe('MessageBubble', () => {
  it('renders message content text', () => {
    render(
      <MessageBubble message={baseMessage} isOwn={true} displayName="Alice" {...defaultBubbleProps} />
    )
    expect(screen.getByText('Hello, world!')).toBeTruthy()
  })

  it('applies justify-end and bg-violet-600 when isOwn=true', () => {
    const { container } = render(
      <MessageBubble message={baseMessage} isOwn={true} displayName="Alice" {...defaultBubbleProps} />
    )
    // Outer wrapper has justify-end
    const outerDiv = container.firstChild as HTMLElement
    expect(outerDiv.className).toContain('justify-end')

    // The bubble div uses gradient from-violet-600 to-fuchsia-600
    const bubble = container.querySelector('[class*="from-violet-600"]')
    expect(bubble).toBeTruthy()
  })

  it('applies justify-start and bg-amber-500 when isOwn=false', () => {
    const { container } = render(
      <MessageBubble message={baseMessage} isOwn={false} displayName="Bob" {...defaultBubbleProps} />
    )
    const outerDiv = container.firstChild as HTMLElement
    expect(outerDiv.className).toContain('justify-start')

    const bubble = container.querySelector('[class*="bg-amber-500"]')
    expect(bubble).toBeTruthy()
  })

  it('shows displayName label above bubble when isOwn=false', () => {
    render(
      <MessageBubble message={baseMessage} isOwn={false} displayName="Bob" {...defaultBubbleProps} />
    )
    expect(screen.getByText('Bob')).toBeTruthy()
  })

  it('hides displayName label when isOwn=true', () => {
    render(
      <MessageBubble message={baseMessage} isOwn={true} displayName="Alice" {...defaultBubbleProps} />
    )
    expect(screen.queryByText('Alice')).toBeNull()
  })

  it('timestamp span has opacity-0 and group-hover:opacity-100 classes', () => {
    const { container } = render(
      <MessageBubble message={baseMessage} isOwn={true} displayName="Alice" {...defaultBubbleProps} />
    )
    const span = container.querySelector('span')
    expect(span).toBeTruthy()
    expect(span!.className).toContain('opacity-0')
    expect(span!.className).toContain('group-hover:opacity-100')
  })

  it('timestamp formats created_at via toLocaleTimeString with hour/minute only', () => {
    render(
      <MessageBubble message={baseMessage} isOwn={true} displayName="Alice" {...defaultBubbleProps} />
    )
    // The created_at is '2026-04-07T10:30:00.000Z'
    // toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) produces locale-specific time
    // We just check that a time-like string is rendered in the span
    const span = screen.getAllByRole('generic').find(
      (el) => el.tagName === 'SPAN' && el.className.includes('opacity-0')
    )
    expect(span).toBeTruthy()
    expect(span!.textContent).toMatch(/\d{1,2}:\d{2}/)
  })
})
