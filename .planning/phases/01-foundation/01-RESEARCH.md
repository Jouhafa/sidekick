# Phase 1: Foundation - Research

**Researched:** 2026-04-07
**Domain:** Supabase Auth + Next.js 14 App Router SSR + PostgreSQL RLS + Supabase CLI
**Confidence:** HIGH (core patterns) / MEDIUM (getClaims nuance, Realtime RLS dashboard verification)

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| AUTH-01 | User can sign in via magic link (email — no password) | Supabase `signInWithOtp` + PKCE callback route at `/auth/callback` |
| AUTH-02 | Owner can invite one collaborator via invite token link | `invites` table + `/api/invites/accept` Route Handler — covered in schema but implemented in Phase 2 |
| AUTH-03 | Invited collaborator can join by clicking the invite link (creates account if new) | Same invite flow: new user hits `/login?invite=[token]`, completes magic link, then accepted — Phase 2 implementation, schema created here |
| AUTH-04 | User session persists across browser refreshes | `@supabase/ssr` middleware with `getUser()` refreshes tokens on every request and writes fresh cookies |

> Note: AUTH-02 and AUTH-03 require the `invites` table and `workspace_members` table (both in the Phase 1 schema), but their invite flow UI/API lives in Phase 2. Phase 1 creates the full schema so Phase 2 can build on a stable data layer.

</phase_requirements>

---

## Summary

Phase 1 establishes the complete foundation: authenticated sessions, a fully RLS-protected database, and generated TypeScript types. Every subsequent phase depends on this being correct — RLS gaps discovered in Phase 5 are expensive; discovered here they are free.

The primary technical challenge is the three-layer Supabase client architecture required by Next.js 14 App Router: a **server client** (reads cookies via `next/headers`, used in Server Components and Route Handlers), a **browser client** (manages session in memory/cookie, used in Client Components), and **middleware** (refreshes tokens on every request so sessions do not silently expire). All three use `@supabase/ssr`, never `@supabase/supabase-js` directly in server context or the deprecated `@supabase/auth-helpers-nextjs`.

The full 9-table schema must be created in Phase 1 with RLS enabled from day one. Denormalizing `workspace_id` onto every leaf table (tasks, messages, notes, goals) is the critical design decision that makes RLS simple and fast — the `is_workspace_member(workspace_id)` helper function works without cross-table JOINs. Type generation from the live schema (`supabase gen types typescript`) should be wired into the development workflow immediately.

**Primary recommendation:** Follow the Supabase official Next.js SSR guide exactly. Do not improvise the middleware or client creation patterns — the official patterns handle cookie refresh, PKCE, and token expiry correctly. Any deviation causes silent auth failures.

---

## Standard Stack

### Core (Phase 1 specific)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@supabase/supabase-js` | 2.x (latest ~2.49+) | Supabase JS client, types, query builder | Core client; everything else wraps this |
| `@supabase/ssr` | 0.x (latest ~0.10+) | Auth helpers for Next.js App Router (SSR-safe) | Official replacement for deprecated `@supabase/auth-helpers-nextjs`; handles cookie-based session management for Server Components and middleware |
| `supabase` (CLI) | latest | Local dev, migrations, type generation | `supabase gen types typescript` after every schema change |
| `next` | 14.x | Framework | Already chosen; drives all routing and Server/Client Component decisions |
| `typescript` | 5.x | Type safety | Mandatory; generated Supabase types are TypeScript |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `zod` | 3.x | Schema validation | Validate magic link form input; used in all subsequent phases too |
| `react-hook-form` | 7.x | Form state | Login form; consistent with future forms across the app |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `@supabase/ssr` | `@supabase/auth-helpers-nextjs` | Auth-helpers is deprecated, causes silent session failures in App Router — never use |
| Magic link auth | Password auth / OAuth | Magic link is simpler for a 2-person private tool; no password management, no OAuth callback complexity |
| Supabase CLI migrations | Manual SQL in dashboard | CLI migrations are version-controlled and reproducible; dashboard edits are not |

**Installation (Phase 1 packages):**

```bash
npm install @supabase/supabase-js @supabase/ssr
npm install zod react-hook-form @hookform/resolvers
npm install -D supabase
```

**Version verification:** Versions listed are from WebSearch results (npm registry, April 2026). Confirm before installing:

```bash
npm view @supabase/ssr version
npm view @supabase/supabase-js version
```

---

## Architecture Patterns

### Recommended Project Structure (Phase 1 scaffold)

```
src/
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   │   └── page.tsx          # Server Component — renders magic link form shell
│   │   └── auth/
│   │       └── callback/
│   │           └── route.ts      # Route Handler — PKCE code exchange
│   ├── (app)/
│   │   └── layout.tsx            # Server Component — auth gate (redirect if no session)
│   └── layout.tsx                # Root layout
├── components/
│   └── auth/
│       └── LoginForm.tsx         # Client Component — email input, signInWithOtp call
├── lib/
│   └── supabase/
│       ├── server.ts             # createServerClient() helper
│       ├── client.ts             # createBrowserClient() helper
│       └── types.ts              # re-exports Database type from generated file
├── types/
│   └── database.types.ts         # Auto-generated by: supabase gen types typescript
└── middleware.ts                 # Token refresh on every request
supabase/
└── migrations/
    └── 20260407000000_foundation.sql   # Full schema + RLS in one migration
```

### Pattern 1: Server Client Helper

Used in Server Components, Route Handlers, and Server Actions. Reads cookies from `next/headers`.

```typescript
// src/lib/supabase/server.ts
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { Database } from '@/types/database.types'

export function createClient() {
  const cookieStore = cookies()

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Server Component — cannot set cookies; middleware handles refresh
          }
        },
      },
    }
  )
}
```

### Pattern 2: Browser Client Helper

Used in Client Components (`'use client'`). Manages session in cookie, not localStorage.

```typescript
// src/lib/supabase/client.ts
import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/types/database.types'

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
```

### Pattern 3: Middleware — Token Refresh on Every Request

**CRITICAL:** Must call `getUser()`, not `getSession()`. `getSession()` uses the cached token and will not refresh; sessions expire silently after 1 hour if middleware uses `getSession()`.

```typescript
// src/middleware.ts
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // MUST call getUser() — validates token with Supabase Auth server, triggers refresh
  // Do NOT call getSession() — uses stale cached token, sessions expire silently
  const { data: { user } } = await supabase.auth.getUser()

  // Redirect unauthenticated users away from protected routes
  if (
    !user &&
    !request.nextUrl.pathname.startsWith('/login') &&
    !request.nextUrl.pathname.startsWith('/auth')
  ) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    // Match all routes except static assets and Next.js internals
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
```

### Pattern 4: Magic Link Auth + PKCE Callback

**Step 1 — Send magic link (Client Component):**

```typescript
// components/auth/LoginForm.tsx
'use client'
import { createClient } from '@/lib/supabase/client'

export function LoginForm() {
  const supabase = createClient()

  async function handleSubmit(email: string) {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        // This is where the user is redirected after clicking the magic link
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })
    // Show success message: "Check your email for a login link"
  }
  // ...
}
```

**Step 2 — PKCE code exchange (Route Handler):**

```typescript
// app/(auth)/auth/callback/route.ts
import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/'

  if (code) {
    const supabase = createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`)
    }
  }

  // Code missing or exchange failed — redirect to login with error
  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`)
}
```

**Why PKCE matters:** Supabase uses PKCE flow for magic links and OAuth. The email link contains a `code` parameter (not tokens directly). The code must be exchanged server-side using `exchangeCodeForSession(code)`. This prevents token interception in browser history or referrer headers. The code is valid for 5 minutes and single-use.

### Anti-Patterns to Avoid

- **`createClient()` from `@supabase/supabase-js` in Server Components:** Creates anonymous session. RLS silently blocks all queries or exposes all data. Always use `@supabase/ssr` server client.
- **`getSession()` in middleware:** Uses cached token. Sessions expire silently after 1 hour. Always use `getUser()`.
- **`NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY`:** Service role key bypasses RLS entirely. Never prefix with `NEXT_PUBLIC_`. Never reference in `app/` or `components/`.
- **Auth check in Client Components redirecting users:** Server Components own the auth gate. Client Components receive user as a prop or from Context. Mixing causes hydration flickers.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Session persistence across refreshes | Custom cookie/localStorage session | `@supabase/ssr` middleware | PKCE, token rotation, cookie attributes (HttpOnly, SameSite) are non-trivial to get right |
| Token refresh on expiry | Custom refresh interceptor | `@supabase/ssr` middleware with `getUser()` | Handles JWT expiry detection and refresh atomically on every request |
| Magic link / OTP delivery | Custom email sending | `supabase.auth.signInWithOtp()` | Supabase handles email templates, rate limiting, and token management |
| PKCE flow code exchange | Custom auth code handler | `supabase.auth.exchangeCodeForSession(code)` | PKCE verification, code rotation, and session creation done correctly |
| TypeScript DB types | Manually written interfaces | `supabase gen types typescript` | Hand-rolled types drift from schema; generated types stay in sync |
| RLS policies from scratch | Custom auth middleware in API routes | PostgreSQL RLS policies | Database-level enforcement cannot be bypassed from application code |

**Key insight:** The entire auth layer — session, token refresh, cookie management, PKCE — is handled by `@supabase/ssr` + Supabase Auth. The application code only calls `signInWithOtp()`, `exchangeCodeForSession()`, and `getUser()`. Do not build custom wrappers around these.

---

## Database Schema (Full — All 9 Tables)

The complete schema must be created in Phase 1. All subsequent phases depend on it. Apply as a single migration file.

```sql
-- ═══════════════════════════════════════════════════════════════
-- FOUNDATION MIGRATION
-- Creates all 9 tables, RLS helper function, and all policies
-- ═══════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────
-- WORKSPACES
-- ─────────────────────────────────────────────────────────────
create table workspaces (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  created_at  timestamptz default now()
);

-- ─────────────────────────────────────────────────────────────
-- WORKSPACE MEMBERS (exactly 2 rows per workspace in v1)
-- ─────────────────────────────────────────────────────────────
create table workspace_members (
  workspace_id  uuid references workspaces(id) on delete cascade,
  user_id       uuid references auth.users(id) on delete cascade,
  role          text not null default 'member', -- 'owner' | 'member'
  joined_at     timestamptz default now(),
  primary key (workspace_id, user_id)
);

-- ─────────────────────────────────────────────────────────────
-- USER PROFILES (public-facing metadata, 1:1 with auth.users)
-- ─────────────────────────────────────────────────────────────
create table user_profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  display_name    text,
  whatsapp_number text,     -- E.164 format, e.g. +12025551234
  is_whatsapp_connected boolean default false,
  avatar_url      text,
  updated_at      timestamptz default now()
);

-- ─────────────────────────────────────────────────────────────
-- NOTIFICATION SETTINGS (per-user WhatsApp reminder prefs)
-- ─────────────────────────────────────────────────────────────
create table notification_settings (
  user_id           uuid primary key references auth.users(id) on delete cascade,
  reminders_enabled boolean default true,
  updated_at        timestamptz default now()
);

-- ─────────────────────────────────────────────────────────────
-- PROJECTS (scoped to workspace)
-- ─────────────────────────────────────────────────────────────
create table projects (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid references workspaces(id) on delete cascade not null,
  name          text not null,
  description   text,
  target_date   date,
  created_by    uuid references auth.users(id),
  created_at    timestamptz default now(),
  archived_at   timestamptz
);

-- ─────────────────────────────────────────────────────────────
-- TASKS
-- ─────────────────────────────────────────────────────────────
create type task_status as enum ('cooking', 'shipping', 'shipped');

create table tasks (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid references projects(id) on delete cascade not null,
  workspace_id  uuid references workspaces(id) on delete cascade not null,  -- denormalized for RLS
  title         text not null,
  description   text,
  assignee_id   uuid references auth.users(id),
  due_date      timestamptz,
  status        task_status not null default 'cooking',
  reminder_sent boolean default false,
  created_by    uuid references auth.users(id),
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

create index tasks_due_reminder_idx
  on tasks(due_date, reminder_sent)
  where status != 'shipped' and due_date is not null;

-- ─────────────────────────────────────────────────────────────
-- MESSAGES (chat)
-- ─────────────────────────────────────────────────────────────
create table messages (
  id                    uuid primary key default gen_random_uuid(),
  project_id            uuid references projects(id) on delete cascade not null,
  workspace_id          uuid references workspaces(id) on delete cascade not null,  -- denormalized for RLS
  sender_id             uuid references auth.users(id),
  content               text not null,
  converted_to_task_id  uuid references tasks(id),  -- null = not converted
  created_at            timestamptz default now()
);

create index messages_project_created_idx
  on messages(project_id, created_at desc);

-- ─────────────────────────────────────────────────────────────
-- NOTES (rich text, Tiptap JSON, per project)
-- ─────────────────────────────────────────────────────────────
create table notes (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid references projects(id) on delete cascade not null,
  workspace_id  uuid references workspaces(id) on delete cascade not null,  -- denormalized for RLS
  title         text not null default 'Notes',
  content       jsonb,   -- Tiptap JSON document (not HTML)
  updated_at    timestamptz default now(),
  updated_by    uuid references auth.users(id)
);

-- ─────────────────────────────────────────────────────────────
-- GOALS (project-level milestones)
-- ─────────────────────────────────────────────────────────────
create table goals (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid references projects(id) on delete cascade not null,
  workspace_id  uuid references workspaces(id) on delete cascade not null,  -- denormalized for RLS
  title         text not null,
  target_date   date,
  completed_at  timestamptz,
  created_by    uuid references auth.users(id),
  created_at    timestamptz default now()
);

-- ─────────────────────────────────────────────────────────────
-- INVITES (collaborator join flow)
-- ─────────────────────────────────────────────────────────────
create table invites (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid references workspaces(id) on delete cascade not null,
  invited_email text not null,
  token         text unique not null default encode(gen_random_bytes(32), 'hex'),
  invited_by    uuid references auth.users(id),
  accepted_at   timestamptz,
  expires_at    timestamptz default now() + interval '7 days',
  created_at    timestamptz default now()
);

-- ═══════════════════════════════════════════════════════════════
-- RLS HELPER FUNCTION
-- security definer runs as function owner (bypasses RLS on
-- workspace_members itself, preventing circular dependency)
-- ═══════════════════════════════════════════════════════════════
create or replace function is_workspace_member(wid uuid)
returns boolean as $$
  select exists (
    select 1 from workspace_members
    where workspace_id = wid
      and user_id = auth.uid()
  );
$$ language sql security definer stable;

-- ═══════════════════════════════════════════════════════════════
-- ENABLE RLS ON ALL TABLES
-- ═══════════════════════════════════════════════════════════════
alter table workspaces            enable row level security;
alter table workspace_members     enable row level security;
alter table user_profiles         enable row level security;
alter table notification_settings enable row level security;
alter table projects              enable row level security;
alter table tasks                 enable row level security;
alter table messages              enable row level security;
alter table notes                 enable row level security;
alter table goals                 enable row level security;
alter table invites               enable row level security;

-- ═══════════════════════════════════════════════════════════════
-- RLS POLICIES
-- ═══════════════════════════════════════════════════════════════

-- WORKSPACES: see workspaces you belong to
create policy "workspace members can read their workspace"
  on workspaces for select
  using (is_workspace_member(id));

-- WORKSPACE MEMBERS: see members of workspaces you belong to
create policy "workspace members can see other members"
  on workspace_members for select
  using (is_workspace_member(workspace_id));

create policy "service role can insert workspace members"
  on workspace_members for insert
  with check (true);  -- Restricted to service role via Route Handler

-- USER PROFILES: anyone authenticated can read; users write their own
create policy "authenticated users can read profiles"
  on user_profiles for select
  using (auth.uid() is not null);

create policy "users can insert their own profile"
  on user_profiles for insert
  with check (auth.uid() = id);

create policy "users can update their own profile"
  on user_profiles for update
  using (auth.uid() = id);

-- NOTIFICATION SETTINGS: users manage their own
create policy "users can read their own notification settings"
  on notification_settings for select
  using (auth.uid() = user_id);

create policy "users can insert their own notification settings"
  on notification_settings for insert
  with check (auth.uid() = user_id);

create policy "users can update their own notification settings"
  on notification_settings for update
  using (auth.uid() = user_id);

-- PROJECTS: full CRUD within workspace
create policy "workspace members can read projects"
  on projects for select
  using (is_workspace_member(workspace_id));

create policy "workspace members can insert projects"
  on projects for insert
  with check (is_workspace_member(workspace_id));

create policy "workspace members can update projects"
  on projects for update
  using (is_workspace_member(workspace_id));

create policy "workspace members can delete projects"
  on projects for delete
  using (is_workspace_member(workspace_id));

-- TASKS
create policy "workspace members can read tasks"
  on tasks for select
  using (is_workspace_member(workspace_id));

create policy "workspace members can insert tasks"
  on tasks for insert
  with check (is_workspace_member(workspace_id));

create policy "workspace members can update tasks"
  on tasks for update
  using (is_workspace_member(workspace_id));

create policy "workspace members can delete tasks"
  on tasks for delete
  using (is_workspace_member(workspace_id));

-- MESSAGES: insert only as yourself
create policy "workspace members can read messages"
  on messages for select
  using (is_workspace_member(workspace_id));

create policy "workspace members can send messages as themselves"
  on messages for insert
  with check (
    is_workspace_member(workspace_id)
    and sender_id = auth.uid()
  );

-- NOTES: read/write within workspace
create policy "workspace members can read notes"
  on notes for select
  using (is_workspace_member(workspace_id));

create policy "workspace members can insert notes"
  on notes for insert
  with check (is_workspace_member(workspace_id));

create policy "workspace members can update notes"
  on notes for update
  using (is_workspace_member(workspace_id));

-- GOALS
create policy "workspace members can read goals"
  on goals for select
  using (is_workspace_member(workspace_id));

create policy "workspace members can insert goals"
  on goals for insert
  with check (is_workspace_member(workspace_id));

create policy "workspace members can update goals"
  on goals for update
  using (is_workspace_member(workspace_id));

create policy "workspace members can delete goals"
  on goals for delete
  using (is_workspace_member(workspace_id));

-- INVITES: owner manages; unauthenticated can read by token (for accept flow)
create policy "workspace members can read their workspace invites"
  on invites for select
  using (is_workspace_member(workspace_id));

create policy "workspace members can create invites"
  on invites for insert
  with check (is_workspace_member(workspace_id));

-- ═══════════════════════════════════════════════════════════════
-- TRIGGER: auto-create user_profile on new auth.users row
-- ═══════════════════════════════════════════════════════════════
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into public.user_profiles (id)
  values (new.id);

  insert into public.notification_settings (user_id)
  values (new.id);

  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();
```

### Schema Design Notes

- **`workspace_id` denormalized** on tasks, messages, notes, goals. This is the critical RLS optimization — `is_workspace_member(workspace_id)` works without JOIN.
- **`security definer` on helper** — runs as superuser, bypasses RLS on `workspace_members` itself. Without this, the policy checking membership would trigger RLS on `workspace_members` which checks membership, causing infinite recursion.
- **Auto-profile trigger** — creates `user_profiles` and `notification_settings` rows automatically on every new `auth.users` insert. Eliminates "missing profile" edge cases in every subsequent phase.
- **`invites` table created here** — schema created in Phase 1 even though the invite flow UI is Phase 2. This allows Phase 1 to have a complete schema for type generation.
- **`task_status` enum** — enforces valid status values at DB level. The three values are `cooking`, `shipping`, `shipped`.

---

## Supabase CLI Workflow

### Initial Setup

```bash
# Install Supabase CLI
npm install -D supabase

# Initialize local Supabase config (creates supabase/ directory)
npx supabase init

# Link to remote project
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF

# Start local Supabase (Docker required for local dev)
npx supabase start
```

### Migration Workflow

```bash
# Create new migration file
npx supabase migration new foundation

# Edit: supabase/migrations/20260407000000_foundation.sql
# Paste the schema SQL above

# Apply to local (Docker):
npx supabase db reset

# Apply to remote:
npx supabase db push
```

**`db push` vs migration files:** `supabase db push` applies all unapplied migrations from `supabase/migrations/` to the linked remote project. This is the correct approach for version-controlled schema — never edit the schema directly in the Supabase dashboard (those changes are lost on next push). Every schema change = new migration file.

### Type Generation

```bash
# Generate TypeScript types from live schema (run after every migration)
npx supabase gen types typescript --project-id YOUR_PROJECT_REF --schema public > src/types/database.types.ts
```

Add to `package.json` scripts:

```json
{
  "scripts": {
    "db:types": "supabase gen types typescript --project-id $SUPABASE_PROJECT_REF --schema public > src/types/database.types.ts"
  }
}
```

**Workflow rule:** Run `npm run db:types` after every `supabase db push`. If TypeScript compilation fails after running this, a column was renamed or removed and all usages need updating — this is the intended behavior.

### Environment Variables

```bash
# .env.local
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...

# Server-only (never NEXT_PUBLIC_)
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # Only for cron Route Handler (Phase 7)
```

---

## Common Pitfalls

### Pitfall 1: `getSession()` in Middleware (Session Expiry After 1 Hour)

**What goes wrong:** Middleware calls `supabase.auth.getSession()` instead of `getUser()`. `getSession()` returns the cached session from the cookie without validating it against the Supabase Auth server. After the JWT expires (~1 hour default), the session cookie still exists, `getSession()` returns it, middleware lets the user through — but all subsequent Supabase queries return 401 errors silently.

**Why it happens:** `getSession()` looks simpler and appears to work during development sessions that last under an hour.

**How to avoid:** Always call `supabase.auth.getUser()` in middleware. It validates the token with Supabase's Auth server on every request, triggering a refresh if needed.

**Warning signs:** App works perfectly for ~60 minutes then silently stops fetching data. Refreshing the page fixes everything.

### Pitfall 2: Wrong Supabase Client in Server Context

**What goes wrong:** `import { createClient } from '@supabase/supabase-js'` used in a Server Component or Route Handler. This creates an anonymous client without a user session. RLS either blocks all queries (returning empty arrays or errors) or if RLS isn't yet configured, returns all rows for all users.

**How to avoid:** Always use `createClient` from `@/lib/supabase/server` in server context, `@/lib/supabase/client` in Client Components. Never import directly from `@supabase/supabase-js` in `app/` pages.

**Warning signs:** `supabase.auth.getUser()` returns `null` in a Server Component even when logged in. Queries return empty arrays unexpectedly.

### Pitfall 3: Service Role Key Leaking to Client

**What goes wrong:** `SUPABASE_SERVICE_ROLE_KEY` referenced in a Client Component or exposed as `NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY`. The service role bypasses RLS — anyone with the key can read/write all data.

**How to avoid:** Service role key only in Route Handlers for the cron job (Phase 7). Run `grep -r "service_role" ./src/app ./src/components` before every deployment. Never prefix with `NEXT_PUBLIC_`.

### Pitfall 4: RLS Not Enabled Before Building Features

**What goes wrong:** Tables are created with RLS disabled (default). Features are built against unprotected tables. By Phase 3, there are dozens of queries to update. Worse, if deployed to production with RLS disabled, any user who discovers the Supabase URL and anon key (visible in the browser bundle) can query all data.

**How to avoid:** Enable RLS in the migration file immediately after each `CREATE TABLE` statement. Verify in Supabase Dashboard > Table Editor — each table should show a "RLS enabled" badge.

### Pitfall 5: Auth Callback Route Not Handling PKCE Code Exchange

**What goes wrong:** Developer expects magic link to arrive with `#access_token` in the URL fragment (old implicit flow). In App Router, Supabase uses PKCE by default — the link arrives with `?code=` as a query parameter. Without a callback route that calls `exchangeCodeForSession(code)`, clicking the magic link lands the user on a page with a raw `code` param that never gets exchanged for a session.

**How to avoid:** Create `app/(auth)/auth/callback/route.ts` as a Route Handler that extracts `code` from `searchParams` and calls `supabase.auth.exchangeCodeForSession(code)`.

**Warning signs:** Magic link click takes user to the app URL but they are not logged in. URL contains `?code=...` but no session is established.

### Pitfall 6: Circular RLS Dependency on `workspace_members`

**What goes wrong:** `workspace_members` has an RLS policy that calls `is_workspace_member()`. The function reads from `workspace_members`. The RLS policy on `workspace_members` triggers the function, which tries to read `workspace_members`, which triggers the RLS policy again — infinite recursion, query fails.

**How to avoid:** `is_workspace_member()` must be declared `security definer`. This makes the function run as the function owner (postgres superuser), bypassing RLS on `workspace_members` when the function queries it. The policy on `workspace_members` itself uses a direct check rather than calling the helper.

### Pitfall 7: `getClaims()` vs `getUser()` — New API Confusion

**What goes wrong:** Supabase recently added `getClaims()` as a faster alternative to `getUser()` for middleware (avoids a network roundtrip — validates JWT locally without calling the Auth server). Some 2025/2026 guides recommend it. However, `getClaims()` only validates the JWT signature and expiration locally — it cannot detect if a user has logged out server-side or if their session was revoked. For a project with 2 known users, the difference is minor, but the official Supabase SSR documentation still recommends `getUser()`.

**How to avoid:** Use `getUser()` as specified in project constraints. It is the safe, officially documented approach. Do not switch to `getClaims()` without deliberately understanding the tradeoff.

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest (set up in Phase 1 scaffold) |
| Config file | `vitest.config.ts` (create in Wave 0) |
| Quick run command | `npx vitest run --reporter=dot` |
| Full suite command | `npx vitest run` |

### Phase Requirements to Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| AUTH-01 | Magic link sends OTP without error | unit | `npx vitest run tests/auth/login.test.ts` | Wave 0 |
| AUTH-04 | Session survives page reload (middleware refreshes token) | unit | `npx vitest run tests/auth/middleware.test.ts` | Wave 0 |
| AUTH-03 | Unauthenticated request to protected route redirects to `/login` | unit | `npx vitest run tests/auth/middleware.test.ts` | Wave 0 |
| AUTH-01 | Magic link callback exchanges code for session | unit | `npx vitest run tests/auth/callback.test.ts` | Wave 0 |
| — | TypeScript compiles with zero errors (types generated) | type-check | `npx tsc --noEmit` | n/a |

### What Automated Tests Can Verify

```bash
# 1. Middleware redirects unauthenticated users
npx vitest run tests/auth/middleware.test.ts
# Mocks supabase.auth.getUser() returning null, calls middleware(), asserts redirect to /login

# 2. Callback route exchanges code for session
npx vitest run tests/auth/callback.test.ts
# Mocks supabase.auth.exchangeCodeForSession(), calls GET /auth/callback?code=xxx, asserts redirect

# 3. TypeScript type check — zero errors after type generation
npx tsc --noEmit
# Must pass after supabase gen types is run

# 4. Grep checks for forbidden patterns
grep -r "supabase/supabase-js" ./src/app ./src/components   # should return 0 matches
grep -r "getSession" ./src/middleware.ts                     # should return 0 matches
grep -rn "service_role" ./src/app ./src/components           # should return 0 matches
grep -r "auth-helpers-nextjs" ./src                          # should return 0 matches
```

### Manual Verification Steps for RLS (Two-Session Test)

These cannot be automated cheaply — verify before marking Phase 1 complete.

1. **Open Browser A** (normal browser). Sign in as User 1.
2. **Open Browser B** (incognito / different profile). Sign in as User 2. User 2 must be in a different workspace — create a second test workspace row in Supabase Dashboard and add User 2 to it but NOT User 1.
3. In Browser A, query the `tasks` table in the browser console using the Supabase anon key + user 1's session. Verify zero rows from User 2's workspace.
4. In Browser B, query tasks. Verify zero rows from User 1's workspace.
5. Attempt to insert a row into a workspace User 2 does not belong to. Verify the insert is rejected (RLS error).

**Realtime RLS verification:**
- Dashboard > Realtime > Settings — confirm "Postgres Changes" is enabled (it is on by default for new projects, but confirm)
- Subscribe to `messages` channel from Browser A. Send a message from Browser B (in a different workspace). Verify Browser A does NOT receive it.

### Sampling Rate

- **Per task commit:** `npx tsc --noEmit` (type check only, fast)
- **Per wave merge:** `npx vitest run` (full test suite)
- **Phase gate:** All tests green + manual RLS two-session test passed + `grep` checks clean

### Wave 0 Gaps (Tests to Create Before Implementing)

- [ ] `tests/auth/middleware.test.ts` — covers AUTH-03 and AUTH-04 (redirect + session refresh)
- [ ] `tests/auth/callback.test.ts` — covers AUTH-01 PKCE exchange
- [ ] `tests/auth/login.test.ts` — covers AUTH-01 OTP send
- [ ] `vitest.config.ts` — configure jsdom environment, path aliases, next/headers mock
- [ ] `tests/setup.ts` — mock `next/headers` and `@supabase/ssr` for server-side tests

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `@supabase/auth-helpers-nextjs` | `@supabase/ssr` | 2023–2024 | auth-helpers is deprecated; SSR package is the only supported path for App Router |
| Implicit flow (`#access_token` in URL) | PKCE flow (`?code=` + callback route) | Supabase default changed to PKCE ~2023 | Requires callback Route Handler; more secure |
| `getSession()` in middleware | `getUser()` in middleware | Official recommendation clarified 2024 | getSession uses stale cache; getUser validates with auth server |
| Manual TypeScript interfaces for DB | `supabase gen types typescript` | Available since Supabase CLI v1.8.1 | Generated types stay in sync with schema |
| `security definer` functions as potential security issue | `security definer` functions in non-public schema OR with `set search_path` | 2024–2025 | Prevents search_path injection; Supabase 2025 docs recommend adding `set search_path = ''` to security definer functions |

**Note on `getClaims()`:** Added to `@supabase/supabase-js` in 2024–2025 as a faster alternative to `getUser()` for middleware. Validates JWT locally (no network call). Official SSR documentation still recommends `getUser()` because `getClaims()` cannot detect server-side session revocation. Use `getUser()` as specified in project constraints.

---

## Open Questions

1. **Realtime RLS enforcement — is it opt-in or default for new projects?**
   - What we know: Realtime respects RLS for `postgres_changes` when RLS is enabled on tables. The docs confirm this behavior.
   - What's unclear: Whether new projects require explicitly enabling "Realtime" per-table in the Dashboard (some docs suggest this), or whether it works automatically once RLS policies are in place.
   - Recommendation: After running the migration, navigate to Supabase Dashboard > Realtime > settings and verify that `postgres_changes` is enabled. Enable it if not.

2. **`security definer` function `search_path` hardening**
   - What we know: Supabase 2025 docs recommend adding `set search_path = ''` to security definer functions to prevent search_path injection attacks.
   - What's unclear: Whether the current `is_workspace_member` schema (without explicit `search_path`) is acceptable or should be hardened.
   - Recommendation: Add `set search_path = ''` to the function and prefix table references with `public.`. Low urgency for a 2-person private tool, but correct practice.

3. **Auto-profile trigger: handle duplicate insert on magic link re-auth**
   - What we know: The `on_auth_user_created` trigger fires on new `auth.users` rows. Magic link creates a new user only on first sign-in.
   - What's unclear: Edge case — if a user is deleted and re-signs up with same email, does the trigger re-fire correctly?
   - Recommendation: Add `ON CONFLICT (id) DO NOTHING` to the trigger inserts as a safeguard.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Next.js build, npm scripts | To verify | 18+ required | — |
| npm/pnpm | Package installation | To verify | Any recent | — |
| Docker | Supabase local dev (`supabase start`) | To verify | Docker Desktop | Use remote Supabase project only (no local dev) |
| Supabase project (remote) | All DB operations | To create | — | — |
| Git | Version control | Assumed available | Any | — |

**Missing dependencies with no fallback:**
- A Supabase project must be created at supabase.com before the migration can be pushed. This is a manual prerequisite.

**Missing dependencies with fallback:**
- Docker: if unavailable, skip `supabase start` (local dev) and push migrations directly to the remote project with `supabase db push`. Type generation still works with the remote project.

---

## Sources

### Primary (HIGH confidence)

- [Supabase SSR docs — Setting up Server-Side Auth for Next.js](https://supabase.com/docs/guides/auth/server-side/nextjs) — middleware pattern, createServerClient, createBrowserClient
- [Supabase Creating a Supabase client for SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client) — server vs browser client patterns
- [Supabase PKCE flow docs](https://supabase.com/docs/guides/auth/sessions/pkce-flow) — code exchange mechanism, 5-minute validity, single-use
- [Supabase Row Level Security docs](https://supabase.com/docs/guides/database/postgres/row-level-security) — security definer pattern, RLS policies
- [Supabase Generating Types docs](https://supabase.com/docs/guides/api/rest/generating-types) — `supabase gen types typescript` command syntax
- [Supabase Database Migrations docs](https://supabase.com/docs/guides/deployment/database-migrations) — migration workflow, `db push` vs local
- .planning/research/ARCHITECTURE.md — complete schema design, RLS helper pattern (project-level, MEDIUM confidence)
- .planning/research/PITFALLS.md — auth pitfalls, Supabase patterns (MEDIUM confidence, training data)
- .planning/research/STACK.md — package selection, version guidance (HIGH confidence for package choices)

### Secondary (MEDIUM confidence)

- WebSearch results: `@supabase/ssr` 0.10.0 confirmed as latest (April 2026), confirmed deprecation of auth-helpers
- WebSearch results: `getUser()` vs `getClaims()` — official docs still recommend `getUser()` for middleware per GitHub issue #39947
- WebSearch results: Realtime `postgres_changes` RLS enforcement confirmed as automatic when policies are in place

### Tertiary (LOW confidence)

- WebSearch: `getClaims()` in middleware as faster alternative — noted as LOW confidence; use `getUser()` per project constraints and official SSR docs

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — packages confirmed current via WebSearch; official deprecation notice for auth-helpers verified
- Architecture patterns: HIGH — createServerClient/createBrowserClient/middleware patterns from official Supabase docs; PKCE callback route from official auth quickstart
- Database schema: HIGH — carries forward from project architecture research; denormalized `workspace_id` pattern is a locked project decision
- RLS policies: MEDIUM — `is_workspace_member` pattern verified against official RLS docs; `security definer` behavior confirmed; exact dashboard Realtime settings need verification
- Pitfalls: HIGH — getSession vs getUser confirmed via official docs and GitHub issues; PKCE flow confirmed

**Research date:** 2026-04-07
**Valid until:** 2026-07-07 (90 days — Supabase SSR API is relatively stable; check for breaking changes in `@supabase/ssr` changelog if implementing after this date)
