# Quickstart: Database & Authentication

**Feature**: `001-database-and-auth`  
**Spec**: `specs/database-and-auth/spec.md`  
**Plan**: `specs/database-and-auth/plan.md`

## Purpose

This quickstart describes how to validate the Database & Authentication feature once the backend and frontend projects are implemented according to the spec-kit plan.

## Prerequisites

- Node.js LTS
- pnpm or npm
- PostgreSQL
- Git

## 1. Environment Configuration

Create a backend environment file when the backend project exists:

```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/scinews"
JWT_SECRET="replace-with-local-development-secret"
BCRYPT_COST="12"
ARXIV_BASE_URL="https://export.arxiv.org/api/query"
ARXIV_RATE_LIMIT_MS="3000"
ARXIV_FETCH_ENABLED="true"
ARXIV_FETCH_INTERVAL_MS="86400000"
ARXIV_FETCH_RUN_IMMEDIATELY="false"
ARXIV_FETCH_MAX_RESULTS="25"
```

If the implementation chooses HTTP-only session cookies instead of Bearer tokens, add the required session secret and cookie configuration variables during implementation.

`ARXIV_FETCH_ENABLED="true"` starts the daily scheduler with the backend. Keep `ARXIV_FETCH_RUN_IMMEDIATELY="false"` during local development unless you intentionally want a fetch cycle every time the backend starts. Repeated startup fetches plus manual fetches can cause arXiv to return `429 Rate exceeded`.

## 2. Install Dependencies

Using pnpm:

```bash
cd backend
pnpm install

cd ../frontend
pnpm install
```

Using npm:

```bash
cd backend
npm install

cd ../frontend
npm install
```

## 3. Database Setup

```bash
cd backend
pnpm prisma migrate dev
pnpm prisma generate
pnpm prisma db seed
```

Or with npm:

```bash
cd backend
npx prisma migrate dev
npx prisma generate
npm run prisma:seed
```

The seed command runs `backend/prisma/seed.ts` and creates deterministic local smoke-test data:

- demo user: `demo@scinews.local` / `Password123!`
- admin user for local fetch smoke tests: `admin@scinews.local` / `AdminPassword123!`
- topics for machine learning, natural language processing, and computer vision
- sample papers linked to those topics
- one demo favorite

The seed script uses upserts, so it can be rerun without creating duplicate rows.

## 4. Run Tests

```bash
cd backend
pnpm vitest
```

Expected coverage:

- Registration input validation
- Password strength validation
- Password hashing behavior
- Login success/failure behavior
- Auth middleware protection
- Topic creation and subscription idempotency
- arXiv request throttling
- Paper upsert/deduplication by canonical arXiv ID
- Summary cache-first behavior
- Favorite/unfavorite idempotency
- SSE disconnect cleanup with `req.on('close')`

## 5. Start Development Servers

Backend:

```bash
cd backend
pnpm dev
```

Frontend:

```bash
cd frontend
pnpm dev
```

## 6. Manual Smoke Test

1. Register a new user.
2. Log in and save the returned token/session.
3. Call the current-user endpoint.
4. Create a topic.
5. Subscribe to the topic.
6. Confirm the backend daily arXiv scheduler is enabled with `ARXIV_FETCH_ENABLED="true"` and `ARXIV_FETCH_INTERVAL_MS="86400000"`.
7. For local smoke testing, log in as the seeded admin user and open the frontend **Papers** page. Click **Admin fetch papers** to trigger `POST /api/papers/fetch?maxResults=1` with the current admin Bearer token.
   - Alternative API-only path: call `POST /api/papers/fetch?maxResults=1` manually with `Authorization: Bearer <admin-token>`.
   - Fetching only runs for topics that have at least one subscriber, so make sure at least one topic is subscribed/tracked first.
   - If arXiv returns `429 Rate exceeded`, keep `ARXIV_FETCH_ENABLED="true"` if desired, but set `ARXIV_FETCH_RUN_IMMEDIATELY="false"`, restart the backend, wait a few minutes, and retry the admin button.
8. Confirm papers are stored once by canonical arXiv ID.
9. Open the paginated paper feed.
10. Open a paper detail view.
11. Request a paper summary twice and confirm the second request uses the cached summary.
12. Favorite and unfavorite the paper.
13. Open an SSE stream and verify typed events are received.
14. Close the SSE client and confirm backend cleanup behavior.

## 7. Constitution Validation Checklist

- Controllers contain no business domain logic.
- Services own business rules and are testable without Express request/response objects.
- Frontend is a decoupled React SPA.
- Backend is Express + TypeScript.
- Database is PostgreSQL through Prisma.
- arXiv fetching is isolated, scheduled once per day when enabled, non-overlapping, and throttled to 1 request per 3 seconds.
- Paper ingestion is duplicate-safe by arXiv ID.
- Summarization is cache-first.
- SSE uses `req.on('close')` cleanup.
- Vitest tests cover core behavior.