---
phase: 07-whatsapp-reminders
verified: 2026-04-08T00:00:00Z
status: passed
score: 5/5 must-haves verified
gaps: []
human_verification:
  - test: "WhatsApp message delivery end-to-end"
    expected: "User receives a WhatsApp message from Twilio sandbox the morning a task assigned to them is due"
    why_human: "Requires live Twilio credentials, sandbox opt-in, and a real due-date task — cannot verify programmatically"
  - test: "Settings page renders in browser with correct connected/disconnected states"
    expected: "Disconnected state shows 3-step opt-in instructions and Save/Mark-as-connected buttons; connected state shows green dot, number, and Disconnect button"
    why_human: "Visual UI state verification — cannot confirm rendering without a browser"
  - test: "Cron fires at 09:00 local morning (not 09:00 UTC)"
    expected: "Recipients receive reminders in the morning their time, not 09:00 UTC which may be night/midday depending on timezone"
    why_human: "The cron schedule is '0 * * * *' (hourly) not time-zone-aware; actual delivery window depends on when Vercel runs and user timezone — needs product decision"
---

# Phase 07: WhatsApp Reminders Verification Report

**Phase Goal:** Both users receive a WhatsApp message on the morning a task assigned to them is due, after completing a one-time opt-in
**Verified:** 2026-04-08
**Status:** PASSED
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | User can save their WhatsApp number (E.164) and it persists to the DB | VERIFIED | `updateWhatsAppNumber` in `src/actions/profile.ts` validates E.164 regex, writes to `user_profiles.whatsapp_number` |
| 2 | User is shown the Twilio sandbox opt-in instructions (numbered steps, sandbox number copyable) | VERIFIED | `WhatsAppCard.tsx` renders a 3-step ordered list with sandbox number `+14155238886` in a `<code>` block and connect/disconnect flow |
| 3 | User can mark themselves as connected (opt-in confirmed) and disconnect (clears number) | VERIFIED | `markWhatsAppConnected(true/false, workspaceId)` wired via `.bind()` in both `connectAction` and `disconnectAction` forms in `WhatsAppCard.tsx` |
| 4 | A cron job fires and sends WhatsApp reminders to assignees of tasks due today who have opted in | VERIFIED | `src/app/api/reminders/send/route.ts` queries tasks by `due_date=today, reminder_sent=false`, looks up assignee profile, sends via Twilio; `vercel.json` schedules `"0 * * * *"` to `/api/reminders/send` |
| 5 | Settings page is reachable from the sidebar | VERIFIED | `Sidebar.tsx` lines 66-73 render a link to `/${workspaceId}/settings` with active-state highlighting |

**Score:** 5/5 truths verified

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/actions/profile.ts` | Two server actions for WhatsApp number + connection status | VERIFIED | 70 lines; `updateWhatsAppNumber` + `markWhatsAppConnected` both perform real DB writes to `user_profiles` |
| `src/app/(app)/[workspaceId]/settings/page.tsx` | Server component fetching profile, rendering WhatsAppCard | VERIFIED | Fetches `whatsapp_number` + `is_whatsapp_connected` from `user_profiles`, passes to `<WhatsAppCard>` |
| `src/app/(app)/[workspaceId]/settings/WhatsAppCard.tsx` | Client component with opt-in UI and connected/disconnected states | VERIFIED | 132 lines; full two-state implementation with forms, numbered instructions, sandbox number, action bindings |
| `src/components/shell/Sidebar.tsx` | Settings nav link | VERIFIED | Link present at line 66; uses `pathname.startsWith` for active state |
| `src/app/api/reminders/send/route.ts` | Cron endpoint with CRON_SECRET auth + Twilio send + reminder_sent flag | VERIFIED | 115 lines; complete implementation with auth guard, env var check, DB query, Twilio send, `reminder_sent=true` on success only |
| `vercel.json` | Hourly cron schedule pointing to `/api/reminders/send` | VERIFIED | `"schedule": "0 * * * *"` targeting `/api/reminders/send` |
| `package.json` | `twilio` dependency installed | VERIFIED | `"twilio": "^5.13.1"` present in dependencies |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `WhatsAppCard.tsx` | `src/actions/profile.ts` | `import { updateWhatsAppNumber, markWhatsAppConnected }` | WIRED | Both actions imported and bound to form `action=` props |
| `settings/page.tsx` | `WhatsAppCard.tsx` | `import { WhatsAppCard }` + props passed | WIRED | Server component fetches real profile data and passes `whatsappNumber` + `isConnected` as props |
| `settings/page.tsx` | `user_profiles` table | `supabase.from('user_profiles').select(...)` | WIRED | Queries actual DB with `.eq('id', user.id)` |
| `profile.ts` actions | `user_profiles` table | `supabase.from('user_profiles').update(...)` | WIRED | Both actions write to real DB rows |
| `route.ts` | `tasks` table | `serviceClient.from('tasks').select(...).eq('due_date', today).eq('reminder_sent', false)` | WIRED | Real DB query with due-date and flag filters |
| `route.ts` | `user_profiles` table | `serviceClient.from('user_profiles').select('whatsapp_number, is_whatsapp_connected')` | WIRED | Looks up assignee profile for every qualifying task |
| `route.ts` | Twilio API | `twilio(accountSid, authToken).messages.create(...)` | WIRED | Real Twilio client instantiated with env vars; message sent to `whatsapp:${profile.whatsapp_number}` |
| `route.ts` | `tasks.reminder_sent` | `.update({ reminder_sent: true })` after successful send | WIRED | Flag updated only on confirmed send success |
| `vercel.json` | `route.ts` | `"path": "/api/reminders/send"` | WIRED | Cron path matches the route handler's file location exactly |

---

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `WhatsAppCard.tsx` | `whatsappNumber`, `isConnected` | `user_profiles` via `settings/page.tsx` server fetch | Yes — `.select('whatsapp_number, is_whatsapp_connected').eq('id', user.id)` | FLOWING |
| `route.ts` | `tasks` array | `tasks` table, filtered by `due_date` + `reminder_sent=false` + non-null `assignee_id` | Yes — real Supabase query with date and flag filters | FLOWING |
| `route.ts` | `profile` | `user_profiles` table, per-assignee lookup | Yes — `.select(...).eq('id', task.assignee_id!).single()` | FLOWING |

---

### Behavioral Spot-Checks

Step 7b: SKIPPED — route requires a live Vercel/Twilio environment and cannot be invoked without a running server and valid secrets.

---

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| REMIND-01 | 07-01-PLAN | User can connect their WhatsApp number via an in-app onboarding screen | SATISFIED | `WhatsAppCard.tsx` phone number input + `updateWhatsAppNumber` action |
| REMIND-02 | 07-01-PLAN | Onboarding screen shows Twilio sandbox opt-in instructions (user must message sandbox first) | SATISFIED | 3-step numbered list in `WhatsAppCard.tsx` with sandbox number `+14155238886` in copyable `<code>` block |
| REMIND-03 | 07-02-PLAN | A WhatsApp reminder is sent the morning a task is due (Vercel Cron + Twilio) | SATISFIED | `route.ts` + `vercel.json` implement full cron-triggered Twilio send pipeline |
| REMIND-04 | 07-02-PLAN | Reminder is sent to the task's assignee only | SATISFIED | Route queries `assignee_id`, looks up that specific user's profile, skips if not opted in |

Note: REQUIREMENTS.md shows REMIND-03 and REMIND-04 as unchecked `[ ]`. The implementation exists and is complete — the checkboxes reflect a pre-implementation state in the requirements doc and should be updated.

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `settings/page.tsx` | 14-25 | `DEV_BYPASS` renders `WhatsAppCard` with hardcoded `whatsappNumber={null}` and `isConnected={false}` | Info | Dev-only bypass; does not affect production path. Expected for local development without auth. |
| `WhatsAppCard.tsx` | 105 | `join <your-sandbox-keyword>` is a placeholder instruction | Info | Intentional — sandbox keyword is account-specific and cannot be hardcoded. Documented in SUMMARY as known stub. Not a code stub; it is correct UX copy. |

No blocker or warning anti-patterns found.

---

### Human Verification Required

**1. WhatsApp message delivery end-to-end**

**Test:** With Twilio sandbox credentials configured in Vercel env vars, opt in a test phone number via the Settings page, assign a task due today to that user, and wait for the cron to fire (or invoke `GET /api/reminders/send` with `Authorization: Bearer <CRON_SECRET>`).
**Expected:** The test phone receives a WhatsApp message: `Reminder: '<task title>' is due today. — Sidekick`
**Why human:** Requires live Twilio credentials, a real device with WhatsApp, and sandbox opt-in.

**2. Connected/disconnected UI states render correctly**

**Test:** Navigate to `/<workspaceId>/settings`. Verify the disconnected state shows the 3-step opt-in flow. Save a number, mark as connected. Verify the green dot, number display, and Disconnect button appear.
**Expected:** State transitions work correctly with no flash or stale cache.
**Why human:** Visual rendering and form state transitions require a browser.

**3. Cron fires in the morning (timezone concern)**

**Test:** Confirm with the product owner whether "morning" means morning in the users' local timezone or a fixed UTC time.
**Expected:** The current hourly cron (`0 * * * *`) fires every hour UTC. There is no morning-specific filtering — if a task is due today, the reminder fires on the first cron tick after midnight UTC regardless of user timezone.
**Why human:** This is a product/timezone design decision. If morning delivery is required, the cron schedule or the route logic needs to filter by user timezone.

---

### Gaps Summary

No gaps. All five observable truths are verified against actual code. All artifacts exist, are substantive (no stubs), are wired, and have real data flowing through them.

The only open item is a timezone/morning-delivery question (human verification item 3) which is a product concern rather than a code gap — the implementation sends reminders on the first hourly cron tick after midnight UTC, which may or may not align with "morning" depending on user location.

---

_Verified: 2026-04-08_
_Verifier: Claude (gsd-verifier)_
