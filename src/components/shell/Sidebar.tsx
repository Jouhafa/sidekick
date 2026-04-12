'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createProject, deleteProject } from '@/actions/project'
import { createInvite } from '@/actions/workspace'
import { createClient } from '@/lib/supabase/client'

type Project = { id: string; name: string }
type Member = { userId: string; displayName: string }
type Workspace = { id: string; name: string }

export function Sidebar({
  workspaceId,
  workspaceName,
  projects,
  members,
  userWorkspaces,
  open = true,
  onClose,
}: {
  workspaceId: string
  workspaceName: string
  projects: Project[]
  members: Member[]
  userWorkspaces: Workspace[]
  open?: boolean
  onClose?: () => void
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [showWorkspacePicker, setShowWorkspacePicker] = useState(false)
  const [showInvite, setShowInvite] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteLink, setInviteLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [isPending, setIsPending] = useState(false)

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    setIsPending(true)
    try {
      const link = await createInvite(workspaceId, inviteEmail)
      setInviteLink(link)
    } finally {
      setIsPending(false)
    }
  }

  function handleCopy() {
    if (!inviteLink) return
    navigator.clipboard.writeText(inviteLink)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function resetInvite() {
    setInviteLink(null)
    setInviteEmail('')
  }

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  const otherWorkspaces = userWorkspaces.filter((ws) => ws.id !== workspaceId)

  return (
    <nav
      className={`
        fixed inset-y-0 left-0 z-50 w-64 bg-gray-950 border-r border-gray-800 flex flex-col shrink-0
        transition-transform duration-300
        ${open ? 'translate-x-0' : '-translate-x-full'}
        md:relative md:inset-auto md:z-auto md:translate-x-0
      `}
    >
      {/* Header: workspace name + share toggle */}
      <div className="p-4 border-b border-gray-800">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={onClose}
            className="md:hidden shrink-0 text-gray-400 hover:text-white w-7 h-7 flex items-center justify-center rounded hover:bg-gray-800 transition-colors text-lg"
            aria-label="Close menu"
          >
            ×
          </button>

          {/* Workspace name — click to open switcher */}
          <div className="relative flex-1 min-w-0">
            <button
              onClick={() => setShowWorkspacePicker((v) => !v)}
              className="flex items-center gap-1 w-full text-left group"
            >
              <h1 className="text-sm font-bold text-white truncate flex-1">{workspaceName}</h1>
              {otherWorkspaces.length > 0 && (
                <svg
                  className={`shrink-0 w-3 h-3 text-gray-500 group-hover:text-gray-300 transition-transform ${showWorkspacePicker ? 'rotate-180' : ''}`}
                  fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              )}
            </button>

            {showWorkspacePicker && otherWorkspaces.length > 0 && (
              <div className="absolute top-full left-0 mt-1 w-52 bg-gray-900 border border-gray-700 rounded-lg shadow-xl z-10 overflow-hidden">
                {otherWorkspaces.map((ws) => (
                  <Link
                    key={ws.id}
                    href={`/${ws.id}`}
                    onClick={() => { setShowWorkspacePicker(false); onClose?.() }}
                    className="block px-3 py-2.5 text-sm text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
                  >
                    {ws.name}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => { setShowInvite((v) => !v); resetInvite() }}
            className={`shrink-0 px-2.5 py-1 text-xs rounded-md font-medium transition-colors ${
              showInvite
                ? 'bg-violet-600 text-white'
                : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'
            }`}
          >
            Share
          </button>
        </div>

        {/* Inline invite panel */}
        {showInvite && (
          <div className="mt-3 space-y-3">
            {/* Current members */}
            {members.length > 0 && (
              <div>
                <p className="text-xs text-gray-500 mb-2">Team members</p>
                <div className="space-y-1.5">
                  {members.map((m) => (
                    <div key={m.userId} className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full bg-violet-700 flex items-center justify-center text-xs text-white font-semibold shrink-0">
                        {m.displayName[0]?.toUpperCase() ?? '?'}
                      </div>
                      <span className="text-xs text-gray-300 truncate">{m.displayName}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Invite form */}
            {!inviteLink ? (
              <form onSubmit={handleInvite} className="space-y-1.5">
                <p className="text-xs text-gray-500">Invite someone</p>
                <div className="flex gap-1.5">
                  <input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="email@example.com"
                    required
                    className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-gray-800 border border-gray-700 rounded-md text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-violet-500"
                  />
                  <button
                    type="submit"
                    disabled={isPending}
                    className="px-2.5 py-1.5 text-xs bg-violet-600 hover:bg-violet-500 text-white rounded-md transition-colors disabled:opacity-50 font-medium"
                  >
                    {isPending ? '...' : 'Go'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-1.5">
                <p className="text-xs text-gray-500">Share this link:</p>
                <div className="flex gap-1.5">
                  <input
                    readOnly
                    value={inviteLink}
                    className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-gray-800 border border-gray-700 rounded-md text-gray-400 truncate"
                  />
                  <button
                    onClick={handleCopy}
                    className="px-2.5 py-1.5 text-xs bg-gray-700 hover:bg-gray-600 text-white rounded-md transition-colors font-medium shrink-0"
                  >
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <button
                  onClick={resetInvite}
                  className="text-xs text-gray-500 hover:text-gray-400 transition-colors"
                >
                  Invite another
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Project list */}
      <div className="flex-1 overflow-y-auto">
        <p className="px-4 pt-3 pb-1 text-xs font-semibold text-gray-500 uppercase tracking-wider">
          Projects
        </p>
        <ul className="px-2 pb-2 space-y-1">
          {projects.map((project) => {
            const href = `/${workspaceId}/${project.id}`
            const isActive = pathname.startsWith(href)
            return (
              <li key={project.id} className="group flex items-center gap-1">
                <Link
                  href={href}
                  onClick={onClose}
                  className={`flex-1 flex items-center px-3 py-2.5 rounded-md text-sm font-medium transition-colors min-h-[40px] ${
                    isActive
                      ? 'bg-gray-700 text-white'
                      : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                  }`}
                >
                  {project.name}
                </Link>
                <form action={deleteProject.bind(null, project.id, workspaceId)}>
                  <button
                    type="submit"
                    aria-label="Delete project"
                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 text-gray-600 hover:text-red-400 rounded"
                    onClick={(e) => {
                      if (!confirm(`Delete "${project.name}"?`)) e.preventDefault()
                    }}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M18 6L6 18M6 6l12 12"/>
                    </svg>
                  </button>
                </form>
              </li>
            )
          })}
        </ul>
      </div>

      {/* Bottom: add project + settings + logout */}
      <div className="p-3 border-t border-gray-800 space-y-2">
        <form action={createProject.bind(null, workspaceId)}>
          <input
            name="name"
            type="text"
            placeholder="New project name"
            required
            minLength={1}
            maxLength={100}
            className="w-full px-2 py-1.5 text-sm bg-gray-800 border border-gray-700 rounded text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
          />
          <button
            type="submit"
            className="mt-2 w-full px-3 py-2 text-sm bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white rounded transition-all duration-200 min-h-[40px]"
          >
            + Add project
          </button>
        </form>
        <Link
          href={`/${workspaceId}/settings`}
          onClick={onClose}
          className={`flex items-center justify-between px-3 py-2.5 rounded-md text-sm font-medium transition-colors min-h-[40px] ${
            pathname.startsWith(`/${workspaceId}/settings`)
              ? 'bg-gray-700 text-white'
              : 'text-gray-400 hover:bg-gray-800 hover:text-white'
          }`}
        >
          <span>Settings</span>
          <span className="text-xs text-gray-600">WhatsApp</span>
        </Link>
        <button
          onClick={handleLogout}
          className="w-full flex items-center px-3 py-2.5 rounded-md text-sm font-medium text-gray-500 hover:bg-gray-800 hover:text-gray-300 transition-colors min-h-[40px] text-left"
        >
          Sign out
        </button>
      </div>
    </nav>
  )
}
