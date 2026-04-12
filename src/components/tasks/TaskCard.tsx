'use client'

import { useState, useTransition } from 'react'
import { updateTask, deleteTask } from '@/actions/task'
import type { Database } from '@/types/database.types'

type TaskRow = Database['public']['Tables']['tasks']['Row']

export interface TaskCardProps {
  task: TaskRow
  workspaceId: string
  projectId: string
  profileMap: Record<string, { displayName: string }>
  currentUserId: string
  collaboratorId: string | null
  /** Optional: override "now" for deterministic testing. Defaults to `new Date()` in production. */
  mockNow?: Date
}

export function TaskCard({
  task,
  workspaceId,
  projectId,
  profileMap,
  currentUserId,
  collaboratorId,
  mockNow,
}: TaskCardProps) {
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleValue, setTitleValue] = useState(task.title)
  const [, startTransition] = useTransition()

  const assigneeName = task.assignee_id
    ? (profileMap[task.assignee_id]?.displayName ?? 'Unassigned')
    : 'Unassigned'

  const now = mockNow ?? new Date()
  const isOverdue = task.due_date !== null && new Date(task.due_date) < now

  const dueDateDisplay = task.due_date
    ? new Date(task.due_date).toLocaleDateString()
    : null

  const boundUpdateTask = updateTask.bind(null, task.id, workspaceId, projectId)
  const boundDeleteTask = deleteTask.bind(null, task.id, workspaceId, projectId)

  const statusChipClass: Record<string, string> = {
    cooking: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
    shipping: 'bg-violet-500/20 text-violet-400 border border-violet-500/30',
    shipped: 'bg-green-500/20 text-green-400 border border-green-500/30',
  }

  function cycleAssignee() {
    const memberIds = [currentUserId, collaboratorId].filter(Boolean) as string[]
    if (memberIds.length === 0) return
    const currentIdx = task.assignee_id ? memberIds.indexOf(task.assignee_id) : -1
    const nextAssigneeId = memberIds[(currentIdx + 1) % memberIds.length]
    const formData = new FormData()
    formData.set('assignee_id', nextAssigneeId)
    startTransition(async () => { await boundUpdateTask(formData) })
  }

  function commitTitleEdit() {
    setEditingTitle(false)
    if (titleValue.trim() && titleValue.trim() !== task.title) {
      const formData = new FormData()
      formData.set('title', titleValue.trim())
      startTransition(async () => { await boundUpdateTask(formData) })
    }
  }

  return (
    <div
      className={
        'bg-gray-800 rounded-xl p-3 mb-2 flex flex-col gap-2 hover:scale-[1.01] transition-all duration-200' +
        (isOverdue ? ' border border-red-500' : ' border border-gray-800/60')
      }
    >
      {/* Title — click to edit inline */}
      {editingTitle ? (
        <input
          autoFocus
          value={titleValue}
          onChange={(e) => setTitleValue(e.target.value)}
          onBlur={commitTitleEdit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitTitleEdit()
            if (e.key === 'Escape') { setTitleValue(task.title); setEditingTitle(false) }
          }}
          className="bg-gray-700 text-gray-100 text-sm rounded px-2 py-1 outline-none focus:ring-1 focus:ring-violet-500 w-full"
        />
      ) : (
        <p
          className="text-gray-100 text-sm font-medium cursor-text hover:text-white"
          onClick={() => setEditingTitle(true)}
          title="Click to edit"
        >
          {task.title}
        </p>
      )}

      {/* Assignee badge — click to cycle through members */}
      <button
        type="button"
        onClick={cycleAssignee}
        className="inline-block bg-violet-700 hover:bg-violet-600 text-white text-xs px-2 py-0.5 rounded-full w-fit transition-colors text-left"
        title="Click to reassign"
      >
        {assigneeName}
      </button>

      {/* Due date */}
      {dueDateDisplay && (
        <span
          className={isOverdue ? 'text-xs text-red-400' : 'text-xs text-gray-400'}
          data-testid="due-date"
        >
          Due: {dueDateDisplay}
        </span>
      )}

      {/* Status chip */}
      <span className={`inline-block text-xs px-2 py-0.5 rounded-full w-fit font-medium ${statusChipClass[task.status] ?? ''}`}>
        {task.status.charAt(0).toUpperCase() + task.status.slice(1)}
      </span>

      {/* Status dropdown form */}
      <form action={boundUpdateTask}>
        <select
          name="status"
          defaultValue={task.status}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          className="bg-gray-700 text-gray-200 text-xs rounded px-2 py-1 outline-none focus:ring-1 focus:ring-violet-500 transition-all duration-200"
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
