# Sidekick

## What This Is

Sidekick is a chill collaborative workspace for two friends managing side projects remotely. It centralizes everything — real-time chat (with one-tap message-to-task conversion), shared rich-text notes, a lightweight task board with goals and assignments, and WhatsApp reminders for due tasks. You can run multiple projects in one workspace.

## Core Value

Two people can go from "hey let's do this" to a shared task in seconds — without switching apps.

## Requirements

### Validated

- [x] Supabase database schema (10 tables) with RLS and TypeScript types — Validated in Phase 01: Foundation
- [x] Next.js 14 App Router with @supabase/ssr auth (magic link, PKCE, middleware) — Validated in Phase 01: Foundation

### Active

- [ ] Users can create and switch between multiple projects in one workspace
- [ ] Two collaborators can chat in real time within a project
- [ ] Any chat message can be converted to a task with one tap
- [ ] Tasks have: title, description, assignee (self or collaborator), due date, status (cooking / shipping / shipped)
- [ ] Users can create and collaboratively edit rich-text notes with tables
- [ ] Each project has a goals + task overview (target date, assigned tasks, progress)
- [ ] Reminders are sent via WhatsApp when a task is due (Twilio personal numbers)
- [ ] UI is dark-mode, minimal, warm gradient accents — sharp and chill
- [ ] Chat UI has MSN Messenger energy: per-user colored bubbles, typing indicator, timestamps on hover, nudge/reaction button

### Out of Scope

- File import (Word, PDF, Excel parsing) — deferred; core value is live collaboration, not document migration
- Mobile native app — web PWA is sufficient for v1; native adds significant complexity
- Third-party integrations (Notion, Jira, Slack) — not needed for a two-person side hustle

## Context

- Two users only: the owner and one invited collaborator (no multi-user auth complexity needed in v1)
- Users are far apart (remote-first, async-friendly with WhatsApp as the notification layer)
- This is a side hustle — scope should stay tight, ship fast, iterate
- WhatsApp reminders via Twilio (personal numbers, no Business account required)
- Stack chosen for speed of delivery and free-tier friendliness:
  - **Next.js 14** (App Router, TypeScript) + **Tailwind CSS** — frontend
  - **Supabase** — Postgres, real-time subscriptions, auth, file storage
  - **Tiptap** — rich text editor for notes
  - **Twilio WhatsApp API** — task due reminders
  - **Vercel** — deployment (free tier)

## Constraints

- **Users**: Exactly 2 per workspace for v1 — simplifies presence, permissions, and UI
- **WhatsApp**: Twilio sandbox (personal numbers) — no Business account needed, ~$0.005/msg
- **Budget**: Free tier everything — Supabase free, Vercel free, Twilio pay-per-SMS
- **Timeline**: Side project — ship a working v1, iterate when motivated
- **Tech Stack**: Next.js + Supabase locked in — drives all architecture decisions

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Supabase for real-time chat | Eliminates need for separate WebSocket server; real-time subscriptions built-in | — Pending |
| Tiptap for notes | Best open-source rich-text editor with table support and React integration | — Pending |
| 2-user workspace (v1) | Avoids role/permission complexity; fits exact use case | — Pending |
| Twilio WhatsApp sandbox | No business account needed; cheap; good enough for two personal numbers | — Pending |
| Dark mode with warm accents | Chill/gen-Z aesthetic, not corporate — consistent with side-hustle vibe | — Pending |
| MSN-style chat UI | Colorful per-user bubbles, typing indicator, nudge button — nostalgic but functional | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd:transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-04-07 after Phase 01: Foundation complete*
