'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createProject } from '@/actions/project'

type Project = { id: string; name: string }

export function Sidebar({
  workspaceId,
  projects,
  open = true,
  onClose,
}: {
  workspaceId: string
  projects: Project[]
  open?: boolean
  onClose?: () => void
}) {
  const pathname = usePathname()

  return (
    <nav
      className={`
        fixed inset-y-0 left-0 z-50 w-64 bg-gray-950 border-r border-gray-800 flex flex-col shrink-0
        transition-transform duration-300
        ${open ? 'translate-x-0' : '-translate-x-full'}
        md:relative md:inset-auto md:z-auto md:translate-x-0
      `}
    >
      <div className="p-4 border-b border-gray-800 flex items-center justify-between">
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
          Projects
        </h2>
        <button
          onClick={onClose}
          className="md:hidden text-gray-400 hover:text-white w-8 h-8 flex items-center justify-center rounded-md hover:bg-gray-800 transition-colors text-lg"
          aria-label="Close menu"
        >
          ×
        </button>
      </div>

      <ul className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
        {projects.map((project) => {
          const href = `/${workspaceId}/${project.id}`
          const isActive = pathname.startsWith(href)
          return (
            <li key={project.id}>
              <Link
                href={href}
                onClick={onClose}
                className={`flex items-center px-3 py-3 rounded-md text-sm font-medium transition-colors min-h-[44px] ${
                  isActive
                    ? 'bg-gray-700 text-white'
                    : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                }`}
              >
                {project.name}
              </Link>
            </li>
          )
        })}
      </ul>

      <div className="p-3 border-t border-gray-800">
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
            className="mt-2 w-full px-3 py-2 text-sm bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white rounded transition-all duration-200 min-h-[44px]"
          >
            + Add project
          </button>
        </form>
      </div>

      <div className="px-2 py-2 border-t border-gray-800">
        <Link
          href={`/${workspaceId}/settings`}
          onClick={onClose}
          className={`flex items-center px-3 py-3 rounded-md text-sm font-medium transition-colors min-h-[44px] ${
            pathname.startsWith(`/${workspaceId}/settings`)
              ? 'bg-gray-700 text-white'
              : 'text-gray-400 hover:bg-gray-800 hover:text-white'
          }`}
        >
          Settings
        </Link>
      </div>
    </nav>
  )
}
