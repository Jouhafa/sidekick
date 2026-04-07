import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { TypingIndicator } from '@/components/chat/TypingIndicator'

describe('TypingIndicator', () => {
  it('renders nothing when otherTyping=false', () => {
    const { container } = render(
      <TypingIndicator otherTyping={false} otherName="Alex" />
    )
    expect(container.firstChild).toBeNull()
  })

  it('renders a visible element when otherTyping=true and otherName is provided', () => {
    const { container } = render(
      <TypingIndicator otherTyping={true} otherName="Alex" />
    )
    expect(container.firstChild).toBeTruthy()
  })

  it('includes the otherName prop in displayed text', () => {
    render(<TypingIndicator otherTyping={true} otherName="Alex" />)
    expect(screen.getByText(/Alex is typing/i)).toBeTruthy()
  })
})
