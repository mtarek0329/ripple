# Backend — Placeholder (Not Implemented)

This directory is reserved for the Python/FastAPI backend described in `requirements.md` §7.
Nothing here should run yet — it is a stub structure for future implementation.

## Structure

```
backend/
├── app/
│   ├── api/            # FastAPI routers, request/response schemas ONLY (thin)
│   ├── core/           # config, auth/RBAC, logging, audit, errors
│   ├── domain/         # pure entities & value objects (NO I/O, NO framework imports)
│   ├── ingestion/      # CSV/API loaders -> domain objects
│   ├── detection/      # conflict detectors
│   ├── resolution/     # candidate-fix generators
│   ├── blast_radius/   # impact + cascade + severity scoring
│   ├── ranking/        # compare & rank candidates
│   ├── workers/        # Celery tasks (orchestration only)
│   └── db/             # models, repositories, migrations
└── tests/              # mirrors app/ structure
```

Each `app/*` folder contains a `TODO` README explaining what should go there.

## API Contract

The frontend calls `/api/v1/*` through a single typed client at `src/api/client.ts`.
See `openapi.placeholder.yaml` for the endpoint contract.

## Switching from Mocks to Real Backend

Set `VITE_USE_MOCKS=false` and provide `VITE_API_BASE_URL` in your `.env` file.
The frontend will then call the real backend directly — no UI changes needed.