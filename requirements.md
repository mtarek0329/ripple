# Schedule Conflict Resolver — Requirements & Architecture

> **Audience:** Project team and senior reviewer.
> **Status:** Draft v0.1 — items marked **[CONFIRM]** are proposals awaiting a decision.
> **Companion file:** `practices.md` (engineering conventions and AI assistant rules).

---

## Table of contents

1. [Overview](#1-overview)
2. [Glossary](#2-glossary)
3. [Scope](#3-scope)
4. [Users and roles](#4-users-and-roles)
5. [Functional requirements](#5-functional-requirements)
6. [Non-functional requirements](#6-non-functional-requirements)
7. [System architecture](#7-system-architecture)
8. [Data model](#8-data-model)
9. [Blast radius engine (deep dive)](#9-blast-radius-engine-deep-dive)
10. [Module interfaces](#10-module-interfaces)
11. [API surface](#11-api-surface)
12. [Audit and accountability](#12-audit-and-accountability)
13. [Testing strategy](#13-testing-strategy)
14. [Milestones](#14-milestones)
15. [Risks and mitigations](#15-risks-and-mitigations)
16. [Assumptions and open questions](#16-assumptions-and-open-questions)

---

## 1. Overview

University timetables change constantly: instructors fall ill, rooms become unavailable, sections are added or merged. Each change can create conflicts, and fixing one conflict can quietly create others and leave students with unattendable courses.

The **Schedule Conflict Resolver** helps university staff by:

1. **Detecting** conflicts in a semester timetable.
2. **Generating** several candidate fixes for each conflict.
3. **Quantifying the blast radius** of every candidate: which students would be negatively affected, including through cascading knock-on effects, summarised as a severity score.
4. **Ranking** the candidates so the least harmful fix is easy to spot.
5. **Letting staff review and approve** exactly one fix, which is then applied and fully audit-logged.

**Guiding principle:** the system *suggests*, humans *decide*, and every decision is traceable.

---

## 2. Glossary

| Term | Meaning |
|---|---|
| **Semester** | The unit of planning. The system processes one semester at a time. |
| **Course** | A subject (e.g. `CS201`). |
| **Section** | A scheduled offering of a course (e.g. `CS201-L1`). Students enrol in sections. |
| **Component** | The type of a section: lecture, lab, tutorial, exam. A course may require several linked components. |
| **Linked components** | Components a student must take together (e.g. a lecture and its matching lab). |
| **Meeting** | One recurring weekly slot of a section: day, start, end, room, instructor. |
| **Conflict** | A violation of a scheduling rule (see §5.1). |
| **Change** | An atomic modification: move a meeting, swap a room, swap an instructor, move a student to another section, etc. |
| **Candidate resolution** | A set of Changes proposed to fix one conflict. |
| **Baseline** | The timetable as it exists before any candidate is applied. |
| **Simulated timetable** | An in-memory copy of the baseline with a candidate's changes applied. Never persisted. |
| **New clash** | A clash that exists in the simulated timetable but not in the baseline. |
| **Affected student** | A student who gets at least one new clash when a candidate is applied (directly or through a cascade). |
| **Remediable** | An affected student who has a clash-free alternative section for the clashing course. |
| **Stranded** | An affected student with **no** clash-free alternative. This is the most severe state. |
| **Cascade** | The chain reaction where fixing a student's new clash (e.g. moving them to another section) creates further clashes. |
| **Cascade depth** | Number of rounds from the candidate itself (depth 0) to a given affected student. |
| **Blast radius** | The full set of affected students for a candidate, with severity scores. |
| **Severity score** | A weighted number expressing how harmful a candidate is to students (see §9.5). |

---

## 3. Scope

### In scope
- Detect all conflict types in §5.1 for a single semester.
- Generate multiple candidate resolutions per conflict.
- Compute blast radius (cascading) and severity for each candidate.
- Rank candidates; staff approval workflow; apply approved change.
- Role-based access and a complete audit log.
- Data import from files/exports supplied by the university.

### Out of scope (v1)
- Building the timetable from scratch (full automated timetabling/optimisation).
- Student self-service registration or notifications to students.
- Integration with a specific student information system (no constraints given; import is file/API based).
- Multi-semester planning or multi-campus optimisation.
- Mobile apps.

### Explicit non-goal
The system never applies changes automatically. Human approval is mandatory.

---

## 4. Users and roles

**Primary users: university staff.**

| Role | Can do |
|---|---|
| `VIEWER` (read-only) | View conflicts, candidates, blast radius reports, audit log. |
| `DEPARTMENT_ADMIN` | Everything a viewer can, plus review and approve/reject candidates **for their own department's sections**. |
| `REGISTRAR` | Approve/reject candidates for any department; trigger data imports; trigger re-detection. |
| `SYSTEM_ADMIN` | Manage users/roles, configuration (weights, limits), and view all audit data. |

There are **no privacy restrictions**: authorised staff may see individual student names and details in blast radius reports.

---

## 5. Functional requirements

### 5.1 Conflict detection

| ID | Requirement |
|---|---|
| FR-D1 | Detect **room double-booking**: two meetings in the same room with overlapping time. |
| FR-D2 | Detect **instructor double-booking**: one instructor in two overlapping meetings. |
| FR-D3 | Detect **student timetable clashes**: a student enrolled in sections with overlapping meetings. |
| FR-D4 | Detect **room capacity** violations: enrolled count > room capacity. |
| FR-D5 | Detect **room type mismatch**: e.g. a lab section placed in a lecture hall. |
| FR-D6 | Detect **exam clashes**: overlapping exam slots for the same student, room, or invigilator. |
| FR-D7 | Detection runs on **any trigger**: timetable edit, room/instructor unavailability, new data import, or manual re-run. |
| FR-D8 | Each conflict records type, involved entities, severity class, detection time, and the timetable version it was detected against. |

### 5.2 Resolution generation

| ID | Requirement |
|---|---|
| FR-R1 | For each conflict, generate **multiple (default 3–5) candidate resolutions**. |
| FR-R2 | Candidate strategies include: move a meeting to another free slot; move a meeting to another room; reassign the instructor; move affected students to an alternative section; split or merge sections. |
| FR-R3 | Candidates violating hard constraints (capacity, room type, instructor availability, double-booking) are discarded before ranking. |
| FR-R4 | The first valid candidate must be surfaced **as soon as possible** (progressive results); remaining candidates continue in the background. |
| FR-R5 | Each candidate is a list of atomic `Change` objects so it can be simulated, displayed, applied, and audited. |

### 5.3 Blast radius and ranking

| ID | Requirement |
|---|---|
| FR-B1 | For every candidate, compute the full set of **affected students**: those who would get **new clashes** if the candidate were applied. |
| FR-B2 | Include **cascading** effects until a fixed point or the configured depth limit; report if truncated. |
| FR-B3 | Produce a **severity score** per student and a total per candidate (§9.5). |
| FR-B4 | Classify each affected student as **remediable** or **stranded**. |
| FR-B5 | Report cascade depth per affected student and group the report by depth. |
| FR-B6 | Rank candidates (§9.7) and display them side by side for comparison. |
| FR-B7 | Results must be **deterministic and reproducible**: store the snapshot version and configuration with each report. |

### 5.4 Review, approval, application

| ID | Requirement |
|---|---|
| FR-A1 | Staff can view conflict details, all candidates, and each candidate's blast radius (summary and drill-down to individual students). |
| FR-A2 | Staff approve exactly one candidate per conflict, or reject all, or dismiss the conflict with a reason. |
| FR-A3 | On approval, the system **re-validates** against the current timetable version. If the timetable changed since the proposal, the candidate is marked stale and re-computed (no silent apply). |
| FR-A4 | Applying a candidate updates the timetable atomically (all changes or none). |
| FR-A5 | After applying, detection re-runs for the affected area to confirm the conflict is resolved and no unexpected new ones appeared. |

### 5.5 Data import

| ID | Requirement |
|---|---|
| FR-I1 | Import university-provided data: students, enrolments, courses, sections, components, meetings, instructors, rooms, instructor availability, program requirements, section alternatives. |
| FR-I2 | Validate on import; report row-level errors with file, row, and reason; never silently drop rows. |
| FR-I3 | Imports are versioned; each import creates a new timetable version. |

### 5.6 Audit

See §12.

---

## 6. Non-functional requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-1 | Scale | Handle a large semester (design target **[CONFIRM]**: ≥ 100,000 students, ≥ 20,000 sections, ≥ 1,000,000 enrolments) without redesign. |
| NFR-2 | Responsiveness | First valid candidate with blast radius should be shown **as fast as possible**; initial target **[CONFIRM]**: < 5 s for a typical conflict, < 30 s for a worst-case cascade. |
| NFR-3 | Scalability | Candidate evaluations are independent and horizontally scalable across workers. |
| NFR-4 | Determinism | Same input, same output (no randomness, no clock dependence in algorithms). |
| NFR-5 | Accountability | 100% of state-changing actions are audit-logged and the log is tamper-evident. |
| NFR-6 | Security | Central RBAC enforcement; authenticated access; input validation on imports. |
| NFR-7 | Reliability | Applying a candidate is atomic; failed jobs are retried safely (idempotent). |
| NFR-8 | Maintainability | Algorithm modules are framework-free and unit-testable; see `practices.md`. |
| NFR-9 | Usability | Staff can compare candidates and understand *why* one ranks higher without reading code. |
| NFR-10 | Observability | Structured logs, job metrics (queue time, compute time, candidates/sec). |

---

## 7. System architecture

### 7.1 Proposed technology **[CONFIRM]**

Python 3.12 + FastAPI, PostgreSQL 16, Redis, Celery workers, React + TypeScript frontend, Docker. (No university system constraints were given, so this is a free choice.)

### 7.2 Component diagram

```mermaid
flowchart LR
    subgraph Client
        UI[Web UI<br/>React + TS]
    end

    subgraph Backend
        API[API Gateway<br/>FastAPI + RBAC]
        ORCH[Orchestrator<br/>Celery tasks]
        ING[Ingestion]
        DET[Conflict Detection]
        GEN[Resolution Generator]
        BR[Blast Radius Engine]
        RANK[Ranking]
        AUD[Audit Service]
    end

    subgraph Storage
        PG[(PostgreSQL)]
        RD[(Redis<br/>cache + queue)]
    end

    UNI[(University data<br/>files / exports)]

    UI --> API
    UNI --> ING
    API --> ORCH
    ORCH --> DET
    ORCH --> GEN
    ORCH --> BR
    ORCH --> RANK
    ING --> PG
    DET --> PG
    GEN --> PG
    BR --> PG
    BR <--> RD
    RANK --> PG
    API --> AUD
    ORCH --> AUD
    AUD --> PG
    ORCH <--> RD
```

### 7.3 Main workflow

```mermaid
sequenceDiagram
    actor Staff
    participant UI
    participant API
    participant Orch as Orchestrator
    participant Det as Detection
    participant Gen as Generator
    participant BR as Blast Radius
    participant Rank as Ranking
    participant Audit

    Note over Orch: Trigger: edit / import / unavailability
    Orch->>Det: detect(snapshot)
    Det-->>Orch: conflicts[]
    loop for each conflict
        Orch->>Gen: generate_candidates(conflict, snapshot)
        Gen-->>Orch: candidates[]
        par for each candidate (parallel)
            Orch->>BR: compute(snapshot, candidate)
            BR-->>Orch: BlastRadiusReport
        end
        Orch->>Rank: rank(reports)
        Rank-->>Orch: ranked candidates
        Orch-->>UI: push progressive results
    end
    Staff->>UI: review and choose candidate
    UI->>API: POST /candidates/{id}/approve (timetable_version)
    API->>Audit: log approval
    API->>Orch: apply(candidate)
    Orch->>Orch: re-validate version, apply atomically
    Orch->>Audit: log applied changes (before/after)
    Orch->>Det: re-detect affected area
    Orch-->>UI: result
```

### 7.4 Conflict lifecycle

```mermaid
stateDiagram-v2
    [*] --> Detected
    Detected --> Analysing: generate + score candidates
    Analysing --> ProposalsReady: first valid candidate
    ProposalsReady --> Approved: staff approves one
    ProposalsReady --> Dismissed: staff dismisses (reason)
    ProposalsReady --> Stale: timetable version changed
    Stale --> Analysing: recompute
    Approved --> Applied: atomic apply succeeds
    Approved --> Stale: version mismatch at apply
    Applied --> Resolved: re-detection confirms
    Applied --> Detected: new conflict appeared
    Resolved --> [*]
    Dismissed --> [*]
```

### 7.5 Scalability approach

- **Immutable snapshots:** every computation runs on a versioned, read-only snapshot, so many candidates can be evaluated in parallel with no locking.
- **Precomputed indexes** (built once per snapshot, cached in Redis/memory): `section → students`, `student → sections`, `section → alternatives`, `meeting → slot bitmask`.
- **Bitmask clash tests:** each meeting is a bitmask over (weeks × time-slots). Two meetings clash if `mask_a & mask_b != 0`. This is O(1) per pair instead of interval comparison.
- **Incremental computation:** only students of changed sections are examined, never the whole student body.
- **Worker pool:** candidate evaluation is a stateless task; add workers to scale.
- **Progressive delivery:** the first valid, scored candidate is pushed to the UI immediately; others stream in.
- **Anytime behaviour:** if time budget is exceeded, return the best candidates found so far, flagged as partial.

---

## 8. Data model

```mermaid
erDiagram
    SEMESTER ||--o{ SECTION : contains
    COURSE ||--o{ SECTION : "offered as"
    SECTION ||--o{ MEETING : "has"
    SECTION ||--o{ ENROLLMENT : "has"
    STUDENT ||--o{ ENROLLMENT : "makes"
    INSTRUCTOR ||--o{ MEETING : teaches
    ROOM ||--o{ MEETING : hosts
    INSTRUCTOR ||--o{ INSTRUCTOR_AVAILABILITY : has
    ROOM ||--o{ ROOM_AVAILABILITY : has
    COURSE ||--o{ PROGRAM_REQUIREMENT : "required by"
    PROGRAM ||--o{ PROGRAM_REQUIREMENT : defines
    STUDENT }o--|| PROGRAM : "enrolled in"
    SECTION }o--o{ SECTION : "alternative of"
    SECTION }o--o{ SECTION : "linked to"
    CONFLICT ||--o{ CANDIDATE : "has proposals"
    CANDIDATE ||--o{ CHANGE : "consists of"
    CANDIDATE ||--|| BLAST_RADIUS_REPORT : "scored by"
    BLAST_RADIUS_REPORT ||--o{ AFFECTED_STUDENT : lists
    USER ||--o{ AUDIT_LOG : performs

    STUDENT {
        id uuid PK
        name string
        program_id uuid FK
        credits_completed int
        credits_remaining int
        expected_graduation_term string
    }
    SECTION {
        id uuid PK
        course_id uuid FK
        component_type enum
        capacity int
        timetable_version int
    }
    MEETING {
        id uuid PK
        section_id uuid FK
        room_id uuid FK
        instructor_id uuid FK
        day_of_week int
        start_time time
        end_time time
        week_mask bitstring
    }
    CONFLICT {
        id uuid PK
        type enum
        status enum
        timetable_version int
        detected_at timestamp
    }
    CANDIDATE {
        id uuid PK
        conflict_id uuid FK
        rank int
        status enum
    }
    CHANGE {
        id uuid PK
        candidate_id uuid FK
        change_type enum
        target_id uuid
        before jsonb
        after jsonb
    }
    BLAST_RADIUS_REPORT {
        id uuid PK
        candidate_id uuid FK
        total_severity float
        affected_count int
        stranded_count int
        max_depth int
        truncated bool
        config jsonb
        timetable_version int
    }
    AFFECTED_STUDENT {
        report_id uuid FK
        student_id uuid FK
        depth int
        status enum
        severity float
        reasons jsonb
    }
    AUDIT_LOG {
        id bigint PK
        actor_id uuid
        role string
        action string
        entity_type string
        entity_id uuid
        before jsonb
        after jsonb
        reason text
        created_at timestamp
        prev_hash string
        hash string
    }
```

---

## 9. Blast radius engine (deep dive)

> This module is owned by **[name]** (see §10 ownership table).

### 9.1 What it answers

> "If staff apply this candidate fix, **which students end up with new clashes, how badly, and does fixing those clashes cause further clashes?**"

### 9.2 Definition

For a candidate resolution `R` (a set of changes) on a baseline timetable `T`:

- `T' = apply(T, R)` is the simulated timetable.
- A **new clash** for student `s` is a pair of that student's meetings that overlap in `T'` but did not overlap in `T`.
- **Affected students (depth 0)** are all students with at least one new clash in `T'`.
- **Cascading:** each affected student must be *remediated* (moved to a clash-free alternative section). Remediation is itself a change that can create further clashes. The process repeats until nothing new appears (fixed point), or the depth limit is reached.

The **blast radius** is the union of affected students across all depths, each with depth, status, and severity.

### 9.3 Inputs and outputs

**Input**
- `snapshot`: immutable baseline timetable plus indexes (§7.5)
- `candidate`: list of `Change`
- `config`: weights, `max_cascade_depth`, slot granularity

**Output: `BlastRadiusReport`**
```
candidate_id
timetable_version
config_used
total_severity
severity_band            # LOW | MEDIUM | HIGH | CRITICAL
affected_count
stranded_count
remediable_count
max_depth_reached
truncated                # true if max_cascade_depth stopped the cascade
by_depth: [ { depth, affected_count, severity_sum } ]
affected_students: [
  { student_id, depth, status (REMEDIABLE|STRANDED),
    severity, clashes: [ {meeting_a, meeting_b} ],
    reasons: [ ... ] }
]
```

### 9.4 Algorithm

```mermaid
flowchart TD
    A([Start: snapshot, candidate R, config]) --> B[Apply R to create simulated timetable T']
    B --> C[Seed set: students enrolled in<br/>sections touched by R]
    C --> D[depth = 0, visited = empty]
    D --> E[For each student in frontier:<br/>test new clashes using bitmask AND]
    E --> F{New clash found?}
    F -- No --> G[Student not affected]
    F -- Yes --> H[Add to affected set with depth]
    H --> I{Clash-free alternative<br/>section exists?<br/>capacity + linked components + no clash}
    I -- No --> J[Mark STRANDED]
    I -- Yes --> K[Mark REMEDIABLE<br/>simulate move to alternative]
    K --> L[Moving student changes seat counts and<br/>adds linked-component meetings]
    L --> M[New frontier = students/sections<br/>touched by simulated moves]
    J --> N
    G --> N
    M --> N{Frontier empty?}
    N -- Yes --> P[Score severity per student<br/>and total]
    N -- No --> Q{depth below<br/>max_cascade_depth?}
    Q -- Yes --> R[depth += 1, skip visited] --> E
    Q -- No --> S[Set truncated = true] --> P
    P --> T([Return BlastRadiusReport])
```

**Step by step**

1. **Simulate:** apply `R` to produce `T'`. Never touch the live data.
2. **Seed:** `frontier₀` = students enrolled in sections whose meetings (time, room, instructor) or enrolments changed. This uses the `section → students` index.
3. **Detect new clashes:** for each student in the frontier, AND the bitmasks of their meetings in `T'`. A clash that was already present in `T` is ignored (rule: only *new* clashes count).
4. **Classify:** for each affected student, search the clashing course's alternative sections for one that (a) has remaining capacity, (b) does not clash with the student's other meetings, and (c) has linked components that also fit. Found ⇒ `REMEDIABLE`; none ⇒ `STRANDED`.
5. **Cascade:** apply the best remediation inside the simulation (student moves to the alternative section plus its linked components). That consumes seats and adds meetings to the student's calendar, which can produce new clashes (for example, the alternative lecture fits but its linked lab does not). Students whose state changed form `frontier_{k+1}`.
6. **Terminate:** stop when the frontier is empty (fixed point) or `depth == max_cascade_depth` (set `truncated = true`). A `visited` set of `(student, course)` pairs guarantees termination.
7. **Score** (§9.5) and return the report.

**Complexity:** roughly `O(A × K)` where `A` is the number of affected students and `K` is the average number of meetings and alternatives per student. It does **not** depend on the total student population.

### 9.5 Severity score

Per affected student and per clash:

```
severity(student) = Σ over new clashes c of:
    credits(c) × W_status × W_requirement × W_graduation × W_depth
```

| Factor | Condition | Default weight **[CONFIRM]** |
|---|---|---|
| `credits(c)` | credit hours of the course in the clash | course credits |
| `W_status` | REMEDIABLE | 1.0 |
| | STRANDED (no clash-free alternative) | 3.0 |
| `W_requirement` | elective | 1.0 |
| | required for the student's program | 1.5 |
| | required **and** only offered in this semester or has no other section | 2.0 |
| `W_graduation` | student is not near graduation | 1.0 |
| | graduating this term, or `credits_remaining` ≤ threshold | 2.0 |
| `W_depth` | `1 + 0.25 × depth` (deeper cascades are less predictable, so penalise them) | 1.0 at depth 0 |

Candidate total: `total_severity = Σ severity(student)`.

**Severity bands (default thresholds, tunable):**

| Band | Total severity |
|---|---|
| LOW | < 25 |
| MEDIUM | 25 – 99 |
| HIGH | 100 – 299 |
| CRITICAL | ≥ 300 or any graduating student stranded |

All weights, thresholds, `max_cascade_depth` (default **5**), and slot granularity (default **5 minutes**) live in configuration and are stored with every report.

### 9.6 Worked example

**Conflict:** Dr. Hassan is double-booked on Monday 10:00–11:30 for `CS201-L1` and `MATH210-L2`.

**Candidate A:** Move `CS201-L1` (120 students) to Tuesday 14:00–15:30.

| Round | What happens | Result |
|---|---|---|
| Depth 0 | Seed = 120 students of `CS201-L1`. Bitmask test finds 18 of them now clash with another section on Tuesday 14:00. | **18 affected** |
| Classify | 12 have a clash-free alternative (`CS201-L2` + its lab); 6 have none. | 12 remediable, **6 stranded** |
| Depth 1 | The 12 are moved to `CS201-L2` and its linked lab `CS201-LAB2`. For 4 of them the lab slot clashes with another course. | **4 newly affected** |
| Classify | 3 of the 4 have another lab section available; 1 does not. | 3 remediable, **1 stranded** |
| Depth 2 | The 3 move to an alternative lab. No new clashes. | **Fixed point reached** |

**Totals:** 22 unique affected students, 7 stranded, max depth 1 (the depth-2 step only resolves, it creates nothing new), `truncated = false`.

**Sample severities:**

| Student | Situation | Calculation | Severity |
|---|---|---|---|
| S1 | Graduating, required 3-credit course, stranded, depth 0 | 3 × 3.0 × 1.5 × 2.0 × 1.0 | **27.0** |
| S2 | Elective 3-credit course, remediable, depth 0 | 3 × 1.0 × 1.0 × 1.0 × 1.0 | **3.0** |
| S3 | Required 1-credit lab, stranded, depth 1 | 1 × 3.0 × 1.5 × 1.0 × 1.25 | **5.625** |

Candidate B (move to another room instead) might affect 0 students and score 0, and would then be ranked first.

### 9.7 Ranking candidates

Candidates are sorted by (lower is better):

1. **Validity:** invalid candidates are excluded.
2. `stranded_count`
3. `total_severity`
4. Number of `Change`s (fewer is simpler)
5. Tie-break: candidate id (for determinism)

The UI shows the ranking with a plain-language reason, for example *"Ranked #1: no students affected, 1 change."* **[CONFIRM ordering with senior.]**

### 9.8 Edge cases

- Candidate touches no enrolled students: empty report, severity 0.
- Student already clashing in the baseline: ignored, but reported as "pre-existing".
- Alternative section full: not a valid remediation; student is stranded unless another alternative exists.
- Cycle in alternatives (A→B→A): the `visited` set prevents infinite loops.
- Waitlisted students: **[CONFIRM]** treated as enrolled-for-impact only if the university requires; default is excluded.
- Cascade truncated: `truncated = true` and the UI shows a warning that the true impact may be larger.

### 9.9 Performance notes

- Slot bitmasks are stored per **meeting** (not per student), keeping memory small; student-level checks AND the masks of that student's few meetings.
- Only the frontier is examined at each depth; students are never rescanned.
- Reports for identical `(snapshot_version, candidate_hash, config_hash)` are cached.
- Evaluations of different candidates are independent and run in parallel.

---

## 10. Module interfaces

### 10.1 Ownership **[CONFIRM — fill in names]**

| Module | Owner | Notes |
|---|---|---|
| Ingestion | _TBD_ | CSV/API loaders and validation |
| Conflict Detection | _TBD_ | All conflict types in §5.1 |
| Resolution Generator | _TBD_ | Produces candidates |
| **Blast Radius Engine** | **_[you]_** | §9 |
| Ranking | _[you / TBD]_ | Closely coupled to §9.7 |
| API, Auth, Audit | _TBD_ | RBAC, audit log |
| Frontend | _TBD_ | Comparison and drill-down UI |

### 10.2 Contracts (pure functions; no I/O inside algorithm modules)

```
detect(snapshot)                        -> list[Conflict]
generate(conflict, snapshot)            -> Iterator[CandidateResolution]   # streams
compute_blast_radius(snapshot, candidate, config) -> BlastRadiusReport
rank(list[BlastRadiusReport])           -> list[RankedCandidate]
apply(snapshot, candidate)              -> NewSnapshot                     # orchestrator only, after approval
```

**What other modules hand to Blast Radius:** a `Snapshot` (with indexes) and a `CandidateResolution` made of typed `Change` objects (`MoveMeeting`, `ChangeRoom`, `ChangeInstructor`, `MoveStudent`, `SplitSection`, `MergeSections`).
**What Blast Radius hands back:** a `BlastRadiusReport` (§9.3) consumed by Ranking and the API.

---

## 11. API surface

Base path `/api/v1`. All endpoints require authentication; roles enforced centrally.

| Method | Path | Purpose | Min role |
|---|---|---|---|
| POST | `/imports` | Upload data, create new timetable version | REGISTRAR |
| GET | `/conflicts` | List conflicts (filter by type, status, department) | VIEWER |
| GET | `/conflicts/{id}` | Conflict detail | VIEWER |
| POST | `/conflicts/{id}/analyse` | (Re)generate and score candidates | DEPARTMENT_ADMIN |
| GET | `/conflicts/{id}/candidates` | Ranked candidates with summary scores | VIEWER |
| GET | `/candidates/{id}/blast-radius` | Full report; supports pagination of affected students | VIEWER |
| POST | `/candidates/{id}/approve` | Approve and apply (requires `timetable_version`) | DEPARTMENT_ADMIN (own dept) / REGISTRAR |
| POST | `/conflicts/{id}/dismiss` | Dismiss with reason | DEPARTMENT_ADMIN / REGISTRAR |
| GET | `/audit-log` | Query audit trail | VIEWER (read) |
| GET/PUT | `/config/scoring` | View/update weights | SYSTEM_ADMIN |

Real-time candidate delivery uses Server-Sent Events or WebSockets on `/conflicts/{id}/stream`.

---

## 12. Audit and accountability

- Every state-changing action creates an **append-only** audit record: who, role, when, action, entity, **before and after** values, optional reason, and the timetable version.
- Logged actions include: imports, config changes, candidate approvals/rejections, dismissals, applied changes, role changes, and logins of privileged users.
- **Tamper evidence:** each record stores `hash = H(prev_hash + record)`, forming a hash chain. A periodic job verifies the chain.
- Approvals store a **snapshot of the blast radius report** the approver saw, so it is always possible to show what information the decision was based on.
- Audit data is never updated or deleted by application code (database permissions enforce this).

---

## 13. Testing strategy

| Level | What |
|---|---|
| Unit | Each detector, generator strategy, scoring factor, ranking rule. |
| Property-based (Hypothesis) | Blast radius invariants: empty candidate gives empty report; deterministic; terminates within depth limit; affected ⊆ reachable students; adding a clash never lowers severity. |
| Oracle / differential | Optimised bitmask + incremental engine must equal a simple brute-force reference on thousands of random small timetables. |
| Fixture-based | Hand-built timetables with known answers (including the §9.6 example, a multi-depth cascade, and a stranded graduating student). |
| Integration | Import → detect → generate → score → approve → apply → audit, on a synthetic semester. |
| Load | Synthetic semester at design scale (NFR-1); measure time to first candidate and throughput with N workers. |
| Security | RBAC matrix tests (a viewer cannot approve; a department admin cannot touch another department). |

All test data is synthetic.

---

## 14. Milestones

No deadline was provided, so phases are relative. **[CONFIRM against the actual schedule]**

| Phase | Deliverable |
|---|---|
| 0 | Finalise requirements, stack, and ownership with senior; set up repo, CI, and `practices.md`. |
| 1 | Data model, ingestion, synthetic data generator, immutable snapshot and indexes. |
| 2 | Conflict detection for all types in §5.1. |
| 3 | **Blast radius engine v1:** depth-0 detection of new clashes plus severity scoring, with oracle tests. |
| 4 | Blast radius v2: cascades, stranded/remediable classification, depth limit, truncation, caching. |
| 5 | Resolution generator and ranking; end-to-end pipeline. |
| 6 | API, RBAC, audit log with hash chain. |
| 7 | Frontend: conflict list, candidate comparison, blast radius drill-down, approval flow. |
| 8 | Load testing, tuning, documentation, final demo. |

---

## 15. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Cascade explosion on huge sections | Slow or unbounded computation | Depth limit, visited set, progressive/anytime results, caching, parallel workers. |
| Severity weights feel arbitrary | Staff distrust ranking | Show factor breakdown per student; weights configurable; calibrate with registrar feedback. |
| Poor-quality university data | Wrong clashes or missing alternatives | Strict validation, row-level error reports, import preview. |
| Timetable changes while staff are reviewing | Stale proposals applied | Version check at approve time; stale candidates are recomputed. |
| Greedy remediation in cascades is not optimal | Over- or under-stated impact | Document it as a deliberate, deterministic simulation; offer the "stranded" count as a conservative signal; revisit in future work. |
| Scope creep into full auto-timetabling | Missed deadline | Out-of-scope list in §3; senior sign-off on changes. |
| AI-generated code drifts in style | Inconsistent codebase | `practices.md`, CI lint/type gates, human review. |

---

## 16. Assumptions and open questions

**Assumptions made (please confirm or correct):**

1. Tech stack in §7.1 is a proposal; the team and senior may substitute.
2. One semester is loaded at a time; the system is built to handle very large data volumes (NFR-1 figures are estimates).
3. "Affected student" means a student who gets a **new clash** because of the candidate, including via cascades (as specified by the project owner). Capacity and room issues are conflicts, but students are only counted when they get a *timetable clash*.
4. Waitlisted students are excluded from impact by default.
5. Severity weights and bands in §9.5 are starting points.
6. Remediation in cascades picks the first clash-free alternative in a deterministic order (e.g. by section id), not a globally optimal assignment.
7. Detection and impact use weekly recurring meetings with an optional week mask for irregular patterns.
8. Ranking order in §9.7 (stranded count first) is a proposal.

**Open questions for the team / senior:**

- Who owns each module (§10.1)?
- What are the real data volumes (students, sections, rooms)?
- Which input formats will the university provide (CSV, Excel, API)?
- How should graduating students be identified (flag, credits remaining threshold)?
- Do we need email or in-app notifications when a candidate is ready?
- Is there a grading rubric or formal template this document must follow?
- Should approved changes be exportable back to the university's own system?
