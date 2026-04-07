import { create } from 'zustand'
import type { Database } from '@/types/database.types'

type TaskRow = Database['public']['Tables']['tasks']['Row']

interface TaskState {
  tasks: Record<string, TaskRow[]>
  setTasks: (projectId: string, tasks: TaskRow[]) => void
  addTask: (projectId: string, task: TaskRow) => void
  updateTaskInStore: (projectId: string, task: TaskRow) => void
  removeTask: (projectId: string, taskId: string) => void
}

export const useTaskStore = create<TaskState>((set) => ({
  tasks: {},
  setTasks: (projectId, tasks) =>
    set((state) => ({ tasks: { ...state.tasks, [projectId]: tasks } })),
  addTask: (projectId, task) =>
    set((state) => ({
      tasks: {
        ...state.tasks,
        [projectId]: [...(state.tasks[projectId] ?? []), task],
      },
    })),
  updateTaskInStore: (projectId, task) =>
    set((state) => ({
      tasks: {
        ...state.tasks,
        [projectId]: (state.tasks[projectId] ?? []).map((t) =>
          t.id === task.id ? task : t
        ),
      },
    })),
  removeTask: (projectId, taskId) =>
    set((state) => ({
      tasks: {
        ...state.tasks,
        [projectId]: (state.tasks[projectId] ?? []).filter((t) => t.id !== taskId),
      },
    })),
}))
