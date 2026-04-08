'use client'

import { useState } from 'react'
import { createTask } from '@/actions/task'

interface AddTaskFormProps {
  projectId: string
  workspaceId: string
  currentUserId: string
  collaboratorId: string | null
  collaboratorName: string
  currentUserName: string
}

export function AddTaskForm({
  projectId,
  workspaceId,
  currentUserId,
  collaboratorId,
  collaboratorName,
  currentUserName,
}: AddTaskFormProps) {
  const [assigneeId, setAssigneeId] = useState<string>(currentUserId)
  const [formKey, setFormKey] = useState(0)

  const boundCreateTask = createTask.bind(null, projectId, workspaceId)

  const toggleAssignee = () => {
    if (collaboratorId) {
      setAssigneeId((prev) => (prev === currentUserId ? collaboratorId : currentUserId))
    }
  }

  const assigneeName = assigneeId === currentUserId ? currentUserName : collaboratorName

  const handleSubmit = () => {
    // Reset form after submission by changing key
    setFormKey((k) => k + 1)
    setAssigneeId(currentUserId)
  }

  return (
    <form
      key={formKey}
      action={boundCreateTask}
      onSubmit={handleSubmit}
      className="mt-2 flex flex-col gap-2"
    >
      {/* Hidden assignee_id */}
      <input type="hidden" name="assignee_id" value={assigneeId} />

      {/* Title input */}
      <input
        type="text"
        name="title"
        placeholder="Task title..."
        required
        className="bg-gray-700 text-gray-200 text-sm rounded px-3 py-1.5 outline-none placeholder-gray-500 focus:ring-1 focus:ring-violet-500"
      />

      {/* Assignee toggle */}
      <button
        type="button"
        onClick={toggleAssignee}
        className="text-xs text-violet-400 hover:text-violet-300 text-left transition-colors"
      >
        Assignee: {assigneeName}
      </button>

      {/* Due date picker */}
      <input
        type="date"
        name="due_date"
        className="bg-gray-700 text-gray-400 text-xs rounded px-2 py-1 outline-none focus:ring-1 focus:ring-violet-500"
      />

      {/* Submit */}
      <button
        type="submit"
        className="bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-xs font-medium px-3 py-1.5 rounded transition-all duration-200 focus:ring-2 focus:ring-violet-500 focus:outline-none"
      >
        Add task
      </button>
    </form>
  )
}
