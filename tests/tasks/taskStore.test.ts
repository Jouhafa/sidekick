import { describe, it, expect, beforeEach } from 'vitest'
import { useTaskStore } from '@/store/taskStore'
import type { Database } from '@/types/database.types'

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

describe('useTaskStore', () => {
  beforeEach(() => {
    // Reset store state between tests
    useTaskStore.setState({ tasks: {} })
  })

  it('setTasks stores tasks under the correct projectId key', () => {
    const tasks = [makeTask({ id: 'task-1', title: 'First' })]
    useTaskStore.getState().setTasks('proj-1', tasks)

    const state = useTaskStore.getState()
    expect(state.tasks['proj-1']).toHaveLength(1)
    expect(state.tasks['proj-1'][0].title).toBe('First')
  })

  it('addTask appends a task to the correct projectId', () => {
    const existing = makeTask({ id: 'task-1', title: 'Existing' })
    useTaskStore.getState().setTasks('proj-1', [existing])

    const newTask = makeTask({ id: 'task-2', title: 'New task' })
    useTaskStore.getState().addTask('proj-1', newTask)

    const state = useTaskStore.getState()
    expect(state.tasks['proj-1']).toHaveLength(2)
    expect(state.tasks['proj-1'][1].id).toBe('task-2')
  })

  it('updateTaskInStore replaces the correct task by id', () => {
    const original = makeTask({ id: 'task-1', title: 'Original' })
    useTaskStore.getState().setTasks('proj-1', [original])

    const updated = makeTask({ id: 'task-1', title: 'Updated' })
    useTaskStore.getState().updateTaskInStore('proj-1', updated)

    const state = useTaskStore.getState()
    expect(state.tasks['proj-1']).toHaveLength(1)
    expect(state.tasks['proj-1'][0].title).toBe('Updated')
  })

  it('removeTask removes the correct task by id', () => {
    const taskA = makeTask({ id: 'task-1', title: 'Task A' })
    const taskB = makeTask({ id: 'task-2', title: 'Task B' })
    useTaskStore.getState().setTasks('proj-1', [taskA, taskB])

    useTaskStore.getState().removeTask('proj-1', 'task-1')

    const state = useTaskStore.getState()
    expect(state.tasks['proj-1']).toHaveLength(1)
    expect(state.tasks['proj-1'][0].id).toBe('task-2')
  })

  it('tasks for projectId-A are not affected when modifying projectId-B', () => {
    const taskA = makeTask({ id: 'task-1', title: 'Project A task', project_id: 'proj-a' })
    const taskB = makeTask({ id: 'task-2', title: 'Project B task', project_id: 'proj-b' })

    useTaskStore.getState().setTasks('proj-a', [taskA])
    useTaskStore.getState().setTasks('proj-b', [taskB])

    // Modify proj-b
    const newTaskB = makeTask({ id: 'task-3', title: 'New B task', project_id: 'proj-b' })
    useTaskStore.getState().addTask('proj-b', newTaskB)
    useTaskStore.getState().removeTask('proj-b', 'task-2')

    const state = useTaskStore.getState()
    // proj-a should be untouched
    expect(state.tasks['proj-a']).toHaveLength(1)
    expect(state.tasks['proj-a'][0].id).toBe('task-1')
    // proj-b has the changes
    expect(state.tasks['proj-b']).toHaveLength(1)
    expect(state.tasks['proj-b'][0].id).toBe('task-3')
  })
})
