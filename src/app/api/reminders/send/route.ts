/**
 * /api/reminders/send — Vercel Cron endpoint
 *
 * Required environment variables:
 *   CRON_SECRET           — shared secret; Vercel sets Authorization: Bearer <secret> automatically
 *   TWILIO_ACCOUNT_SID    — Twilio account SID (starts with AC...)
 *   TWILIO_AUTH_TOKEN     — Twilio auth token
 *   TWILIO_WHATSAPP_FROM  — Twilio WhatsApp sender (format: "whatsapp:+14155238886")
 *
 * Triggered hourly by Vercel Cron (see vercel.json).
 * Uses service role client to bypass RLS — no user session involved.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import twilio from 'twilio'

export async function GET(request: NextRequest) {
  // 1. Verify CRON_SECRET authorization
  const authHeader = request.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // 2. Verify Twilio env vars are set before doing any DB work
  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const fromNumber = process.env.TWILIO_WHATSAPP_FROM

  if (!accountSid || !authToken || !fromNumber) {
    return NextResponse.json(
      {
        error: 'Twilio environment variables not configured',
        missing: [
          !accountSid && 'TWILIO_ACCOUNT_SID',
          !authToken && 'TWILIO_AUTH_TOKEN',
          !fromNumber && 'TWILIO_WHATSAPP_FROM',
        ].filter(Boolean),
      },
      { status: 503 }
    )
  }

  // 3. Get today's date in YYYY-MM-DD format (local server time)
  const today = new Date().toISOString().slice(0, 10)

  // 4. Query tasks due today with reminder_sent = false and an assignee
  const serviceClient = createServiceClient()
  const { data: tasks, error: tasksError } = await serviceClient
    .from('tasks')
    .select('id, title, assignee_id')
    .eq('due_date', today)
    .eq('reminder_sent', false)
    .not('assignee_id', 'is', null)

  if (tasksError) {
    console.error('[reminders/send] Failed to query tasks:', tasksError)
    return NextResponse.json({ error: 'Database error' }, { status: 500 })
  }

  if (!tasks || tasks.length === 0) {
    return NextResponse.json({ sent: 0, skipped: 0, errors: [] })
  }

  // 5. Send reminders
  const twilioClient = twilio(accountSid, authToken)
  let sent = 0
  let skipped = 0
  const errors: string[] = []

  for (const task of tasks) {
    // Look up assignee's WhatsApp profile
    const { data: profile } = await serviceClient
      .from('user_profiles')
      .select('whatsapp_number, is_whatsapp_connected')
      .eq('id', task.assignee_id!)
      .single()

    // Skip if not connected or no number
    if (!profile || !profile.is_whatsapp_connected || !profile.whatsapp_number) {
      skipped++
      continue
    }

    // Attempt to send WhatsApp message
    try {
      await twilioClient.messages.create({
        from: fromNumber,
        to: `whatsapp:${profile.whatsapp_number}`,
        body: `🔔 Reminder: '${task.title}' is due today. — Sidekick`,
      })

      // Mark reminder as sent only on success
      const { error: updateError } = await serviceClient
        .from('tasks')
        .update({ reminder_sent: true })
        .eq('id', task.id)

      if (updateError) {
        console.error(`[reminders/send] Failed to mark reminder_sent for task ${task.id}:`, updateError)
        errors.push(`task:${task.id} — db update failed after send`)
      } else {
        sent++
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      console.error(`[reminders/send] Twilio send failed for task ${task.id}:`, message)
      errors.push(`task:${task.id} — ${message}`)
      // Do NOT set reminder_sent = true on failure
    }
  }

  return NextResponse.json({ sent, skipped, errors })
}
