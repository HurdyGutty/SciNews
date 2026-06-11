# Implementation Plan: Database & Authentication

**Branch**: `001-database-and-auth` | **Date**: 2026-05-27 | **Spec**: `specs/database-and-auth/spec.md`

**Input**: Feature specification from `/specs/database-and-auth/spec.md`

**Note**: This plan follows `.specify/templates/plan-template.md` and is checked against `.specify/memory/constitution.md`.

## Summary

Implement the database and authentication foundation for SciNews. The feature delivers secure registration/login, protected user access, category-aware research tracking topics, arXiv paper metadata storage with duplicate prevention, cache-first abstract summarization, paper feed/search/detail support, favorites, and SSE updates. The technical approach uses a TypeScript Express backend with strict MVC + Service separation, PostgreSQL with Prisma, a decoupled React TypeScript SPA frontend, and Vitest-based test-first validation.

## Technical Context

**Language/Version**: TypeScript on Node.js LTS for backend; TypeScript for frontend

**Primary Dependencies**: Express.js, Prisma ORM, Zod, bcrypt or equivalent password hashing, JWT Bearer access-token support, arXiv API/XML parsing utilities, local Ollama summarization client abstraction with extractive fallback, React, Vite, React Router, React Hook Form, Tailwind CSS

**Storage**: PostgreSQL via Prisma schema and migrations

**Testing**: Vitest for unit, service, integration, and contract-style API tests

**Target Platform**: Web application with backend REST/SSE API server and decoupled browser SPA frontend

**Project Type**: Web application with separate backend and frontend projects

**Performance Goals**: Paper feed must be paginated; summarization must return cached summaries without repeated external calls; automatic arXiv fetching runs once per day and must never exceed 1 request per 3 seconds; backend services must remain independently testable without launching the full HTTP server

**Constraints**: Must follow MVC + Service separation; controllers must not contain business logic; frontend must not be rendered by Express views; automatic arXiv fetch scheduling must run daily without overlapping fetch cycles; arXiv calls must be serialized/throttled; paper ingestion must use deterministic arXiv ID and conflict-safe writes; summarization must remain cache-first and use the provider boundary for local Ollama or extractive fallback; SSE must clean up resources on `req.on('close')`; error boundaries must be explicit and graceful

**Scale/Scope**: The initial release supports multiple registered users, curated global topics, user-private tracking topics, selected arXiv category filters, per-user topic subscriptions, shared paper storage with actual arXiv categories, per-user favorites, paper feed/search/detail, summary caching, and SSE paper/fetch/summary notifications. Advanced recommendations, duplicate detection, trends, and scoring are planned as later user-story slices.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Core Functional Requirements**: PASS — plan covers authentication, category-aware topic/query tracking, automatic arXiv fetching, metadata storage, abstract summarization, feed/search/detail, favorites, SSE notifications, and advanced capabilities.
- **II. Layered Architecture & Separation of Concerns**: PASS — backend structure separates routes/controllers, services, models/Prisma, middleware, and validators. Controllers remain HTTP-only; services own business rules.
- **III. Frontend Tech Stack**: PASS — frontend is a decoupled React TypeScript Vite SPA using React Router, React Hook Form, and Tailwind CSS.
- **IV. Backend Tech Stack**: PASS — backend uses Express.js with TypeScript, PostgreSQL, and Prisma ORM.
- **V. TypeScript First**: PASS — all planned application code is TypeScript-first.
- **VI. Real-Time Data Syncing & SSE Connection Lifecycle**: PASS — SSE is planned and handlers must clean up listeners/timers/resources via `req.on('close')`.
- **VII. Clean Error Boundaries**: PASS — validators, auth middleware, typed service errors, and centralized error middleware are planned.
- **VIII. Third-Party API & Scraper Isolation**: PASS — arXiv fetching is isolated in service code, serialized/throttled to 1 request per 3 seconds, duplicate-safe by arXiv ID, and summarization is cache-first.
- **IX. Test-First (TDD)**: PASS — Vitest service and integration tests are planned before core implementation completion.
- **X. Spec-Kit Planning Compliance**: PASS — this document follows the local spec-kit implementation plan template and references the feature specification.

## Project Structure

### Documentation (this feature)

```text
specs/database-and-auth/
├── plan.md              # This file (/speckit.plan command output)
├── spec.md              # Feature specification
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
backend/
├── prisma/
│   └── schema.prisma
├── src/
│   ├── config/
│   │   └── env.ts
│   ├── controllers/
│   │   ├── auth.controller.ts
│   │   ├── topic.controller.ts
│   │   ├── arxiv-category.controller.ts
│   │   ├── paper.controller.ts
│   │   ├── favorite.controller.ts
│   │   ├── insight.controller.ts
│   │   ├── http.ts
│   │   └── sse.controller.ts
│   ├── services/
│   │   ├── auth.service.ts
│   │   ├── topic.service.ts
│   │   ├── arxiv-category.service.ts
│   │   ├── paper.service.ts
│   │   ├── favorite.service.ts
│   │   ├── arxiv.service.ts
│   │   ├── fetch.service.ts
│   │   ├── fetch-scheduler.service.ts
│   │   ├── summarization.service.ts
│   │   ├── recommendation.service.ts
│   │   ├── similarity.service.ts
│   │   ├── analytics.service.ts
│   │   ├── errors.ts
│   │   └── sse.service.ts
│   ├── models/
│   │   └── prisma.ts
│   ├── validators/
│   │   ├── auth.schema.ts
│   │   ├── topic.schema.ts
│   │   ├── paper.schema.ts
│   │   └── insight.schema.ts
│   ├── routes/
│   │   ├── auth.routes.ts
│   │   ├── topic.routes.ts
│   │   ├── arxiv-category.routes.ts
│   │   ├── paper.routes.ts
│   │   ├── favorite.routes.ts
│   │   ├── insight.routes.ts
│   │   ├── sse.routes.ts
│   │   └── index.ts
│   ├── middleware/
│   │   ├── validate.middleware.ts
│   │   ├── auth.middleware.ts
│   │   └── error.middleware.ts
│   ├── app.ts
│   └── server.ts
└── tests/
    ├── contract/
    ├── integration/
    └── unit/

frontend/
├── src/
│   ├── components/
│   ├── pages/
│   ├── services/
│   ├── hooks/
│   └── routes/
└── tests/
```

**Structure Decision**: Use the spec-kit web application structure with separate `backend/` and `frontend/` directories. The backend follows the constitution's MVC + Service Layer and the frontend remains a decoupled SPA.

## Phase 0: Research

Research must resolve these decisions before final design artifacts:

- Authentication transport: JWT Bearer access tokens for the initial release.
- Password hashing configuration: bcrypt or equivalent settings.
- arXiv category taxonomy strategy: seeded/configured category list for topic filters vs dynamically discovering categories.
- Canonical arXiv ID format: whether version suffixes are stripped for deduplication.
- Paper metadata shape: authors/categories as JSON/arrays initially or normalized tables later.
- arXiv throttling design: queue/lock implementation that guarantees 1 request per 3 seconds.
- Daily arXiv scheduler design: opt-in process-local interval that runs every 24 hours, prevents overlapping fetch cycles, and can be stopped during graceful shutdown.
- Summarization provider boundary: interface that allows Vitest mocks, cache-first behavior, local Ollama as the default smart-summary provider, and an extractive fallback for offline development.
- SSE event schema: event names and payloads for paper/fetch/summary updates.

## Phase 1: Design

Design outputs to create after Phase 0:

- `data-model.md`: User, Topic, ArxivCategory, TopicCategory, UserTopic, Paper, PaperTopic, Favorite, SSE Event, and advanced analytics entities.
- `contracts/`: REST and SSE contracts for auth, topics, papers, favorites, and real-time events.
- `quickstart.md`: local setup, database migration, test, and development commands.

### Database Schema Blueprint (Prisma ORM)

Below is the planned Prisma schema modeling users, topics, papers, topic-paper associations, subscriptions, and favorites, with cascade actions, indexes, and natural keys.

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum UserRole {
  USER
  ADMIN
}

/// Core User entity representing registered accounts
model User {
  id           String      @id @default(uuid())
  username     String      @unique
  email        String      @unique
  passwordHash String
  role         UserRole    @default(USER)
  createdAt    DateTime    @default(now())
  updatedAt    DateTime    @updatedAt
  
  // Relations
  topics       UserTopic[]
  favorites    Favorite[]

  @@map("users")
}

enum TopicVisibility {
  CURATED
  USER_PRIVATE
}

/// Research tracking definitions. Curated topics are shared/admin-managed;
/// user-private topics are owned by one user and may be edited only by that owner.
model Topic {
  id             String       @id @default(uuid())
  name           String
  normalizedName String
  query          String
  visibility     TopicVisibility
  createdByUserId String?
  createdAt      DateTime     @default(now())
  updatedAt      DateTime     @updatedAt

  // Relations
  createdBy      User?        @relation(fields: [createdByUserId], references: [id], onDelete: Cascade)
  users          UserTopic[]
  categories     TopicCategory[]
  papers         PaperTopic[]

  // PostgreSQL 15+ migration recreates this backing index with NULLS NOT DISTINCT
  // so curated topics with createdByUserId = NULL are unique by normalizedName and visibility.
  @@unique([normalizedName, visibility, createdByUserId])
  @@index([visibility])
  @@index([createdByUserId])
  @@map("topics")
}

// The topic compound uniqueness declaration is backed by a manual PostgreSQL 15+
// migration that recreates the generated index with NULLS NOT DISTINCT. Prisma
// schema syntax cannot directly express this index option, so the committed
// migration ensures curated topics with createdByUserId = NULL are still unique
// by normalized name and visibility, while user-private topics remain unique per owner.

/// Known arXiv category taxonomy available as selectable topic filters.
model ArxivCategory {
  code      String          @id
  label     String
  group     String?
  topics    TopicCategory[]

  @@map("arxiv_categories")
}

/// Join table connecting tracking topics to selected arXiv category filters.
model TopicCategory {
  topicId      String
  categoryCode String
  createdAt    DateTime       @default(now())

  topic         Topic          @relation(fields: [topicId], references: [id], onDelete: Cascade)
  category      ArxivCategory  @relation(fields: [categoryCode], references: [code], onDelete: Restrict)

  @@id([topicId, categoryCode])
  @@index([categoryCode])
  @@map("topic_categories")
}

/// Paper entity storing metadata and generated summary.
/// Uses the unique arXiv ID as a natural, deterministic primary key to prevent duplicate entries.
model Paper {
  id          String       @id // canonical arXiv ID
  title       String
  abstract    String       @db.Text
  authors     Json
  categories  String[]     @default([])
  publishDate DateTime
  sourceLink  String
  pdfLink     String?
  summary     String?      @db.Text
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  // Relations
  topics      PaperTopic[]
  favoritedBy Favorite[]

  @@index([publishDate])
  @@map("papers")
}

/// Explicit Join Table for associating papers with topics/queries that discovered them
model PaperTopic {
  paperId   String
  topicId   String
  query     String?
  createdAt DateTime @default(now())

  paper     Paper    @relation(fields: [paperId], references: [id], onDelete: Cascade)
  topic     Topic    @relation(fields: [topicId], references: [id], onDelete: Cascade)

  @@id([paperId, topicId])
  @@index([topicId])
  @@map("paper_topics")
}

/// Explicit Join Table for many-to-many subscription mapping between Users and Topics
model UserTopic {
  userId    String
  topicId   String
  createdAt DateTime @default(now())

  // Relations with strict cascade rules on parent deletion
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  topic     Topic    @relation(fields: [topicId], references: [id], onDelete: Cascade)

  @@id([userId, topicId])
  @@index([topicId])
  @@map("user_topics")
}

/// Explicit Join Table for many-to-many favoriting mapping between Users and Papers
model Favorite {
  userId    String
  paperId   String
  createdAt DateTime @default(now())

  // Relations with strict cascade rules on parent deletion
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  paper     Paper    @relation(fields: [paperId], references: [id], onDelete: Cascade)

  @@index([paperId])
  @@id([userId, paperId])
  @@map("favorites")
}
```

### API Contract Summary

| Method | Path | Purpose | Auth Required |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Create account | No |
| `POST` | `/api/auth/login` | Authenticate user | No |
| `GET` | `/api/auth/me` | Return current user | Yes |
| `GET` | `/api/arxiv-categories` | List allowed arXiv category filters | Yes |
| `GET` | `/api/topics` | List curated and owned private topics/subscriptions | Yes |
| `POST` | `/api/topics` | Create private tracking topic | Yes |
| `POST` | `/api/topics/curated` | Create curated topic | Admin |
| `PATCH` | `/api/topics/:topicId` | Update owned private or admin-managed curated topic | Yes/Admin by ownership |
| `DELETE` | `/api/topics/:topicId` | Delete owned private or admin-managed curated topic | Yes/Admin by ownership |
| `POST` | `/api/topics/:topicId/subscribe` | Subscribe | Yes |
| `DELETE` | `/api/topics/:topicId/subscribe` | Unsubscribe | Yes |
| `GET` | `/api/papers` | Paginated paper feed/search | Yes |
| `POST` | `/api/papers/fetch` | Admin manual fetch trigger for local smoke testing | Admin |
| `GET` | `/api/papers/:paperId` | Paper detail | Yes |
| `POST` | `/api/papers/:paperId/summary` | Generate or read cached paper summary | Yes |
| `POST` | `/api/papers/:paperId/favorite` | Favorite paper | Yes |
| `DELETE` | `/api/papers/:paperId/favorite` | Unfavorite paper | Yes |
| `GET` | `/api/favorites` | User favorites | Yes |
| `GET` | `/api/sse` | SSE stream | Yes |
| `GET` | `/api/insights/papers/:paperId/related` | Related-paper recommendations | Yes |
| `GET` | `/api/insights/topics/trends` | Topic trend analytics | Yes |
| `GET` | `/api/insights/papers/must-read` | Must-read scoring | Yes |
| `GET` | `/api/insights/papers/duplicates` | Duplicate or near-duplicate candidates | Yes |

## Phase 2: Task Planning Approach

The `/speckit.tasks` workflow should create `tasks.md` grouped by phase and user story. Because the constitution mandates TDD with Vitest, tests for core behavior should be listed before implementation tasks.

Expected task phases:

1. Setup shared TypeScript backend/frontend project structure.
2. Foundational Prisma, environment, middleware, validation, error handling, and test infrastructure.
3. US1 authentication vertical slice.
4. US2 category-aware topic/query tracking vertical slice.
5. US3 arXiv fetch and paper storage vertical slice.
6. US4 feed/search/detail, summary caching, and favorites vertical slice.
7. US5 SSE event delivery and cleanup vertical slice.
8. US6 advanced recommendation and analytics vertical slice.
9. Polish and cross-cutting hardening.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

No constitution violations are currently identified. Complexity tracking is not required at this stage.
