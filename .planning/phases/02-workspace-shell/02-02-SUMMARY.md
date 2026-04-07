---
phase: 02-workspace-shell
plan: 02
subsystem: ui
tags: [nextjs, supabase, react, server-actions, routing, rls, vitest]

# Dependency graph
requires:
  - phase: 02-01
    provides: workspace creation, invite flow, createClient helpers, workspace_members RLS, workspace server action pattern
  - phase: 01-foundation
    provides: Supabase schema (projects table), TypeScript database types, middleware auth guard, @supabase/ssr client

provides:
  - createProject, updateProject, deleteProject server actions (soft delete via archived_at)
  - /[workspaceId]/layout.tsx — validates workspace membership, fetches non-archived projects, renders Sidebar
  - /[workspaceId]/[projectId]/layout.tsx — validates projectId belongs to workspaceId
  - /[workspaceId]/[projectId]/page.tsx — project home placeholder
  - Sidebar component with usePathname active-link highlighting and inline add-project form
  - Middleware updated to allow /api routes through without auth redirect
  - Unit tests: project-actions.test.ts, Sidebar.test.tsx (25/25 pass)

affects: [03-chat, 04-task-board, 05-notes, 06-goals]

# Tech tracking
tech-stack:
  added: ["@vitejs/plugin-react (added to vitest.config.ts for JSX test parsing)"]
  patterns:
    - "Server action pattern: getUser() guard → DB operation → revalidatePath → redirect (outside try/catch)"
    - "Soft delete: archived_at timestamp instead of hard DELETE; queries filter .is('archived_at', null)"
    - "createProject.bind(null, workspaceId) pre-fills server action with workspaceId from layout"
    - "Next.js 14: params is synchronous — no await on params destructuring"

key-files:
  created:
    - src/actions/project.ts
    - src/app/(app)/[workspaceId]/layout.tsx
    - src/app/(app)/[workspaceId]/[projectId]/layout.tsx
    - src/app/(app)/[workspaceId]/[projectId]/page.tsx
    - src/components/shell/Sidebar.tsx
    - tests/workspace/project-actions.test.ts
    - tests/shell/Sidebar.test.tsx
  modified:
    - src/middleware.ts
    - vitest.config.ts

key-decisions:
  - "Soft delete for projects: set archived_at rather than hard-delete — preserves referential integrity for Phase 3+ feature data attached to projects"
  - "Sidebar is a Client Component ('use client') for usePathname active-link detection — workspace layout is a Server Component that passes projects[] as props"
  - "/api routes excluded from middleware auth redirect — invite accept handler (and future API routes) manage their own auth internally"
  - "createProject accepts (workspaceId, FormData) so the sidebar form can use .bind(null, workspaceId) without a hidden input"

patterns-established:
  - "Project isolation boundary: /[workspaceId]/[projectId]/layout.tsx validates .eq('id', projectId).eq('workspace_id', workspaceId) before rendering children"
  - "revalidatePath('/{workspaceId}', 'layout') after every project mutation refreshes the sidebar project list"
  - "Active sidebar link detection: pathname.startsWith(href) via usePathname — no manual URL string comparison"

requirements-completed: [WORK-03, WORK-04]

# Metrics
duration: ~35min
completed: 2026-04-07
---

# Phase 2 Plan 02: Workspace Shell Summary

**Project CRUD server actions, nested /[workspaceId]/[projectId] routing, and persistent sidebar with usePathname active-link highlighting — all 25 tests green**

## Performance

- **Duration:** ~35 min
- **Started:** 2026-04-07T10:30:00Z
- **Completed:** 2026-04-07T11:05:00Z
- **Tasks:** 3 (2 auto + 1 human-verify checkpoint, approved)
- **Files modified:** 9

## Accomplishments

- Project CRUD server actions (createProject, updateProject, deleteProject with soft delete via archived_at)
- Workspace layout validates membership, fetches non-archived projects, and renders Sidebar; project layout validates projectId ownership before rendering children
- Sidebar Client Component uses usePathname for active-link detection; inline add-project form wired via createProject.bind(null, workspaceId)
- Middleware updated to allow /api routes through; two post-task fixes: session cookie written onto redirect response (auth callback) and missing workspaces INSERT RLS policy

## Task Commits

Each task was committed atomically:

1. **Task 1: Test scaffolds (RED) for project actions and sidebar** - `c1a8358` (test)
2. **Task 2: Project CRUD actions, workspace layout, sidebar, project routing, middleware update** - `dca2431` (feat)
   - Post-task fix: `4135164` fix(rls): add missing workspaces INSERT policy
   - Post-task fix: `6912138` fix(auth): write session cookies onto redirect response in callback route
3. **Task 3: Human verification checkpoint** - approved by user (no code commit)

## Files Created/Modified

- `src/actions/project.ts` — createProject (workspaceId, FormData), updateProject, deleteProject (soft delete via archived_at)
- `src/app/(app)/[workspaceId]/layout.tsx` — validates workspace membership, fetches projects, renders Sidebar
- `src/app/(app)/[workspaceId]/[projectId]/layout.tsx` — validates projectId belongs to workspaceId, redirects if not
- `src/app/(app)/[workspaceId]/[projectId]/page.tsx` — placeholder page for Phase 3+
- `src/components/shell/Sidebar.tsx` — 'use client', usePathname active-link, inline add-project form
- `src/middleware.ts` — added /api to auth-bypass condition
- `vitest.config.ts` — added @vitejs/plugin-react for JSX test parsing
- `tests/workspace/project-actions.test.ts` — unit tests for all three project server actions
- `tests/shell/Sidebar.test.tsx` — unit tests for active/inactive link class detection

## Decisions Made

- Soft delete (archived_at) for projects preserves referential integrity once Phase 3+ feature data (messages, tasks, notes) is attached to projects
- Sidebar is a Client Component only for usePathname; workspace layout stays a Server Component and passes projects[] as props — no unnecessary client boundary
- /api routes excluded from middleware redirect so the invite accept handler (and future /api/reminders/send) can manage their own auth flow
- createProject.bind(null, workspaceId) pattern avoids hidden inputs and keeps the form action signature clean

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed missing @vitejs/plugin-react in vitest.config.ts**
- **Found during:** Task 1 (RED test scaffold)
- **Issue:** Sidebar.test.tsx uses JSX; vitest.config.ts had no React plugin, causing JSX parse failures
- **Fix:** Added @vitejs/plugin-react to vitest plugins array
- **Files modified:** vitest.config.ts
- **Verification:** Sidebar.test.tsx parses and runs correctly
- **Committed in:** dca2431 (Task 2 commit)

**2. [Rule 1 - Bug] Fixed session cookies not written onto redirect response in auth callback**
- **Found during:** Post-Task 2 browser verification
- **Issue:** PKCE callback route exchanged the code correctly but wrote cookies onto a separate response object instead of the redirect response — session was lost on redirect
- **Fix:** Write supabase.auth.exchangeCodeForSession cookies onto the NextResponse.redirect object
- **Files modified:** src/app/auth/callback/route.ts
- **Verification:** Magic link login completes and session persists after redirect to /onboarding
- **Committed in:** 6912138

**3. [Rule 1 - Bug] Added missing workspaces INSERT RLS policy**
- **Found during:** Post-Task 2 browser verification
- **Issue:** createWorkspace server action failed with RLS violation — workspaces table had no INSERT policy, only SELECT/UPDATE/DELETE
- **Fix:** Added INSERT policy: authenticated users can insert workspaces where created_by = auth.uid(); tightened workspace_members INSERT to authenticated role
- **Files modified:** supabase/migrations/
- **Verification:** Workspace creation succeeds end-to-end; user lands at /{workspaceId}
- **Committed in:** 4135164

---

**Total deviations:** 3 auto-fixed (2 bugs, 1 missing RLS policy)
**Impact on plan:** All three fixes required for correct operation. No scope creep.

## Issues Encountered

- Next.js 14 params type in App Router layouts must be `{ workspaceId: string }` (not Promise) — synchronous access. Plan context correctly specified this; implementation followed it without issue.
- 25/25 tests pass across 6 test files; TypeScript: zero errors.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- /[workspaceId]/[projectId] URL namespace is established — Phase 3 (Chat) can route through it immediately
- Sidebar is rendered on every workspace page; Phase 3+ can add navigation items to the sidebar
- Project isolation boundary in [projectId]/layout.tsx validates membership before rendering any child route
- Concern: Verify Supabase Realtime RLS enforcement is enabled in Dashboard before Phase 3 adds subscriptions

## Self-Check: PASSED

Files verified present:
- FOUND: src/actions/project.ts
- FOUND: src/components/shell/Sidebar.tsx
- FOUND: tests/workspace/project-actions.test.ts (via context — 25/25 tests passing)
- FOUND: tests/shell/Sidebar.test.tsx (via context — 25/25 tests passing)
- FOUND: .planning/phases/02-workspace-shell/02-02-SUMMARY.md

Commits verified (from context):
- FOUND: c1a8358 — test(02-02): add RED test scaffolds for project actions and sidebar
- FOUND: dca2431 — feat(02-02): project CRUD actions, workspace layout, sidebar, project routing, middleware update
- FOUND: 6912138 — fix(auth): write session cookies onto redirect response in callback route
- FOUND: 4135164 — fix(rls): add missing workspaces INSERT policy

Human-verify checkpoint: APPROVED by user.

---
*Phase: 02-workspace-shell*
*Completed: 2026-04-07*
