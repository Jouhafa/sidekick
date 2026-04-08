'use client'

import { GoalCard } from './GoalCard'
import { AddGoalForm } from './AddGoalForm'
import type { Database } from '@/types/database.types'

type GoalRow = Database['public']['Tables']['goals']['Row']
type TaskRow = Database['public']['Tables']['tasks']['Row']
type GoalTaskRow = Database['public']['Tables']['goal_tasks']['Row']

interface GoalsSectionProps {
  goals: GoalRow[]
  goalTasks: GoalTaskRow[]
  tasks: TaskRow[]
  projectId: string
  workspaceId: string
  profileMap: Record<string, { displayName: string }>
  currentUserId: string
}

export function GoalsSection({
  goals,
  goalTasks,
  tasks,
  projectId,
  workspaceId,
  profileMap,
  currentUserId: _currentUserId,
}: GoalsSectionProps) {
  return (
    <section className="mt-4">
      <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
        Goals
      </h2>

      {goals.length === 0 ? (
        <div className="mb-2">
          <p className="text-sm text-gray-500">No goals yet</p>
          <p className="text-sm text-gray-500">
            Add a goal to start tracking your progress
          </p>
        </div>
      ) : (
        <div>
          {goals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              tasks={tasks}
              goalTasks={goalTasks}
              workspaceId={workspaceId}
              projectId={projectId}
              profileMap={profileMap}
            />
          ))}
        </div>
      )}

      <AddGoalForm projectId={projectId} workspaceId={workspaceId} />
    </section>
  )
}
