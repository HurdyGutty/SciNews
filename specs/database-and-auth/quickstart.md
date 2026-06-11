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
- Docker, when using the local Ollama summarization provider

## 1. Environment Configuration

Create a backend environment file when the backend project exists. The Prisma schema uses both `DATABASE_URL` and `DIRECT_URL`, so configure both values for your database option.

For Prisma Postgres or another hosted PostgreSQL provider, use the provider-supplied runtime/pooled URL for `DATABASE_URL` and the direct/non-pooled migration URL for `DIRECT_URL`:

```env
DATABASE_URL="YOUR_PRISMA_POSTGRES_OR_HOSTED_RUNTIME_DATABASE_URL"
DIRECT_URL="YOUR_PRISMA_POSTGRES_OR_HOSTED_DIRECT_DATABASE_URL"
```

For local PostgreSQL development, both values can usually point to the same local database:

```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/scinews?schema=public"
DIRECT_URL="postgresql://USER:PASSWORD@localhost:5432/scinews?schema=public"
```

Then configure the remaining backend variables:

```env
JWT_SECRET="replace-with-local-development-secret"
BCRYPT_COST="12"
ARXIV_BASE_URL="https://export.arxiv.org/api/query"
ARXIV_RATE_LIMIT_MS="3000"
SUMMARIZATION_PROVIDER="ollama"
OLLAMA_BASE_URL="http://localhost:11434"
OLLAMA_MODEL="qwen2.5:1.5b"
OLLAMA_TIMEOUT_MS="30000"
ARXIV_FETCH_ENABLED="false"
ARXIV_FETCH_INTERVAL_MS="86400000"
ARXIV_FETCH_RUN_IMMEDIATELY="false"
ARXIV_FETCH_MAX_RESULTS="25"
```

Authentication uses JWT Bearer access tokens for the initial release. Keep `JWT_SECRET` set to a non-empty local development value and send protected API requests with `Authorization: Bearer <token>`.

`ARXIV_FETCH_ENABLED="false"` is recommended for local development and matches `backend/.env.example` so the backend does not automatically call arXiv every time it starts. Set it to `"true"` only when intentionally validating the daily scheduler. Keep `ARXIV_FETCH_RUN_IMMEDIATELY="false"` unless you intentionally want a fetch cycle every time the backend starts. Repeated startup fetches plus manual fetches can cause arXiv to return `429 Rate exceeded`.

`SUMMARIZATION_PROVIDER="ollama"` is the default smart-summary provider. It calls a local Ollama server at `OLLAMA_BASE_URL`, uses the configured `OLLAMA_MODEL`, and times out after `OLLAMA_TIMEOUT_MS`. For development without Ollama, set `SUMMARIZATION_PROVIDER="extractive"` to use the deterministic first-sentence fallback provider instead.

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

For deployed or shared environments, apply committed migrations without creating new development migrations:

```bash
cd backend
npm run prisma:deploy
npm run prisma:generate
```

The migration history includes a PostgreSQL 15+ manual SQL migration that recreates the topic scoped-uniqueness index with `NULLS NOT DISTINCT`. This enforces that curated topics with `createdByUserId = NULL` cannot duplicate the same normalized name while still allowing different users to have private topics with the same normalized name.

The seed command runs `backend/prisma/seed.ts` and creates deterministic local smoke-test data:

- demo user: `demo@scinews.local` / `Password123!`
- admin user for local fetch smoke tests: `admin@scinews.local` / `AdminPassword123!`
- allowed arXiv categories such as `cs.AI`, `cs.LG`, `cs.CL`, `cs.CV`, and `stat.ML`
- curated topics for machine learning, natural language processing, and computer vision, each linked to appropriate arXiv category filters
- optional demo private tracking topics owned by the demo user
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
- Allowed arXiv category listing
- Private tracking topic creation with selected category filters
- Curated topic admin-only mutation rules
- Topic ownership checks and subscription idempotency
- arXiv request throttling
- Category-aware tracked-topic fetch query construction
- Paper upsert/deduplication by canonical arXiv ID
- Paper category parsing from arXiv metadata
- Summary cache-first behavior
- Favorite/unfavorite idempotency
- SSE disconnect cleanup with `req.on('close')`

## 5. Start Local Ollama for AI Summaries

The local AI stack is intentionally isolated from the backend/frontend dev servers. From the repository root, start Ollama and auto-download the configured model:

```bash
docker compose -f docker-compose.ai.yml up -d
```

This starts `ollama` on `http://localhost:11434` and runs a one-time `ollama-pull` helper that downloads `qwen2.5:1.5b` into the `ollama-data` Docker volume. Later runs reuse the cached model.

Useful checks:

```bash
docker compose -f docker-compose.ai.yml ps
curl http://localhost:11434/api/tags
```

When the backend starts with `SUMMARIZATION_PROVIDER="ollama"`, it warms up the configured summarization provider using a tiny abstract. A warm-up failure is logged as a warning and does not stop the API server; summary requests still return `502 UPSTREAM_ERROR` if Ollama is unavailable and no cached summary exists.

To stop Ollama:

```bash
docker compose -f docker-compose.ai.yml down
```

## 6. Start Development Servers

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

## 7. Manual Smoke Test

1. Register a new user.
2. Log in and save the returned token/session.
3. Call the current-user endpoint.
4. Call `GET /api/arxiv-categories` or open the frontend topic form and confirm selectable arXiv categories are available, such as `cs.AI`, `cs.LG`, `cs.CL`, and `cs.CV`.
5. Create a private tracking topic with a display name, query, and at least one category filter, for example `AI Agents` with query `AI agents` and categories `cs.AI` + `cs.LG`.
6. Confirm the private topic is automatically tracked, appears in the tracked-topic list, can be unsubscribed/resubscribed idempotently, and cannot create duplicate `UserTopic` records.
7. Confirm normal users can subscribe/unsubscribe to curated topics but cannot edit or delete curated topics.
8. Log in as the seeded admin user and confirm admins can create/update/delete curated topics with selected arXiv category filters.
9. If validating the automatic scheduler, set `ARXIV_FETCH_ENABLED="true"` and confirm the backend daily arXiv scheduler uses `ARXIV_FETCH_INTERVAL_MS="86400000"`. Otherwise, keep `ARXIV_FETCH_ENABLED="false"` for local development and use the admin manual fetch path below.
10. For local smoke testing, log in as the seeded admin user and open the frontend **Papers** page. Click **Admin fetch papers** to trigger `POST /api/papers/fetch?maxResults=1` with the current admin Bearer token.
   - Alternative API-only path: call `POST /api/papers/fetch?maxResults=1` manually with `Authorization: Bearer <admin-token>`.
   - Fetching only runs for topics that have at least one subscriber, so make sure at least one curated or private topic is subscribed/tracked first.
   - Fetching should use the topic query plus selected category filters, for example `all:"AI agents" AND (cat:cs.AI OR cat:cs.LG)`.
   - If arXiv returns `429 Rate exceeded`, keep `ARXIV_FETCH_ENABLED="true"` if desired, but set `ARXIV_FETCH_RUN_IMMEDIATELY="false"`, restart the backend, wait a few minutes, and retry the admin button.
11. Confirm papers are stored once by canonical arXiv ID.
12. Confirm fetched papers store actual arXiv categories in `Paper.categories`; these may overlap with, but are distinct from, the selected topic category filters.
13. Open the paginated paper feed as the currently logged-in user and confirm it shows only papers associated with that user's tracked topics.
    - Confirm each paper card shows the title, authors, publication date, a visible `arXiv: https://arxiv.org/abs/...` source link, categories/topics, and an `AI summary` label when a cached summary is present.
    - Confirm the **Real-time updates** panel shows the SSE status and includes **All** and **New** feed tabs.
    - Confirm **All** shows the normal tracked-topic feed and **New** shows papers whose arXiv `publishDate` is today or yesterday.
14. Unsubscribe from one tracked topic or log in as a different user that does not track the same topic, then confirm the paper feed no longer shows papers that are only associated with the untracked topic.
15. Apply keyword, topic, category, author, and date filters and confirm the results remain limited to the authenticated user's tracked-topic paper scope.
    - Repeat the search/filter check on both **All** and **New** tabs. The **New** tab should apply the same search filters plus the today/yesterday publication-date window.
16. Open a paper detail view for a paper in the user's tracked-topic scope.
17. Request a paper summary twice and confirm the first request generates a concise Ollama summary with `cached: false`, while the second request returns the saved summary with `cached: true` and does not call Ollama again.
18. Favorite and unfavorite the paper.
19. Open an SSE stream and verify typed events are received.
20. Close the SSE client and confirm backend cleanup behavior.

## 8. Constitution Validation Checklist

- Controllers contain no business domain logic.
- Services own business rules and are testable without Express request/response objects.
- Frontend is a decoupled React SPA.
- Backend is Express + TypeScript.
- Database is PostgreSQL through Prisma.
- arXiv fetching is isolated, scheduled once per day when enabled, non-overlapping, and throttled to 1 request per 3 seconds.
- Tracking topics use seeded/configured arXiv category filters before fetching; paper categories are parsed and stored from arXiv metadata after fetching.
- Paper ingestion is duplicate-safe by arXiv ID.
- The normal paper feed is scoped through `PaperTopic -> Topic -> UserTopic` so users only see papers from topics they currently track.
- Summarization is cache-first, provider-backed by local Ollama by default, and can use the extractive fallback provider for development without Ollama.
- SSE uses `req.on('close')` cleanup.
- Vitest tests cover core behavior.