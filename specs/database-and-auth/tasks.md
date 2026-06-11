# Tasks: Database & Authentication

**Input**: Design documents from `/specs/database-and-auth/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/api-and-sse.md`, `quickstart.md`

**Tests**: Required. The project constitution mandates Vitest-based TDD, so each user story includes tests before implementation tasks.

**Organization**: Tasks are grouped by setup, foundation, and user story so each story can be implemented and tested independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel because it touches different files or has no direct dependency on sibling tasks.
- **[Story]**: User story traceability label, e.g. `US1`.
- File paths follow the planned web app structure: `backend/` and `frontend/`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the backend/frontend workspace, TypeScript tooling, and baseline test tooling.

- [x] T001 Create backend project structure in `backend/src/{controllers,services,models,validators,routes,middleware}` and `backend/tests/{unit,integration,contract}`
- [x] T002 Create frontend project structure in `frontend/src/{components,pages,services,hooks,routes}` and `frontend/tests`
- [x] T003 Initialize backend TypeScript package with Express, Prisma, Zod, bcrypt-compatible hashing, JWT, Vitest, and dev scripts in `backend/package.json`
- [x] T004 Initialize frontend React TypeScript Vite package with React Router, React Hook Form, Tailwind CSS, and Vitest in `frontend/package.json`
- [x] T005 [P] Configure backend TypeScript and Vitest settings in `backend/tsconfig.json` and `backend/vitest.config.ts`
- [x] T006 [P] Configure frontend TypeScript, Vite, Tailwind, and Vitest settings in `frontend/tsconfig.json`, `frontend/vite.config.ts`, and `frontend/tailwind.config.ts`
- [x] T007 [P] Add backend environment example in `backend/.env.example` using variables from `specs/database-and-auth/quickstart.md`
- [x] T008 [P] Add root `.gitignore` entries for `node_modules`, build output, coverage, and local env files

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core database, app shell, middleware, validation, and test helpers required before any user story implementation.

**⚠️ CRITICAL**: No user story work should begin until this phase is complete.

- [x] T009 Define Prisma datasource, generator, `UserRole`, `TopicVisibility`, `User`, `Topic`, `ArxivCategory`, `TopicCategory`, `Paper`, `PaperTopic`, `UserTopic`, and `Favorite` in `backend/prisma/schema.prisma`
- [x] T010 Create Prisma client wrapper in `backend/src/models/prisma.ts`
- [x] T011 Create backend app/server split in `backend/src/app.ts` and `backend/src/server.ts` so tests can import the app without opening a port
- [x] T012 Create route aggregator in `backend/src/routes/index.ts`
- [x] T013 Create typed service error classes in `backend/src/services/errors.ts`
- [x] T014 Create centralized error middleware in `backend/src/middleware/error.middleware.ts`
- [x] T015 Create request validation middleware in `backend/src/middleware/validate.middleware.ts`
- [x] T016 Create JWT auth middleware skeleton in `backend/src/middleware/auth.middleware.ts`
- [x] T017 [P] Create shared API response type helpers in `backend/src/controllers/http.ts`
- [x] T018 [P] Create backend integration test helpers for app, auth token creation, and database cleanup in `backend/tests/helpers/test-app.ts`
- [x] T019 [P] Create frontend API client foundation in `frontend/src/services/apiClient.ts`

**Checkpoint**: Foundation ready. User story implementation can begin.

---

## Phase 3: User Story 1 - Register, log in, and access a protected account (Priority: P1) 🎯 Core release

**Goal**: Visitors can register an account and receive a JWT Bearer access token, log in later using email and password, and retrieve a safe authenticated profile.

**Independent Test**: Register a new account, log in with the same credentials, call `/api/auth/me`, and verify no password data is exposed.

### Tests for User Story 1 ⚠️

> Write these tests FIRST and confirm they fail before implementation.

- [x] T020 [P] [US1] Add auth contract tests for `POST /api/auth/register`, `POST /api/auth/login`, and `GET /api/auth/me` in `backend/tests/contract/auth.contract.test.ts`
- [x] T021 [P] [US1] Add auth service unit tests for password strength, hashing, duplicate handling, login success/failure, and safe profile mapping in `backend/tests/unit/auth.service.test.ts`
- [x] T022 [P] [US1] Add auth middleware integration tests for missing, invalid, and valid Bearer tokens in `backend/tests/integration/auth.middleware.test.ts`

### Implementation for User Story 1

- [x] T023 [US1] Implement auth Zod schemas in `backend/src/validators/auth.schema.ts`
- [x] T024 [US1] Implement password hashing and JWT auth logic in `backend/src/services/auth.service.ts`
- [x] T025 [US1] Complete JWT verification in `backend/src/middleware/auth.middleware.ts`
- [x] T026 [US1] Implement auth controller in `backend/src/controllers/auth.controller.ts`
- [x] T027 [US1] Implement auth routes in `backend/src/routes/auth.routes.ts` and register them in `backend/src/routes/index.ts`
- [x] T028 [P] [US1] Implement frontend auth API service in `frontend/src/services/authApi.ts`
- [x] T029 [P] [US1] Implement frontend auth state hook in `frontend/src/hooks/useAuth.ts`
- [x] T030 [P] [US1] Implement basic register/login/profile pages in `frontend/src/pages/RegisterPage.tsx`, `frontend/src/pages/LoginPage.tsx`, and `frontend/src/pages/ProfilePage.tsx`

**Checkpoint**: US1 is independently functional and testable.

---

## Phase 4: User Story 2 - Manage category-aware research tracking topics (Priority: P2)

**Goal**: Authenticated users can subscribe to curated research topics and create, list, update, delete, subscribe to, and unsubscribe from their own private tracking topics with selected arXiv category filters. Admin users manage curated global topics.

**Independent Test**: Log in, list allowed arXiv categories, create a private tracking topic with a query and category filters, verify it is automatically tracked, unsubscribe/resubscribe, verify duplicate subscriptions are not created, and verify normal users cannot edit or delete curated topics.

### Tests for User Story 2 ⚠️

- [x] T031 [P] [US2] Add topic contract tests for `/api/topics` private-topic CRUD, `/api/topics/curated` admin CRUD, subscribe endpoints, and category-filter payloads in `backend/tests/contract/topic.contract.test.ts`
- [x] T032 [P] [US2] Add topic service unit tests for name/query normalization, scoped duplicate prevention, category-code validation, private-topic auto-subscription, subscription idempotency, ownership checks, admin-only curated mutations, and delete behavior in `backend/tests/unit/topic.service.test.ts`
- [x] T033 [P] [US2] Add protected topic endpoint integration tests in `backend/tests/integration/topic.auth.test.ts`, including forbidden normal-user curated topic mutation checks
- [x] T033A [P] [US2] Add arXiv category contract tests for `GET /api/arxiv-categories` in `backend/tests/contract/arxiv-category.contract.test.ts`

### Implementation for User Story 2

- [x] T034 [US2] Implement topic Zod schemas in `backend/src/validators/topic.schema.ts`, including `categoryCodes` request-body validation
- [x] T035 [US2] Implement topic business logic in `backend/src/services/topic.service.ts`, including `CURATED` vs `USER_PRIVATE`, owner checks, category filters, scoped duplicate prevention, and private-topic auto-subscription
- [x] T035A [US2] Implement arXiv category reference-data service and seed/static category list in `backend/src/services/arxiv-category.service.ts` and `backend/prisma/seed.ts`
- [x] T036 [US2] Implement topic and arXiv category controllers in `backend/src/controllers/topic.controller.ts` and `backend/src/controllers/arxiv-category.controller.ts`
- [x] T037 [US2] Implement topic/category routes in `backend/src/routes/topic.routes.ts` and `backend/src/routes/arxiv-category.routes.ts`, including admin-only curated topic creation, and register them in `backend/src/routes/index.ts`
- [x] T038 [P] [US2] Implement frontend topic and arXiv category API services in `frontend/src/services/topicApi.ts` and `frontend/src/services/arxivCategoryApi.ts`
- [x] T039 [P] [US2] Implement topic management UI in `frontend/src/pages/TopicsPage.tsx`, including category multi-select, private-topic create/edit/delete, curated-topic subscribe/unsubscribe, and hiding curated edit/delete controls from normal users

**Checkpoint**: US2 works independently after authentication with category-aware topic/query tracking and proper ownership/admin boundaries.

---

## Phase 5: User Story 3 - Fetch and store papers for tracked topics (Priority: P3)

**Goal**: The backend fetches papers from arXiv for tracked topics, throttles outbound requests, parses metadata, and stores papers idempotently by canonical arXiv ID.

**Independent Test**: Configure at least one tracked topic, run a fetch cycle, and verify overlapping arXiv results create one paper row per canonical arXiv ID.

### Tests for User Story 3 ⚠️

- [x] T040 [P] [US3] Add arXiv service unit tests for canonical ID normalization, XML parsing, and invalid upstream responses in `backend/tests/unit/arxiv.service.test.ts`
- [x] T041 [P] [US3] Add arXiv throttling tests proving requests are serialized with at least `ARXIV_RATE_LIMIT_MS` spacing in `backend/tests/unit/arxiv.throttle.test.ts`
- [x] T042 [P] [US3] Add paper ingestion integration tests for upsert/deduplication and topic-paper association in `backend/tests/integration/paper.ingestion.test.ts`

### Implementation for User Story 3

- [x] T043 [US3] Implement arXiv service queue, throttling, ID canonicalization, and metadata parsing in `backend/src/services/arxiv.service.ts`
- [x] T044 [US3] Implement paper ingestion and conflict-safe upsert logic in `backend/src/services/paper.service.ts`
- [x] T045 [US3] Implement fetch orchestration for tracked topics in `backend/src/services/fetch.service.ts`
- [x] T046 [US3] Add optional internal/admin-safe fetch trigger route in `backend/src/routes/paper.routes.ts` if needed for local smoke testing
- [x] T047 [US3] Ensure `paper.created` events are published through an injectable event boundary in `backend/src/services/sse.service.ts`

**Checkpoint**: US3 stores arXiv paper metadata safely without duplicates.

---

## Phase 6: User Story 4 - Browse, search, view, summarize, and favorite papers (Priority: P4)

**Goal**: Authenticated users can browse/search papers from their actively tracked topics, open accessible details, generate/read cached summaries, and favorite/unfavorite papers.

**Independent Test**: Seed papers linked to both tracked and untracked topics, list and filter them as an authenticated user, verify only papers from that user's tracked topics appear, open an accessible detail, request summary twice, and toggle favorite state without duplicates.

### Tests for User Story 4 ⚠️

- [x] T048 [P] [US4] Add paper contract tests for `GET /api/papers`, `GET /api/papers/:paperId`, and `POST /api/papers/:paperId/summary` in `backend/tests/contract/paper.contract.test.ts`, including per-user tracked-topic feed scoping and non-leaking empty results for untracked `topicId` filters
- [x] T049 [P] [US4] Add paper service unit tests for pagination, filters, tracked-topic scoping, detail lookup access rules, and summary cache-first behavior in `backend/tests/unit/paper.service.test.ts`
- [x] T050 [P] [US4] Add summarization provider mock tests in `backend/tests/unit/summarization.service.test.ts`
- [x] T051 [P] [US4] Add favorite contract tests for favorite, unfavorite, and list favorites in `backend/tests/contract/favorite.contract.test.ts`
- [x] T052 [P] [US4] Add favorite service unit tests for idempotency and per-user isolation in `backend/tests/unit/favorite.service.test.ts`

### Implementation for User Story 4

- [x] T053 [US4] Implement paper query Zod schemas in `backend/src/validators/paper.schema.ts`
- [x] T054 [US4] Extend `backend/src/services/paper.service.ts` with paginated list, search/filter, per-user tracked-topic scoping through `PaperTopic -> Topic -> UserTopic`, detail access checks, and cache-first summary operations
- [x] T055 [US4] Implement summarization provider boundary in `backend/src/services/summarization.service.ts`
- [x] T056 [US4] Implement paper controller in `backend/src/controllers/paper.controller.ts`
- [x] T057 [US4] Implement paper routes in `backend/src/routes/paper.routes.ts` and register them in `backend/src/routes/index.ts`
- [x] T058 [US4] Implement favorite business logic in `backend/src/services/favorite.service.ts`
- [x] T059 [US4] Implement favorite controller and routes in `backend/src/controllers/favorite.controller.ts` and `backend/src/routes/favorite.routes.ts`
- [x] T060 [P] [US4] Implement frontend paper API service in `frontend/src/services/paperApi.ts`
- [x] T061 [P] [US4] Implement frontend favorite API service in `frontend/src/services/favoriteApi.ts`
- [x] T062 [P] [US4] Implement paper feed, detail, and favorites pages in `frontend/src/pages/PapersPage.tsx`, `frontend/src/pages/PaperDetailPage.tsx`, and `frontend/src/pages/FavoritesPage.tsx`, with feed copy indicating that normal paper results come from the user's tracked topics

**Checkpoint**: US4 delivers the main paper browsing, summary, and favorite value independently.

---

## Phase 7: User Story 5 - Receive real-time paper updates (Priority: P5)

**Goal**: Authenticated users receive typed SSE updates for paper creation, summarization, and fetch completion/failure, with proper disconnect cleanup.

**Independent Test**: Open an SSE stream, trigger a paper/fetch/summary event, verify typed event receipt, close the stream, and confirm cleanup runs.

### Tests for User Story 5 ⚠️

- [x] T063 [P] [US5] Add SSE contract tests for `GET /api/sse` auth, headers, and event format in `backend/tests/contract/sse.contract.test.ts`
- [x] T064 [P] [US5] Add SSE service unit tests for connection registration, event broadcast, and cleanup in `backend/tests/unit/sse.service.test.ts`
- [x] T065 [P] [US5] Add SSE integration test proving `req.on('close')` removes listeners/timers/resources in `backend/tests/integration/sse.cleanup.test.ts`

### Implementation for User Story 5

- [x] T066 [US5] Complete SSE connection manager and typed event broadcaster in `backend/src/services/sse.service.ts`
- [x] T067 [US5] Implement SSE controller with `req.on('close')` cleanup in `backend/src/controllers/sse.controller.ts`
- [x] T068 [US5] Implement SSE route in `backend/src/routes/sse.routes.ts` and register it in `backend/src/routes/index.ts`
- [x] T069 [US5] Wire `paper.created`, `paper.summarized`, `fetch.completed`, and `fetch.failed` emissions from paper/fetch/summary services
- [x] T070 [P] [US5] Implement frontend SSE client hook in `frontend/src/hooks/useSse.ts`
- [x] T071 [P] [US5] Display real-time update state in the relevant frontend feed/detail components

**Checkpoint**: US5 satisfies the constitution's SSE lifecycle requirement.

---

## Phase 8: User Story 6 - Use advanced discovery insights (Priority: P6)

**Goal**: Add optional advanced discovery capabilities without blocking core product flows.

**Independent Test**: With papers and topics seeded, request derived insights and verify related papers, duplicate candidates, topic trends, or must-read scoring are returned.

### Tests for User Story 6 ⚠️

- [x] T072 [P] [US6] Add recommendation service tests for related-paper candidates in `backend/tests/unit/recommendation.service.test.ts`
- [x] T073 [P] [US6] Add analytics service tests for topic trends and must-read scoring in `backend/tests/unit/analytics.service.test.ts`

### Implementation for User Story 6

- [x] T074 [US6] Implement related-paper recommendation logic in `backend/src/services/recommendation.service.ts`
- [x] T075 [US6] Implement duplicate/similarity candidate detection in `backend/src/services/similarity.service.ts`
- [x] T076 [US6] Implement topic trend and must-read scoring logic in `backend/src/services/analytics.service.ts`
- [x] T077 [US6] Add optional insight endpoints in `backend/src/controllers/insight.controller.ts` and `backend/src/routes/insight.routes.ts`
- [x] T078 [P] [US6] Add optional frontend insight displays in `frontend/src/components/InsightsPanel.tsx`

**Checkpoint**: US6 is available as a later/bonus slice and does not block core product completion.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Hardening, documentation, and final validation across all desired stories.

- [x] T079 [P] Add frontend route wiring and protected-route behavior in `frontend/src/routes/AppRoutes.tsx`
- [x] T080 [P] Add explicit frontend error boundaries/fallbacks in `frontend/src/components/ErrorBoundary.tsx`
- [x] T081 Run Prisma migration and generate client according to `specs/database-and-auth/quickstart.md`
- [x] T082 Run backend Vitest suite and fix failures without weakening tests
- [x] T083 Run frontend Vitest/build checks and fix failures
- [x] T084 Validate manual smoke test steps from `specs/database-and-auth/quickstart.md`
- [x] T085 Re-check constitution compliance for MVC/service separation, arXiv throttling, summary caching, SSE cleanup, and TypeScript-first implementation
- [x] T086 Update implementation notes or README files if setup commands differ from `quickstart.md`

**Final validation notes (updated 2026-05-30)**:

- Added admin-safe local fetch trigger: `POST /api/papers/fetch?maxResults=1`, protected by Bearer auth and `ADMIN` role.
- Added frontend **Admin fetch papers** control on the Papers page for admin users; it calls the protected manual fetch endpoint, reports fetched/created/failed counts, and refreshes the paper feed.
- Seed data now includes `admin@scinews.local` / `AdminPassword123!` for the local fetch smoke path.
- Quickstart now documents that `ARXIV_FETCH_ENABLED="false"` is recommended for local development; set it to `"true"` only when intentionally validating the daily scheduler, keep `ARXIV_FETCH_RUN_IMMEDIATELY="false"` to avoid startup fetches, and note that arXiv `429 Rate exceeded` can occur after repeated startup/manual fetches.
- Added `npm run prisma:deploy` for applying committed migrations in deployed/shared environments, and added a PostgreSQL 15+ `NULLS NOT DISTINCT` migration so scoped topic uniqueness treats curated-topic `createdByUserId = NULL` values as duplicates when normalized name and visibility match.
- Backend validation passed: `npm test -- --reporter=dot && npm run build` (`23` test files, `111` tests; TypeScript build successful).
- Frontend validation passed: `npx vitest run --reporter=dot && npm run build` (`9` test files, `32` tests; production build successful).
- Phase 6 hardening added summary-cache validity checks so blank summaries regenerate, plus full paper feed filters for keyword, topic, category, author, and publication date range.
- Phase 6 scope clarification updated the paper feed requirement: normal users should see only papers associated with topics they currently track, enforced through `PaperTopic -> Topic -> UserTopic`; filters must not leak untracked or another user's private-topic papers.
- Phase 7 hardening aligned `fetch.completed` SSE payloads with the contract, added frontend SSE hook coverage, and made SSE cleanup robust to failed writes/closed responses.
- Phase 9 hardening added explicit frontend `ErrorBoundary` fallback coverage.
- Local AI summarization now defaults to Ollama using `qwen2.5:1.5b` from `docker-compose.ai.yml`; `AI_DOCKER_SETUP.md` documents startup, health checks, cache-first summary behavior, provider warm-up, troubleshooting, and the `extractive` offline fallback.
- Summarization service behavior was rechecked on 2026-05-31: Ollama calls non-streaming `/api/generate`, trims non-empty responses, maps empty/failed/timeout upstream results to `UPSTREAM_ERROR`, keeps cache-first paper summaries, and performs best-effort backend startup warm-up without blocking server startup.
- Targeted backend validation passed on 2026-05-31: `npx vitest run tests/unit/summarization.service.test.ts tests/unit/paper.service.test.ts --reporter=dot` (`2` test files, `12` tests).
- Constitution checklist re-reviewed: controllers remain HTTP-focused, services own business logic, arXiv throttling and duplicate-safe ingestion are tested, summary generation is cache-first, SSE cleanup uses `req.on('close')` with robust connection cleanup, and the frontend remains a decoupled TypeScript React SPA.
- Papers page UI was updated on 2026-06-10: paper cards display visible arXiv source URLs under the authors/publication-date line, cached summaries are labeled `AI summary`, and the **Real-time updates** panel includes **All** and **New** feed tabs. **New** filters by arXiv `publishDate` for today/yesterday while preserving the existing keyword/topic/category/author search filters.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1: Setup** has no dependencies.
- **Phase 2: Foundational** depends on Setup and blocks all user stories.
- **Phase 3: US1** depends on Foundation and is the core authentication slice.
- **Phase 4: US2** depends on Foundation and integrates with US1 auth, but remains independently testable with authenticated requests.
- **Phase 5: US3** depends on Foundation and can use seeded topics/categories if US2 is incomplete, but full workflow benefits from category-aware US2.
- **Phase 6: US4** depends on Foundation and seeded/stored papers from US3 or fixtures.
- **Phase 7: US5** depends on Foundation and integrates with US3/US4 event emitters.
- **Phase 8: US6** depends on stored paper/topic data and should be treated as optional after the core product flows.
- **Phase 9: Polish** depends on all desired stories being complete.

### User Story Dependencies

- **US1 (P1)**: Start after Foundation; no story dependency.
- **US2 (P2)**: Start after Foundation; requires auth middleware from US1 for production flow and seeded/configured arXiv categories for topic filters.
- **US3 (P3)**: Start after Foundation; can use test fixtures for topics and category filters.
- **US4 (P4)**: Start after Foundation; can use test fixtures for papers.
- **US5 (P5)**: Start after Foundation; most valuable after US3/US4 publish events.
- **US6 (P6)**: Start after core product stories; optional advanced slice.

### Within Each User Story

- Tests must be written first and fail before implementation.
- Validators and models support services.
- Services own business rules, ownership checks, role checks, category validation, and query construction support and are implemented before controllers/routes.
- Controllers/routes only handle HTTP mechanics, status codes, validation handoff, and responses.
- Frontend services/hooks/pages can proceed after API contracts are stable.

### Parallel Opportunities

- T005-T008 can run in parallel after package initialization.
- T017-T019 can run in parallel during Foundation.
- Tests within each user story marked `[P]` can run in parallel.
- Frontend tasks marked `[P]` can run in parallel with backend implementation once contracts are stable.
- US2, US3, US4, and US5 may be developed by separate contributors after Foundation if they use fixtures/mocks for cross-story data, including category-aware topic fixtures.

---

## Implementation Strategy

### Core Release First

1. Complete Phase 1 and Phase 2.
2. Complete US1 authentication.
3. Stop and validate registration, login, and current-user access.

### Incremental Delivery

1. Add US2 category-aware topic/query tracking and validate independently.
2. Add US3 arXiv fetch/storage and validate deduplication/throttling.
3. Add US4 feed/search/detail/summary/favorites and validate user-facing paper flows.
4. Add US5 SSE updates and validate disconnect cleanup.
5. Add US6 only after core product functionality is stable.

### Quality Gates

- Vitest tests pass for completed stories.
- API responses match `specs/database-and-auth/contracts/api-and-sse.md`, including topic visibility, owner, query, and category-filter payloads.
- Database schema matches `specs/database-and-auth/data-model.md` and `plan.md`, including `ArxivCategory`, `TopicCategory`, scoped topic uniqueness, and topic ownership/visibility.
- Quickstart smoke test can be followed successfully.
- No controller contains domain business logic.
- arXiv calls are serialized/throttled, category-aware topic filters are used for fetch queries, and summaries are cache-first.
- SSE cleanup uses `req.on('close')`.