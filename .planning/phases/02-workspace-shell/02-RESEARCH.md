# Phase 2: Workspace Shell — Research

**Researched:** 2026-04-07
**Domain:** Next.js 14 App Router, Supabase RLS, invite flows, dynamic routing, server actions
**Confidence:** HIGH

---

## Summary

Phase 2 builds the workspace creation, invite acceptance, project CRUD, and the persistent sidebar + URL routing that every subsequent phase routes through. The foundation (schema, RLS, auth) is complete. This phase has no new dependencies to install — all required packages are already in package.json (`@supabase/ssr`, `@supabase/supabase-js`, `next`, `tailwindcss`). The only optional addition is `lucide-react` for sidebar icons.

The core architectural decision is **server actions for all internal mutations** (create workspace, create/update/delete project) and a **single route handler for the invite accept flow** (`/api/invites/accept`) because it must handle a GET request triggered by clicking a link in email. The first-login detection lives in a server component (the `(app)` layout or root page), not middleware — middleware should stay lightweight and avoid database queries on every request.

The critical RLS gap to address: the `invites` table currently only allows workspace members to read invites. The accept flow needs to read an invite by token *before* the user is a member. The route handler must use a **service role client** to bypass RLS for that single lookup, then validate the token in application code before inserting into `workspace_members`.

**Primary recommendation:** Use server actions for workspace/project mutations, a route handler for invite accept, service role client scoped tightly to the accept handler, and a `[workspaceId]/[projectId]` nested dynamic route structure under the `(app)` route group.

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| WORK-01 | User can create a named workspace (one workspace per account in v1) | Server action pattern, first-login redirect from server component |
| WORK-02 | User can create multiple projects within a workspace | Server action CRUD, projects table RLS already supports insert/select/update/delete |
| WORK-03 | User can switch between projects via sidebar | usePathname + useParams client component, Link-based navigation, no Realtime needed |
| WORK-04 | Each project has its own chat, notes, tasks, and goals — no cross-project bleed | projectId in URL segment scopes all child queries; RLS on workspace_id prevents workspace bleed |

</phase_requirements>

---

## Standard Stack

### Core (already installed — no new installs required)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| next | ^14.2.35 | App Router, server actions, route handlers | Already installed |
| @supabase/ssr | ^0.10.0 | createServerClient in server actions / route handlers | Already installed; correct package (not deprecated auth-helpers) |
| @supabase/supabase-js | ^2.102.0 | createClient with service_role for invite accept handler | Already installed |
| tailwindcss | ^3.4.19 | Sidebar + layout styling | Already installed |

### Optional Addition

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| lucide-react | ^0.441.0 | Sidebar icons (folder, settings, plus, etc.) | Add if sidebar needs icons; zero config, tree-shakeable |

**Installation (only if adding lucide-react):**
```bash
npm install lucide-react
```

**Version verification:** All core packages already locked in package.json. No new installs needed for functionality.

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── app/
│   ├── (app)/
│   │   ├── layout.tsx               # Existing: auth check, first-login redirect
│   │   ├── page.tsx                 # Existing: placeholder → replace with workspace redirect
│   │   ├── onboarding/
│   │   │   └── page.tsx             # Workspace creation form (server component + action)
│   │   └── [workspaceId]/
│   │       ├── layout.tsx           # Workspace layout: fetches projects, renders sidebar
│   │       └── [projectId]/
│   │           ├── layout.tsx       # Project layout: validates projectId belongs to workspace
│   │           └── page.tsx         # Project home (placeholder for Phase 3+)
│   ├── api/
│   │   └── invites/
│   │       └── accept/
│   │           └── route.ts         # GET handler: validate token, create workspace_members row
│   └── (auth)/                      # Existing: login, callback
├── actions/
│   ├── workspace.ts                 # createWorkspace server action
│   └── project.ts                  # createProject, updateProject, deleteProject server actions
├── components/
│   └── shell/
│       ├── Sidebar.tsx              # 'use client' — usePathname for active state
│       └── ProjectSwitcher.tsx      # 'use client' — project list nav
└── lib/
    └── supabase/
        ├── server.ts                # Existing: createClient (anon key, cookie-based)
        ├── client.ts                # Existing: createBrowserClient
        └── service.ts               # NEW: createServiceClient (service_role, no cookies)
```

### Pattern 1: First-Login Detection in Server Component (Not Middleware)

**What:** The `(app)/layout.tsx` or root `(app)/page.tsx` queries `workspace_members` after verifying auth. If no membership row exists, redirect to `/onboarding`.

**When to use:** Any time a user hits an authenticated route with no workspace.

**Why not middleware:** Middleware runs on every request including static assets and API routes. A database query in middleware adds latency to every request. Instead, do the workspace check only in the authenticated app shell where we know the user is signed in.

```typescript
// src/app/(app)/page.tsx  (or (app)/layout.tsx)
// Source: Next.js App Router server component redirect pattern

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export default async function AppRootPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Check if user has a workspace
  const { data: membership } = await supabase
    .from('workspace_members')
    .select('workspace_id')
    .eq('user_id', user.id)
    .limit(1)
    .single()

  if (!membership) {
    redirect('/onboarding')
  }

  redirect(`/${membership.workspace_id}`)
}
```

### Pattern 2: Workspace Creation Server Action

**What:** A `'use server'` function in `src/actions/workspace.ts` that inserts into `workspaces`, then inserts the owner row into `workspace_members`, then redirects.

**Key constraint from migration:** The `workspace_members` INSERT policy is:
```sql
create policy "service role can insert workspace members"
  on workspace_members for insert
  with check (true);  -- Restricted to service role via Route Handler
```
The policy comment says "Restricted to service role via Route Handler" but the `with check (true)` means any authenticated request actually passes. The owner creating their own membership in a server action (using the anon-key client scoped to their session) will work because `with check (true)` is unconditional. However, the *invite accept flow* inserting the collaborator's membership needs the service role client to bypass the invites RLS issue. See Pattern 4.

```typescript
// src/actions/workspace.ts
'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'

export async function createWorkspace(name: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Insert workspace
  const { data: workspace, error: wsError } = await supabase
    .from('workspaces')
    .insert({ name })
    .select('id')
    .single()

  if (wsError || !workspace) throw new Error('Failed to create workspace')

  // Insert owner membership
  const { error: memberError } = await supabase
    .from('workspace_members')
    .insert({ workspace_id: workspace.id, user_id: user.id, role: 'owner' })

  if (memberError) throw new Error('Failed to create workspace membership')

  revalidatePath('/')
  redirect(`/${workspace.id}`)
}
```

### Pattern 3: Project CRUD Server Actions

**What:** Server actions for create, update, delete in `src/actions/project.ts`. All four RLS policies exist on the `projects` table (select, insert, update, delete) and rely on `is_workspace_member(workspace_id)`.

```typescript
// src/actions/project.ts
'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function createProject(workspaceId: string, name: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: project, error } = await supabase
    .from('projects')
    .insert({ workspace_id: workspaceId, name, created_by: user.id })
    .select('id')
    .single()

  if (error || !project) throw new Error('Failed to create project')

  revalidatePath(`/${workspaceId}`)
  redirect(`/${workspaceId}/${project.id}`)
}
```

### Pattern 4: Invite Accept Route Handler

**What:** A GET route handler at `/api/invites/accept?token=<hex>` that validates the token, authenticates the user (must be logged in), inserts the workspace_members row, marks the invite accepted, then redirects to the workspace.

**Critical RLS gap:** The `invites` table SELECT policy only allows workspace members to read invites:
```sql
create policy "workspace members can read their workspace invites"
  on invites for select
  using (is_workspace_member(workspace_id));
```
A new collaborator clicking the invite link is **not yet a workspace member**, so this policy blocks them. The route handler must use a service role client to read the invite by token. Application-level validation (token match + expiry + not already accepted) replaces the RLS check.

**Service client setup:**
```typescript
// src/lib/supabase/service.ts
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'

export function createServiceClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,  // server-only env var
    { auth: { persistSession: false } }
  )
}
```

**Route handler:**
```typescript
// src/app/api/invites/accept/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token')
  if (!token) return NextResponse.redirect(new URL('/login', request.url))

  // 1. Authenticate the current user
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    // Redirect to login with ?next= pointing back to the accept URL
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('next', request.nextUrl.pathname + '?' + request.nextUrl.searchParams.toString())
    return NextResponse.redirect(loginUrl)
  }

  // 2. Look up invite by token using service role (bypasses RLS)
  const serviceClient = createServiceClient()
  const { data: invite } = await serviceClient
    .from('invites')
    .select('*')
    .eq('token', token)
    .is('accepted_at', null)
    .gt('expires_at', new Date().toISOString())
    .single()

  if (!invite) {
    // Invalid, expired, or already accepted
    return NextResponse.redirect(new URL('/login?error=invite_invalid', request.url))
  }

  // 3. Insert workspace_members row
  const { error: memberError } = await serviceClient
    .from('workspace_members')
    .insert({ workspace_id: invite.workspace_id, user_id: user.id, role: 'member' })

  if (memberError) {
    // Could be duplicate (user already a member) — redirect to workspace anyway
    return NextResponse.redirect(new URL(`/${invite.workspace_id}`, request.url))
  }

  // 4. Mark invite accepted
  await serviceClient
    .from('invites')
    .update({ accepted_at: new Date().toISOString() })
    .eq('id', invite.id)

  return NextResponse.redirect(new URL(`/${invite.workspace_id}`, request.url))
}
```

### Pattern 5: Invite Creation (owner generates link)

**What:** A server action that inserts a new row into `invites`. The `token` column has a database default (`encode(gen_random_bytes(32), 'hex')`) so the server action just needs to insert the row and read back the generated token.

```typescript
// src/actions/workspace.ts (add alongside createWorkspace)
export async function createInvite(workspaceId: string, invitedEmail: string) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: invite, error } = await supabase
    .from('invites')
    .insert({ workspace_id: workspaceId, invited_email: invitedEmail, invited_by: user.id })
    .select('token')
    .single()

  if (error || !invite) throw new Error('Failed to create invite')

  // Return the invite URL — caller displays or emails it
  const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/invites/accept?token=${invite.token}`
  return inviteUrl
}
```

### Pattern 6: Nested Dynamic URL Structure

**What:** `src/app/(app)/[workspaceId]/[projectId]/` provides the workspace and project context to all child layouts and pages.

**Folder structure:**
```
src/app/(app)/
├── layout.tsx                        # Auth check only (existing)
├── page.tsx                          # Workspace redirect (check membership, redirect)
├── onboarding/
│   └── page.tsx                      # Create workspace form
└── [workspaceId]/
    ├── layout.tsx                     # Fetches workspace + projects, renders Sidebar
    └── [projectId]/
        ├── layout.tsx                 # Validates projectId, provides project context
        └── page.tsx                   # Project home (placeholder — "Select a feature")
```

**Workspace layout (server component fetches data, passes to client sidebar):**
```typescript
// src/app/(app)/[workspaceId]/layout.tsx
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Sidebar } from '@/components/shell/Sidebar'

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { workspaceId: string }
}) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Verify workspace membership (RLS will enforce this anyway, but explicit check for redirect)
  const { data: projects } = await supabase
    .from('projects')
    .select('id, name')
    .eq('workspace_id', params.workspaceId)
    .is('archived_at', null)
    .order('created_at', { ascending: true })

  return (
    <div className="flex h-screen">
      <Sidebar workspaceId={params.workspaceId} projects={projects ?? []} />
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  )
}
```

**Sidebar (client component for active state):**
```typescript
// src/components/shell/Sidebar.tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

type Project = { id: string; name: string }

export function Sidebar({ workspaceId, projects }: { workspaceId: string; projects: Project[] }) {
  const pathname = usePathname()

  return (
    <nav className="w-64 h-full bg-gray-900 border-r border-gray-800 flex flex-col">
      <div className="p-4">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Projects</h2>
      </div>
      <ul className="flex-1 px-2 space-y-1">
        {projects.map((project) => {
          const href = `/${workspaceId}/${project.id}`
          const isActive = pathname.startsWith(href)
          return (
            <li key={project.id}>
              <Link
                href={href}
                className={`block px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-gray-700 text-white'
                    : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                }`}
              >
                {project.name}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
```

### Anti-Patterns to Avoid

- **Database queries in middleware for workspace checks:** Middleware runs on every request (including static file requests that match the matcher). Workspace existence checks belong in server components, not middleware.
- **getSession() instead of getUser():** The project decision is locked: always use `getUser()`. `getSession()` uses a stale cached token.
- **Exposing service role key in client components:** `SUPABASE_SERVICE_ROLE_KEY` must be a server-only env var (no `NEXT_PUBLIC_` prefix). Never pass a service client to a client component.
- **Token generation in client code:** The invite token is generated by the database default (`gen_random_bytes`). Do not generate it client-side. The server action just reads back the token after insert.
- **RLS for workspace_members INSERT:** The policy `with check (true)` is unconditional. This is safe only because workspace_members INSERT is called from server-side code (server action or route handler) where auth context is valid. Never call this from a client component directly.
- **Redirect inside try/catch:** `redirect()` throws internally. Call it outside try/catch blocks.
- **Assuming params is a Promise in Next.js 14:** In Next.js 14, `params` is synchronous (not a Promise). The async/await pattern for params is Next.js 15+. In Next.js 14, access `params.workspaceId` directly.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Secure invite token | `Math.random()` hex | Database default `encode(gen_random_bytes(32), 'hex')` | Already in migration; cryptographically secure; generated server-side |
| Active sidebar link detection | Manual URL string comparison | `usePathname()` from `next/navigation` | Handles dynamic segments, SSR-safe, built-in |
| Session-aware Supabase client in route handler | Manual cookie parsing | `createServerClient` from `@supabase/ssr` via `src/lib/supabase/server.ts` | Already implemented; handles cookie refresh |
| RLS bypass for invite lookup | Custom JWT claim hacks | Service role client (`createServiceClient`) | Clean, server-only, standard pattern |
| Project list refresh after create | Manual state management / polling | `revalidatePath()` in server action | Next.js cache invalidation; sidebar re-fetches server-side |
| Workspace membership validation | Manual query in every route | RLS via `is_workspace_member()` | Already in migration; enforced at DB layer |

**Key insight:** Token generation and workspace membership enforcement are already handled at the database layer. Application code delegates these to the DB and focuses on orchestration.

---

## RLS Policies Audit (from migration)

This section documents what the migration already provides so Phase 2 plans don't re-implement or conflict with existing policies.

### workspace_members
- SELECT: `is_workspace_member(workspace_id)` — members see their workspace's members
- INSERT: `with check (true)` — any server-side insert succeeds (service role or user session)
- UPDATE: none defined — no updates needed in v1
- DELETE: none defined — no removal in v1

### projects
- SELECT: `is_workspace_member(workspace_id)`
- INSERT: `is_workspace_member(workspace_id)` — user must be a member to create projects
- UPDATE: `is_workspace_member(workspace_id)`
- DELETE: `is_workspace_member(workspace_id)`

### invites
- SELECT: `is_workspace_member(workspace_id)` — **blocks non-member accept flow**
- INSERT: `is_workspace_member(workspace_id)` — only members can create invites (correct)
- UPDATE: **no policy defined** — marking `accepted_at` requires service role client
- DELETE: none

**RLS Gap (critical):** Two operations in the invite accept flow are blocked by RLS for non-members:
1. SELECT invite by token (user is not yet a member)
2. UPDATE invite `accepted_at` (user is not yet a member when updating)

**Resolution:** Use service role client in `/api/invites/accept/route.ts` for both operations. The route handler performs application-level validation (token match, expiry, not-already-accepted) before any writes.

**No new migrations needed** for Phase 2. The schema is complete. Optionally, a future migration could add:
```sql
-- Optional: allows public token lookup without service role
create policy "public can read invite by token" 
  on invites for select
  using (true);  -- safe because tokens are 64-char hex = 256-bit entropy
```
But the service role approach is equally valid and avoids exposing any invite data to anonymous users.

---

## Common Pitfalls

### Pitfall 1: workspace_members INSERT fails for collaborator

**What goes wrong:** The collaborator's `workspace_members` INSERT in the accept route handler uses the user's session (anon key client). The policy `with check (true)` is unconditional, so this should succeed — BUT if the route handler uses `createClient()` from `server.ts`, it needs valid cookie context. In a GET route handler triggered by an email link, the Supabase session cookie may not be set yet (user just authenticated via magic link in a new tab).

**Why it happens:** The invite accept URL is opened in a new browser tab. If the user's Supabase session cookie from the magic link is not yet propagated, `getUser()` returns null even though the user clicked login.

**How to avoid:** The route handler should check `getUser()` first and redirect to `/login?next=<accept_url>` if not authenticated. The `?next=` pattern is already wired in the PKCE callback from Phase 1. After authentication, the callback redirects back to the accept URL, which now has a valid session cookie.

**Warning signs:** Users report "invalid invite" errors after clicking the invite link. Check if session is null in the route handler.

### Pitfall 2: Sidebar projects list is stale after creating a new project

**What goes wrong:** User creates a project via a server action. The sidebar (rendered by the workspace layout server component) still shows the old list because the layout is cached.

**Why it happens:** Next.js App Router caches layouts. Without explicit revalidation, the layout won't re-fetch projects.

**How to avoid:** Call `revalidatePath('/${workspaceId}', 'layout')` in the `createProject` server action before redirecting. This forces the workspace layout to re-render with fresh data.

### Pitfall 3: Redirect loop between / and /onboarding

**What goes wrong:** User visits `/`. The root page checks workspace membership and redirects to `/onboarding`. Onboarding page redirects back to `/` after creation. But the workspace_members insert hasn't committed yet, so the root page redirects to `/onboarding` again.

**Why it happens:** Race between the workspace creation server action and the next GET request for `/`. If `revalidatePath` hasn't cleared the cache or the DB write is slow, the membership check returns null.

**How to avoid:** In the `createWorkspace` server action, redirect directly to `/${workspace.id}` (the workspace URL), not to `/`. The root `/` redirect-to-workspace logic only runs as a fallback. Never redirect from workspace creation to `/`.

### Pitfall 4: params.workspaceId in Next.js 14 layout

**What goes wrong:** Developer writes `const { workspaceId } = await params` (Next.js 15 pattern) in a layout. In Next.js 14, `params` is synchronous. The `await` resolves to the params object itself, so it works accidentally — but TypeScript types will warn.

**How to avoid:** In Next.js 14, access `params.workspaceId` directly without `await`. Type the layout props as `{ params: { workspaceId: string } }` (not `Promise<{ workspaceId: string }>`).

### Pitfall 5: SUPABASE_SERVICE_ROLE_KEY not in .env.local.example

**What goes wrong:** Developer clones repo, copies `.env.local.example`, finds no `SUPABASE_SERVICE_ROLE_KEY`, invite flow fails at runtime with "no API key" error.

**How to avoid:** Add `SUPABASE_SERVICE_ROLE_KEY=` to `.env.local.example` with a comment explaining it is required only for the invite accept route handler and must never have the `NEXT_PUBLIC_` prefix.

### Pitfall 6: Project switcher navigates but shows wrong content

**What goes wrong:** User clicks a project in the sidebar. URL changes to `/${workspaceId}/${newProjectId}`. But the page content still shows the previous project's data because a child client component has local state tied to the old projectId.

**Why it happens:** React client components don't automatically unmount and re-mount when URL params change if the same component tree is reused.

**How to avoid:** For child pages and components that fetch project-scoped data, use the `projectId` from `params` (server components) or `useParams()` (client components) as the query key. In client components that use Supabase subscriptions (Phase 3+), always include `projectId` in the dependency array and clean up subscriptions on change. The Zustand-by-projectId pattern (already in project decisions) handles this for task state in Phase 4.

---

## Code Examples

### Service client (new file needed)

```typescript
// src/lib/supabase/service.ts
// Source: Supabase docs — service role usage on server side
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'

export function createServiceClient() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set')
  }
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  )
}
```

### Onboarding page with form

```typescript
// src/app/(app)/onboarding/page.tsx
import { createWorkspace } from '@/actions/workspace'

export default function OnboardingPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="w-full max-w-sm space-y-6">
        <h1 className="text-2xl font-bold">Create your workspace</h1>
        <form action={createWorkspace}>
          <input
            name="name"
            type="text"
            placeholder="My Side Project"
            required
            className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-white"
          />
          <button
            type="submit"
            className="w-full mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-md font-medium"
          >
            Create Workspace
          </button>
        </form>
      </div>
    </div>
  )
}
```

Note: `form action={createWorkspace}` requires the server action to accept a `FormData` parameter (not a plain string). Adjust signature:
```typescript
export async function createWorkspace(formData: FormData) {
  const name = formData.get('name') as string
  // ... rest of action
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| API route handlers for all mutations | Server actions for internal mutations, route handlers for external/HTTP-only | Next.js 13.4 stable (2023) | Reduces boilerplate; server actions co-locate mutation with UI |
| auth-helpers-nextjs | @supabase/ssr | 2023 (deprecated) | Already applied in Phase 1 |
| `params` is `Promise<{...}>` | `params` is synchronous object | Next.js 15 only | In Next.js 14 (this project), access params directly |
| getSession() for auth check | getUser() | Supabase SSR v0.5+ | Already applied in Phase 1 |

**Deprecated/outdated:**
- `@supabase/auth-helpers-nextjs`: Deprecated, replaced by `@supabase/ssr`. Already excluded from this project.
- API routes for form mutations: Replaced by server actions for internal operations in Next.js 14.

---

## Open Questions

1. **Invite email delivery mechanism**
   - What we know: The schema stores `invited_email` on the invite row. The invite URL is generated by the `createInvite` server action.
   - What's unclear: No email sending library is in the stack. The owner will need to manually copy and send the invite URL (e.g., paste into WhatsApp or email). Phase 2 requirements (WORK-01 through WORK-04) do not mention automatic email delivery — they only require the invite link to work when clicked.
   - Recommendation: In v1, display the invite URL in the UI and let the owner copy it. Do not add an email sending dependency. Note this as a potential v2 enhancement.

2. **App-wide env var NEXT_PUBLIC_APP_URL**
   - What we know: The `createInvite` action needs to construct the full invite URL.
   - What's unclear: `NEXT_PUBLIC_APP_URL` is not currently in `.env.local.example`.
   - Recommendation: Add `NEXT_PUBLIC_APP_URL=http://localhost:3000` to `.env.local.example` and use `process.env.NEXT_PUBLIC_APP_URL` in the server action. Alternatively, use `headers()` from `next/headers` to get the host dynamically (avoids hardcoding).

3. **Workspace ID in URL vs slug**
   - What we know: The schema uses UUID primary keys for workspaces and projects.
   - What's unclear: UUIDs in URLs are ugly but functionally correct for v1.
   - Recommendation: Use UUIDs in URLs for v1 (simpler, no slug uniqueness logic needed). Planner should document this as a v2 improvement candidate.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Node.js | Server actions, route handlers | Yes | v25.2.1 | — |
| npm | Package installs | Yes | 11.7.0 | — |
| Next.js | App Router | Yes | ^14.2.35 (in package.json) | — |
| @supabase/ssr | Server client | Yes | ^0.10.0 (in package.json) | — |
| @supabase/supabase-js | Service client | Yes | ^2.102.0 (in package.json) | — |
| SUPABASE_SERVICE_ROLE_KEY | Invite accept handler | Not in .env.local.example | — | Must be added before invite flow works |
| NEXT_PUBLIC_APP_URL | Invite URL construction | Not in .env.local.example | — | Use headers() from next/headers dynamically |

**Missing dependencies with no fallback:**
- `SUPABASE_SERVICE_ROLE_KEY` env var — must be added to `.env.local` and `.env.local.example` before the invite accept route handler will work

**Missing dependencies with fallback:**
- `NEXT_PUBLIC_APP_URL` — can derive host from `request.nextUrl.origin` in the route handler or from `headers()` in server actions instead of hardcoding

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest ^4.1.2 |
| Config file | vitest.config.ts |
| Quick run command | `npm test` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| WORK-01 | `createWorkspace` server action inserts workspace + owner membership, redirects | unit | `npm test -- tests/workspace/actions.test.ts` | Wave 0 |
| WORK-01 | `/api/invites/accept` with valid token inserts member row, marks accepted | unit | `npm test -- tests/workspace/invite-accept.test.ts` | Wave 0 |
| WORK-01 | `/api/invites/accept` with expired token returns redirect to error | unit | `npm test -- tests/workspace/invite-accept.test.ts` | Wave 0 |
| WORK-02 | `createProject` server action inserts project, revalidates, redirects | unit | `npm test -- tests/workspace/actions.test.ts` | Wave 0 |
| WORK-03 | Sidebar renders project list with correct active state based on pathname | unit | `npm test -- tests/shell/Sidebar.test.tsx` | Wave 0 |
| WORK-04 | Workspace layout passes correct workspaceId + projectId to children | integration | manual verification | manual only |

### Sampling Rate

- **Per task commit:** `npm test`
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `tests/workspace/actions.test.ts` — covers WORK-01 (workspace create), WORK-02 (project create)
- [ ] `tests/workspace/invite-accept.test.ts` — covers WORK-01 invite accept (valid token, expired token, already-accepted token, unauthenticated redirect)
- [ ] `tests/shell/Sidebar.test.tsx` — covers WORK-03 active link detection

---

## Sources

### Primary (HIGH confidence)

- Codebase: `supabase/migrations/20260407000000_foundation.sql` — exact RLS policies, table schemas, token default
- Codebase: `src/middleware.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/client.ts` — established patterns
- Codebase: `.planning/STATE.md` — locked decisions (getUser not getSession, @supabase/ssr, Tailwind v3)
- Codebase: `package.json` — exact installed versions
- Next.js official docs: https://nextjs.org/docs/app/api-reference/file-conventions/dynamic-routes — params in layouts
- Next.js official docs: https://nextjs.org/docs/14/app/building-your-application/data-fetching/server-actions-and-mutations — server actions
- Supabase official docs: https://supabase.com/docs/guides/auth/server-side/nextjs — SSR client patterns

### Secondary (MEDIUM confidence)

- WebSearch cross-referenced: Service role client pattern for bypassing RLS in route handlers — confirmed by multiple Supabase docs and community discussions
- WebSearch cross-referenced: `usePathname` for sidebar active state — confirmed by Next.js official docs
- WebSearch cross-referenced: `revalidatePath` after mutations — confirmed by Next.js official docs

### Tertiary (LOW confidence)

- None — all critical claims verified against official sources or the existing codebase.

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all packages already in package.json, versions verified
- Architecture patterns: HIGH — server actions and route handlers are current Next.js 14 best practice, confirmed by official docs
- RLS policies: HIGH — read directly from the migration file, not inferred
- Pitfalls: HIGH — derived from the actual code patterns established in Phase 1 and from the specific RLS policy text

**Research date:** 2026-04-07
**Valid until:** 2026-07-07 (Next.js 14 stable; @supabase/ssr stable; low churn in this domain)
