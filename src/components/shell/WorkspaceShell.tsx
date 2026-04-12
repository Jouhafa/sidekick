'use client'

import { useState } from 'react'
import { Sidebar } from '@/components/shell/Sidebar'

type Project = { id: string; name: string }
type Member = { userId: string; displayName: string }
type Workspace = { id: string; name: string }

export function WorkspaceShell({
  workspaceId,
  workspaceName,
  projects,
  members,
  userWorkspaces,
  children,
}: {
  workspaceId: string
  workspaceName: string
  projects: Project[]
  members: Member[]
  userWorkspaces: Workspace[]
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(false)

  return (
    <div className="flex h-screen bg-gray-950 overflow-hidden">
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 bg-black/60 z-40 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <Sidebar
        workspaceId={workspaceId}
        workspaceName={workspaceName}
        projects={projects}
        members={members}
        userWorkspaces={userWorkspaces}
        open={open}
        onClose={() => setOpen(false)}
      />

      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Mobile top bar with hamburger */}
        <div className="md:hidden flex items-center gap-3 px-4 border-b border-gray-800 bg-gray-950 shrink-0 h-14">
          <button
            onClick={() => setOpen(true)}
            className="flex items-center justify-center w-11 h-11 text-gray-400 hover:text-white rounded-lg hover:bg-gray-800 transition-colors"
            aria-label="Open menu"
          >
            <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <span className="text-sm font-semibold text-white truncate">{workspaceName}</span>
        </div>

        <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {children}
        </main>
      </div>
    </div>
  )
}
