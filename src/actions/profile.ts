'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'

/**
 * Update the current user's WhatsApp number in user_profiles.
 * Expects formData to contain:
 *   - workspaceId: string (hidden field)
 *   - whatsapp_number: string (E.164 format, e.g. +1234567890)
 */
export async function updateWhatsAppNumber(formData: FormData) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const workspaceId = formData.get('workspaceId') as string
  const whatsappNumber = (formData.get('whatsapp_number') as string)?.trim()

  if (!whatsappNumber) throw new Error('Phone number is required')

  // Basic E.164 validation: starts with +, followed by 7–15 digits
  if (!/^\+\d{7,15}$/.test(whatsappNumber)) {
    throw new Error('Phone number must be in E.164 format (e.g. +1234567890)')
  }

  const { error } = await supabase
    .from('user_profiles')
    .update({ whatsapp_number: whatsappNumber, updated_at: new Date().toISOString() })
    .eq('id', user.id)

  if (error) throw new Error('Failed to save WhatsApp number')

  revalidatePath(`/${workspaceId}/settings`)
}

/**
 * Mark the current user's WhatsApp as connected (or disconnected).
 * When disconnecting, clears the stored phone number as well.
 */
export async function markWhatsAppConnected(
  connected: boolean,
  workspaceId: string
) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const updatePayload = connected
    ? { is_whatsapp_connected: true, updated_at: new Date().toISOString() }
    : {
        is_whatsapp_connected: false,
        whatsapp_number: null,
        updated_at: new Date().toISOString(),
      }

  const { error } = await supabase
    .from('user_profiles')
    .update(updatePayload)
    .eq('id', user.id)

  if (error) throw new Error('Failed to update WhatsApp connection status')

  revalidatePath(`/${workspaceId}/settings`)
}
