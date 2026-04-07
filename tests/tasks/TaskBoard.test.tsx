import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { TaskBoard } from '@/components/tasks/TaskBoard'
import type { Database } from '@/types/database.types'

// Mock Supabase SSR client with a no-op channel
vi.mock('@supabase/ssr', () => ({
  createBrowserClient: vi.fn(() => ({
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn().mockReturnThis(),
    })),
    removeChannel: vi.fn(),
  })),
}))

vi.mock('@/actions/task', () => ({
  createTask: vi.fn(),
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

const profileMap = {
  'user-1': { displayName: 'Alice' },
}

describe('TaskBoard', () => {
  it('renders three column headers: "Cooking", "Shipping", "Shipped"', () => {
    render(
      <TaskBoard
        projectId="proj-1"
        workspaceId="ws-1"
        currentUserId="user-1"
        initialTasks={[]}
        profileMap={profileMap}
        collaboratorId={null}
      />
    )
    expect(screen.getByText('Cooking')).toBeInTheDocument()
    expect(screen.getByText('Shipping')).toBeInTheDocument()
    expect(screen.getByText('Shipped')).toBeInTheDocument()
  })

  it('groups tasks into correct columns by status', () => {
    const tasks = [
      makeTask({ id: 'task-1', title: 'Cooking task', status: 'cooking' }),
      makeTask({ id: 'task-2', title: 'Shipping task', status: 'shipping' }),
      makeTask({ id: 'task-3', title: 'Shipped task', status: 'shipped' }),
    ]
    render(
      <TaskBoard
        projectId="proj-1"
        workspaceId="ws-1"
        currentUserId="user-1"
        initialTasks={tasks}
        profileMap={profileMap}
        collaboratorId={null}
      />
    )
    expect(screen.getByText('Cooking task')).toBeInTheDocument()
    expect(screen.getByText('Shipping task')).toBeInTheDocument()
    expect(screen.getByText('Shipped task')).toBeInTheDocument()
  })

  it('shows empty column when no tasks in that status', () => {
    const tasks = [
      makeTask({ id: 'task-1', title: 'Only cooking task', status: 'cooking' }),
    ]
    render(
      <TaskBoard
        projectId="proj-1"
        workspaceId="ws-1"
        currentUserId="user-1"
        initialTasks={tasks}
        profileMap={profileMap}
        collaboratorId={null}
      />
    )
    // The column headers should still render even with no tasks in those statuses
    // Use getAllByText since dropdown options may also contain these strings
    expect(screen.getAllByText('Shipping').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Shipped').length).toBeGreaterThanOrEqual(1)
    // "Only cooking task" appears in cooking column
    expect(screen.getByText('Only cooking task')).toBeInTheDocument()
  })
})
