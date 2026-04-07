import React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('next/navigation', () => ({
  usePathname: vi.fn(),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) =>
    React.createElement('a', { href, className }, children),
}))

vi.mock('@/actions/project', () => ({
  createProject: vi.fn(),
}))

import { usePathname } from 'next/navigation'
import { Sidebar } from '@/components/shell/Sidebar'

const mockUsePathname = vi.mocked(usePathname)

const sampleProjects = [
  { id: 'proj-1', name: 'Project Alpha' },
  { id: 'proj-2', name: 'Project Beta' },
]

beforeEach(() => {
  vi.clearAllMocks()
})

describe('Sidebar', () => {
  it('renders list of projects as links to /[workspaceId]/[projectId]', () => {
    mockUsePathname.mockReturnValue('/ws-1/proj-1')

    render(<Sidebar workspaceId="ws-1" projects={sampleProjects} />)

    expect(screen.getByRole('link', { name: 'Project Alpha' })).toHaveAttribute('href', '/ws-1/proj-1')
    expect(screen.getByRole('link', { name: 'Project Beta' })).toHaveAttribute('href', '/ws-1/proj-2')
  })

  it('highlights the active project link with bg-gray-700 and text-white', () => {
    mockUsePathname.mockReturnValue('/ws-1/proj-1')

    render(<Sidebar workspaceId="ws-1" projects={sampleProjects} />)

    const activeLink = screen.getByRole('link', { name: 'Project Alpha' })
    expect(activeLink.className).toContain('bg-gray-700')
    expect(activeLink.className).toContain('text-white')
  })

  it('does NOT highlight inactive project links with bg-gray-700', () => {
    mockUsePathname.mockReturnValue('/ws-1/proj-2')

    render(<Sidebar workspaceId="ws-1" projects={sampleProjects} />)

    const inactiveLink = screen.getByRole('link', { name: 'Project Alpha' })
    expect(inactiveLink.className).not.toContain('bg-gray-700')
    expect(inactiveLink.className).toContain('text-gray-400')
  })

  it('renders a form for adding a new project', () => {
    mockUsePathname.mockReturnValue('/ws-1/proj-1')

    render(<Sidebar workspaceId="ws-1" projects={sampleProjects} />)

    expect(screen.getByRole('textbox')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /add project/i })).toBeInTheDocument()
  })
})
