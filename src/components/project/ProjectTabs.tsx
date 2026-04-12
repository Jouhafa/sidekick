'use client'

import { useState } from 'react'
import { ChatWindow } from '@/components/chat/ChatWindow'
import { TaskBoard } from '@/components/tasks/TaskBoard'
import { NotesSection } from '@/components/notes/NotesSection'
import { GoalsSection } from '@/components/goals/GoalsSection'
import { TaskOverviewPanel } from '@/components/goals/TaskOverviewPanel'
import type { Database } from '@/types/database.types'

type Message = Database['public']['Tables']['messages']['Row']
type Task = Database['public']['Tables']['tasks']['Row']
type Note = Database['public']['Tables']['notes']['Row']
type Goal = Database['public']['Tables']['goals']['Row']
type GoalTask = Database['public']['Tables']['goal_tasks']['Row']

interface ProjectTabsProps {
  projectId: string
  workspaceId: string
  currentUserId: string
  collaboratorId: string | null
  profileMap: Record<string, { displayName: string }>
  messages: Message[]
  tasks: Task[]
  notes: Note[]
  goals: Goal[]
  goalTasks: GoalTask[]
}

type TabId = 'chat' | 'tasks' | 'notes' | 'goals'

const TABS: { id: TabId; label: string }[] = [
  { id: 'chat', label: 'Chat' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'notes', label: 'Notes' },
  { id: 'goals', label: 'Goals' },
]

export function ProjectTabs({
  projectId,
  workspaceId,
  currentUserId,
  collaboratorId,
  profileMap,
  messages,
  tasks,
  notes,
  goals,
  goalTasks,
}: ProjectTabsProps) {
  const [activeTab, setActiveTab] = useState<TabId>('chat')

  return (
    <div className="flex flex-col h-full">
      {/* Tab bar */}
      <div className="flex border-b border-gray-800 bg-gray-950 shrink-0 px-2">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-5 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${
              activeTab === tab.id
                ? 'text-violet-400 border-violet-500'
                : 'text-gray-400 hover:text-gray-200 border-transparent'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content — each section fills the available space */}
      <div className="flex-1 min-h-0">
        {activeTab === 'chat' && (
          <ChatWindow
            projectId={projectId}
            workspaceId={workspaceId}
            currentUserId={currentUserId}
            initialMessages={messages}
            profileMap={profileMap}
          />
        )}

        {activeTab === 'tasks' && (
          <div className="h-full p-4">
            <TaskBoard
              projectId={projectId}
              workspaceId={workspaceId}
              currentUserId={currentUserId}
              initialTasks={tasks}
              profileMap={profileMap}
              collaboratorId={collaboratorId}
            />
          </div>
        )}

        {activeTab === 'notes' && (
          <div className="h-full p-4">
            <NotesSection
              initialNotes={notes}
              projectId={projectId}
              workspaceId={workspaceId}
              profileMap={profileMap}
              currentUserId={currentUserId}
            />
          </div>
        )}

        {activeTab === 'goals' && (
          <div className="h-full overflow-y-auto p-4">
            <GoalsSection
              goals={goals}
              goalTasks={goalTasks}
              tasks={tasks}
              projectId={projectId}
              workspaceId={workspaceId}
              profileMap={profileMap}
              currentUserId={currentUserId}
            />
            <TaskOverviewPanel
              currentUserId={currentUserId}
              collaboratorId={collaboratorId}
              tasks={tasks}
              profileMap={profileMap}
            />
          </div>
        )}
      </div>
    </div>
  )
}
