---
phase: "07"
plan: "01"
subsystem: whatsapp-reminders
tags: [settings, whatsapp, profile, server-actions, sidebar]
dependency_graph:
  requires: []
  provides: [profile-actions, settings-page, sidebar-settings-link]
  affects: [sidebar, workspace-layout]
tech_stack:
  added: []
  patterns:
    - Server action with .bind() for passing non-FormData args (markWhatsAppConnected)
    - Server component fetches profile, passes to Client Component for form interactivity
    - E.164 regex validation in server action before DB write
key_files:
  created:
    - src/actions/profile.ts
    - src/app/(app)/[workspaceId]/settings/page.tsx
    - src/app/(app)/[workspaceId]/settings/WhatsAppCard.tsx
  modified:
    - src/components/shell/Sidebar.tsx
decisions:
  - markWhatsAppConnected uses .bind() to pass (connected, workspaceId) before form action — avoids hidden inputs for boolean
  - Disconnect action clears whatsapp_number to null alongside resetting is_whatsapp_connected
  - WhatsAppCard split from page.tsx to preserve Server Component data-fetching while enabling form interactivity
metrics:
  duration: "18 minutes"
  completed_date: "2026-04-08"
  tasks_completed: 3
  files_created: 3
  files_modified: 1
---

# Phase 7 Plan 1: Profile Settings Page + WhatsApp Opt-in UI Summary

**One-liner:** WhatsApp settings page with Twilio sandbox opt-in flow: phone number save, numbered instructions, mark-connected toggle, and sidebar Settings link.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Profile update server actions | 4a8124c | src/actions/profile.ts |
| 2 | Settings page (server + client) | d7b9c1c | src/app/(app)/[workspaceId]/settings/page.tsx, WhatsAppCard.tsx |
| 3 | Settings sidebar link | fb1767e | src/components/shell/Sidebar.tsx |

## What Was Built

### Task 1: `src/actions/profile.ts`

Two server actions following the established `createClient()` + `getUser()` + `redirect('/login')` pattern:

- `updateWhatsAppNumber(formData)` — validates E.164 format (`/^\+\d{7,15}$/`), updates `user_profiles.whatsapp_number`
- `markWhatsAppConnected(connected, workspaceId)` — sets `is_whatsapp_connected`; when `false`, also clears `whatsapp_number` to `null`

Both revalidate `/${workspaceId}/settings`.

### Task 2: Settings Page

- `settings/page.tsx` — Server Component that fetches `user_profiles` (whatsapp_number, is_whatsapp_connected) and renders `<WhatsAppCard>`
- `settings/WhatsAppCard.tsx` — Client Component with two states:
  - **Not connected:** phone number input + "Save number", numbered Twilio sandbox opt-in instructions (sandbox number `+14155238886` in copyable `<code>` block, keyword placeholder documented), "Mark as connected" form
  - **Connected:** green dot, number display, "Disconnect" button that clears number

### Task 3: Sidebar Settings Link

Settings link added at the bottom of the sidebar below the "New project" form, separated by a top border. Uses `pathname.startsWith(/${workspaceId}/settings)` for active highlighting, consistent with existing project nav item styling.

## Deviations from Plan

None — plan executed exactly as written.

## Known Stubs

- Sandbox keyword shown as `join <your-sandbox-keyword>` with a note to retrieve it from the Twilio Console. This is intentional — the keyword is account-specific and cannot be hardcoded. Users retrieve it once from their dashboard.

## Self-Check: PASSED

- FOUND: src/actions/profile.ts
- FOUND: src/app/(app)/[workspaceId]/settings/page.tsx
- FOUND: src/app/(app)/[workspaceId]/settings/WhatsAppCard.tsx
- FOUND commit 4a8124c (Task 1)
- FOUND commit d7b9c1c (Task 2)
- FOUND commit fb1767e (Task 3)
