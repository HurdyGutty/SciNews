# Feature Specification: Database & Authentication

**Feature Branch**: `001-database-and-auth`

**Created**: 2026-05-26

**Status**: Draft

**Input**: User description: "Create the database and authentication specification for the SciNews system that supports registration/login, category-aware research tracking topics, automatic arXiv paper retrieval, paper metadata storage, abstract summarization, search/filtering, paper detail views, favorite papers, SSE notifications, and advanced recommendation/analytics capabilities. Strictly follow the spec-kit specification format and the project constitution."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Register, log in, and access a protected account (Priority: P1)

A visitor creates an account with a username, email, and strong password, receives an authenticated session, and can later log in with email to access their authenticated profile so they can use personalized topic tracking and favorite-paper features.

**Why this priority**: Authentication is the required foundation for all user-specific capabilities, including tracked topics, favorites, notifications, and personalized feeds.

**Independent Test**: Register a new account, log in with the same credentials, and retrieve the current-user profile. The test passes only if authentication succeeds and no password or password hash is exposed.

**Acceptance Scenarios**:

1. **Given** an unregistered visitor with a unique username and email, **When** they submit valid registration details with a strong password, **Then** the system creates exactly one user account and returns an authenticated session or token with safe user profile fields without returning password data.
2. **Given** an existing user, **When** they log in with a valid email and password, **Then** the system returns an authenticated session or token and safe user profile fields.
3. **Given** an unauthenticated request, **When** the visitor attempts to access the current-user profile, **Then** the system rejects the request as unauthorized.
4. **Given** a registration request with a duplicate username or email, **When** the visitor submits the form, **Then** the system rejects it with a client-friendly conflict response.

---

### User Story 2 - Manage category-aware research tracking topics (Priority: P2)

An authenticated user tracks research by subscribing to curated topics or by creating private tracking topics with a display name, arXiv search query, and one or more allowed arXiv category filters such as `cs.AI`, `cs.LG`, `cs.CL`, or `cs.CV`. Admin users manage shared curated topics, while normal users can edit or delete only their own private tracking topics.

**Why this priority**: Category-aware topic tracking defines which arXiv queries and category filters the system should use when fetching papers, and is the main personalization input after authentication.

**Independent Test**: After logging in, create a private tracking topic with at least one allowed arXiv category, verify it is automatically tracked, list tracked topics, unsubscribe from it, resubscribe to it, and verify duplicate tracking records are not created. Also verify a normal user cannot edit or delete a curated topic.

**Acceptance Scenarios**:

1. **Given** an authenticated user, **When** they create a private tracking topic with a valid name, query, and at least one allowed arXiv category, **Then** the topic is created for that user and becomes actively tracked.
2. **Given** an authenticated user and an existing curated or owned private topic, **When** they subscribe to the topic, **Then** the topic appears in their tracked-topic list exactly once.
3. **Given** an authenticated user already subscribed to a topic, **When** they subscribe again, **Then** the operation succeeds idempotently without creating duplicate tracking records.
4. **Given** a normal authenticated user and a curated topic, **When** they attempt to edit or delete the curated topic, **Then** the system rejects the operation as forbidden.
5. **Given** an existing topic, **When** it is deleted by an authorized user, **Then** user-topic tracking records, topic-category filter records, and paper-topic discovery records for that topic are removed while previously stored papers remain available.

---

### User Story 3 - Fetch and store papers for tracked topics (Priority: P3)

The system automatically queries arXiv for papers matching tracked topics, keywords, or authors, parses returned metadata, and stores new papers without duplicates.

**Why this priority**: Automatic paper retrieval and metadata storage are core project requirements and provide the content used by feeds, search, summaries, and favorites.

**Independent Test**: Configure at least one tracked topic, run a fetch cycle, and verify parsed paper metadata is stored once per unique arXiv ID even when overlapping queries return the same paper.

**Acceptance Scenarios**:

1. **Given** one or more tracked topics, **When** the daily automatic fetch routine runs, **Then** the system queries arXiv using topic, keyword, or author criteria and stores returned paper metadata.
2. **Given** arXiv returns the same paper from multiple overlapping queries, **When** storage is attempted, **Then** the system keeps one paper record identified by deterministic arXiv ID and does not fail with a unique-constraint error.
3. **Given** multiple fetch requests are scheduled, **When** they target arXiv, **Then** requests are serialized and throttled to no more than one request every three seconds.

---

### User Story 4 - Browse, search, view, summarize, and favorite papers (Priority: P4)

An authenticated user browses a personalized feed of papers discovered through topics they actively track, searches or filters within that tracked-topic scope, opens an accessible paper detail view, reads the original abstract and smart summary, and saves favorite papers.

**Why this priority**: This story delivers the main user-facing value from stored research content while keeping paper discovery aligned with each user's selected tracking topics.

**Independent Test**: With seeded paper records linked to tracked and untracked topics, list papers as an authenticated user and verify only papers from that user's tracked topics are returned. Apply filters within that scoped feed, view one accessible paper detail, generate or read a cached summary, and toggle favorite state for the authenticated user.

**Acceptance Scenarios**:

1. **Given** stored papers exist across tracked and untracked topics, **When** a user opens the feed, **Then** the system returns a paginated list containing only paper metadata associated with topics the user currently tracks.
2. **Given** a user enters a keyword, topic, category, author, or date filter, **When** they search, **Then** the system applies those filters within the user's tracked-topic paper scope and returns matching papers or an empty result set without treating no matches as an error.
3. **Given** a paper has no generated summary, **When** the user requests its summary, **Then** the system generates a summary from the abstract, saves it, and returns it.
4. **Given** a paper already has a generated summary, **When** the user requests its summary again, **Then** the system returns the cached summary without calling the configured summarization provider again.
5. **Given** an authenticated user and an existing paper, **When** the user favorites or unfavorites it, **Then** the favorite state changes only for that user and duplicate favorite records are not created.

---

### User Story 5 - Receive real-time paper updates (Priority: P5)

An authenticated user keeps the web application open and receives real-time updates when papers are fetched, stored, or summarized.

**Why this priority**: Real-time updates satisfy the constitution requirement for SSE-based synchronization and improve responsiveness.

**Independent Test**: Open an SSE connection, trigger a paper fetch or summary event, verify the client receives a typed event, close the connection, and confirm server resources are cleaned up.

**Acceptance Scenarios**:

1. **Given** an authenticated client subscribed to real-time updates, **When** a new paper is stored, **Then** the system sends a machine-readable SSE event.
2. **Given** an authenticated client subscribed to real-time updates, **When** a paper summary is completed, **Then** the system sends a summary-completed SSE event.
3. **Given** a client disconnects from SSE, **When** the connection closes, **Then** the server clears listeners, timers, and connection resources for that client.

---

### User Story 6 - Use advanced discovery insights (Priority: P6)

An authenticated user receives related-paper recommendations, duplicate or near-duplicate warnings, topic trend insights, and must-read scoring.

**Why this priority**: These are advanced bonus capabilities and should not block the core authentication, topic, paper, summary, feed, favorite, and SSE flows.

**Independent Test**: After papers and topics exist, request recommendations or analytics and verify the system exposes related papers, duplicate candidates, topic trends, or scoring results.

**Acceptance Scenarios**:

1. **Given** multiple papers share authors, topics, categories, or similarity signals, **When** a user views a paper, **Then** the system can recommend related papers.
2. **Given** two stored papers are highly similar, **When** similarity detection runs, **Then** the system flags potential duplicates.
3. **Given** stored papers across topics and dates, **When** analytics are requested, **Then** the system can report topic trends and must-read scores.

---

### Edge Cases

- What happens when a registration password is shorter than 8 characters or lacks uppercase, lowercase, digit, or special character requirements?
- How does the system handle duplicate usernames and duplicate emails without exposing sensitive account-enumeration details?
- What happens when a login request uses a valid email with an invalid password, or an unknown email/username?
- What happens when an unauthenticated user attempts to manage topics, papers, favorites, or SSE subscriptions?
- How does the system normalize topic names and queries such as `AI`, ` ai `, and `Ai` to avoid accidental duplicates within the correct scope?
- What happens when a normal user attempts to edit or delete a curated global topic?
- What happens when a user-created tracking topic has no arXiv category filters or uses unknown category codes?
- How does the system distinguish selected topic category filters from actual categories returned on fetched papers?
- What happens when overlapping arXiv searches return the same paper for multiple topics?
- How does the system behave when arXiv is unavailable, returns invalid XML, or returns no papers?
- What happens when scheduled fetch jobs overlap or trigger concurrently?
- How does the system handle a paper with missing optional metadata such as PDF link or categories?
- What happens when the configured summarization provider fails, times out, or returns an unusable response?
- How does the system ensure cached summaries are returned without unnecessary external model calls?
- What happens when a user favorites the same paper repeatedly or unfavorites a paper that is not currently favorited?
- How does the system clean up SSE resources when a browser tab closes or network connection drops?
- What happens when search/filter criteria return no papers?
- What happens when a user tracks no topics, unsubscribes from a topic that discovered papers, or filters by a topic they do not track?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow visitors to register with username, email, and password.
- **FR-002**: System MUST validate registration and login input before persistence or authentication logic is executed.
- **FR-003**: System MUST enforce password strength of at least 8 characters with at least 1 uppercase letter, 1 lowercase letter, 1 digit, and 1 special character.
- **FR-004**: System MUST reject duplicate usernames and duplicate emails.
- **FR-005**: System MUST store only securely hashed passwords and MUST NOT return password hashes in API responses.
- **FR-006**: System MUST allow registered users to log in with email and password.
- **FR-007**: System MUST provide a way for authenticated clients to retrieve the current user's safe profile.
- **FR-008**: System MUST protect topic, paper, favorite, and SSE endpoints from unauthenticated access unless explicitly documented otherwise.
- **FR-009**: Users MUST be able to create, view, update, and delete their own private research tracking topics with a display name, arXiv search query, and one or more allowed arXiv category filters unless explicitly configured otherwise.
- **FR-010**: Users MUST be able to subscribe to and unsubscribe from curated topics and their own private tracking topics.
- **FR-011**: System MUST prevent duplicate user-topic subscriptions.
- **FR-012**: System MUST allow only admin users to create, update, or delete curated global topics; normal users MUST NOT edit or delete curated global topics.
- **FR-013**: System MUST retain previously fetched papers when a topic is deleted while removing related user-topic tracking records, topic-category filter records, and paper-topic discovery records.
- **FR-014**: System MUST automatically fetch papers from arXiv once per day using actively tracked topic queries and selected arXiv category filters, with an admin-safe manual trigger allowed for local smoke testing.
- **FR-015**: System MUST serialize and throttle arXiv requests to a maximum of one request every three seconds.
- **FR-016**: System MUST store paper title, abstract, authors, publication date, source link, actual arXiv categories returned by the source, and deterministic arXiv ID.
- **FR-017**: System MUST use the unique arXiv ID as the natural identifier or uniqueness constraint for stored papers.
- **FR-018**: System MUST store fetched papers idempotently using upsert or equivalent conflict-safe behavior.
- **FR-019**: System MUST support browsing a paginated paper feed scoped to papers associated with topics the authenticated user currently tracks.
- **FR-020**: System MUST support searching and filtering papers by keyword, topic/category, author, and publication date where data is available, without returning papers outside the authenticated user's tracked-topic scope.
- **FR-021**: System MUST provide a paper detail view containing title, abstract, authors, publication date, source link, categories, and summary when available for papers accessible to the authenticated user through tracked topics or another explicitly documented access rule.
- **FR-022**: System MUST generate a short smart summary from a paper abstract when a valid summary is missing.
- **FR-023**: System MUST return an existing valid summary without calling the configured summarization provider again.
- **FR-024**: Users MUST be able to favorite and unfavorite papers.
- **FR-025**: System MUST prevent duplicate favorite records for the same user and paper.
- **FR-026**: System MUST cascade cleanup favorite and subscription records when their parent user, topic, or paper is deleted, while preserving papers when topics are deleted.
- **FR-027**: System MUST provide SSE updates for paper-created, paper-summarized, and fetch-completed events.
- **FR-028**: System MUST explicitly clean up SSE listeners, timers, and connection resources when clients disconnect.
- **FR-029**: System SHOULD support related-paper recommendations based on shared authors, topics, categories, or similarity signals.
- **FR-030**: System SHOULD support duplicate or near-duplicate paper detection.
- **FR-031**: System SHOULD support topic trend analytics and must-read scoring.

### Key Entities *(include if feature involves data)*

- **User**: Registered account with username, email, password hash, role, creation timestamp, tracked topics, and favorite papers.
- **Topic**: Research tracking definition or query; includes a display name, normalized name, arXiv search query, visibility (`CURATED` or `USER_PRIVATE`), optional owner for private topics, selected arXiv category filters, and timestamps.
- **ArxivCategory**: Known arXiv category code and label, such as `cs.AI` or `cs.LG`, used as selectable filters for tracking topics.
- **TopicCategory**: Relationship between a topic and an allowed arXiv category filter selected for that topic.
- **UserTopic**: Active tracking/subscription relationship between one user and one topic; applies to both curated topics and user-private topics and prevents duplicate tracking for the same pair.
- **Paper**: Shared stored scientific paper from arXiv; includes deterministic arXiv ID, title, abstract, authors, publication date, source link, actual arXiv categories returned by the source, and optional generated summary.
- **PaperTopic**: Association showing which topic or query discovered a paper, used together with `UserTopic` to derive each user's feed visibility while allowing the shared paper record to remain available if a topic is later deleted.
- **Favorite**: Relationship between one user and one paper; represents a bookmarked paper and prevents duplicate favorites for the same pair.
- **SSE Event**: Real-time event sent to clients when papers are fetched, stored, or summarized.
- **Recommendation/Analytics Result**: Derived output for related papers, duplicate candidates, topic trends, or must-read scores.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new user can register, log in, and retrieve their authenticated profile through protected access without password data being exposed.
- **SC-002**: Invalid registration input, weak passwords, duplicate usernames, and duplicate emails are rejected with clear client-facing errors.
- **SC-003**: An authenticated user can create a private category-aware tracking topic, subscribe to or unsubscribe from curated and owned topics, and list tracked topics without duplicate subscription records; normal users cannot modify curated global topics.
- **SC-004**: A daily automatic fetch cycle uses active tracked topic queries and selected category filters, stores arXiv paper metadata including actual returned categories, and does not create duplicate paper records for overlapping search results.
- **SC-005**: arXiv requests are never executed more frequently than one request every three seconds by the application fetch routine.
- **SC-006**: A user can browse a paginated paper feed scoped to their tracked topics, filter/search within that scope, and open an accessible detail view containing required metadata without seeing papers from untracked/private topics.
- **SC-007**: A missing paper summary is generated once and subsequent summary reads use the cached value without another configured-provider request.
- **SC-008**: A user can favorite and unfavorite a paper repeatedly without duplicate favorite records or cross-user data leakage.
- **SC-009**: An SSE subscriber receives typed paper or fetch events, and disconnecting the client cleans up server-side resources.
- **SC-010**: Core backend business rules are testable through service-level tests without requiring Express request/response objects.

## Assumptions

- The application is a web system with a decoupled React SPA frontend and Express TypeScript backend.
- PostgreSQL is the durable data store and Prisma is the ORM for schema migrations and type-safe data access.
- Authentication will use JWT access tokens or HTTP-only session cookies; the exact transport can be finalized during implementation planning without changing user-visible behavior.
- arXiv is the primary external paper source for the initial release.
- The arXiv category taxonomy used for topic filters is seeded or configured as a known allowed list; the system does not need to dynamically download the taxonomy before every fetch.
- User-selected topic category filters constrain search queries before fetching, while actual paper categories are stored from arXiv metadata after fetching.
- Smart summaries are generated from abstracts, not full PDFs, unless a later feature expands the scope.
- Local Ollama is the default smart-summary provider, with an extractive fallback available for offline development.
- The configured summarization provider may be unavailable, slow, or return unusable output, so cached summaries and graceful failures are required.
- Advanced recommendations, duplicate detection, topic trends, notifications beyond SSE, and must-read scoring are bonus capabilities and do not block the core product stories.
