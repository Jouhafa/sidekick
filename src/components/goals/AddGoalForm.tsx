'use client'

import { useActionState } from 'react'
import { createGoal } from '@/actions/goal'

interface AddGoalFormProps {
  projectId: string
  workspaceId: string
}

type FormState = { error?: string } | null

export function AddGoalForm({ projectId, workspaceId }: AddGoalFormProps) {
  const [state, action] = useActionState(
    async (_prev: FormState, formData: FormData): Promise<FormState> => {
      try {
        await createGoal(projectId, workspaceId, formData)
        return null
      } catch {
        return { error: 'Could not save goal — please try again' }
      }
    },
    null
  )

  return (
    <form action={action} className="flex flex-col gap-2 mt-2">
      {/* Goal title */}
      <input
        type="text"
        name="title"
        placeholder="Goal title..."
        required
        className="bg-gray-700 text-gray-200 text-sm rounded px-3 py-1.5 outline-none placeholder-gray-500 focus:ring-1 focus:ring-violet-500"
      />

      {/* Optional target date */}
      <input
        type="date"
        name="target_date"
        className="bg-gray-700 text-gray-400 text-xs rounded px-2 py-1 outline-none focus:ring-1 focus:ring-violet-500"
      />

      {/* Error message */}
      {state?.error && (
        <p className="text-xs text-red-400">{state.error}</p>
      )}

      {/* Submit */}
      <button
        type="submit"
        className="bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-xs font-medium px-3 py-1.5 rounded transition-all duration-200 focus:ring-2 focus:ring-violet-500 focus:outline-none"
      >
        Add goal
      </button>
    </form>
  )
}
