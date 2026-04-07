---
phase: 01-foundation
plan: 02
subsystem: auth
tags: [nextjs, supabase, ssr, auth, middleware, magic-link, pkce, vitest, tailwind, typescript]

# Dependency graph
requires:
  - phase: 01-01
    provides: Database types (Database, Tables, TablesInsert, Enums) from src/types/database.types.ts and src/lib/supabase/types.ts

provides:
  - Next.js 14 App Router scaffold with TypeScript and Tailwind CSS
  - Server-side Supabase client helper (createServerClient from @supabase/ssr)
  - Browser-side Supabase client helper (createBrowserClient from @supabase/ssr)
  - Auth middleware using getUser() for token refresh on every request
  - Magic link login page with LoginForm client component and signInWithOtp
  - PKCE callback route handler with exchangeCodeForSession and ?next= support
  - Authenticated app shell layout (AppLayout) with server-side auth check
  - Test infrastructure: Vitest + jsdom + @testing-library/react

affects: [02-workspace-shell, 03-chat, 04-task-board, 05-notes, 06-goals, 07-whatsapp, 08-polish]

# Tech tracking
tech-stack:
  added:
    - next@14.2.35
    - react@18, react-dom@18
    - typescript@5
    - tailwindcss@3, postcss, autoprefixer
    - "@supabase/ssr@0.10.0 (createServerClient, createBrowserClient)"
    - "@supabase/supabase-js@2"
    - vitest@4, @testing-library/react, @testing-library/jest-dom, jsdom
  patterns:
    - "@supabase/ssr pattern: server helper uses cookies() from next/headers, browser helper is 'use client'"
    - "Middleware creates own Supabase client inline (cannot use next/headers in middleware)"
    - "Middleware calls getUser() not getSession() — validates against Auth server, triggers token refresh"
    - "Route groups: (auth) for login/callback, (app) for authenticated routes"
    - "PKCE flow: email link contains code param, exchanged server-side via exchangeCodeForSession"
    - "?next= param in callback route enables post-auth redirect for invite flow (Phase 2)"
    - "Defense in depth: middleware redirects + AppLayout double-checks auth server-side"

key-files:
  created:
    - src/lib/supabase/server.ts
    - src/lib/supabase/client.ts
    - src/middleware.ts
    - src/app/layout.tsx
    - src/app/globals.css
    - src/app/(auth)/login/page.tsx
    - src/components/auth/LoginForm.tsx
    - src/app/(auth)/auth/callback/route.ts
    - src/app/(app)/layout.tsx
    - src/app/(app)/page.tsx
    - vitest.config.ts
    - tests/setup.ts
    - tests/auth/middleware.test.ts
    - tests/auth/callback.test.ts
    - tsconfig.json
    - next.config.js
    - tailwind.config.ts
    - postcss.config.js
    - .env.local.example
  modified:
    - package.json (added Next.js, React, Tailwind, Supabase, Vitest scripts)
    - .gitignore (added node_modules, .next, tsconfig.tsbuildinfo)

key-decisions:
  - "Bootstrap Next.js 14 manually (not create-next-app) to preserve existing package.json and supabase CLI setup"
  - "Tailwind v3 chosen (not v4) for Next.js 14 compatibility — same postcss config approach"
  - "TypeScript v5 (not v6 alpha) for Next.js 14 stability"

patterns-established:
  - "Pattern: All server-side Supabase usage goes through src/lib/supabase/server.ts createClient()"
  - "Pattern: All client-side Supabase usage goes through src/lib/supabase/client.ts createClient()"
  - "Pattern: Middleware must always call getUser() (not getSession()) for token validation"
  - "Pattern: Auth callback route always supports ?next= for post-auth redirect"

requirements-completed: [AUTH-01, AUTH-02, AUTH-03, AUTH-04]

# Metrics
duration: ~8min
completed: 2026-04-07
---

# Phase 01 Plan 02: Auth Foundation Summary

**Next.js 14 App Router with @supabase/ssr magic link auth, PKCE callback, getUser() middleware, and 8 passing Vitest tests**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-04-07T12:33:00Z
- **Completed:** 2026-04-07T12:37:00Z
- **Tasks:** 2
- **Files modified:** 19

## Accomplishments

- Complete auth flow: email input -> magic link via signInWithOtp -> PKCE code exchange via exchangeCodeForSession -> session established
- Middleware calls getUser() (not getSession()) on every request, ensuring sessions survive browser refresh and tokens are refreshed
- All 8 Vitest tests pass (4 middleware + 4 callback), TypeScript compiles with zero errors
- ?next= parameter in callback route sets up the invite flow for Phase 2

## Task Commits

1. **Task 1: Create Supabase client helpers, middleware, and test infrastructure** - `25a117c` (feat)
2. **Task 2: Create login page, auth callback route, and app shell layout** - `36fe028` (feat)

## Files Created/Modified

- `src/lib/supabase/server.ts` - Server-side Supabase client using createServerClient from @supabase/ssr with cookies() from next/headers
- `src/lib/supabase/client.ts` - Browser-side Supabase client using createBrowserClient from @supabase/ssr ('use client')
- `src/middleware.ts` - Auth guard calling getUser() on every request, redirects unauthenticated users to /login
- `src/app/layout.tsx` - Root layout with dark mode, Inter font, Tailwind body classes
- `src/app/globals.css` - Tailwind base/components/utilities directives
- `src/app/(auth)/login/page.tsx` - Login page Server Component rendering LoginForm
- `src/components/auth/LoginForm.tsx` - Client Component with email input and signInWithOtp call
- `src/app/(auth)/auth/callback/route.ts` - PKCE code exchange Route Handler with ?next= support
- `src/app/(app)/layout.tsx` - Authenticated app shell with server-side getUser() check
- `src/app/(app)/page.tsx` - Placeholder home page showing signed-in user email
- `vitest.config.ts` - Vitest config with jsdom environment and @/ path alias
- `tests/setup.ts` - jest-dom import for testing-library matchers
- `tests/auth/middleware.test.ts` - 4 tests for middleware redirect logic
- `tests/auth/callback.test.ts` - 4 tests for PKCE code exchange scenarios
- `tsconfig.json` - TypeScript config with @/* path alias, bundler module resolution
- `next.config.js` - Minimal Next.js config
- `tailwind.config.ts` - Tailwind v3 config with dark mode class strategy
- `postcss.config.js` - PostCSS with tailwindcss and autoprefixer
- `.env.local.example` - Template for Supabase environment variables

## Decisions Made

- **Bootstrap manually**: The project had an existing package.json with Supabase CLI — used manual npm installs instead of create-next-app to preserve the existing setup and avoid conflicts.
- **Tailwind v3 not v4**: npm auto-installed Tailwind v4 which has breaking changes with Next.js 14's postcss approach. Pinned to ^3.4.0 for compatibility.
- **TypeScript v5**: npm auto-installed TypeScript v6 alpha. Pinned to ^5.0.0 for Next.js 14 stability.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Bootstrap Next.js manually instead of assuming app exists**
- **Found during:** Task 1 (initial setup)
- **Issue:** Plan assumed a Next.js app already existed. Project root only had Supabase CLI package.json with no Next.js app scaffold.
- **Fix:** Manually installed Next.js 14, React 18, TypeScript, Tailwind v3, and all dependencies. Created tsconfig.json, next.config.js, tailwind.config.ts, postcss.config.js.
- **Files modified:** package.json, .gitignore, + new config files
- **Verification:** `npx tsc --noEmit` passes, `npx vitest run` passes
- **Committed in:** 25a117c (Task 1 commit)

**2. [Rule 1 - Bug] Downgraded Tailwind v4 to v3 and TypeScript v6 to v5**
- **Found during:** Task 1 (after npm install)
- **Issue:** npm resolved to Tailwind v4 (breaking API changes vs Next.js 14 postcss conventions) and TypeScript v6 alpha. Would have caused build failures.
- **Fix:** Explicitly pinned tailwindcss@^3.4.0 and typescript@^5.0.0 in package.json and reinstalled.
- **Files modified:** package.json, package-lock.json
- **Verification:** TypeScript compiles with zero errors, Vitest tests pass
- **Committed in:** 25a117c (Task 1 commit)

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug)
**Impact on plan:** Both fixes were required to get a working Next.js 14 project. No scope creep.

## Issues Encountered

None after the deviations were addressed.

## User Setup Required

To run this app locally, create `.env.local` from `.env.local.example` with:
- `NEXT_PUBLIC_SUPABASE_URL` — from Supabase Dashboard > Settings > API
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — from Supabase Dashboard > Settings > API
- `SUPABASE_PROJECT_REF` — from Supabase Dashboard > Settings > General > Reference ID

No other manual configuration required.

## Next Phase Readiness

- Auth foundation complete: login page, magic link, PKCE callback, middleware guard, app shell
- Phase 2 (Workspace Shell) can build on this: ?next= in callback is already wired for invite flow redirects
- All auth patterns established: server.ts for Server Components/Route Handlers, client.ts for Client Components

---
*Phase: 01-foundation*
*Completed: 2026-04-07*
