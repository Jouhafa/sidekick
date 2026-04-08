'use client'

import { useState, useTransition } from 'react'
import { GoalProgressBar } from './GoalProgressBar'
import { deleteGoal, linkTask, unlinkTask } from '@/actions/goal'
import type { Database } from '@/types/database.types'

type GoalRow = Database['public']['Tables']['goals']['Row']
type TaskRow = Database['public']['Tables']['tasks']['Row']
type GoalTaskRow = Database['public']['Tables']['goal_tasks']['Row']

export interface GoalCardProps {
  goal: GoalRow
  /** All tasks in this project */
  tasks: TaskRow[]
  /** All goal_tasks rows in this project (across all goals) */
  goalTasks: GoalTaskRow[]
  workspaceId: string
  projectId: string
  profileMap: Record<string, { displayName: string }>
}

export function GoalCard({
  goal,
  tasks,
  goalTasks,
  workspaceId,
  projectId,
  profileMap,
}: GoalCardProps) {
  const [expanded, setExpanded] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [linkError, setLinkError] = useState<string | null>(null)

  // Compute linked tasks for THIS goal
  const linkedTaskIds = new Set(
    goalTasks.filter((gt) => gt.goal_id === goal.id).map((gt) => gt.task_id)
  )

  // Tasks linked to OTHER goals (cannot be linked to this one)
  const tasksLinkedElsewhere = new Set(
    goalTasks
      .filter((gt) => gt.goal_id !== goal.id)
      .map((gt) => gt.task_id)
  )

  const linkedTasks = tasks.filter((t) => linkedTaskIds.has(t.id))
  const unlinkedTasks = tasks.filter(
    (t) => !linkedTaskIds.has(t.id) && !tasksLinkedElsewhere.has(t.id)
  )
  const elsewhereLinkedTasks = tasks.filter(
    (t) => !linkedTaskIds.has(t.id) && tasksLinkedElsewhere.has(t.id)
  )
  const orderedTasks = [...linkedTasks, ...unlinkedTasks, ...elsewhereLinkedTasks]

  // Progress counts: only 'shipped' tasks count as completed
  const completedCount = linkedTasks.filter((t) => t.status === 'shipped').length
  const totalCount = linkedTasks.length
  const pct = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100)
  const isComplete = totalCount > 0 && pct === 100

  const targetDateDisplay = goal.target_date
    ? new Date(goal.target_date).toLocaleDateString()
    : null

  const boundDeleteGoal = deleteGoal.bind(null, goal.id, workspaceId, projectId)

  function handleCheckboxChange(task: TaskRow, checked: boolean) {
    setLinkError(null)
    startTransition(async () => {
      try {
        if (checked) {
          await linkTask(goal.id, task.id, workspaceId, projectId)
        } else {
          await unlinkTask(goal.id, task.id, workspaceId, projectId)
        }
      } catch {
        setLinkError('Could not update task link — please try again')
      }
    })
  }

  return (
    <div
      className={
        'bg-gray-800 rounded-xl p-3 mb-2 flex flex-col gap-2 hover:scale-[1.01] transition-all duration-200' +
        (isComplete ? ' border border-green-700 bg-green-900/20' : ' border border-gray-800/60')
      }
    >
      {/* Title */}
      <p className="text-sm font-medium text-gray-100">{goal.title}</p>

      {/* Target date */}
      {targetDateDisplay && (
        <span className="text-xs text-gray-400">Target: {targetDateDisplay}</span>
      )}

      {/* Progress badge */}
      <span className="text-xs bg-gray-700 px-2 py-1 rounded-full text-gray-300 w-fit">
        {isComplete ? 'Done' : `${completedCount}/${totalCount} tasks done`}
      </span>

      {/* Progress bar */}
      <GoalProgressBar completed={completedCount} total={totalCount} />

      {/* Actions row */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="text-xs text-violet-400 hover:text-violet-300 transition-colors"
        >
          {expanded ? 'Hide tasks' : 'Show tasks'}
        </button>

        <form action={boundDeleteGoal}>
          <button
            type="submit"
            aria-label={`Delete goal: ${goal.title}`}
            className="text-red-400 hover:text-red-300 text-xs transition-colors"
          >
            Delete
          </button>
        </form>
      </div>

      {/* Expanded checklist */}
      {expanded && (
        <div className="flex flex-col gap-1 mt-1">
          <p className="text-xs text-gray-500 mb-1">Tap to link or unlink tasks</p>
          {tasks.length === 0 && (
            <p className="text-xs text-gray-500">No tasks in this project yet</p>
          )}
          {linkError && (
            <p className="text-xs text-red-400 mb-1">{linkError}</p>
          )}
          {orderedTasks.map((task) => {
            const isLinkedHere = linkedTaskIds.has(task.id)
            const isElsewhere = tasksLinkedElsewhere.has(task.id)
            const assigneeName = task.assignee_id
              ? (profileMap[task.assignee_id]?.displayName ?? 'Unassigned')
              : 'Unassigned'

            return (
              <label
                key={task.id}
                className={
                  'flex items-center gap-2 py-1 border-b border-gray-700 last:border-0 cursor-pointer ' +
                  (isElsewhere ? 'opacity-50 cursor-not-allowed' : '')
                }
                title={isElsewhere ? 'Linked to another goal' : undefined}
              >
                <input
                  type="checkbox"
                  checked={isLinkedHere}
                  disabled={isElsewhere || isPending}
                  aria-label={
                    isElsewhere ? 'Already linked to another goal' : undefined
                  }
                  onChange={(e) => handleCheckboxChange(task, e.target.checked)}
                  className="accent-violet-500"
                />
                <span className="text-sm text-gray-200 flex-1">{task.title}</span>
                <span className="text-xs bg-gray-600 text-gray-300 px-2 py-1 rounded-full">
                  {assigneeName}
                </span>
              </label>
            )
          })}
        </div>
      )}
    </div>
  )
}
