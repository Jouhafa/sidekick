'use client'

import { useState, useTransition } from 'react'
import { createTask } from '@/actions/task'

interface Props {
  messageContent: string
  messageId: string
  projectId: string
  workspaceId: string
  isConverted: boolean
}

export function ConvertToTaskButton({
  messageContent,
  messageId,
  projectId,
  workspaceId,
  isConverted,
}: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  if (isConverted) {
    return (
      <span className="text-xs text-gray-500 mt-1 block">
        Task created
      </span>
    )
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    startTransition(async () => {
      await createTask(projectId, workspaceId, formData)
      setIsOpen(false)
    })
  }

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="text-xs text-gray-400 hover:text-gray-200 mt-1 transition-colors opacity-0 group-hover:opacity-100"
        >
          Make task
        </button>
      )}

      {isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
          <div className="bg-gray-800 rounded-xl shadow-xl p-6 w-full max-w-md mx-4">
            <h2 className="text-sm font-semibold text-gray-100 mb-4">Create task from message</h2>
            <form onSubmit={handleSubmit}>
              <input type="hidden" name="sourceMessageId" value={messageId} />

              <div className="mb-4">
                <label htmlFor="task-title" className="block text-xs text-gray-400 mb-1">
                  Title
                </label>
                <input
                  id="task-title"
                  name="title"
                  type="text"
                  defaultValue={messageContent}
                  className="w-full bg-gray-700 text-gray-100 rounded-lg px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-violet-500"
                />
              </div>

              <div className="mb-6">
                <label htmlFor="task-description" className="block text-xs text-gray-400 mb-1">
                  Description <span className="text-gray-500">(optional)</span>
                </label>
                <textarea
                  id="task-description"
                  name="description"
                  rows={3}
                  className="w-full bg-gray-700 text-gray-100 rounded-lg px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-violet-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  disabled={isPending}
                  className="text-sm text-gray-400 hover:text-gray-200 px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition-all duration-200 disabled:opacity-50"
                >
                  {isPending ? 'Creating...' : 'Create task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
