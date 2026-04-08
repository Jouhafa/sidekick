'use client'

import { useRef } from 'react'
import { updateWhatsAppNumber, markWhatsAppConnected } from '@/actions/profile'

const TWILIO_SANDBOX_NUMBER = '+14155238886'

type Props = {
  workspaceId: string
  whatsappNumber: string | null
  isConnected: boolean
}

export function WhatsAppCard({ workspaceId, whatsappNumber, isConnected }: Props) {
  const formRef = useRef<HTMLFormElement>(null)

  const connectAction = markWhatsAppConnected.bind(null, true, workspaceId)
  const disconnectAction = markWhatsAppConnected.bind(null, false, workspaceId)

  if (isConnected) {
    return (
      <div className="bg-gray-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-400 shrink-0" />
          <h2 className="text-base font-semibold text-white">WhatsApp Reminders</h2>
        </div>
        <p className="text-sm text-gray-400">
          Connected:{' '}
          <span className="text-white font-medium">{whatsappNumber}</span>
        </p>
        <p className="text-xs text-gray-500">
          You will receive a WhatsApp reminder on the morning a task assigned to you is due.
        </p>
        <form action={disconnectAction}>
          <button
            type="submit"
            className="px-4 py-2 text-sm bg-gray-700 hover:bg-gray-600 text-red-400 hover:text-red-300 rounded-lg transition-colors"
          >
            Disconnect
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="bg-gray-800 rounded-xl p-6 space-y-5">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-gray-500 shrink-0" />
        <h2 className="text-base font-semibold text-white">WhatsApp Reminders</h2>
      </div>
      <p className="text-sm text-gray-400">
        Connect your WhatsApp number to receive a reminder on the morning a task assigned
        to you is due.
      </p>

      {/* Step 1: Save phone number */}
      <form ref={formRef} action={updateWhatsAppNumber} className="space-y-3">
        <input type="hidden" name="workspaceId" value={workspaceId} />
        <label className="block text-sm font-medium text-gray-300">
          Your WhatsApp number
        </label>
        <div className="flex gap-2">
          <input
            name="whatsapp_number"
            type="tel"
            defaultValue={whatsappNumber ?? ''}
            placeholder="+1234567890"
            required
            className="flex-1 px-3 py-2 text-sm bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
          <button
            type="submit"
            className="px-4 py-2 text-sm bg-violet-600 hover:bg-violet-500 text-white rounded-lg transition-colors font-medium"
          >
            Save number
          </button>
        </div>
      </form>

      {/* Opt-in instructions */}
      <div className="space-y-3">
        <p className="text-sm font-medium text-gray-300">
          Then follow these steps to opt in to the sandbox:
        </p>
        <ol className="space-y-3 text-sm text-gray-400">
          <li className="flex gap-3">
            <span className="flex-none w-5 h-5 rounded-full bg-gray-700 text-gray-300 text-xs flex items-center justify-center font-semibold">
              1
            </span>
            <span>
              Save this number in your phone:{' '}
              <code className="px-1.5 py-0.5 rounded bg-gray-900 text-violet-300 text-xs select-all">
                {TWILIO_SANDBOX_NUMBER}
              </code>
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex-none w-5 h-5 rounded-full bg-gray-700 text-gray-300 text-xs flex items-center justify-center font-semibold">
              2
            </span>
            <span>
              Send this message to that number via WhatsApp:{' '}
              <code className="px-1.5 py-0.5 rounded bg-gray-900 text-violet-300 text-xs select-all">
                join &lt;your-sandbox-keyword&gt;
              </code>
              <span className="block mt-1 text-xs text-gray-500">
                Get your sandbox keyword from the Twilio Console under Messaging &rarr; Try it out &rarr; Send a WhatsApp message.
              </span>
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex-none w-5 h-5 rounded-full bg-gray-700 text-gray-300 text-xs flex items-center justify-center font-semibold">
              3
            </span>
            <span>Once you get a reply from WhatsApp, click &ldquo;Mark as connected&rdquo; below.</span>
          </li>
        </ol>
      </div>

      {/* Mark as connected */}
      <form action={connectAction}>
        <button
          type="submit"
          className="w-full px-4 py-2.5 text-sm bg-violet-600 hover:bg-violet-500 text-white rounded-lg transition-colors font-medium"
        >
          Mark as connected
        </button>
      </form>
    </div>
  )
}
