# Research: Database & Authentication

**Feature**: `001-database-and-auth`  
**Date**: 2026-05-27  
**Input**: Phase 0 research decisions from `specs/database-and-auth/plan.md`

## Research Decisions

### 1. Authentication Transport

**Decision**: Use short-lived JWT access tokens for the initial release, returned by `POST /api/auth/login`, with middleware validating `Authorization: Bearer <token>`.

**Rationale**: JWT bearer tokens are simple for a decoupled React SPA and Express API, avoid server-side session storage during the initial release, and are easy to test in contract/integration tests.

**Alternatives considered**:

- **HTTP-only session cookies**: Strong browser security posture, but requires CSRF protection and more cookie/session configuration.
- **OAuth/SSO**: Out of scope for the initial release because the project requires username/email/password authentication.

### 2. Password Hashing

**Decision**: Use bcrypt or bcrypt-compatible hashing with a configurable cost factor from environment configuration.

**Rationale**: bcrypt is standard for password hashing, supported in Node.js, and simple to mock/test at the service layer.

**Alternatives considered**:

- **Plain SHA hashing**: Rejected because it is not suitable for password storage.
- **Argon2**: Strong option, but bcrypt is simpler and sufficient for the initial release unless later requirements demand Argon2.

### 3. arXiv Category Taxonomy for Topic Filters

**Decision**: Store a seeded/configured list of allowed arXiv categories for users and admins to select as filters on tracking topics. Do not dynamically download the arXiv taxonomy before every topic or fetch operation. Continue storing actual paper categories from arXiv paper metadata after papers are fetched.

**Rationale**: arXiv categories such as `cs.AI`, `cs.LG`, `cs.CL`, `cs.CV`, and `stat.ML` are stable enough to seed as reference data for the initial release. A known category list keeps user-created tracking topics inside the research-paper domain, improves fetch query precision, and gives the frontend a deterministic set of selectable category tags. Paper-level categories still need to be parsed from arXiv responses because they describe the actual returned paper metadata and may differ from or expand beyond the selected topic filters.

**Alternatives considered**:

- **Let users enter arbitrary topics without category filters**: Flexible, but too broad for SciNews and can lead to off-domain queries such as betting tips or market manipulation content.
- **Dynamically fetch the category taxonomy from arXiv at runtime**: More automatic, but unnecessary for a stable taxonomy and adds startup/network dependency.
- **Treat topic filters and paper categories as the same field**: Rejected because topic filters are pre-fetch query constraints, while paper categories are post-fetch source metadata.

### 4. Canonical arXiv Paper Identity

**Decision**: Store papers by canonical arXiv ID as the primary key. Normalize arXiv identifiers consistently before persistence; version suffix handling must be implemented in `arxiv.service.ts`.

**Rationale**: A deterministic arXiv ID satisfies the constitution's multi-topic overlap guard and prevents duplicate paper rows when multiple searches return the same paper.

**Alternatives considered**:

- **Generated UUID paper IDs only**: Rejected because duplicate detection would require a separate uniqueness rule.
- **Source link uniqueness only**: Rejected because links can vary by format/version.

### 5. Authors and Categories Storage

**Decision**: Store paper `authors` as JSON and paper `categories` as a string array in the initial Prisma model. Store selectable tracking-topic category filters separately through `ArxivCategory` and `TopicCategory`.

**Rationale**: This supports initial feed/detail/search needs without over-normalizing paper metadata before recommendation and analytics requirements are fully designed. Separating `TopicCategory` from `Paper.categories` preserves the distinction between pre-fetch user/admin-selected filters and post-fetch arXiv metadata.

**Alternatives considered**:

- **Normalize authors/categories into separate tables immediately**: More queryable for analytics but adds complexity before advanced discovery is implemented.

### 6. arXiv Throttling Design

**Decision**: Implement a service-level serialized queue/lock in `arxiv.service.ts` that enforces at most one outbound arXiv request every three seconds.

**Rationale**: The constitution explicitly forbids overlapping concurrent arXiv fetches. A service-level queue keeps this rule isolated and testable.

**Alternatives considered**:

- **Controller-level throttling**: Rejected because scheduled jobs and internal services could bypass it.
- **No throttling**: Rejected by constitution.

### 7. Summarization Provider Boundary

**Decision**: Define a summarization service interface that accepts a paper abstract and returns a short summary. `paper.service.ts` must check the cached `Paper.summary` before calling this interface. The default local provider is Ollama, configured with `SUMMARIZATION_PROVIDER="ollama"`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL`, and `OLLAMA_TIMEOUT_MS`; an `extractive` provider remains available for offline development and deterministic fallback behavior.

**Rationale**: Cache-first behavior reduces model calls and latency, and the provider interface can be mocked in Vitest. Ollama keeps smart-summary generation local to the developer machine, avoids paid hosted LLM dependencies, and can be started independently with Docker. The extractive provider keeps summary flows testable when Docker or the model is unavailable.

**Alternatives considered**:

- **Direct LLM calls from controllers**: Rejected because it violates MVC + Service separation and harms testability.
- **Hosted third-party LLM API as the default**: Rejected for the initial release because it introduces API keys, cost, rate limits, and network dependency into local development.
- **Extractive-only summaries**: Retained as a fallback, but rejected as the default because it is less useful than a model-generated concise summary.

### 8. SSE Event Schema

**Decision**: Use typed SSE events with JSON payloads. Initial event names:

- `paper.created`
- `paper.summarized`
- `fetch.completed`
- `fetch.failed`

**Rationale**: Typed events allow the React client to update specific UI regions and make contract testing easier.

**Alternatives considered**:

- **Single generic message event only**: Simpler, but weaker for client routing and testing.

## Constitution Alignment

All research decisions preserve the current constitution:

- MVC + Service separation is maintained.
- React SPA remains decoupled from Express.
- TypeScript, Express, PostgreSQL, Prisma, and Vitest remain the default stack.
- arXiv calls are isolated and throttled.
- Tracking topics use seeded/configured arXiv category filters to keep fetch queries domain-aligned while paper categories remain parsed source metadata.
- Summarization is cache-first.
- SSE cleanup remains mandatory.