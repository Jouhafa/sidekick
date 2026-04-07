import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ConvertToTaskButton } from '@/components/chat/ConvertToTaskButton'

// ---------------------------------------------------------------------------
// Mock createTask server action
// ---------------------------------------------------------------------------
vi.mock('@/actions/task', () => ({
  createTask: vi.fn(),
}))

// ---------------------------------------------------------------------------
// Default props
// ---------------------------------------------------------------------------
const defaultProps = {
  messageContent: 'We need to fix the login bug',
  messageId: 'msg-123',
  projectId: 'proj-1',
  workspaceId: 'ws-1',
  isConverted: false,
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe('ConvertToTaskButton', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders a "Make task" button when isConverted=false', () => {
    render(<ConvertToTaskButton {...defaultProps} />)
    expect(screen.getByRole('button', { name: /make task/i })).toBeTruthy()
  })

  it('clicking the button opens the panel (form becomes visible)', () => {
    render(<ConvertToTaskButton {...defaultProps} />)
    const button = screen.getByRole('button', { name: /make task/i })
    fireEvent.click(button)
    // Panel should now be visible — look for the title input
    expect(screen.getByRole('textbox', { name: /title/i })).toBeTruthy()
  })

  it('the panel title input is pre-filled with the messageContent prop value', () => {
    render(<ConvertToTaskButton {...defaultProps} />)
    fireEvent.click(screen.getByRole('button', { name: /make task/i }))
    const titleInput = screen.getByRole('textbox', { name: /title/i })
    expect((titleInput as HTMLInputElement).value).toBe('We need to fix the login bug')
  })

  it('the panel has a cancel button that closes it without submitting', () => {
    render(<ConvertToTaskButton {...defaultProps} />)
    fireEvent.click(screen.getByRole('button', { name: /make task/i }))
    // Panel is open
    expect(screen.getByRole('textbox', { name: /title/i })).toBeTruthy()
    // Click cancel
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }))
    // Panel should be gone
    expect(screen.queryByRole('textbox', { name: /title/i })).toBeNull()
    // Make task button should be back
    expect(screen.getByRole('button', { name: /make task/i })).toBeTruthy()
  })

  it('does not render the "Make task" button when isConverted=true; renders a "Task created" indicator instead', () => {
    render(<ConvertToTaskButton {...defaultProps} isConverted={true} />)
    expect(screen.queryByRole('button', { name: /make task/i })).toBeNull()
    expect(screen.getByText(/task created/i)).toBeTruthy()
  })
})
