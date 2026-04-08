'use client'
import type { Database } from '@/types/database.types'
import { ConvertToTaskButton } from '@/components/chat/ConvertToTaskButton'

type Message = Database['public']['Tables']['messages']['Row']

interface Props {
  message: Message
  isOwn: boolean
  displayName: string
  projectId: string
  workspaceId: string
}

export function MessageBubble({ message, isOwn, displayName, projectId, workspaceId }: Props) {
  return (
    <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} mb-2`}>
      <div className="group relative">
        {!isOwn && (
          <p className="text-xs text-amber-400 font-semibold mb-1 ml-1">{displayName}</p>
        )}
        <div
          className={`
            max-w-xs lg:max-w-md px-4 py-2 rounded-2xl text-sm
            ${isOwn
              ? 'bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white rounded-br-sm'
              : 'bg-amber-500 text-gray-900 rounded-bl-sm'}
          `}
        >
          {message.content}
        </div>
        <span className="absolute bottom-full mb-1 text-xs text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          {new Date(message.created_at).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
        <ConvertToTaskButton
          messageContent={message.content}
          messageId={message.id}
          projectId={projectId}
          workspaceId={workspaceId}
          isConverted={message.converted_to_task_id !== null}
        />
      </div>
    </div>
  )
}
