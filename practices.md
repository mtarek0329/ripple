# practices.md — Engineering Practices & AI Assistant Rules

> **Audience:** AI coding assistants (Cline, Copilot, Cursor, Claude Code, etc.) and every human on the team.
> **Purpose:** Keep code, structure, and style consistent no matter who (or which model) wrote it.
> **How to use:** Load this file into your assistant's context at the start of every session
> (for Cline: copy it to `.clinerules` or reference it in the rules folder). Read `requirements.md` for *what* we are building; this file says *how*.
>
> Items marked **[CONFIRM]** are proposed defaults the team lead must confirm.

---

## 1. Project context (read first)

We are building a **Schedule Conflict Resolver** for university staff. It detects timetable conflicts, generates several candidate fixes, calculates the **blast radius** (all students affected, including cascading effects, expressed as a severity score) of each fix, ranks them, and lets staff approve one. Every change is audit-logged.

Core pipeline: `Ingestion → Detection → Resolution Generation → Blast Radius → Ranking → Staff Approval → Apply → Audit Log`.

If a task touches the domain and you are unsure of a term, check the glossary in `requirements.md` §2. **Do not invent domain rules.** Ask.

---

## 2. Rules for AI assistants (highest priority)

1. **Ask before assuming.** If the task is ambiguous or conflicts with `requirements.md`, stop and ask. Do not guess domain rules.
2. **Small, focused diffs.** One concern per change. No drive-by refactors, renames, or reformatting of untouched code.
3. **Do not add dependencies** without stating why and getting approval. Prefer the standard library and packages already in `pyproject.toml` / `package.json`.
4. **Follow existing patterns.** Before writing new code, look at a neighbouring module and match its structure, naming, and error handling.
5. **Never invent APIs, files, config keys, or functions.** Verify they exist by reading the code.
6. **Write tests with every behaviour change** (see §8). Code without tests is not done.
7. **Never weaken, skip, or delete a failing test to make it pass.** Fix the code or raise the issue.
8. **Never commit secrets,** real student data, or `.env` files. Use `.env.example` with placeholders.
9. **If you change architecture, a data model, an API contract, or a scoring rule,** update `requirements.md` in the same change.
10. **Explain non-obvious decisions** in a short code comment or the PR description (the *why*, not the *what*).
11. **Output complete, runnable code,** not fragments with `...` placeholders, unless explicitly asked for a sketch.

---

## 3. Tech stack **[CONFIRM]**

| Layer | Choice |
|---|---|
| Backend language | Python 3.12 |
| API | FastAPI + Pydantic v2 |
| ORM / migrations | SQLAlchemy 2.x (typed) + Alembic |
| Database | PostgreSQL 16 |
| Cache / queue broker | Redis |
| Background jobs | Celery (Redis broker) |
| Frontend | React + TypeScript (strict) + Vite |
| Backend tests | pytest, pytest-cov, Hypothesis (property tests) |
| Frontend tests | Vitest + React Testing Library |
| Lint / format (Python) | Ruff (lint + format), mypy `--strict` |
| Lint / format (TS) | ESLint + Prettier |
| Containers | Docker + docker-compose for local dev |

---

## 4. Repository structure

```
/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI routers, request/response schemas ONLY (thin)
│   │   ├── core/           # config, auth/RBAC, logging, audit, errors
│   │   ├── domain/         # pure entities & value objects (NO I/O, NO framework imports)
│   │   ├── ingestion/      # CSV/API loaders -> domain objects
│   │   ├── detection/      # conflict detectors
│   │   ├── resolution/     # candidate-fix generators
│   │   ├── blast_radius/   # impact + cascade + severity scoring
│   │   ├── ranking/        # compare & rank candidates
│   │   ├── workers/        # Celery tasks (orchestration only)
│   │   └── db/             # models, repositories, migrations
│   └── tests/              # mirrors app/ structure
├── frontend/
├── docs/                   # diagrams, ADRs
├── requirements.md
├── practices.md
└── docker-compose.yml
```

**Dependency direction (strict):** `api → services/workers → (detection | resolution | blast_radius | ranking) → domain`.
`domain/` imports nothing from the rest of the app. Algorithm modules (`detection`, `resolution`, `blast_radius`, `ranking`) **never import** FastAPI, SQLAlchemy, or Celery; they receive data in and return data out.

---

## 5. Code style

### Python
- Type hints on **all** function signatures; `mypy --strict` must pass.
- `snake_case` for functions/variables/modules, `PascalCase` for classes, `UPPER_SNAKE_CASE` for constants.
- Prefer `@dataclass(frozen=True, slots=True)` or Pydantic models for data structures. **Domain objects are immutable.**
- Functions do one thing and stay under ~40 lines. Split if longer.
- No bare `except:`. Catch specific exceptions; raise domain errors from `core/errors.py`.
- No `print()`. Use the structured logger (§9).
- Docstrings (Google style) on all public functions/classes: purpose, args, returns, raises.
- No magic numbers. Weights, thresholds, depth limits, and slot sizes live in config (§7).
- Use `pathlib`, f-strings, and `enum.Enum`/`StrEnum` for fixed sets of values.

### TypeScript / React
- `strict: true`. No `any` (use `unknown` and narrow).
- Functional components + hooks only. One component per file, `PascalCase.tsx`.
- Server state through a single data-fetching layer (e.g. TanStack Query); no ad-hoc `fetch` in components.
- API types are generated from the backend OpenAPI schema, not hand-written.

### Naming vocabulary (use these exact terms)
`Conflict`, `Section`, `Meeting`, `Enrollment`, `CandidateResolution`, `Change`, `BlastRadiusReport`, `AffectedStudent`, `SeverityScore`, `Cascade`, `Stranded`. Do not introduce synonyms (e.g. "clash set", "impact list") for these.

---

## 6. Domain rules that must never be violated

1. **Never mutate the live timetable while computing anything.** Detection, generation, and blast-radius work on an immutable snapshot or an in-memory *simulated* copy. Only the **Apply** step writes to the real timetable, and only after staff approval.
2. **Nothing is applied without explicit staff approval.** The system suggests; humans decide.
3. **Blast radius is a pure, deterministic function:** same snapshot + same candidate + same config ⇒ same result. No randomness, no wall-clock reads, no hidden global state.
4. **Blast radius counts only *new* clashes** introduced by the candidate versus the baseline timetable. Pre-existing clashes are not attributed to the candidate.
5. **Cascades must terminate.** Enforce a visited-set and the configurable `max_cascade_depth`. If truncated, set `truncated=true` in the report. Never silently stop.
6. **Time handling:** store and compute in the university's local timezone as configured; represent weekly meeting times as integer time-slot bitmasks (§7). Never compare times as strings.
7. **Every state-changing action writes an audit record** (who, when, what, before, after, why). No exceptions, including admin and system actions.
8. **Resolution candidates must be valid.** A candidate that violates a hard constraint (room capacity, room type, instructor availability, double-booking) is discarded before ranking.

---

## 7. Configuration

- All tunables (severity weights, depth limit, slot granularity, severity bands, number of candidates) live in `backend/app/core/config.py` / environment variables, **not** in algorithm code.
- Each configurable value has a default, a type, and a comment on its meaning.
- The config used for a blast-radius run is **stored with the result** so it can be reproduced and audited.

### Performance rules (the system must scale and respond fast)
- Algorithm modules operate on **precomputed indexes** (`section → students`, `student → sections`, `meeting → slot bitmask`). Build indexes once per snapshot; never rebuild inside a loop.
- Test clashes with **bitmask AND**, not nested interval loops.
- Compute blast radius **incrementally** (only students of changed sections), never by re-scanning all students.
- No database queries inside loops (no N+1). Batch-load with `IN` queries or bulk fetch.
- Candidate evaluation is **parallelisable**: keep candidate evaluations independent and side-effect free so they can run as separate workers.
- Return the first valid ranked candidate as early as possible (progressive results); refine in the background.
- Long operations run in background jobs, never in a request handler.

---

## 8. Testing

- **Every algorithm module** needs: unit tests, and **property-based tests** (Hypothesis) for invariants, for example:
  - An empty candidate produces an empty blast radius.
  - Results are deterministic for the same input.
  - Affected students ⊆ students enrolled in sections reachable from the changed sections.
  - Cascade always terminates within `max_cascade_depth`.
  - The optimised (bitmask/incremental) implementation equals a slow brute-force reference implementation on random small timetables.
- **Fixtures:** use small, hand-built timetables with a documented expected answer, stored in `tests/fixtures/`. Include at least one multi-level cascade and one stranded-student case.
- **Never use real student data** in tests or commits; generate synthetic data.
- Target coverage: **≥ 85%** overall, **≥ 95%** in `blast_radius/` and `ranking/`.
- Test names describe behaviour: `test_student_with_no_alternative_section_is_marked_stranded`.
- API tests cover auth/role enforcement (a read-only user cannot approve).

---

## 9. Logging, audit, and errors

- Use structured (JSON) logging with a `request_id` / `job_id` on every line. Never log secrets.
- **Application logs** (debugging) and the **audit log** (accountability) are separate things. Do not use one for the other.
- **Audit log** is append-only: `actor_id`, `role`, `timestamp`, `action`, `entity_type`, `entity_id`, `before`, `after`, `reason/comment`, `timetable_version`. Never update or delete audit rows.
- Raise typed domain errors (`ConflictNotFound`, `StaleTimetableVersion`, `InvalidCandidate`, ...); the API layer maps them to HTTP status codes in one place.
- Fail loudly on invalid data at ingestion; report row-level errors, don't silently skip rows.

---

## 10. API conventions

- REST, JSON, versioned under `/api/v1`.
- Resource-oriented plurals: `/conflicts`, `/conflicts/{id}/candidates`, `/candidates/{id}/blast-radius`.
- Pydantic request/response models for every endpoint; no raw dicts.
- Standard error body: `{ "error": { "code": "...", "message": "...", "details": {} } }`.
- Apply/approve endpoints require the caller's `timetable_version`; return `409` if stale (optimistic concurrency).
- Pagination on every list endpoint (`limit`, `cursor`).

---

## 11. Security & roles

Roles: `SYSTEM_ADMIN`, `REGISTRAR`, `DEPARTMENT_ADMIN`, `VIEWER` (see `requirements.md` §8).
- Enforce authorization in a **central dependency/decorator**, never ad-hoc inside route bodies.
- Department admins may act only on their own department's sections.
- Validate and sanitize all uploaded files (type, size, schema).
- Parameterised queries only (via the ORM); no string-built SQL.

---

## 12. Git workflow **[CONFIRM]**

- `main` is protected; it always passes CI. No direct pushes.
- Branch naming: `feat/<short-name>`, `fix/<short-name>`, `docs/<short-name>`, `chore/<short-name>`.
- **Conventional Commits:** `feat(blast_radius): add cascade depth limit`. Imperative mood, ≤ 72 chars subject.
- Pull requests: small, linked to a task, with a description of *what* and *why*, test evidence, and screenshots for UI changes.
- At least **one human review** before merge. AI-generated code gets the same review as human code.
- CI must pass: ruff, mypy, pytest, ESLint, tsc, Vitest.

---

## 13. Definition of done

A change is done only when:
- [ ] It meets the requirement and matches `requirements.md`.
- [ ] Types, lint, and format checks pass.
- [ ] Tests added/updated and passing; coverage targets met.
- [ ] No N+1 queries or per-student loops that bypass the indexes.
- [ ] Audit logging present for any state change.
- [ ] Docs updated (`requirements.md`, docstrings, OpenAPI) where relevant.
- [ ] No secrets, no real student data, no commented-out code, no stray debug output.
