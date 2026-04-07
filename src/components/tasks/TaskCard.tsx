'use client'

import { updateTask, deleteTask } from '@/actions/task'
import type { Database } from '@/types/database.types'

type TaskRow = Database['public']['Tables']['tasks']['Row']

export interface TaskCardProps {
  task: TaskRow
  workspaceId: string
  projectId: string
  profileMap: Record<string, { displayName: string }>
}

export function TaskCard({ task, workspaceId, projectId, profileMap }: TaskCardProps) {
  const assigneeName = task.assignee_id
    ? (profileMap[task.assignee_id]?.displayName ?? 'Unassigned')
    : 'Unassigned'

  const dueDateDisplay = task.due_date
    ? new Date(task.due_date).toLocaleDateString()
    : null

  const boundUpdateTask = updateTask.bind(null, task.id, workspaceId, projectId)
  const boundDeleteTask = deleteTask.bind(null, task.id, workspaceId, projectId)

  return (
    <div className="bg-gray-800 rounded-xl p-3 mb-2 flex flex-col gap-2">
      {/* Title */}
      <p className="text-gray-100 text-sm font-medium">{task.title}</p>

      {/* Assignee badge */}
      <span className="inline-block bg-violet-700 text-white text-xs px-2 py-0.5 rounded-full w-fit">
        {assigneeName}
      </span>

      {/* Due date */}
      {dueDateDisplay && (
        <span className="text-gray-400 text-xs" data-testid="due-date">
          Due: {dueDateDisplay}
        </span>
      )}

      {/* Status dropdown form */}
      <form action={boundUpdateTask}>
        <select
          name="status"
          defaultValue={task.status}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          className="bg-gray-700 text-gray-200 text-xs rounded px-2 py-1 outline-none focus:ring-1 focus:ring-violet-500"
        >
          <option value="cooking">Cooking</option>
          <option value="shipping">Shipping</option>
          <option value="shipped">Shipped</option>
        </select>
      </form>

      {/* Delete button form */}
      <form action={boundDeleteTask}>
        <button
          type="submit"
          className="text-red-400 hover:text-red-300 text-xs transition-colors"
        >
          Delete
        </button>
      </form>
    </div>
  )
}
