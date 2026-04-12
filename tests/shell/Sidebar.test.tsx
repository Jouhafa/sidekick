import React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('next/navigation', () => ({
  usePathname: vi.fn(),
  useRouter: vi.fn(() => ({ push: vi.fn() })),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) =>
    React.createElement('a', { href, className }, children),
}))

vi.mock('@/actions/project', () => ({
  createProject: vi.fn(),
  deleteProject: vi.fn(),
}))

vi.mock('@/actions/workspace', () => ({
  createInvite: vi.fn(),
}))

vi.mock('@/lib/supabase/client', () => ({
  createClient: vi.fn(() => ({
    auth: { signOut: vi.fn() },
  })),
}))

import { usePathname } from 'next/navigation'
import { Sidebar } from '@/components/shell/Sidebar'

const mockUsePathname = vi.mocked(usePathname)

const sampleProjects = [
  { id: 'proj-1', name: 'Project Alpha' },
  { id: 'proj-2', name: 'Project Beta' },
]

const sampleMembers = [
  { userId: 'user-1', displayName: 'Alice' },
]

const defaultProps = {
  workspaceId: 'ws-1',
  workspaceName: 'My Workspace',
  projects: sampleProjects,
  members: sampleMembers,
  userWorkspaces: [{ id: 'ws-1', name: 'My Workspace' }],
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('Sidebar', () => {
  it('renders list of projects as links to /[workspaceId]/[projectId]', () => {
    mockUsePathname.mockReturnValue('/ws-1/proj-1')

    render(<Sidebar {...defaultProps} />)

    expect(screen.getByRole('link', { name: 'Project Alpha' })).toHaveAttribute('href', '/ws-1/proj-1')
    expect(screen.getByRole('link', { name: 'Project Beta' })).toHaveAttribute('href', '/ws-1/proj-2')
  })

  it('highlights the active project link with bg-gray-700 and text-white', () => {
    mockUsePathname.mockReturnValue('/ws-1/proj-1')

    render(<Sidebar {...defaultProps} />)

    const activeLink = screen.getByRole('link', { name: 'Project Alpha' })
    expect(activeLink.className).toContain('bg-gray-700')
    expect(activeLink.className).toContain('text-white')
  })

  it('does NOT highlight inactive project links with bg-gray-700', () => {
    mockUsePathname.mockReturnValue('/ws-1/proj-2')

    render(<Sidebar {...defaultProps} />)

    const inactiveLink = screen.getByRole('link', { name: 'Project Alpha' })
    expect(inactiveLink.className).not.toContain('bg-gray-700')
    expect(inactiveLink.className).toContain('text-gray-400')
  })

  it('renders a form for adding a new project', () => {
    mockUsePathname.mockReturnValue('/ws-1/proj-1')

    render(<Sidebar {...defaultProps} />)

    expect(screen.getByRole('textbox')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /add project/i })).toBeInTheDocument()
  })

  it('renders the workspace name', () => {
    mockUsePathname.mockReturnValue('/ws-1/proj-1')

    render(<Sidebar {...defaultProps} />)

    expect(screen.getByText('My Workspace')).toBeInTheDocument()
  })
})
