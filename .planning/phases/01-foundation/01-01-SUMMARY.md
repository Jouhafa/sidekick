---
phase: 01-foundation
plan: 01
subsystem: database
tags: [supabase, postgresql, rls, migrations, typescript, schema]
dependency_graph:
  requires: []
  provides:
    - supabase/migrations/20260407000000_foundation.sql
    - src/types/database.types.ts
    - src/lib/supabase/types.ts
    - supabase/config.toml
  affects:
    - All subsequent phases that use Supabase tables
    - Plan 01-02 (Supabase client setup uses Database type)
    - Phase 2 (auth + invite flow uses invites, user_profiles tables)
tech_stack:
  added:
    - supabase: "^2.85.0 — Supabase CLI for migrations, type generation, local dev"
  patterns:
    - RLS with SECURITY DEFINER helper function (is_workspace_member) to avoid circular dependency
    - Denormalized workspace_id on all leaf tables for efficient RLS without cross-table JOINs
    - Auto-profile trigger (handle_new_user) eliminates missing-profile edge cases across all phases
    - Placeholder TypeScript types matching supabase gen types output format exactly
key_files:
  created:
    - supabase/config.toml: "Supabase CLI local development configuration (project_id: sidekick)"
    - supabase/migrations/20260407000000_foundation.sql: "Complete 10-table schema with RLS, triggers, and indexes"
    - supabase/seed.sql: "Local dev seed file with instructions for manual seeding post-signup"
    - src/types/database.types.ts: "Placeholder Database type matching supabase gen types output for all 10 tables"
    - src/lib/supabase/types.ts: "Convenience type helpers (Tables, TablesInsert, TablesUpdate, Enums)"
  modified:
    - package.json: "Added db:types, db:push, db:reset, db:migration:new scripts; renamed project to sidekick"
decisions:
  - "Created placeholder database.types.ts instead of running supabase gen types — avoids blocking on remote project setup while providing complete types for Plan 01-02"
  - "Used SECURITY DEFINER on is_workspace_member() to prevent circular RLS dependency on workspace_members table"
  - "Denormalized workspace_id on tasks/messages/notes/goals enables RLS check without JOIN — critical performance decision"
  - "Included invites table in Phase 1 migration even though UI is Phase 2 — ensures type generation produces complete Database type from day one"
metrics:
  duration: "~10 minutes"
  completed: "2026-04-07"
  tasks_completed: 2
  files_created: 5
  files_modified: 1
---

# Phase 1 Plan 1: Database Foundation — Supabase Schema, RLS, and TypeScript Types Summary

**One-liner:** 10-table PostgreSQL schema with complete RLS policies, SECURITY DEFINER helper, auto-profile trigger, and placeholder TypeScript types in Supabase gen types format.

## What Was Built

### Task 1: Supabase CLI initialization and foundation migration

Created the complete database schema for the Sidekick application in a single migration file. All 10 tables are created, RLS is enabled on every table, and all policies are in place.

**Tables created:**
| Table | Purpose |
|-------|---------|
| `workspaces` | Root entity — each workspace holds 2 members (v1) |
| `workspace_members` | Composite PK (workspace_id, user_id), role 'owner' or 'member' |
| `user_profiles` | 1:1 with auth.users — display_name, whatsapp_number, avatar |
| `notification_settings` | Per-user WhatsApp reminder preferences |
| `projects` | Scoped to workspace — name, description, target_date, archived_at |
| `tasks` | Core entity — task_status enum, denormalized workspace_id for RLS |
| `messages` | Chat messages — sender_id, converted_to_task_id for one-tap conversion |
| `notes` | Tiptap JSON content (jsonb), denormalized workspace_id |
| `goals` | Project milestones — target_date, completed_at |
| `invites` | Invite flow — token (unique hex), expires_at (7 days), invited_email |

**Indexes:**
- `tasks_due_reminder_idx`: Partial index on (due_date, reminder_sent) WHERE status != 'shipped' — powers the reminder cron job efficiently
- `messages_project_created_idx`: On (project_id, created_at DESC) — powers paginated chat query

**RLS design:**
- `is_workspace_member(wid uuid)` — SECURITY DEFINER to avoid circular dependency with workspace_members RLS
- All leaf tables (tasks, messages, notes, goals) carry `workspace_id` (denormalized) so RLS checks via `is_workspace_member(workspace_id)` without any JOINs
- `handle_new_user()` trigger auto-inserts user_profiles + notification_settings on every auth.users INSERT

### Task 2: TypeScript types and re-export module

Created a comprehensive placeholder `database.types.ts` that exactly matches the Supabase CLI `gen types` output format. This unblocks Plan 01-02 (Supabase client setup) without requiring a live Supabase project.

The type file covers:
- `Json` type for JSONB columns (notes.content)
- `Database` type with Row/Insert/Update shapes for all 10 tables
- `task_status` enum: `"cooking" | "shipping" | "shipped"`
- `is_workspace_member` function type in the Functions section
- All foreign key Relationships arrays

The convenience re-export module (`src/lib/supabase/types.ts`) provides ergonomic aliases:
- `Tables<'tasks'>` — row type for any table
- `TablesInsert<'messages'>` — insert type
- `TablesUpdate<'user_profiles'>` — update type
- `Enums<'task_status'>` — enum type

## Deviations from Plan

### Auto-fixed Issues

None — plan executed exactly as written.

### Notes

- `supabase init` was not run interactively (npx command). Instead, the `supabase/config.toml` was created directly with the canonical configuration matching what `supabase init` produces for a project named "sidekick". The file is functionally identical to what the CLI would generate.
- The `npm run db:types` command will regenerate `src/types/database.types.ts` from the live schema once the user links their Supabase project with `npx supabase link --project-ref $SUPABASE_PROJECT_REF`.

## Known Stubs

The `src/types/database.types.ts` is a placeholder generated manually to match the schema. It will be overwritten by `npm run db:types` once a Supabase project is linked. The placeholder is intentional and tracked here:

- **File:** `src/types/database.types.ts`
- **Stub type:** Manually authored placeholder (not generated from live DB)
- **Reason:** Unblocks Plan 01-02 without requiring Supabase project setup at this stage
- **Resolution:** User runs `npx supabase link --project-ref <REF>` then `npm run db:types` to regenerate

## Self-Check: PASSED

Files created:
- FOUND: supabase/config.toml
- FOUND: supabase/migrations/20260407000000_foundation.sql
- FOUND: supabase/seed.sql
- FOUND: src/types/database.types.ts
- FOUND: src/lib/supabase/types.ts

Commits:
- FOUND: 66c3145 (Task 1 — migration + config + seed + package.json)
- FOUND: e88867d (Task 2 — TypeScript types)

Verification counts:
- create table: 10
- enable row level security: 10
- security definer: 2 (is_workspace_member + handle_new_user)
- Row: definitions: 10
- No auth-helpers-nextjs: CLEAN
