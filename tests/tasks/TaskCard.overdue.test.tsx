import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { TaskCard } from '@/components/tasks/TaskCard'
import type { Database } from '@/types/database.types'

// Mock server actions
import { vi } from 'vitest'
vi.mock('@/actions/task', () => ({
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
}))

type TaskRow = Database['public']['Tables']['tasks']['Row']

function makeTask(overrides: Partial<TaskRow> = {}): TaskRow {
  return {
    id: 'task-1',
    project_id: 'proj-1',
    workspace_id: 'ws-1',
    title: 'Test task',
    description: null,
    assignee_id: null,
    due_date: null,
    status: 'cooking',
    reminder_sent: false,
    created_by: null,
    created_at: '2026-04-01T00:00:00Z',
    updated_at: '2026-04-01T00:00:00Z',
    ...overrides,
  }
}

const profileMap = {}

// Fixed "now" for determinism: 2026-04-07T12:00:00Z
const NOW = new Date('2026-04-07T12:00:00Z')

describe('TaskCard overdue highlighting', () => {
  it('card with due_date in the past renders with red border class', () => {
    const task = makeTask({ due_date: '2026-04-01T00:00:00Z' }) // past
    const { container } = render(
      <TaskCard
        task={task}
        workspaceId="ws-1"
        projectId="proj-1"
        profileMap={profileMap}
        currentUserId="user-1"
        collaboratorId={null}
        mockNow={NOW}
      />
    )
    // The root div should have border-red-500
    const card = container.firstChild as HTMLElement
    expect(card.className).toContain('border-red-500')
  })

  it('card with due_date tomorrow has no red border class', () => {
    const task = makeTask({ due_date: '2026-04-08T00:00:00Z' }) // future
    const { container } = render(
      <TaskCard
        task={task}
        workspaceId="ws-1"
        projectId="proj-1"
        profileMap={profileMap}
        currentUserId="user-1"
        collaboratorId={null}
        mockNow={NOW}
      />
    )
    const card = container.firstChild as HTMLElement
    expect(card.className).not.toContain('border-red-500')
  })

  it('card with due_date = null has no red border class', () => {
    const task = makeTask({ due_date: null })
    const { container } = render(
      <TaskCard
        task={task}
        workspaceId="ws-1"
        projectId="proj-1"
        profileMap={profileMap}
        currentUserId="user-1"
        collaboratorId={null}
        mockNow={NOW}
      />
    )
    const card = container.firstChild as HTMLElement
    expect(card.className).not.toContain('border-red-500')
  })
})
