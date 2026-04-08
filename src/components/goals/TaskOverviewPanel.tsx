'use client'

import type { Database } from '@/types/database.types'

type TaskRow = Database['public']['Tables']['tasks']['Row']

interface TaskOverviewPanelProps {
  currentUserId: string
  collaboratorId: string | null
  tasks: TaskRow[]
  profileMap: Record<string, { displayName: string }>
}

export function TaskOverviewPanel({
  currentUserId,
  collaboratorId,
  tasks,
  profileMap,
}: TaskOverviewPanelProps) {
  const myTasks = tasks.filter(
    (t) => t.status !== 'shipped' && t.assignee_id === currentUserId
  )

  const collaboratorTasks = collaboratorId
    ? tasks.filter(
        (t) => t.status !== 'shipped' && t.assignee_id === collaboratorId
      )
    : []

  const collaboratorName = collaboratorId
    ? (profileMap[collaboratorId]?.displayName ?? 'Collaborator')
    : 'Collaborator'

  return (
    <section aria-label="Task overview" className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
      <div role="region" aria-label="Your tasks">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
          You
        </p>
        {myTasks.length === 0 ? (
          <p className="text-sm text-gray-500 py-2">All clear!</p>
        ) : (
          <ul>
            {myTasks.map((task) => (
              <li
                key={task.id}
                className="text-sm text-gray-200 py-1 border-b border-gray-700 last:border-0"
              >
                {task.title}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div role="region" aria-label={`${collaboratorName}'s tasks`}>
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
          {collaboratorName}
        </p>
        {collaboratorTasks.length === 0 ? (
          <p className="text-sm text-gray-500 py-2">All clear!</p>
        ) : (
          <ul>
            {collaboratorTasks.map((task) => (
              <li
                key={task.id}
                className="text-sm text-gray-200 py-1 border-b border-gray-700 last:border-0"
              >
                {task.title}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
