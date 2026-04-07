---
phase: 02-workspace-shell
verified: 2026-04-07T12:10:00Z
status: gaps_found
score: 9/11 must-haves verified
gaps:
  - truth: "All workspace + project automated tests pass with no regressions"
    status: failed
    reason: "Phase 2 fix commit 6912138 rewrote src/app/(auth)/auth/callback/route.ts to call createServerClient() directly instead of the mocked createClient(). The existing tests/auth/callback.test.ts still mocks createClient() — the mock is now bypassed, so 3 of 4 callback tests fail at runtime with 'Your project's URL and Key are required'. The implementation is correct at runtime; the test no longer matches the implementation."
    artifacts:
      - path: "tests/auth/callback.test.ts"
        issue: "Mocks createClient() from @/lib/supabase/server, but the route now instantiates createServerClient() from @supabase/ssr directly. The vi.mock call is dead; real env vars (not set in CI/test env) are required."
    missing:
      - "Update tests/auth/callback.test.ts to mock '@supabase/ssr' createServerClient instead of '@/lib/supabase/server' createClient, or restructure the callback route to restore the createClient() indirection so the existing mock is sufficient."
  - truth: "TypeScript: zero errors across the codebase"
    status: failed
    reason: "npx tsc --noEmit reports 4 errors in tests/auth/callback.test.ts — test file passes Request (native Fetch API) where NextRequest is expected. These are type-only errors in the test file, not in production code, but the plan's success criteria explicitly requires npx tsc --noEmit to exit 0."
    artifacts:
      - path: "tests/auth/callback.test.ts"
        issue: "Lines 33, 46, 57, 70: 'Argument of type Request is not assignable to parameter of type NextRequest'. Test uses new Request(...) but route accepts NextRequest."
    missing:
      - "Change new Request(...) to new NextRequest(...) on the 4 call sites in tests/auth/callback.test.ts (already imported in the invite-accept test as a pattern)."
human_verification:
  - test: "Workspace shell end-to-end browser flow"
    expected: "First login redirects to /onboarding; creating a workspace redirects to /[workspaceId]; adding a project via sidebar form navigates to /[workspaceId]/[projectId] with that link highlighted; switching projects changes URL and active highlight; visiting an invalid projectId redirects back to workspace root."
    why_human: "Visual rendering, active-link highlighting, and redirect behavior require a running browser session. Confirmed as APPROVED by user during Task 3 human checkpoint in 02-02-SUMMARY.md."
---

# Phase 2: Workspace Shell Verification Report

**Phase Goal:** Users can create a workspace, invite their collaborator, and navigate between multiple projects
**Verified:** 2026-04-07T12:10:00Z
**Status:** gaps_found
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | User with no workspace is redirected to /onboarding on landing at / | VERIFIED | `src/app/(app)/page.tsx` queries `workspace_members`, calls `redirect('/onboarding')` when no membership found |
| 2 | Submitting the onboarding form creates a workspace, inserts owner membership, and redirects to /[workspaceId] | VERIFIED | `createWorkspace` in `src/actions/workspace.ts` inserts workspace + `workspace_members` with `role='owner'`, redirects to `/${workspace.id}` (not `/`) |
| 3 | createInvite returns a URL containing /api/invites/accept?token=<64-char hex> | VERIFIED | `createInvite` inserts into `invites`, returns `${protocol}://${host}/api/invites/accept?token=${invite.token}` |
| 4 | Collaborator clicking a valid invite URL is added to the workspace and redirected to /[workspaceId] | VERIFIED | Route handler queries invite via service client, inserts `workspace_members` with `role='member'`, marks `accepted_at`, returns `NextResponse.redirect` to `/${invite.workspace_id}` |
| 5 | Expired or already-accepted invite tokens redirect to /login?error=invite_invalid | VERIFIED | Route handler checks `.is('accepted_at', null).gt('expires_at', now)` — null result redirects to `/login?error=invite_invalid` |
| 6 | Unauthenticated user clicking invite URL is redirected to /login?next=<accept-url> | VERIFIED | Route handler checks `getUser()`, builds `loginUrl` with `.searchParams.set('next', ...)` when user is null |
| 7 | User can create a named project and see it appear in the sidebar | VERIFIED | `createProject` inserts into `projects`, calls `revalidatePath('/${workspaceId}', 'layout')`; workspace layout queries non-archived projects and passes them to `Sidebar` |
| 8 | Clicking a project in the sidebar navigates to /[workspaceId]/[projectId] and highlights the active link | VERIFIED | `Sidebar.tsx` uses `usePathname()`, `pathname.startsWith(href)` for active detection, applies `bg-gray-700 text-white` class |
| 9 | Workspace layout fetches only the projects belonging to the current workspaceId | VERIFIED | `[workspaceId]/layout.tsx` queries `.eq('workspace_id', workspaceId).is('archived_at', null)` — RLS enforces user membership |
| 10 | Middleware allows /api routes through so the invite accept handler manages its own auth check | VERIFIED | `src/middleware.ts` condition includes `!request.nextUrl.pathname.startsWith('/api')` |
| 11 | All workspace + project automated tests pass with no regressions | FAILED | 17/17 workspace and shell tests pass; 3/4 auth callback tests FAIL due to Phase 2 implementation change not reflected in test file |

**Score: 9/11 truths verified**

---

## Required Artifacts

### Plan 02-01 Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| `src/lib/supabase/service.ts` | VERIFIED | Exports `createServiceClient()`, uses `SUPABASE_SERVICE_ROLE_KEY` (no `NEXT_PUBLIC_` prefix), `persistSession: false` |
| `src/actions/workspace.ts` | VERIFIED | Exports `createWorkspace` and `createInvite`, `'use server'` directive, both functions real DB operations |
| `src/app/(app)/page.tsx` | VERIFIED | Pure redirect server component — queries `workspace_members`, no JSX render, redirects to `/onboarding` or `/${membership.workspace_id}` |
| `src/app/(app)/onboarding/page.tsx` | VERIFIED | Renders form with `action={createWorkspace}` — real server action, not a stub |
| `src/app/api/invites/accept/route.ts` | VERIFIED | Exports `GET`, uses both `createClient()` and `createServiceClient()`, all 5 invite scenarios handled |
| `.env.local.example` | VERIFIED | Contains `SUPABASE_SERVICE_ROLE_KEY=` with server-only warning, and `NEXT_PUBLIC_APP_URL=http://localhost:3000` |
| `tests/workspace/actions.test.ts` | VERIFIED | 4 tests (createWorkspace + createInvite), all pass |
| `tests/workspace/invite-accept.test.ts` | VERIFIED | 5 tests for all invite scenarios, all pass |

### Plan 02-02 Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| `src/actions/project.ts` | VERIFIED | Exports `createProject`, `updateProject`, `deleteProject`; soft delete via `archived_at`; all use `revalidatePath('/${workspaceId}', 'layout')` |
| `src/app/(app)/[workspaceId]/layout.tsx` | VERIFIED | Validates workspace membership, fetches non-archived projects, renders `<Sidebar workspaceId={workspaceId} projects={projects ?? []} />` |
| `src/app/(app)/[workspaceId]/[projectId]/layout.tsx` | VERIFIED | Queries `.eq('id', projectId).eq('workspace_id', workspaceId).is('archived_at', null)`, redirects to `/${workspaceId}` if not found |
| `src/app/(app)/[workspaceId]/[projectId]/page.tsx` | VERIFIED (intentional placeholder) | Renders "Chat, tasks, notes, and goals coming in Phase 3+" — explicitly planned as Phase 3+ placeholder per PLAN |
| `src/components/shell/Sidebar.tsx` | VERIFIED | `'use client'`, `usePathname()` for active state, `createProject.bind(null, workspaceId)` for form action |
| `src/middleware.ts` | VERIFIED | `/api` exclusion present in auth redirect condition |
| `tests/workspace/project-actions.test.ts` | VERIFIED | 3 tests (createProject, updateProject, deleteProject), all pass |
| `tests/shell/Sidebar.test.tsx` | VERIFIED | 4 tests for active/inactive link classes and form presence, all pass |

---

## Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/app/(app)/page.tsx` | `workspace_members` table | `.from('workspace_members').select('workspace_id').eq('user_id', user.id).limit(1).single()` | WIRED | Exact pattern present at lines 10-14 |
| `src/app/api/invites/accept/route.ts` | `src/lib/supabase/service.ts` | `createServiceClient()` for invite SELECT and workspace_members INSERT | WIRED | `createServiceClient` imported and called at lines 3 and 21 |
| `src/actions/workspace.ts` | workspaces + workspace_members tables | insert workspace, then insert workspace_members with `role='owner'` | WIRED | Both inserts present; `role: 'owner'` at line 26 |
| `src/app/(app)/[workspaceId]/layout.tsx` | `src/components/shell/Sidebar.tsx` | `<Sidebar workspaceId={workspaceId} projects={projects ?? []} />` | WIRED | Both props passed at line 36 |
| `src/components/shell/Sidebar.tsx` | `next/navigation usePathname` | `usePathname()` for active link detection | WIRED | `usePathname` imported and called at lines 4 and 16 |
| `src/actions/project.ts` | `next/cache revalidatePath` | `revalidatePath('/${workspaceId}', 'layout')` after create/update/delete | WIRED | Present at lines 23, 43, 59 |
| `src/app/(app)/[workspaceId]/[projectId]/layout.tsx` | `projects` table | `.eq('id', projectId).eq('workspace_id', workspaceId)` | WIRED | Both `.eq()` conditions present at lines 20-21 |

---

## Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|-------------------|--------|
| `[workspaceId]/layout.tsx` | `projects` | `supabase.from('projects').select('id, name').eq('workspace_id', workspaceId).is('archived_at', null)` | Yes — real DB query with workspace scoping | FLOWING |
| `Sidebar.tsx` | `projects` prop | Passed from workspace layout (real DB query result) | Yes — from parent server component DB query | FLOWING |
| `(app)/page.tsx` | `membership` | `supabase.from('workspace_members').select('workspace_id').eq('user_id', user.id)` | Yes — real DB query | FLOWING |

---

## Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Workspace and shell test suite (17 tests) | `npm test -- tests/workspace/ tests/shell/` | 17/17 pass | PASS |
| Auth test suite | `npm test -- tests/auth/` | 5/8 pass — 3 callback tests fail | FAIL |
| Full test suite | `npm test` | 22/25 pass — 3 regressions | FAIL |
| TypeScript compile | `npx tsc --noEmit` | 4 errors in `tests/auth/callback.test.ts` | FAIL |
| SUPABASE_SERVICE_ROLE_KEY isolation | `grep -rn SUPABASE_SERVICE_ROLE_KEY src/` | Only in `src/lib/supabase/service.ts` | PASS |

---

## Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| WORK-01 | 02-01 | User can create a named workspace | SATISFIED | `createWorkspace` inserts workspace + redirects to `/{workspaceId}`; onboarding page wired to action |
| WORK-02 | 02-01 | User can create multiple projects within a workspace | SATISFIED | `createProject` action inserts projects; sidebar form triggers it |
| WORK-03 | 02-02 | User can switch between projects via sidebar | SATISFIED | Sidebar renders project links; `usePathname` highlights active; URL changes on click |
| WORK-04 | 02-02 | Each project has its own chat, notes, tasks, and goals — no cross-project bleed | SATISFIED (routing isolation established) | `[projectId]/layout.tsx` validates `projectId` belongs to `workspaceId`; project scoping boundary in place for Phase 3+ features |

All four requirement IDs from PLAN frontmatter are accounted for. No orphaned requirements.

**Note on AUTH-02 / AUTH-03:** The invite flow (`createInvite` + `/api/invites/accept`) satisfies AUTH-02 and AUTH-03 but these are formally assigned to Phase 1 in REQUIREMENTS.md. Phase 2 implemented this correctly within its scope per ROADMAP.md Phase 2 success criteria.

---

## Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/app/(app)/[workspaceId]/[projectId]/page.tsx` | 7 | "Chat, tasks, notes, and goals coming in Phase 3+" | INFO | Intentional placeholder per PLAN — Phase 3+ will replace this content |
| `tests/auth/callback.test.ts` | 33, 46, 57, 70 | `new Request(...)` passed where `NextRequest` expected | BLOCKER | Causes 4 TypeScript errors and contributes to 3 runtime test failures; blocks `npx tsc --noEmit` clean exit |

---

## Human Verification Required

### 1. Workspace Shell End-to-End Browser Flow

**Test:** Run `npm run dev`. Sign in via magic link. Confirm: (a) first login redirects to `/onboarding`, (b) workspace creation redirects to `/{uuid}`, (c) adding a project via sidebar form navigates to `/{workspaceId}/{projectId}`, (d) the new project link is highlighted in the sidebar, (e) switching between two projects correctly moves the highlight, (f) navigating to a non-existent `projectId` redirects back to `/{workspaceId}`.

**Expected:** All six sub-flows complete without JavaScript console errors.

**Why human:** Visual rendering, active-link styling, and browser-level redirect chains cannot be fully asserted by unit tests. **This was already performed and APPROVED by the user during the Plan 02-02 Task 3 checkpoint.**

---

## Gaps Summary

Two related gaps were introduced by a single Phase 2 fix commit (`6912138`):

The commit rewrote `src/app/(auth)/auth/callback/route.ts` to instantiate `createServerClient()` from `@supabase/ssr` directly (rather than using the `createClient()` helper that wraps it). This was the correct production fix — it allows session cookies to be written onto the redirect response. However, the existing `tests/auth/callback.test.ts` mocks `@/lib/supabase/server`'s `createClient` function. Because the implementation no longer calls `createClient()`, the mock is dead, and the tests attempt to create a real Supabase client, which fails without env vars.

This is not a logic defect in the production implementation — the route handler is functionally correct. The gap is test coverage drift: the test no longer exercises the same code path. Fixing either the test mock strategy (mock `@supabase/ssr` instead) or the route implementation (restore the `createClient()` indirection) will resolve both TypeScript errors and runtime test failures.

**Root cause:** Single fix commit that updated implementation without updating the corresponding test file.
**Fix scope:** One file — `tests/auth/callback.test.ts` (4 call sites need `NextRequest` instead of `Request`; mock target needs to change from `@/lib/supabase/server` to `@supabase/ssr`).

---

_Verified: 2026-04-07T12:10:00Z_
_Verifier: Claude (gsd-verifier)_
