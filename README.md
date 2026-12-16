# Schedule Conflict Resolver — Staff Dashboard

Front-end-only build of the staff dashboard for the Schedule Conflict Resolver,
a tool for university staff to see how many students are hurt by a timetable
disruption.

## Tech Stack

- React 18 + TypeScript (strict) + Vite
- Tailwind CSS with CSS-variable design tokens
- Radix UI primitives (Drawer, Tooltip, etc.)
- Framer Motion (page transitions, drawers, staggered animations)
- TanStack Query (server state)
- React Router (routing)
- Recharts (charts)
- Lucide React (icons)
- MSW (Mock Service Worker — simulates backend)
- Vitest + React Testing Library (tests)
- Font: Inter

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
npm install
```

### Development Server

```bash
# Run with mocks enabled (default)
VITE_USE_MOCKS=true npm run dev

# Run against real backend
VITE_USE_MOCKS=false VITE_API_BASE_URL=http://localhost:8000/api/v1 npm run dev
```

The app runs at http://localhost:5173

### Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |
| `npm run format` | Run Prettier |
| `npm run test` | Run Vitest tests |
| `npm run test:coverage` | Run tests with coverage |
| `npm run typecheck` | Run TypeScript type check |

## How to Replace Mocks with the Real Backend

The frontend only calls `/api/v1/*` through a single typed client in
`src/api/client.ts`. No component imports mock data directly.

**To switch from mocks to the real backend:**

1. Create a `.env` file in the project root:
   ```
   VITE_USE_MOCKS=false
   VITE_API_BASE_URL=http://your-backend-host/api/v1
   ```

2. Restart the dev server:
   ```
   npm run dev
   ```

That's the only change needed — no UI code needs to be modified. The API
client in `src/api/client.ts` reads these environment variables and routes
all requests accordingly.

**Mock Service Worker (MSW):**
- When `VITE_USE_MOCKS=true`, MSW intercepts all `/api/v1/*` requests
- Simulated latency: 200–600ms
- Occasional error injection (~8%) to test error states
- Mock data is deterministic and consistent across all pages

## Project Structure

```
src/
├── api/
│   ├── client.ts      # Typed API client (single entry point for /api/v1/*)
│   └── types.ts       # TypeScript types matching API contract
├── mocks/
│   ├── handlers.ts    # MSW handlers with realistic mock data
│   └── server.ts      # MSW server setup
├── components/
│   ├── layout/        # Sidebar, TopBar, SubTabs
│   └── ui/            # Button, Card, Badge, Drawer, Table, Tooltip, Skeleton, EmptyState
├── pages/
│   ├── DisruptionIncident.tsx   # Conflict list + detail
│   ├── TimetableBoard.tsx       # Weekly grid with conflict markers
│   ├── ImpactPanel.tsx          # Before→after, KPIs, cascade breakdown
│   ├── Heatmap.tsx              # Mon–Fri × 08:00–18:00 heatmap grid
│   ├── AffectedStudents.tsx     # Searchable, filterable, paginated table
│   ├── Settings.tsx             # Config form with role gating
│   └── ComingSoon.tsx           # Spring feature placeholders
├── tokens.ts        # CSS-variable design tokens (light/dark themes)
├── styles/globals.css  # Tailwind + CSS variables
├── App.tsx          # Router configuration
└── main.tsx         # Entry point
```

## Mock Data Scenario

All mock data is consistent across every page:

- **Conflict:** Dr. Hassan double-booked Mon 10:00–11:30 (CS201-L1 vs MATH210-L2)
- **Candidate:** Move CS201-L1 (120 students) to Tue 14:00–15:30, Room B12
- **Result:** 22 affected (18 depth-0, 4 depth-1 cascade), 7 stranded, 15 remediable,
  total severity 214.5 (HIGH), truncated = false
- **15+ conflicts** across all types and statuses
- **40+ students** generated with a seeded random generator (deterministic)
- **Full week** of sections (Mon–Fri, 08:00–18:00)

## Backend & Database Placeholders

- `backend/` — Stub folder structure with TODO READMEs for each module
- `backend/openapi.placeholder.yaml` — OpenAPI spec describing the `/api/v1/*` contract
- `db/schema.placeholder.sql` — Commented PostgreSQL schema TODOs
- `db/seed.placeholder.md` — Seed data documentation
- `docker-compose.placeholder.yml` — Commented service definitions

None of these should run yet — they are placeholders for future implementation.

## Design System

Follows the 60-30-10 rule:
- **60%** warm neutral surfaces (page #FAFAF9, cards #FFFFFF, borders #E7E5E4)
- **30%** primary blue (#2563EB family)
- **10%** accents (violet #6D5BD0 for analysis, warm tan #F5E6D0 for locked features)

Semantic severity scale: Low #2E9F6B, Medium #E0A100, High #E8730C, Critical #D32F2F.
Always paired with icons and labels — never color alone.

Light and dark themes via CSS variables in `src/tokens.ts`.

## Accessibility

- WCAG AA contrast ratios
- Visible focus rings on all interactive elements
- 40px minimum touch targets
- Full keyboard support
- ARIA labels on charts and heatmap grid
- Respects `prefers-reduced-motion`

## Role-Based Access

Roles: VIEWER, DEPARTMENT_ADMIN, REGISTRAR, SYSTEM_ADMIN

- **VIEWER:** Read-only access to all data
- **DEPARTMENT_ADMIN:** Can approve/reject candidates for their department
- **REGISTRAR:** Can approve/reject candidates for any department
- **SYSTEM_ADMIN:** Can edit configuration, manage users

The dev role switcher in the user menu lets you test different roles.
Spring features are visible but locked (disabled with "Coming Soon" badge) for all roles.

## Running the frontend (mock API)

```bash
npm install
npm run dev          # http://localhost:5173, served by MSW mocks (no backend needed)
npm test             # vitest: unit tests + route smoke tests against the mock API
npm run typecheck && npm run lint && npm run build
```

- Mocks are **on by default**. Set `VITE_USE_MOCKS=false` (see `.env.example`) to call a real backend at `VITE_API_BASE_URL`.
- `VITE_MOCK_ERROR_RATE=0.05` makes ~5% of mocked requests fail, to exercise error states.
- `public/mockServiceWorker.js` is generated by `npx msw init public/` — keep it committed.
- The dev role switcher (top-right avatar) overrides the role returned by the mocked `/me`.

## Timetable drag-and-drop

On `/timetable`, admins (Department Admin and above) can drag a meeting marked "!" — or select it with a click/Enter — to see ranked alternative slots. Drops are **previews only** (undoable, not saved) until the approval workflow and a write endpoint exist. Ranking lives in `src/lib/slotSuggestions.ts` (a client-side heuristic; weights are constants at the top of the file) and is the piece to replace with a backend call.
