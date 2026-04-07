---
phase: 1
slug: foundation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-07
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest (unit/integration) |
| **Config file** | `vitest.config.ts` — Wave 0 installs |
| **Quick run command** | `npx vitest run --reporter=verbose` |
| **Full suite command** | `npx vitest run && npx tsc --noEmit` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx tsc --noEmit`
- **After every plan wave:** Run `npx vitest run && npx tsc --noEmit`
- **Before `/gsd:verify-work`:** Full suite must be green + manual RLS test passed
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | Status |
|---------|------|------|-------------|-----------|-------------------|--------|
| Schema migration | 01 | 1 | AUTH-01–04 | manual | `supabase db push && supabase db status` | ⬜ pending |
| RLS policies | 01 | 1 | AUTH-04 | manual | Two-session cross-data test | ⬜ pending |
| Type generation | 01 | 1 | AUTH-04 | automated | `npx tsc --noEmit` exits 0 | ⬜ pending |
| Supabase SSR client | 02 | 2 | AUTH-01 | automated | `grep -r "createServerClient" src/` | ⬜ pending |
| Middleware auth guard | 02 | 2 | AUTH-01 | automated | `grep "getUser" src/middleware.ts` | ⬜ pending |
| Magic link login page | 02 | 2 | AUTH-01 | manual | Send link → receive email → land in app | ⬜ pending |
| Auth callback route | 02 | 2 | AUTH-01 | automated | `grep "exchangeCodeForSession" src/app/auth/callback/route.ts` | ⬜ pending |
| Session persistence | 02 | 2 | AUTH-04 | manual | Refresh browser → still logged in | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `vitest.config.ts` — configure test environment
- [ ] `package.json` — add `db:types` script: `supabase gen types typescript --project-id $SUPABASE_PROJECT_ID > src/types/database.types.ts`
- [ ] `.env.local.example` — document all required env vars

*Note: Phase 1 is primarily infrastructure setup. Most verification is manual (Supabase dashboard + browser testing). Wave 0 sets up the TypeScript check pipeline.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Magic link email received | AUTH-01 | Requires real email delivery | Sign up → check inbox → click link → verify landing in app |
| RLS cross-session isolation | AUTH-04 | Requires two browser sessions with different users | Open two browsers, sign in as different users, verify each cannot query the other's data |
| Session survives refresh | AUTH-04 | Browser state | Log in → F5 → verify still logged in with active session |
| Supabase Realtime RLS toggle | AUTH-04 | Supabase dashboard setting | Dashboard → Realtime → Verify `postgres_changes` RLS is enabled |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
