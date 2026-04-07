# Technology Stack

**Project:** Sidekick — Collaborative Side-Project Management Web App
**Researched:** 2026-04-07
**Research mode:** Ecosystem (stack validation + gap-fill)
**Note on sources:** WebSearch and WebFetch were unavailable. All findings are from training knowledge (cutoff August 2025). Confidence levels are assigned conservatively. Verify versions against npm before installing.

---

## Core Stack Validation

The user-chosen stack is well-suited. Each choice is validated below.

| Technology | Verdict | Confidence |
|------------|---------|------------|
| Next.js 14 (App Router, TypeScript) | VALIDATED | HIGH |
| Supabase (auth + real-time + Postgres + storage) | VALIDATED | HIGH |
| Tiptap (rich-text editor) | VALIDATED | HIGH |
| Twilio WhatsApp API | VALIDATED | HIGH |
| Tailwind CSS v3 | VALIDATED | HIGH |
| Vercel (free tier) | VALIDATED | HIGH |

---

## Recommended Stack

### Core Framework

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Next.js | 14.x | Full-stack React framework | App Router + Server Components reduce client bundle; API Routes replace a separate backend; already chosen. |
| TypeScript | 5.x | Type safety | Catches bugs at compile time; mandatory for a project with Supabase row types, Tiptap extensions, and Twilio payloads. |
| Tailwind CSS | 3.x | Utility-first styling | Zero-config dark mode via `class` strategy; minimal CSS footprint; pairs perfectly with shadcn/ui. |

### Database, Auth, Real-Time

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Supabase | latest JS SDK `@supabase/supabase-js` 2.x | Postgres + auth + real-time + file storage | Eliminates a WebSocket server, a separate auth service, and a separate object store. Free tier covers this project's lifetime. |
| `@supabase/ssr` | 0.x | Auth in Next.js App Router (server components + middleware) | The older `@supabase/auth-helpers-nextjs` is deprecated; `@supabase/ssr` is the current package for App Router. Use this, not the auth-helpers. |

**Real-time pattern:** Supabase Realtime uses Postgres logical replication. Subscribe to `INSERT` events on the `messages` table — no polling, no extra infra. For presence (who's online), use Supabase Realtime Presence channels (built-in).

### UI Components

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| shadcn/ui | N/A (copy-paste, not versioned) | Accessible, unstyled-first component primitives | Not a dependency — components are copied into your repo, so you own the code. Built on Radix UI primitives (accessibility) + Tailwind. Dark mode is first-class. Covers: dialogs, dropdowns, popovers, command palette, toasts. |
| Radix UI | (pulled in by shadcn) | Headless primitive layer | shadcn/ui sits on top; you don't interact with Radix directly. |
| Lucide React | 0.x | Icon set | Default icon set for shadcn/ui; consistent, MIT-licensed, tree-shakeable. Use this; don't add a second icon library. |

**Do NOT use:** Material UI (MUI), Chakra UI, Ant Design — all add heavy runtime CSS-in-JS or theme tokens that fight Tailwind and dark mode. Shadcn + Tailwind is the right pairing for this aesthetic.

### Forms

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| React Hook Form | 7.x | Form state, validation, submission | The dominant React form library in 2025. Zero re-renders on input change; integrates cleanly with Zod for schema validation; works in client components. |
| Zod | 3.x | Schema validation (forms + API payloads) | De-facto standard validator in the Next.js/TypeScript ecosystem. Pairs with React Hook Form via `@hookform/resolvers/zod`. Also validates Twilio webhook payloads and Supabase RPC arguments. |
| `@hookform/resolvers` | 3.x | Bridge between React Hook Form and Zod | One package, one import. |

**Pattern:** Define a Zod schema → pass to `zodResolver` → pass to `useForm`. Server Actions in Next.js 14 can also accept the same Zod schema for server-side revalidation.

### State Management

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Zustand | 4.x | Lightweight client-side global state | For UI state that doesn't live in Supabase: currently selected project, sidebar open/closed, optimistic task updates, active chat scroll position. Zustand is 1KB, has no boilerplate, and works in client components without a Provider tree. |
| React built-ins (`useState`, `useReducer`, `useContext`) | — | Local/component state | Use these first. Reach for Zustand only when state needs to be shared across many unrelated components. |

**Do NOT use:** Redux Toolkit — massive overkill for two users and simple state. TanStack Query — Supabase's own `useQuery`-style hooks and real-time subscriptions make a separate query cache redundant here. React Query adds bundle weight without enough benefit given Supabase already handles caching in its client.

**Exception to TanStack Query rule:** If you find yourself writing many `useEffect` + `useState` pairs for Supabase fetches that aren't real-time subscriptions (e.g., fetching historical task lists), consider adding TanStack Query v5 later. Flag as LOW priority for v1.

### Rich-Text Editor

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Tiptap | 2.x | Collaborative rich-text notes | Already chosen. ProseMirror-based, React-first, excellent table support via `@tiptap/extension-table`. |
| `@tiptap/extension-table` | 2.x | Table support in notes | Required for the table requirement. Include `TableRow`, `TableHeader`, `TableCell`. |
| `@tiptap/extension-collaboration` | 2.x | Real-time collaborative editing (Y.js CRDT) | Required if both users edit notes simultaneously. Uses Y.js under the hood. |
| `@tiptap/extension-collaboration-cursor` | 2.x | Show collaborator's cursor position | Pairs with the collaboration extension; shows the other user's name/caret in the doc. |
| Y.js + `y-supabase` (or `y-indexeddb`) | latest | CRDT backend for Tiptap collaboration | Y.js is the CRDT library Tiptap's collaboration extension requires. For the backend sync channel, use `y-supabase` (community library linking Y.js to Supabase Realtime) or host a lightweight `y-websocket` server. See Pitfalls. |

**Tiptap Collaboration CRDT warning:** True real-time collaborative editing (both users typing simultaneously) requires a Y.js sync provider. `y-supabase` is a community package that routes Y.js updates through Supabase Realtime broadcast — it works but is not officially supported. If simultaneous editing is rare (notes are typically edited by one person at a time), you can skip the CRDT extension and use a simpler "last write wins" approach: save editor JSON to Supabase on blur, subscribe to changes, reload. Much simpler. CRDT only if you need conflict-free simultaneous editing.

**Recommendation for v1:** Start without CRDT (last-write-wins via Supabase real-time). Add `@tiptap/extension-collaboration` + `y-supabase` only if simultaneous editing becomes a real use case.

### Date & Time

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| `date-fns` | 3.x | Date formatting, parsing, arithmetic | Lightweight, tree-shakeable, no global locale setup needed. Use for: formatting due dates in chat messages, computing "due today / overdue" states, reminder scheduling math. |
| (no moment.js) | — | — | Moment.js is in maintenance mode. Do not use it. |
| (no dayjs) | — | — | dayjs is fine but date-fns v3 has better TypeScript types and is equally lightweight. Pick one; date-fns is more explicit and avoids mutation bugs. |

**Pattern for due-date tasks:** Store all dates in Postgres as `timestamptz` (UTC). Always convert to UTC on write, convert to local timezone on display using `date-fns/format` with the browser's `Intl` locale.

### Scheduling & WhatsApp Reminders

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Vercel Cron Jobs | — (Vercel config, `vercel.json`) | Trigger reminder checks on a schedule | Vercel free tier includes 1 cron job. Schedule it to run daily (e.g., `0 8 * * *`). The cron calls a Next.js API Route that queries Supabase for tasks due today, then sends WhatsApp messages via Twilio. |
| Twilio SDK (`twilio`) | 4.x | Send WhatsApp messages | Already chosen. Use the Node.js SDK in the API Route triggered by the cron. Sandbox mode (Twilio sandbox) works with personal numbers at ~$0.005/msg. |
| (no external job queue — BullMQ, Inngest, etc.) | — | — | Overkill for two users and daily reminders. Vercel Cron + a Supabase query is sufficient. Add a queue only if you need per-minute precision or high volume. |

**Cron pattern:**
```
vercel.json → crons: [{ path: "/api/cron/reminders", schedule: "0 8 * * *" }]
/api/cron/reminders → query Supabase for tasks where due_date = today → call Twilio for each → return 200
```

**Secure the cron route** with a `CRON_SECRET` environment variable. Vercel passes a `Authorization: Bearer <token>` header; verify it in the route handler.

**Twilio Sandbox note:** In sandbox mode, both users must opt-in by sending a join message to the Twilio number before they can receive messages. This is a one-time setup step. Store each user's verified WhatsApp number in the `profiles` table.

### Real-Time Chat

No additional library needed beyond Supabase. Pattern:

```
messages table (id, project_id, sender_id, content, created_at, converted_to_task_id)
  → INSERT event subscription via supabase.channel('messages').on('postgres_changes', ...)
  → On new message: append to local state (Zustand store or React state)
```

Message-to-task conversion: a single `UPDATE messages SET converted_to_task_id = <new_task_id>` plus an `INSERT` into tasks. No extra library.

### Task Board

No drag-and-drop library needed for v1. The three statuses (cooking / shipping / shipped) map to three columns. Since tasks move through statuses linearly, a simple `<select>` or dropdown is sufficient — no `dnd-kit` or `react-beautiful-dnd`.

**If drag-and-drop is added later:** Use `@dnd-kit/core` + `@dnd-kit/sortable` (dnd-kit). It's the current standard, accessible, and works with React Server Components patterns. Do NOT use `react-beautiful-dnd` — it's unmaintained.

### Notifications (In-App)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Sonner | 1.x | Toast notifications | Lightweight, opinionated, beautiful by default. Drop-in for shadcn/ui. Use for: "Task created", "Message sent", "Reminder set". |

### PWA (Progressive Web App)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| `next-pwa` | (verify: may need `@ducanh2912/next-pwa` for Next.js 14 App Router) | Offline capability, installable on mobile | PROJECT.md says "web PWA is sufficient for v1". If you enable this, use `@ducanh2912/next-pwa` — it's the maintained fork compatible with Next.js 14 App Router. The original `next-pwa` has stalled. |

**Confidence on `@ducanh2912/next-pwa`:** MEDIUM. Verify this is still the recommended fork before installing.

### Testing

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Vitest | 1.x | Unit/integration testing | Faster than Jest, native ESM support, works with the Vite toolchain that Next.js 14 projects typically use for testing. |
| React Testing Library | 14.x | Component tests | Standard for React; test behavior not implementation. |
| Playwright | 1.x | End-to-end tests | Only for critical paths (auth flow, task creation, cron route). Not needed for v1 unless you want regression coverage. |

**Recommendation:** Set up Vitest for unit tests from day one. Skip Playwright until you have a stable feature set.

---

## What NOT to Use and Why

| Library | Don't Use Because |
|---------|------------------|
| Redux Toolkit | Overkill for simple UI state with 2 users; Zustand does 90% with 10% the boilerplate |
| TanStack Query (v1) | Supabase real-time subscriptions handle cache invalidation; adds bundle weight without enough benefit in v1 |
| Prisma | Supabase provides its own typed client via `supabase-js`; Prisma adds complexity and doesn't use Supabase real-time |
| react-beautiful-dnd | Unmaintained; replaced by dnd-kit |
| Moment.js | Maintenance mode since 2020; use date-fns |
| MUI / Chakra / Ant Design | CSS-in-JS runtime conflicts with Tailwind; fight against dark mode theming |
| Socket.io | Supabase Realtime handles WebSockets; no need for a separate WS server |
| next-auth / Auth.js | Supabase Auth handles this; two auth libraries would conflict |
| Inngest / BullMQ | Overkill for one daily cron with two users |
| react-quill | Outdated; Tiptap is the current standard for ProseMirror-based editors in React |

---

## Installation Reference

```bash
# Core (already chosen)
npm install next@14 react react-dom typescript tailwindcss

# Supabase
npm install @supabase/supabase-js @supabase/ssr

# UI
npx shadcn@latest init
npm install lucide-react sonner

# Forms + Validation
npm install react-hook-form zod @hookform/resolvers

# State
npm install zustand

# Editor
npm install @tiptap/react @tiptap/starter-kit @tiptap/extension-table @tiptap/extension-table-row @tiptap/extension-table-header @tiptap/extension-table-cell

# Dates
npm install date-fns

# Reminders
npm install twilio

# Testing
npm install -D vitest @testing-library/react @testing-library/jest-dom

# PWA (verify version before installing)
npm install @ducanh2912/next-pwa
```

---

## Vercel Free Tier Compatibility Check

| Feature | Free Tier Limit | This Project's Usage | Safe? |
|---------|----------------|----------------------|-------|
| Serverless function invocations | 100k/month | Chat API, task mutations — well under | YES |
| Cron jobs | 1 job | 1 daily reminder cron | YES |
| Bandwidth | 100 GB/month | Rich text + chat — minimal | YES |
| Supabase free tier | 500 MB DB, 1 GB storage, 2M realtime msgs/month | 2 users, tiny data volume | YES |
| Twilio | Pay-per-message ~$0.005 | Reminder-only, ~2 msgs/day | YES (~$0.30/month) |

---

## Confidence Summary

| Area | Confidence | Notes |
|------|------------|-------|
| Core stack (Next.js, Supabase, Tiptap, Twilio, Tailwind) | HIGH | Well-established, no concerns |
| shadcn/ui + Radix + Lucide | HIGH | Standard combo as of 2025 |
| React Hook Form + Zod | HIGH | Dominant pair in the ecosystem |
| Zustand for state | HIGH | Correct fit for this scope |
| date-fns v3 | HIGH | Current standard |
| Vercel Cron + Twilio pattern | HIGH | Documented Vercel feature, straightforward |
| `@supabase/ssr` (not auth-helpers) | HIGH | Auth-helpers is officially deprecated |
| Tiptap CRDT / y-supabase | MEDIUM | `y-supabase` is community-maintained; verify it's active before committing to CRDT |
| `@ducanh2912/next-pwa` | MEDIUM | Verify this fork is still the recommended one for Next.js 14 App Router |
| Sonner toast library | HIGH | Widely adopted, shadcn-native |

---

## Sources

Training knowledge (cutoff August 2025). WebSearch and WebFetch were unavailable during this research session. The following official sources should be verified before finalizing:

- Supabase Auth with Next.js App Router: https://supabase.com/docs/guides/auth/server-side/nextjs
- `@supabase/ssr` package: https://supabase.com/docs/guides/auth/server-side
- Tiptap collaboration: https://tiptap.dev/docs/editor/extensions/functionality/collaboration
- Vercel Cron Jobs: https://vercel.com/docs/cron-jobs
- shadcn/ui: https://ui.shadcn.com
- React Hook Form + Zod: https://react-hook-form.com/get-started#SchemaValidation
- Twilio WhatsApp Sandbox: https://www.twilio.com/docs/whatsapp/sandbox
