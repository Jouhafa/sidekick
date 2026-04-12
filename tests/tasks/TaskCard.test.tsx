import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { TaskCard } from '@/components/tasks/TaskCard'
import type { Database } from '@/types/database.types'

vi.mock('@/actions/task', () => ({
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
}))

type TaskRow = Database['public']['Tables']['tasks']['Row']

const baseTask: TaskRow = {
  id: 'task-1',
  project_id: 'proj-1',
  workspace_id: 'ws-1',
  title: 'Fix login bug',
  description: null,
  assignee_id: 'user-1',
  due_date: '2026-06-01T00:00:00Z',
  status: 'cooking',
  reminder_sent: false,
  created_by: 'user-1',
  created_at: '2026-04-01T00:00:00Z',
  updated_at: '2026-04-01T00:00:00Z',
}

const profileMap = {
  'user-1': { displayName: 'Alice' },
  'user-2': { displayName: 'Bob' },
}

describe('TaskCard', () => {
  it('renders task title', () => {
    render(
      <TaskCard
        task={baseTask}
        workspaceId="ws-1"
        projectId="proj-1"
        profileMap={profileMap}
        currentUserId="user-1"
        collaboratorId="user-2"
      />
    )
    expect(screen.getByText('Fix login bug')).toBeInTheDocument()
  })

  it('renders assignee display name when assignee_id is in profileMap', () => {
    render(
      <TaskCard
        task={baseTask}
        workspaceId="ws-1"
        projectId="proj-1"
        profileMap={profileMap}
        currentUserId="user-1"
        collaboratorId="user-2"
      />
    )
    expect(screen.getByText('Alice')).toBeInTheDocument()
  })

  it('renders "Unassigned" when assignee_id is null', () => {
    const taskWithoutAssignee = { ...baseTask, assignee_id: null }
    render(
      <TaskCard
        task={taskWithoutAssignee}
        workspaceId="ws-1"
        projectId="proj-1"
        profileMap={profileMap}
        currentUserId="user-1"
        collaboratorId="user-2"
      />
    )
    expect(screen.getByText('Unassigned')).toBeInTheDocument()
  })

  it('renders due date when present and nothing for due date when null', () => {
    const { rerender } = render(
      <TaskCard
        task={baseTask}
        workspaceId="ws-1"
        projectId="proj-1"
        profileMap={profileMap}
        currentUserId="user-1"
        collaboratorId="user-2"
      />
    )
    // Due date should be rendered (as locale string)
    const dueDateEl = document.querySelector('[data-testid="due-date"]')
    expect(dueDateEl).not.toBeNull()

    // Re-render with null due date
    rerender(
      <TaskCard
        task={{ ...baseTask, due_date: null }}
        workspaceId="ws-1"
        projectId="proj-1"
        profileMap={profileMap}
        currentUserId="user-1"
        collaboratorId="user-2"
      />
    )
    expect(document.querySelector('[data-testid="due-date"]')).toBeNull()
  })
})
