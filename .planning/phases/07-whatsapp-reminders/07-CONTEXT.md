# Phase 7: WhatsApp Reminders - Context

**Gathered:** 2026-04-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Both users can connect their WhatsApp number via a profile settings page and receive a reminder message on the morning a task assigned to them is due. Opt-in is one-time via Twilio sandbox instructions. Reminders sent hourly via Vercel Cron with a `reminder_sent` flag preventing double-send.

</domain>

<decisions>
## Implementation Decisions

### Settings Page Navigation
- URL: `/[workspaceId]/settings` — workspace-scoped, consistent with existing routing
- Navigation: Sidebar link "Settings" at the bottom of the sidebar
- Renders as a full-page replace (not modal or side panel)
- v1 content: single "WhatsApp Reminders" card — no other settings on the page

### Opt-in Onboarding UX
- Twilio sandbox instructions shown as numbered steps with sandbox number in a copyable code block
- WhatsApp number field always visible — user enters number, then follows opt-in steps
- `is_whatsapp_connected` set by user clicking "Mark as connected" — no automated verification (Twilio sandbox can't verify programmatically)
- Connected state: shows connected number + "Disconnect" button (clears number + resets flag)

### Reminder Message + Cron
- WhatsApp message body: `🔔 Reminder: '{task title}' is due today. — Sidekick`
- Vercel Cron: hourly schedule (`0 * * * *`) — free tier minimum, ±1 hour precision
- On Twilio send failure: log error, skip that task, continue — do NOT set `reminder_sent: true` on failure
- Required env vars: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`, `CRON_SECRET` — documented in route handler comments

### Claude's Discretion
- Exact Tailwind styling for the settings page (follow dark-mode conventions from existing components)
- Error messages for Twilio failures in the cron route
- Form validation feedback for invalid E.164 phone numbers

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/app/(app)/[workspaceId]/layout.tsx` — workspace layout with Sidebar; add Settings link here
- `src/components/shell/Sidebar.tsx` — add "Settings" nav item at bottom
- `user_profiles` table in database.types.ts — has `whatsapp_number`, `is_whatsapp_connected` fields already
- Server action pattern from `src/actions/task.ts` / `src/actions/goal.ts` — replicate for profile update

### Established Patterns
- Page fetches user via `supabase.auth.getUser()` + `supabase.from('user_profiles').select()`
- Sidebar is Client Component (usePathname); workspace layout passes data as props
- API routes: `/api/invites/accept/route.ts` — pattern for route handler auth and response

### Integration Points
- `src/app/(app)/[workspaceId]/settings/page.tsx` — new page (server component)
- `src/app/api/reminders/send/route.ts` — new API route with CRON_SECRET auth
- `vercel.json` — new file with crons config
- `src/components/shell/Sidebar.tsx` — add Settings link
- `src/types/database.types.ts` — already has `user_profiles` with `whatsapp_number` and `is_whatsapp_connected`

</code_context>

<specifics>
## Specific Ideas

No specific design references. Match existing dark-mode card style (same as GoalCard/TaskCard visual density).

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>
