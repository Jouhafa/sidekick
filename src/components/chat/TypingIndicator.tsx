'use client'

interface Props {
  otherTyping: boolean
  otherName: string
}

export function TypingIndicator({ otherTyping, otherName }: Props) {
  if (!otherTyping) return null
  return (
    <div className="flex items-center gap-1 px-4 py-1 text-xs text-gray-400">
      <span className="flex gap-0.5">
        <span className="animate-bounce" style={{ animationDelay: '0ms' }}>·</span>
        <span className="animate-bounce" style={{ animationDelay: '150ms' }}>·</span>
        <span className="animate-bounce" style={{ animationDelay: '300ms' }}>·</span>
      </span>
      <span>{otherName} is typing...</span>
    </div>
  )
}
