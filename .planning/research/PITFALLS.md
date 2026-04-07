# Domain Pitfalls: Sidekick

**Stack:** Next.js 14 App Router + Supabase + Tiptap + Twilio WhatsApp + Vercel
**Project:** Two-user collaborative workspace (chat, tasks, notes, WhatsApp reminders)
**Researched:** 2026-04-07
**Confidence note:** WebSearch and WebFetch were unavailable. All findings are from training data (cutoff August 2025). Confidence levels reflect this — MEDIUM for well-documented behaviors, LOW for nuanced edge cases. Validate critical items against current official docs before implementing.

---

## 1. Supabase Realtime — Subscription Leaks, Channel Management, Reconnection

### CRITICAL: Subscription Leak on React Re-renders

**What goes wrong:** Every time a React component re-renders (route change, state update, StrictMode double-invoke), a new Supabase Realtime subscription is created without the old one being removed. After 30 minutes of normal usage, a user has dozens of zombie subscriptions consuming the free-tier channel limit (200 concurrent connections on Supabase free tier).

**Why it happens:** Developers call `supabase.channel('chat').on(...).subscribe()` inside `useEffect` without returning a cleanup function, or return an async cleanup that doesn't execute synchronously. React 18 StrictMode double-invokes effects in development, which doubles leaks and masks the production pattern.

**Consequences:** Duplicate messages appearing in chat (each subscription fires its own event handler), Supabase free-tier hitting the 200 concurrent realtime connection limit with just 2 users if they navigate frequently, WebSocket connection errors appearing in console.

**Warning signs:**
- Duplicate chat messages appearing in the UI
- `supabase.getChannels()` returns more channels than expected (call this in a dev console to audit)
- Console shows "too many connections" errors from Supabase
- Memory usage grows over time without leveling off

**Prevention:**
```typescript
useEffect(() => {
  const channel = supabase
    .channel(`chat:${projectId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `project_id=eq.${projectId}` }, handler)
    .subscribe();

  // CRITICAL: always return cleanup
  return () => {
    supabase.removeChannel(channel);
  };
}, [projectId]); // dependency array must include all filter values
```

**Phase relevance:** Phase where real-time chat is first built. If not caught here, compounds into every subsequent feature that uses subscriptions.

---

### CRITICAL: Channel Name Collisions Across Projects

**What goes wrong:** Using a generic channel name like `'chat'` or `'messages'` means all browser tabs, all projects, and all components subscribe to the same channel. Switching projects doesn't switch which messages you receive — you get messages from the previous project leaking into the new one.

**Why it happens:** Channel names feel like arbitrary strings so developers don't namespace them. Supabase Realtime's `filter` parameter on `postgres_changes` does scope DB events, but the channel itself is shared if the name is shared.

**Consequences:** Messages from Project A appear in Project B's chat after switching. Tasks updated in one project trigger re-renders in another. Extremely confusing debugging session.

**Warning signs:**
- Chat messages appear briefly then disappear after project switch
- Task updates in one project fire in another project's context
- Any "ghost data" after navigation

**Prevention:** Always include the entity ID in channel names: `chat:${projectId}`, `tasks:${projectId}`, `notes:${noteId}`. Treat channel names as namespaced keys, not labels.

**Phase relevance:** Multi-project workspace phase. Must be designed correctly from the first subscription, not retrofitted.

---

### MODERATE: Reconnection and Missed Events During Tab Re-focus

**What goes wrong:** When a user minimizes the browser or switches tabs for 5+ minutes, the WebSocket connection behind Supabase Realtime may be suspended by the browser. On re-focus, Supabase reconnects automatically — but any messages sent during the gap are **not replayed**. The user sees a stale chat with no indication they missed anything.

**Why it happens:** Supabase Realtime is push-only. It doesn't have a "catch up from timestamp" subscription mode. The Realtime server doesn't buffer missed events for reconnecting clients.

**Consequences:** Silent message loss. User B sends 3 messages while User A has their laptop asleep. User A wakes up, sees the chat as it was before sleep, no indication of new messages.

**Warning signs:** Hard to detect without end-to-end testing with network throttling. Specifically: open two windows, send messages in one, suspend the other window for 2 minutes, re-focus and observe.

**Prevention:** On Realtime reconnection (subscribe to the channel's status callback), fetch the last N messages from Postgres directly as a one-time query to "catch up":

```typescript
channel.on('system', {}, (status) => {
  if (status === 'SUBSCRIBED') {
    // Re-fetch last 50 messages on every reconnect to fill gaps
    fetchRecentMessages(projectId, lastSeenTimestamp);
  }
});
```

Alternatively, always load messages from DB on mount and only use Realtime for incremental new-message appending.

**Phase relevance:** Chat feature phase. Test with actual tab-switching before marking chat complete.

---

### MINOR: Supabase Free Tier Realtime Limits

**What goes wrong:** The Supabase free tier supports 200 concurrent Realtime connections and 2 million messages/month. With subscription leaks, this can be hit with 2 users. Even without leaks, each browser tab with multiple features (chat + tasks + notes all subscribed) uses 3+ connections per tab.

**Prevention:** Multiplex subscriptions where possible — one channel per project that listens to multiple tables, rather than one channel per table. Use `supabase.channel('project:${projectId}').on(...table: 'messages'...).on(...table: 'tasks'...).subscribe()`.

**Phase relevance:** Architecture phase — design channel topology before implementing individual features.

---

## 2. Tiptap Collaborative Notes — OT vs CRDT, Sync Conflicts, Saving

### CRITICAL: Tiptap Collaboration Requires a Y.js Provider — Not Optional

**What goes wrong:** Developers assume `@tiptap/extension-collaboration` handles sync between users automatically. It doesn't. The extension provides CRDT (Y.js) document management locally, but syncing between two clients requires a Y.js provider: either `y-websocket` (self-hosted), `liveblocks`, `PartyKit`, or Tiptap's own `HocusPocus` server. Without a provider, two users editing simultaneously will have their changes silently diverge — each sees a different version of the note with no merge.

**Why it happens:** The Tiptap docs make collaboration look simple (install extension, add to editor), but the provider step is documented separately and easy to miss. The editor appears to work perfectly when tested with a single user.

**Consequences:** Two users editing the same note simultaneously produce two divergent copies. No conflict resolution happens. On page reload, one user's changes are overwritten by whoever saved last (a classic "last write wins" race condition).

**Warning signs:**
- Testing only with a single browser window
- No WebSocket server in the architecture plan
- Tiptap collaboration "working" but no server-side component

**Prevention:** For Sidekick's 2-user case, the pragmatic approach is **not** to use Tiptap's real-time collaboration extension at all. Instead:
- Use standard Tiptap (no `@tiptap/extension-collaboration`)
- Implement optimistic locking: before saving, compare the note's `updated_at` timestamp from DB with the local copy's last-loaded timestamp
- Show a "note was updated while you were editing — reload to see latest" warning rather than silent overwrites
- Use Supabase Realtime to notify the other user that the note changed, so they can choose to reload

This avoids the need for a Y.js provider server entirely, keeping the stack free-tier viable.

**Phase relevance:** Notes feature phase. Architecture decision must be made before implementation begins.

---

### CRITICAL: Auto-Save Race Condition with Debouncing

**What goes wrong:** The obvious pattern is `editor.on('update', debounce(save, 1000))`. With two users, this creates a race: User A saves at T=0, User B (who loaded the note at T=-5s) saves at T=0.5 with stale base content, silently overwriting User A's changes.

**Why it happens:** Debounced auto-save doesn't know about concurrent editors. It just fires a `PUT /notes/:id` with the current document JSON, no version check.

**Consequences:** Silent data loss. User A types a paragraph, User B's auto-save fires 500ms later and deletes it. Neither user sees an error.

**Warning signs:**
- Save endpoint accepts the full document body with no version/etag check
- Two-window testing not done before shipping notes

**Prevention:**
1. Add `version` or `updated_at` column to the notes table
2. Save endpoint checks: `WHERE id = :id AND updated_at = :client_known_updated_at`
3. If rows updated = 0, return 409 Conflict
4. Client shows "Note was modified by someone else — your changes are queued" with a merge/overwrite choice
5. Supabase Realtime subscription on the note row notifies the "losing" user immediately

**Phase relevance:** Notes feature phase. Must be in the save API design from day one.

---

### MODERATE: Tiptap JSON vs HTML Storage

**What goes wrong:** Storing Tiptap content as HTML seems simpler (just call `editor.getHTML()`). But HTML is not reliably round-trippable — importing HTML back into Tiptap may lose formatting, table structure, or custom extensions' data. It also makes server-side processing (search indexing, WhatsApp message generation) fragile because you're parsing HTML.

**Prevention:** Store as Tiptap JSON (`editor.getJSON()`). The JSON format is the native representation, preserves all extension data, and is stable across Tiptap versions (with caveats on major version upgrades). Only convert to HTML at render time using Tiptap's server-side `generateHTML()` if needed for display outside the editor.

**Phase relevance:** Notes feature phase. Schema decision. Hard to migrate later.

---

### MINOR: Tiptap Table Extension Memory Usage

**What goes wrong:** Tiptap's table extension (`@tiptap/extension-table`) is computationally heavier than other extensions because it tracks cell positions. With very large tables (100+ rows), editor performance degrades visibly.

**Prevention:** For Sidekick's use case (side-project notes, not spreadsheets), this is unlikely to matter. Just be aware if users report sluggishness and tables are in scope — it's the table extension, not Tiptap generally.

**Phase relevance:** Notes feature — not a blocker, just an eventual performance note.

---

## 3. Next.js App Router + Supabase Auth — Cookies, Middleware, SSR

### CRITICAL: Using `@supabase/supabase-js` Directly in Server Components

**What goes wrong:** Developers install `@supabase/supabase-js` and call `createClient()` in Server Components or API routes. This creates an anonymous client that doesn't carry the user's session — every Supabase call is unauthenticated. RLS (Row Level Security) policies silently fail open or fail closed depending on configuration, and the developer has no idea why data isn't loading.

**Why it happens:** The `createClient` from `@supabase/supabase-js` is designed for browser use with localStorage-based sessions. The App Router requires a different client from `@supabase/ssr` that reads/writes session cookies through Next.js's cookie API.

**Consequences:** Server Components fetch data as anonymous (no user context), RLS blocks all queries, pages return empty data or 403s. OR worse: if RLS isn't configured, all data is returned to all users — a security hole.

**Warning signs:**
- `supabase.auth.getUser()` returns null in Server Components even when logged in
- Queries that work in the browser fail on the server
- Using `createBrowserClient` in a Server Component (compile-time error catches some of this, but not all)

**Prevention:** Use the `@supabase/ssr` package and follow Supabase's Next.js App Router guide exactly:
- `createServerClient` (from `@supabase/ssr`) for Server Components, Route Handlers, Server Actions — reads cookies via Next.js `cookies()`
- `createBrowserClient` (from `@supabase/ssr`) for Client Components — manages session in memory/cookie, not localStorage
- Never import from `@supabase/auth-helpers-nextjs` (deprecated, pre-App Router)

**Phase relevance:** Auth phase (earliest phase). Gets the client architecture wrong from day one if not caught.

---

### CRITICAL: Middleware Not Refreshing Sessions — Silent Auth Expiry

**What goes wrong:** Supabase JWTs expire every hour by default. The `@supabase/ssr` middleware is supposed to intercept every request and refresh the token if it's about to expire. If the middleware isn't configured correctly (wrong matcher, missing `updateSession()` call, not calling `supabase.auth.getUser()` in middleware), sessions expire silently — the user stays on the page but all Supabase calls start returning 401s.

**Why it happens:** Next.js middleware has specific configuration requirements. A common mistake is matching only `/api/*` routes and forgetting that Server Components also need refreshed sessions. Another common mistake is calling `getSession()` (which uses the cached token) instead of `getUser()` (which validates against Supabase's auth server) in middleware.

**Consequences:** User appears logged in (cookie still exists) but all data fetches fail silently after 1 hour. In a chat app, messages stop loading. Tasks appear to save but actually fail. The user has no indication they've been logged out.

**Warning signs:**
- App works perfectly for the first hour, then quietly breaks
- Network tab shows 401s on Supabase requests starting ~60 minutes after login
- Refreshing the page fixes everything (because reload triggers middleware correctly)

**Prevention:**
```typescript
// middleware.ts — CORRECT pattern
import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'

export async function middleware(request) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() { return request.cookies.getAll() },
      setAll(cookies) {
        cookies.forEach(({ name, value, options }) => {
          request.cookies.set(name, value)
          response.cookies.set(name, value, options)
        })
      }
    }
  });
  // MUST call getUser() not getSession() to validate and refresh
  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] // match ALL routes
}
```

**Phase relevance:** Auth phase. Test explicitly by leaving the app open for 70 minutes.

---

### MODERATE: Server Component vs Client Component Auth Mismatch

**What goes wrong:** A Server Component checks auth and renders content. A Client Component lower in the tree also checks auth but uses a stale browser-side session. The two are temporarily out of sync — the server says authenticated, the client hydrates and briefly shows "not logged in" before the client-side session loads.

**Prevention:** Establish a clear rule: Server Components own the auth gate (redirect unauthenticated users). Client Components receive the user as a prop or from a React Context that's populated server-side. Never have Client Components independently checking auth and redirecting — this causes flickers and hydration mismatches.

**Phase relevance:** Auth phase and any phase adding new protected pages.

---

### MODERATE: Hardcoding `service_role` Key in Client-Side Code

**What goes wrong:** The Supabase `service_role` key bypasses RLS entirely. Developers sometimes use it to "fix" RLS issues quickly during development, then forget to remove it. If it appears in any client-side bundle, it's exposed in the browser.

**Warning signs:** `SUPABASE_SERVICE_ROLE_KEY` referenced in any file under `app/` or `components/`. `next.config.js` exposing it via `env` (not `serverRuntimeConfig`).

**Prevention:** `service_role` key only in Server Actions, Route Handlers, or API routes. Never in `NEXT_PUBLIC_*` env vars. Run `grep -r "service_role" ./app ./components` before every deploy.

**Phase relevance:** Auth phase setup. Also: any phase where RLS is initially frustrating to debug.

---

## 4. Twilio WhatsApp Reminders — Sandbox, Scheduling, Retry Logic

### CRITICAL: Twilio Sandbox Requires Recipients to Opt In First

**What goes wrong:** The Twilio WhatsApp sandbox requires each recipient phone number to send a specific opt-in message to the sandbox number (`join [sandbox-keyword]`) before they can receive messages. This is mandatory, not optional. If a collaborator hasn't done this, every reminder silently fails — Twilio accepts the API call (returns 200), but the message is never delivered.

**Why it happens:** Sandbox is designed for testing, not production. It's a shared Twilio number with per-number opt-in. The API call succeeds because Twilio queues it, but delivery fails at the carrier level.

**Consequences:** Reminders appear to work (API returns success) but collaborators never receive them. No error surfaced to the app. Weeks of "working" reminder system that isn't actually working.

**Warning signs:**
- Twilio console shows messages as "sent" but recipient never receives them
- No `MessageSid` delivery status webhook configured (so failures are invisible)
- Collaborator hasn't completed the sandbox join flow

**Prevention:**
1. Build a "WhatsApp connection check" UI step during onboarding: "Send this message to [sandbox number] to enable reminders"
2. Store an `is_whatsapp_connected: boolean` per user, defaulting to false
3. Don't attempt reminder delivery until this flag is true
4. Optionally: call Twilio's fetch message API after sending and store the status

**Phase relevance:** WhatsApp reminders phase. Must be addressed before considering reminders "shipped."

---

### CRITICAL: No Scheduling Primitive — Must Build Your Own Queue

**What goes wrong:** Twilio has no native "send at time T" scheduling for WhatsApp (unlike some SMS services). Developers often try to solve this with `setTimeout` in a Next.js API route — which breaks instantly on Vercel because serverless functions are stateless and ephemeral. A scheduled reminder set for 9am tomorrow is gone after the function exits.

**Why it happens:** The "just call the API when the task is due" approach is intuitive but incompatible with serverless.

**Consequences:** Reminders never fire. No error visible. App appears to work during development (long-lived dev server), breaks completely on Vercel.

**Prevention:** Use one of:
1. **Supabase pg_cron + Database Function** (recommended for free tier): Create a cron job in Supabase that runs every minute, queries `tasks WHERE due_date <= now() AND reminder_sent = false AND status != 'shipped'`, and calls a Supabase Edge Function that calls Twilio. Entirely server-side, no external scheduler needed.
2. **Vercel Cron Jobs** (simple alternative): Define a cron route in `vercel.json` that runs every minute and does the same query. Free on Vercel's hobby tier (up to 2 cron jobs).
3. **Do not use**: `setTimeout`, `setInterval`, Redis queues (paid), or any in-process scheduler in a serverless environment.

**Phase relevance:** WhatsApp reminders phase. Architecture decision made before any Twilio code is written.

---

### MODERATE: Twilio Sandbox Message Template Restrictions

**What goes wrong:** The WhatsApp Business API (even sandbox) only allows free-form messages within a 24-hour window after the user last messaged you. Outside that window, you must use pre-approved message templates. For task reminders, if the user hasn't messaged your sandbox number recently, the reminder may be rejected.

**Why it happens:** WhatsApp's anti-spam policies require session windows. Twilio sandbox inherits this.

**Consequences:** Reminders fail silently after 24 hours of no user-initiated contact with the sandbox number.

**Prevention:** For a 2-person personal tool, this is manageable: have both users message the sandbox number during initial setup (the opt-in flow handles this). For ongoing use, if a reminder fails, log it and surface it in the UI ("Reminder delivery failed — your WhatsApp session may have expired"). The opt-in message restarts the 24-hour window.

**Phase relevance:** WhatsApp phase. Include in user-facing setup documentation.

---

### MODERATE: Twilio Webhook for Delivery Status Not Configured by Default

**What goes wrong:** Twilio sends delivery status callbacks (delivered, failed, undelivered) to a webhook URL. Without configuring this, the app has no visibility into whether reminders actually reached the user.

**Prevention:** Create a Route Handler at `/api/twilio/status` that receives Twilio's status callback and updates the task record (`reminder_delivered_at`, `reminder_status`). Configure the webhook URL in the Twilio console for your sandbox number. This enables the UI to show "Reminder sent ✓" vs "Reminder failed."

**Phase relevance:** WhatsApp phase. Not blocking for v1, but required for any confidence in reminder reliability.

---

### MINOR: Twilio Credentials in Environment Variables

**What goes wrong:** `TWILIO_AUTH_TOKEN` in a `NEXT_PUBLIC_*` env var, exposed to the browser. Anyone can then send WhatsApp messages as your Twilio account.

**Prevention:** Twilio API calls only in Route Handlers or Server Actions. `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` as server-only env vars (not `NEXT_PUBLIC_`). Standard practice, but easy to miss when shipping fast.

**Phase relevance:** WhatsApp phase setup.

---

## 5. Multi-Project Workspace — Data Isolation, Switching UX, Shared State

### CRITICAL: Row Level Security Not Scoped to Project

**What goes wrong:** RLS policies check `auth.uid() = user_id` but don't check `project_id`. A user with two projects can query messages from Project B while viewing Project A — or worse, the API doesn't check `project_id` and returns all messages across all the user's projects mixed together.

**Why it happens:** RLS policies are written incrementally. First policy: "user can see their own messages." Second feature (multi-project): nobody revisits the RLS policies.

**Consequences:** Data leakage between projects. Messages from Project A appear in Project B's chat. Task completion in one project triggers UI updates in another.

**Warning signs:**
- RLS policies reference only `auth.uid()` not `project_id`
- API queries don't include `project_id` filter
- Data from multiple projects appears in a single view

**Prevention:** Design RLS policies from the start with project scoping:
```sql
-- messages: user can only see messages in projects they belong to
CREATE POLICY "project members can see messages"
ON messages FOR SELECT
USING (
  project_id IN (
    SELECT project_id FROM project_members WHERE user_id = auth.uid()
  )
);
```

For Sidekick's 2-user model, this is simple — a `project_members` join table (or `owner_id` + `collaborator_id` columns on the project) is sufficient.

**Phase relevance:** Multi-project architecture phase. Must be in the DB schema design, not added later.

---

### CRITICAL: Global React State Not Cleared on Project Switch

**What goes wrong:** When a user switches from Project A to Project B, the chat messages, tasks, and notes from Project A remain in global state (Zustand/Context/useState). The new project's data loads and merges with the old data, or worse, the old data flashes briefly before being replaced.

**Why it happens:** State is initialized once and then updated incrementally. "Switch project" action updates the `currentProjectId` but doesn't reset the project-scoped data stores.

**Consequences:** User switches projects and briefly sees previous project's chat. Tasks from Project A appear checked in Project B. Notes from wrong project displayed.

**Warning signs:**
- No explicit "reset" action when `currentProjectId` changes
- State stores have no concept of which project their data belongs to
- Switching projects quickly causes mixed data

**Prevention:** Two approaches:
1. **Store data keyed by projectId**: `messages: { [projectId]: Message[] }` — switch project = just change the active key, no reset needed, data is implicitly isolated
2. **Reset on switch**: `currentProjectId` change triggers a store reset action that clears all project-scoped state before fetching new data

For Sidekick, approach 1 is preferable (also enables instant re-navigation back to a project with cached data).

**Phase relevance:** Multi-project phase. State architecture decision made before any project-switching UI is built.

---

### MODERATE: Supabase Realtime Subscriptions Not Switched on Project Change

**What goes wrong:** User is subscribed to `chat:project-a`. They switch to Project B. The code creates a new subscription for `chat:project-b` but never removes the subscription for `chat:project-a`. Now messages from Project A continue to fire event handlers even though the user is viewing Project B.

**Prevention:** Treat project switch as a full subscription lifecycle event. On project switch: (1) remove all channels for the previous project, (2) subscribe to channels for the new project. A custom hook that tracks the active project ID and cleans up/re-subscribes on change handles this cleanly.

**Phase relevance:** Multi-project + real-time intersection. Arises specifically when combining these two features.

---

### MINOR: URL Routing and Deep Links Per Project

**What goes wrong:** The URL doesn't include the project ID (`/chat` instead of `/projects/[projectId]/chat`). Deep links are impossible. Browser back button doesn't work correctly when switching projects via state. Refreshing the page loses the current project context.

**Prevention:** Use Next.js dynamic routes: `app/projects/[projectId]/chat/page.tsx`. The project ID in the URL is the source of truth. `currentProjectId` in state is derived from the URL, not stored independently.

**Phase relevance:** Multi-project phase and routing setup.

---

## 6. Vercel + Supabase — Connection Pooling, Cold Starts

### CRITICAL: Exhausting Supabase Free Tier Connection Limit with Direct Connections

**What goes wrong:** Supabase's free tier allows 60 direct Postgres connections. Vercel serverless functions each create a new Postgres connection on cold start. Under any meaningful load (or with connection leaks), this limit is hit and new connections are refused with `too many connections` errors.

**Why it happens:** The `@supabase/supabase-js` client doesn't use PgBouncer by default. Each serverless function invocation may create its own connection pool. With Vercel's scale-to-zero model, connections aren't reused between invocations.

**Consequences:** Database errors after a burst of activity. API routes return 500 errors. App appears to work normally (no connection errors in simple testing) then fails under real use or after a deploy.

**Warning signs:**
- Supabase dashboard shows connection count near 60
- `too many connections` error in Vercel logs
- Errors are intermittent and correlated with traffic spikes or cold starts

**Prevention:**
1. **Use Supabase's connection pooler URL** (Transaction mode, port 6543) instead of the direct connection URL (port 5432) for all serverless/Edge function connections. The pooler URL is in Supabase's dashboard under Project Settings > Database > Connection pooling.
2. In the Supabase client configuration, use the pooler URL as the database URL
3. The Supabase JS client itself doesn't make direct Postgres connections — it uses the Supabase REST API (PostgREST) or Realtime WebSocket, which are already pooled. This issue primarily affects direct Prisma/Drizzle/pg connections if used alongside Supabase JS.

For Sidekick: if using only `@supabase/supabase-js` (not Prisma/Drizzle), connection pooling is handled by Supabase's infrastructure and this is less likely to be a problem. Still, use the pooler URL as a precaution.

**Phase relevance:** Infrastructure/deployment phase. Verify connection URL before deploying to Vercel.

---

### MODERATE: Cold Start Latency on First Request

**What goes wrong:** Vercel free tier functions have cold starts of 500ms-2s. For a real-time collaborative app, the first action after a period of inactivity (sending a message, saving a note) appears to hang before completing.

**Why it happens:** Vercel free tier doesn't keep functions warm. After ~5 minutes of no traffic, the function is unloaded.

**Consequences:** App feels slow after periods of inactivity. Users assume something is broken.

**Warning signs:** First API call after opening a fresh tab is noticeably slower than subsequent calls.

**Prevention:**
1. Move as much logic as possible to Supabase (RLS, database functions, triggers) rather than Vercel functions — fewer cold starts
2. Use Supabase Edge Functions (Deno-based, faster cold starts than Node.js Vercel functions) for latency-sensitive operations
3. Accept it as a free-tier trade-off and communicate it — "first load may take a moment"
4. For the Twilio reminder scheduler specifically, Supabase pg_cron avoids Vercel cold starts entirely

**Phase relevance:** Deployment phase. Also relevant to Twilio reminder scheduling architecture.

---

### MODERATE: Vercel Environment Variables Not Available in Edge Middleware

**What goes wrong:** Next.js Edge Middleware runs in a different runtime from Node.js functions. Environment variables defined in Vercel's dashboard as "Server" scope may not be available in Edge Middleware, causing `process.env.SUPABASE_URL` to be undefined, breaking auth middleware silently.

**Prevention:** Mark `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as public (they're safe to expose — anon key is designed to be public). The service role key should never be in middleware. Verify env var availability in middleware by logging on first deploy.

**Phase relevance:** Auth/deployment phase. Test middleware with a deployed preview environment, not just local dev.

---

### MINOR: Vercel Free Tier Function Timeout (10 seconds)

**What goes wrong:** Vercel hobby tier has a 10-second function timeout. Operations that seem fast locally (Twilio API call + DB write) may exceed this under network latency, causing the function to return 504 before completing.

**Prevention:** For the Twilio reminder path, fire-and-forget is acceptable — trigger the reminder, don't wait for delivery confirmation in the same request. Use Supabase Edge Functions for the Twilio call (no timeout issue with pg_cron-triggered functions). Keep Route Handlers lean.

**Phase relevance:** WhatsApp reminders phase and any heavy API route.

---

## Cross-Cutting Pitfalls

### CRITICAL: No RLS Configured — Using Supabase as a Public API

**What goes wrong:** During development, RLS is disabled ("Allow all" or no policies). Shipped to production with RLS still disabled. Any user who discovers the Supabase URL and anon key (both visible in the browser bundle) can read, write, and delete all data.

**Prevention:** Enable RLS on every table from day one. Write restrictive policies (deny by default). Test with a second browser session to verify policies work. Supabase's Table Editor shows RLS status prominently — make it a checklist item before every deploy.

**Phase relevance:** Database schema phase. First thing before any data model is built.

---

### MODERATE: TypeScript Types Not Generated from Supabase Schema

**What goes wrong:** Database schema evolves but TypeScript types are written manually. Types drift from the actual schema. A column is renamed in the DB but the TypeScript type still uses the old name — runtime errors that TypeScript can't catch.

**Prevention:** Use Supabase's CLI to generate types from the live schema: `supabase gen types typescript --project-id [id] > src/types/database.types.ts`. Run this after every schema migration. The generated types feed the Supabase client for full type safety.

**Phase relevance:** Database/schema phase and every subsequent phase that changes the schema.

---

## Phase-Specific Warning Summary

| Phase Topic | Most Likely Pitfall | Mitigation |
|-------------|---------------------|------------|
| Auth setup | Wrong Supabase client for App Router | Use `@supabase/ssr`, never `@supabase/supabase-js` in server context |
| Database schema | No RLS, types not generated | Enable RLS immediately; use Supabase CLI type gen |
| Real-time chat | Subscription leaks, generic channel names | Always cleanup in `useEffect`; namespace channels with `projectId` |
| Notes feature | Collaborative sync without a Y.js server | Skip Tiptap collaboration extension; use optimistic locking + conflict detection |
| Notes save | Auto-save race condition | Implement version/etag check on save endpoint |
| Multi-project | State not cleared on switch | Key state by `projectId` or reset on switch; update subscriptions |
| WhatsApp reminders | Sandbox opt-in not done, setTimeout on Vercel | Build opt-in onboarding flow; use pg_cron or Vercel Cron |
| Deployment | Direct DB connections, wrong env vars in middleware | Use pooler URL; verify middleware env vars in preview deploys |
| Session management | Auth expiry after 1 hour | Configure middleware correctly with `getUser()` not `getSession()` |

---

## Sources

**Confidence assessment:** All findings from training data (knowledge cutoff August 2025). External docs were unavailable during this research session.

| Area | Confidence | Basis |
|------|------------|-------|
| Supabase Realtime subscription lifecycle | MEDIUM | Well-documented behavior, consistent across Supabase docs and community issues |
| Tiptap collaboration provider requirement | HIGH | Core architectural fact of the Tiptap collaboration extension |
| `@supabase/ssr` vs `@supabase/supabase-js` requirement | HIGH | Official breaking change Supabase made for App Router support |
| Middleware `getUser()` vs `getSession()` | MEDIUM | Official Supabase recommendation, documented in auth guides |
| Twilio sandbox opt-in requirement | HIGH | Fundamental Twilio WhatsApp sandbox constraint, well-documented |
| Twilio scheduling on Vercel | HIGH | Architectural constraint of serverless — no in-process scheduling |
| Connection pooling on free tier | MEDIUM | Known Supabase free tier limit; JS client behavior may reduce impact |
| Vercel cold starts | MEDIUM | Consistent behavior, but cold start times vary |

**Recommended verification before implementation:**
- Supabase Realtime docs: https://supabase.com/docs/guides/realtime
- Supabase Auth + Next.js guide: https://supabase.com/docs/guides/auth/server-side/nextjs
- Tiptap Collaboration docs: https://tiptap.dev/docs/collaboration
- Twilio WhatsApp Sandbox docs: https://www.twilio.com/docs/whatsapp/sandbox
- Vercel Cron Jobs: https://vercel.com/docs/cron-jobs
