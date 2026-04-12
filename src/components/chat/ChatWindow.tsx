'use client'
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { MessageBubble } from '@/components/chat/MessageBubble'
import { TypingIndicator } from '@/components/chat/TypingIndicator'
import type { Database } from '@/types/database.types'

type Message = Database['public']['Tables']['messages']['Row']

interface Props {
  projectId: string
  workspaceId: string
  currentUserId: string
  initialMessages: Message[]
  profileMap: Record<string, { displayName: string }>
  onNewMessage?: () => void
}

export function ChatWindow({
  projectId,
  workspaceId,
  currentUserId,
  initialMessages,
  profileMap,
  onNewMessage,
}: Props) {
  const supabase = createClient()
  const [messages, setMessages] = useState<Message[]>(initialMessages)
  const [input, setInput] = useState('')
  const [otherTyping, setOtherTyping] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Derive the "other" user's display name from profileMap
  const otherUserId = Object.keys(profileMap).find((id) => id !== currentUserId)
  const otherName = otherUserId ? (profileMap[otherUserId]?.displayName ?? 'Someone') : 'Someone'

  // Reset messages and subscribe to new project channel on projectId change
  useEffect(() => {
    setMessages(initialMessages)

    const channel = supabase
      .channel(`chat:${projectId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `project_id=eq.${projectId}`,
        },
        (payload) => {
          const newMsg = payload.new as Message
          setMessages((prev) => {
            // Dedup: don't add if we already have a message with this id
            if (prev.some((m) => m.id === newMsg.id)) return prev
            return [...prev, newMsg]
          })
          // Notify parent of incoming message from someone else
          if (newMsg.sender_id !== currentUserId) {
            onNewMessage?.()
          }
        }
      )
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<{ typing: boolean; userId: string }>()
        const others = Object.values(state).flat().filter((p) => p.userId !== currentUserId)
        setOtherTyping(others.some((p) => p.typing))
      })
      .subscribe()

    channelRef.current = channel

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
        typingTimeoutRef.current = null
      }
      channel.untrack()
      supabase.removeChannel(channel)
    }
  }, [projectId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (messagesEndRef.current && typeof messagesEndRef.current.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages])

  function handleInputChange(value: string) {
    setInput(value)
    channelRef.current?.track({ typing: true, userId: currentUserId })
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    typingTimeoutRef.current = setTimeout(() => {
      channelRef.current?.track({ typing: false, userId: currentUserId })
    }, 2000)
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    const content = input.trim()
    if (!content) return

    const tempId = crypto.randomUUID()
    const optimisticMsg: Message = {
      id: tempId,
      project_id: projectId,
      workspace_id: workspaceId,
      sender_id: currentUserId,
      content,
      converted_to_task_id: null,
      created_at: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, optimisticMsg])
    setInput('')

    const { data: inserted, error } = await supabase.from('messages').insert({
      project_id: projectId,
      workspace_id: workspaceId,
      sender_id: currentUserId,
      content,
    }).select().single()

    if (error) {
      // Roll back the optimistic message on error
      setMessages((prev) => prev.filter((m) => m.id !== tempId))
    } else if (inserted) {
      // Replace temp message with the real DB row so realtime dedup works correctly
      setMessages((prev) => prev.map((m) => m.id === tempId ? inserted : m))
    }
  }

  return (
    <div className="flex flex-col h-full bg-gray-900">
      {/* Message list */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <p className="text-sm text-gray-500 text-center py-8">
              say hi 👋
            </p>
          </div>
        )}
        {messages.map((msg) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            isOwn={msg.sender_id === currentUserId}
            displayName={
              profileMap[msg.sender_id ?? '']?.displayName ?? 'Someone'
            }
            projectId={projectId}
            workspaceId={workspaceId}
          />
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Typing indicator */}
      <TypingIndicator otherTyping={otherTyping} otherName={otherName} />

      {/* Input area */}
      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 px-4 py-3 border-t border-gray-800"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 bg-gray-800 text-gray-100 rounded-full px-4 py-2 text-sm outline-none placeholder-gray-500 focus:ring-1 focus:ring-violet-500"
        />
        <button
          type="submit"
          disabled={!input.trim()}
          className="bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-sm font-medium px-4 py-2 rounded-full transition-colors"
        >
          Send
        </button>
      </form>
    </div>
  )
}
