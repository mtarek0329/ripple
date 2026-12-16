# db/seed.placeholder.md — Seed Data (Not Implemented)

Placeholder for seed data. The mock data layer in `src/mocks/handlers.ts`
implements the same scenario deterministically:

## Mock Scenario (consistent across all pages)

**Conflict:** Dr. Hassan double-booked Mon 10:00–11:30 (CS201-L1 vs MATH210-L2)
**Candidate:** Move CS201-L1 (120 students) to Tue 14:00–15:30, Room B12
**Result:** 22 affected (18 depth-0, 4 depth-1), 7 stranded, 15 remediable,
total severity 214.5 (HIGH), truncated = false

## Data Volumes

- 15+ conflicts across all types and statuses
- 5 departments (CS, MATH, PHYS, ENG, BIOL)
- 8 courses, 8 sections, 9 meetings
- 40+ affected students (deterministic, seeded random generator)
- Full week timetable (Mon–Fri, 08:00–18:00)

All data is deterministic — seeded random generator ensures consistent
results across page reloads.