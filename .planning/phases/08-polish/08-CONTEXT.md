# Phase 8: Polish - Context

**Gathered:** 2026-04-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Make the app feel complete and peak Gen Z — dark mode by default, warm violet/amber gradient accents, MSN Messenger chat energy, loading skeletons, error boundaries, playful empty states, and mobile-responsive layout. No light mode toggle. Ship it.

</domain>

<decisions>
## Implementation Decisions

### Aesthetic Direction — Peak Gen Z
- Dark mode as the ONLY mode — no toggle, no light mode
- Background: near-black (`gray-950` / `#030712`) — deeper than current gray-900
- Primary accent: violet-600 gradient → fuchsia-500 — warm, punchy, not corporate
- Secondary warm accent: amber-400 for highlights (MSN chat "your" bubble, overdue badges)
- Text: white / gray-100 for primary, gray-400 for secondary — high contrast
- Card surfaces: gray-900 with subtle border (`border-gray-800`) — glass-adjacent but flat
- Buttons: gradient backgrounds (`bg-gradient-to-r from-violet-600 to-fuchsia-600`) for primary CTAs
- Font: system-ui stack (no custom font) — clean and fast
- Micro-animations: `transition-all duration-200` on interactive elements, subtle scale on hover (`hover:scale-[1.02]`)

### MSN Chat Aesthetic
- "Your" bubble: violet-to-fuchsia gradient — punchy, clearly yours
- "Their" bubble: amber-500 — warm, distinct, instantly recognizable
- Typing indicator: three animated dots (`animate-bounce` staggered with delay)
- Timestamps: `opacity-0 group-hover:opacity-100 transition-opacity` on hover — clean
- Chat input: bottom-pinned, dark surface, violet focus ring

### Status Labels Audit
- Audit ALL usages of "todo", "in-progress", "done" across the codebase — replace with "cooking", "shipping", "shipped"
- Status chips use warm colors: cooking=amber-600, shipping=violet-600, shipped=green-600

### Loading & Error States
- Loading skeletons: animated `bg-gray-800 animate-pulse rounded` placeholders matching content shape
- Error boundaries: minimal — "Something went wrong. Refresh?" in gray-500, no scary stack traces
- Empty states: playful copy — e.g. "no tasks? must be nice 😌", "no goals yet... go build something"
- Optimistic UI: task status changes update locally immediately (Zustand store already there)

### Mobile Responsive
- Stack the two-column grid (Chat + Tasks) to single column on mobile (`grid-cols-1 md:grid-cols-2`)
- Sidebar: slide-in drawer on mobile (hamburger button) — hide by default on small screens
- Tap targets: minimum 44px height on all interactive elements
- No horizontal overflow

### Claude's Discretion
- Exact gradient stop values
- Skeleton animation timing
- Mobile breakpoints (use md: = 768px)

</decisions>

<code_context>
## Existing Code Insights

### Key files to touch
- `src/app/layout.tsx` — root dark mode class, bg color
- `src/components/shell/Sidebar.tsx` — mobile drawer, dark styling
- `src/app/(app)/[workspaceId]/[projectId]/page.tsx` — responsive grid
- `src/components/chat/ChatWindow.tsx` — chat aesthetic
- `src/components/chat/MessageBubble.tsx` — gradient bubbles
- `src/components/tasks/TaskCard.tsx` — status chips, overdue styling
- `src/components/tasks/TaskBoard.tsx` — column headers, empty states
- All components — status label audit (cooking/shipping/shipped)

### Established Patterns
- Tailwind v3, dark mode via class on `<html>`
- Zustand store for tasks — optimistic updates already partially there

</code_context>

<specifics>
## Specific Ideas

User wants "peak Gen Z vibe" — that means:
- Violet/fuchsia gradient accents (not flat violet)
- Playful empty state copy with subtle emoji
- MSN Messenger energy: bold per-user bubble colors
- Sharp corners or very slight radius (not bubbly)
- No lorem ipsum, no corporate copy anywhere

</specifics>

<deferred>
## Deferred Ideas

None.

</deferred>
