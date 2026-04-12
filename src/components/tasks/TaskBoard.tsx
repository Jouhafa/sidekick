'use client'

import { useEffect } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { TaskCard } from '@/components/tasks/TaskCard'
import { AddTaskForm } from '@/components/tasks/AddTaskForm'
import { useTaskStore } from '@/store/taskStore'
import type { Database } from '@/types/database.types'

type TaskRow = Database['public']['Tables']['tasks']['Row']
type TaskStatus = Database['public']['Enums']['task_status']

export interface TaskBoardProps {
  projectId: string
  workspaceId: string
  currentUserId: string
  initialTasks: TaskRow[]
  profileMap: Record<string, { displayName: string }>
  collaboratorId: string | null
}

const COLUMNS: { status: TaskStatus; label: string; headerClass: string; emptyText: string }[] = [
  {
    status: 'cooking',
    label: 'Cooking',
    headerClass: 'text-amber-400',
    emptyText: 'nothing cooking yet',
  },
  {
    status: 'shipping',
    label: 'Shipping',
    headerClass: 'text-violet-400',
    emptyText: 'nothing shipping yet',
  },
  {
    status: 'shipped',
    label: 'Shipped',
    headerClass: 'text-green-400',
    emptyText: 'nothing shipped yet',
  },
]

export function TaskBoard({
  projectId,
  workspaceId,
  currentUserId,
  initialTasks,
  profileMap,
  collaboratorId,
}: TaskBoardProps) {
  const tasks = useTaskStore((state) => state.tasks[projectId] ?? [])
  const { setTasks, addTask, updateTaskInStore, removeTask } = useTaskStore()

  useEffect(() => {
    setTasks(projectId, initialTasks)

    const supabase = createBrowserClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )

    const channel = supabase
      .channel(`tasks:${projectId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tasks',
          filter: `project_id=eq.${projectId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            addTask(projectId, payload.new as TaskRow)
          } else if (payload.eventType === 'UPDATE') {
            updateTaskInStore(projectId, payload.new as TaskRow)
          } else if (payload.eventType === 'DELETE') {
            removeTask(projectId, (payload.old as Partial<TaskRow>).id!)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [projectId, initialTasks]) // eslint-disable-line react-hooks/exhaustive-deps

  const currentUserName = profileMap[currentUserId]?.displayName ?? 'Me'
  const collaboratorName = collaboratorId
    ? (profileMap[collaboratorId]?.displayName ?? 'Collaborator')
    : 'Collaborator'

  return (
    <div className="flex gap-4 h-full overflow-x-auto">
      {COLUMNS.map(({ status, label, headerClass, emptyText }) => {
        const columnTasks = tasks.filter((t) => t.status === status)

        return (
          <div
            key={status}
            className="flex-1 min-w-[240px] bg-gray-900 rounded-xl p-3 flex flex-col border border-gray-800/60"
          >
            {/* Column header */}
            <h3 className={`text-sm font-semibold mb-3 uppercase tracking-wider ${headerClass}`}>
              {label}
            </h3>

            {/* Task cards */}
            <div className="flex-1 overflow-y-auto">
              {columnTasks.length === 0 ? (
                <p className="text-sm text-gray-600 text-center py-8 italic">{emptyText}</p>
              ) : (
                columnTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    workspaceId={workspaceId}
                    projectId={projectId}
                    profileMap={profileMap}
                    currentUserId={currentUserId}
                    collaboratorId={collaboratorId}
                  />
                ))
              )}
            </div>

            {/* Add task form at bottom of column */}
            <AddTaskForm
              projectId={projectId}
              workspaceId={workspaceId}
              currentUserId={currentUserId}
              collaboratorId={collaboratorId}
              collaboratorName={collaboratorName}
              currentUserName={currentUserName}
            />
          </div>
        )
      })}
    </div>
  )
}
