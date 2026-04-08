'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createProject } from '@/actions/project'

type Project = { id: string; name: string }

export function Sidebar({
  workspaceId,
  projects,
}: {
  workspaceId: string
  projects: Project[]
}) {
  const pathname = usePathname()

  return (
    <nav className="w-64 h-full bg-gray-950 border-r border-gray-800 flex flex-col shrink-0">
      <div className="p-4 border-b border-gray-800">
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
          Projects
        </h2>
      </div>
      <ul className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
        {projects.map((project) => {
          const href = `/${workspaceId}/${project.id}`
          const isActive = pathname.startsWith(href)
          return (
            <li key={project.id}>
              <Link
                href={href}
                className={`block px-3 py-2 rounded-md text-sm font-medium transition-colors ${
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
            className="w-full px-2 py-1.5 text-sm bg-gray-800 border border-gray-700 rounded text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <button
            type="submit"
            className="mt-2 w-full px-3 py-1.5 text-sm bg-indigo-600 hover:bg-indigo-500 text-white rounded transition-colors"
          >
            + Add project
          </button>
        </form>
      </div>
      <div className="px-2 py-2 border-t border-gray-800">
        <Link
          href={`/${workspaceId}/settings`}
          className={`block px-3 py-2 rounded-md text-sm font-medium transition-colors ${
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
