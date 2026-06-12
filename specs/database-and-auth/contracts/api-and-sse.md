# API and SSE Contracts: Database & Authentication

**Feature**: `001-database-and-auth`  
**Date**: 2026-05-27  
**Spec**: `specs/database-and-auth/spec.md`  
**Plan**: `specs/database-and-auth/plan.md`  
**Research**: `specs/database-and-auth/research.md`

## Purpose

This document defines the Phase 1 contract artifact for the Database & Authentication feature. It describes the REST API and Server-Sent Events (SSE) interface that the Express TypeScript backend exposes to the decoupled React TypeScript SPA.

The contract follows the constitution constraints:

- Authentication uses JWT Bearer access tokens for the initial release.
- Controllers handle HTTP mechanics only; business rules live in services.
- Protected endpoints reject unauthenticated requests.
- Input validation happens before persistence or business operations.
- arXiv integration remains isolated behind services, runs automatically once per day when enabled, prevents overlapping fetch cycles, and is throttled to 1 request per 3 seconds.
- Summary generation is cache-first.
- Local smart summaries use Ollama by default, with an extractive fallback provider available for offline development.
- SSE handlers must clean up resources on `req.on('close')`.

## Global Conventions

### Base URL

```text
/api
```

### Authentication

Protected endpoints require:

```http
Authorization: Bearer <jwt-access-token>
```

The token payload should include the authenticated user identifier and enough standard claims to validate expiration. API responses must never expose `password` or `passwordHash`.

Access tokens expire after 2 hours (`expiresIn: 7200`). The React SPA stores the token locally for Bearer requests; when an authenticated API request receives `401 UNAUTHORIZED` for a missing, invalid, or expired token, the frontend clears the stored token and redirects the user to `/login`.

### Content Type

REST request and response bodies use JSON unless otherwise noted:

```http
Content-Type: application/json
Accept: application/json
```

SSE uses:

```http
Accept: text/event-stream
```

### Standard Error Response

All non-SSE endpoints return client-safe errors with this shape:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [
      {
        "field": "email",
        "message": "Email must be valid."
      }
    ]
  }
}
```

Common error codes:

| HTTP Status | Code | Meaning |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | Request body, params, or query failed validation |
| `401` | `UNAUTHORIZED` | Missing, invalid, or expired authentication token |
| `403` | `FORBIDDEN` | Authenticated user cannot perform the operation |
| `404` | `NOT_FOUND` | Requested resource does not exist |
| `409` | `CONFLICT` | Unique or idempotency conflict that cannot be silently resolved |
| `429` | `RATE_LIMITED` | Application-level rate limit was reached |
| `500` | `INTERNAL_ERROR` | Unexpected server failure |
| `502` | `UPSTREAM_ERROR` | arXiv or summarization provider failed |

### Shared DTOs

#### UserProfile

```json
{
  "id": "usr_123",
  "username": "alice",
  "email": "alice@example.com",
  "role": "USER",
  "createdAt": "2026-05-27T00:00:00.000Z",
  "updatedAt": "2026-05-27T00:00:00.000Z"
}
```

#### Topic

```json
{
  "id": "topic_123",
  "name": "AI Agents",
  "normalizedName": "ai agents",
  "query": "AI agents",
  "visibility": "USER_PRIVATE",
  "createdByUserId": "usr_123",
  "categories": [
    {
      "code": "cs.AI",
      "label": "Artificial Intelligence",
      "group": "Computer Science"
    },
    {
      "code": "cs.LG",
      "label": "Machine Learning",
      "group": "Computer Science"
    }
  ],
  "isSubscribed": true,
  "createdAt": "2026-05-27T00:00:00.000Z",
  "updatedAt": "2026-05-27T00:00:00.000Z"
}
```

#### ArxivCategory

```json
{
  "code": "cs.AI",
  "label": "Artificial Intelligence",
  "group": "Computer Science"
}
```

#### Paper

```json
{
  "id": "2401.12345",
  "title": "Example Paper Title",
  "abstract": "Original arXiv abstract text...",
  "authors": ["Alice Nguyen", "Bob Tran"],
  "categories": ["cs.AI", "cs.LG"],
  "publishDate": "2026-05-01T00:00:00.000Z",
  "sourceLink": "https://arxiv.org/abs/2401.12345",
  "pdfLink": "https://arxiv.org/pdf/2401.12345",
  "summary": "Short generated summary when available.",
  "isFavorited": false,
  "topics": [
    {
      "id": "topic_123",
      "name": "Machine Learning"
    }
  ],
  "createdAt": "2026-05-27T00:00:00.000Z",
  "updatedAt": "2026-05-27T00:00:00.000Z"
}
```

#### Pagination

Paginated list responses use:

```json
{
  "items": [],
  "page": 1,
  "pageSize": 20,
  "totalItems": 0,
  "totalPages": 0
}
```

Default `pageSize` is `20`; implementation may cap maximum page size to protect the backend.

---

## Authentication Contracts

### Register User

```http
POST /api/auth/register
```

**Auth**: Not required

**Request Body**:

```json
{
  "username": "alice",
  "email": "alice@example.com",
  "password": "StrongPass1!"
}
```

**Validation**:

- `username`: required, trimmed, unique.
- `email`: required, valid email, unique.
- `password`: minimum 8 characters and includes at least 1 uppercase letter, 1 lowercase letter, 1 digit, and 1 special character.

**Success `201 Created`**:

```json
{
  "accessToken": "jwt-access-token",
  "tokenType": "Bearer",
  "expiresIn": 7200,
  "user": {
    "id": "usr_123",
    "username": "alice",
    "email": "alice@example.com",
    "role": "USER",
    "createdAt": "2026-05-27T00:00:00.000Z",
    "updatedAt": "2026-05-27T00:00:00.000Z"
  }
}
```

**Errors**:

- `400 VALIDATION_ERROR` for invalid input or weak password.
- `409 CONFLICT` for duplicate username or email.

### Login User

```http
POST /api/auth/login
```

**Auth**: Not required

**Request Body**:

```json
{
  "email": "alice@example.com",
  "password": "StrongPass1!"
}
```

Login uses the registered email address and password.

**Success `200 OK`**:

```json
{
  "accessToken": "jwt-access-token",
  "tokenType": "Bearer",
  "expiresIn": 7200,
  "user": {
    "id": "usr_123",
    "username": "alice",
    "email": "alice@example.com",
    "role": "USER",
    "createdAt": "2026-05-27T00:00:00.000Z",
    "updatedAt": "2026-05-27T00:00:00.000Z"
  }
}
```

**Errors**:

- `400 VALIDATION_ERROR` for missing or invalid email/password.
- `401 UNAUTHORIZED` for invalid credentials. The response must not reveal whether the email exists.

### Get Current User

```http
GET /api/auth/me
```

**Auth**: Required

**Success `200 OK`**:

```json
{
  "user": {
    "id": "usr_123",
    "username": "alice",
    "email": "alice@example.com",
    "role": "USER",
    "createdAt": "2026-05-27T00:00:00.000Z",
    "updatedAt": "2026-05-27T00:00:00.000Z"
  }
}
```

**Errors**:

- `401 UNAUTHORIZED` for missing, invalid, or expired token.

---

## Topic and arXiv Category Contracts

All topic endpoints require authentication. Category listing also requires authentication so the frontend can show selectable arXiv category filters only inside protected workflows.

### List Allowed arXiv Categories

```http
GET /api/arxiv-categories
```

Returns the seeded/configured arXiv category taxonomy that users may select as filters for tracking topics. This endpoint does not fetch papers and does not dynamically download the taxonomy before every request.

**Success `200 OK`**:

```json
{
  "categories": [
    {
      "code": "cs.AI",
      "label": "Artificial Intelligence",
      "group": "Computer Science"
    },
    {
      "code": "cs.LG",
      "label": "Machine Learning",
      "group": "Computer Science"
    }
  ]
}
```

### List Topics

```http
GET /api/topics?subscribedOnly=false&visibility=USER_PRIVATE
```

**Query Parameters**:

| Name | Type | Required | Notes |
| --- | --- | --- | --- |
| `subscribedOnly` | boolean | No | When `true`, return only topics subscribed by the current user |
| `visibility` | enum | No | Optional filter: `CURATED` or `USER_PRIVATE` |

**Success `200 OK`**:

```json
{
  "topics": [
    {
      "id": "topic_123",
      "name": "AI Agents",
      "normalizedName": "ai agents",
      "query": "AI agents",
      "visibility": "USER_PRIVATE",
      "createdByUserId": "usr_123",
      "categories": [
        {
          "code": "cs.AI",
          "label": "Artificial Intelligence",
          "group": "Computer Science"
        }
      ],
      "isSubscribed": true,
      "createdAt": "2026-05-27T00:00:00.000Z",
      "updatedAt": "2026-05-27T00:00:00.000Z"
    }
  ]
}
```

### Create Private Tracking Topic

```http
POST /api/topics
```

**Auth**: Required

Creates a user-private tracking topic for the current user. Private topics are normally subscribed automatically on creation because the user is creating them to track papers.

**Request Body**:

```json
{
  "name": "AI Agents",
  "query": "AI agents",
  "categoryCodes": ["cs.AI", "cs.LG"]
}
```

**Validation**:

- `name`: required, trimmed, non-empty.
- `query`: optional if the implementation derives it from `name`; otherwise trimmed and non-empty.
- `categoryCodes`: required, non-empty list of allowed arXiv category codes unless broad query-only topics are explicitly enabled.
- `normalizedName`: derived by the service and unique for the current user's private topics.

**Success `201 Created`**:

```json
{
  "topic": {
    "id": "topic_123",
    "name": "AI Agents",
    "normalizedName": "ai agents",
    "query": "AI agents",
    "visibility": "USER_PRIVATE",
    "createdByUserId": "usr_123",
    "categories": [
      {
        "code": "cs.AI",
        "label": "Artificial Intelligence",
        "group": "Computer Science"
      },
      {
        "code": "cs.LG",
        "label": "Machine Learning",
        "group": "Computer Science"
      }
    ],
    "isSubscribed": true,
    "createdAt": "2026-05-27T00:00:00.000Z",
    "updatedAt": "2026-05-27T00:00:00.000Z"
  }
}
```

**Errors**:

- `400 VALIDATION_ERROR` for invalid name, query, missing categories, or unknown category codes.
- `409 CONFLICT` if the current user already has a private topic with the same normalized name.

### Create Curated Topic

```http
POST /api/topics/curated
```

**Auth**: Required admin role

Creates a shared curated topic that normal users may subscribe to but cannot edit or delete.

**Request Body**:

```json
{
  "name": "Machine Learning",
  "query": "machine learning",
  "categoryCodes": ["cs.LG", "stat.ML"]
}
```

**Success `201 Created`**:

```json
{
  "topic": {
    "id": "topic_curated_ml",
    "name": "Machine Learning",
    "normalizedName": "machine learning",
    "query": "machine learning",
    "visibility": "CURATED",
    "createdByUserId": null,
    "categories": [
      {
        "code": "cs.LG",
        "label": "Machine Learning",
        "group": "Computer Science"
      },
      {
        "code": "stat.ML",
        "label": "Machine Learning",
        "group": "Statistics"
      }
    ],
    "isSubscribed": false,
    "createdAt": "2026-05-27T00:00:00.000Z",
    "updatedAt": "2026-05-27T00:00:00.000Z"
  }
}
```

**Errors**:

- `400 VALIDATION_ERROR` for invalid name, query, missing categories, or unknown category codes.
- `403 FORBIDDEN` if the authenticated user is not an admin.
- `409 CONFLICT` if another curated topic already uses the normalized name.

### Update Topic

```http
PATCH /api/topics/:topicId
```

**Request Body**:

```json
{
  "name": "AI Agents",
  "query": "AI agents",
  "categoryCodes": ["cs.AI", "cs.LG"]
}
```

Normal users may update only topics with `visibility: USER_PRIVATE` and `createdByUserId` equal to their user id. Admins may update curated topics.

**Success `200 OK`**:

```json
{
  "topic": {
    "id": "topic_123",
    "name": "AI Agents",
    "normalizedName": "ai agents",
    "query": "AI agents",
    "visibility": "USER_PRIVATE",
    "createdByUserId": "usr_123",
    "categories": [
      {
        "code": "cs.AI",
        "label": "Artificial Intelligence",
        "group": "Computer Science"
      }
    ],
    "isSubscribed": true,
    "createdAt": "2026-05-27T00:00:00.000Z",
    "updatedAt": "2026-05-27T01:00:00.000Z"
  }
}
```

**Errors**:

- `400 VALIDATION_ERROR` for invalid name.
- `403 FORBIDDEN` if a normal user attempts to update a curated topic or another user's private topic.
- `404 NOT_FOUND` if the topic does not exist.
- `409 CONFLICT` if another topic already uses the normalized name.

### Delete Topic

```http
DELETE /api/topics/:topicId
```

**Success `204 No Content`**

Normal users may delete only their own private topics. Admins may delete curated topics. Deleting a topic removes `UserTopic`, `TopicCategory`, and `PaperTopic` rows but must preserve stored `Paper` records.

**Errors**:

- `403 FORBIDDEN` if a normal user attempts to delete a curated topic or another user's private topic.
- `404 NOT_FOUND` if the topic does not exist.

### Subscribe to Topic

```http
POST /api/topics/:topicId/subscribe
```

**Success `200 OK`**:

```json
{
  "topicId": "topic_123",
  "subscribed": true
}
```

Subscribing repeatedly is idempotent and must not create duplicate `UserTopic` records.

Users may subscribe to curated topics and to their own private topics. Private topics are normally subscribed automatically when created, but this endpoint can be used to resume tracking after unsubscribing.

**Errors**:

- `403 FORBIDDEN` if a user attempts to subscribe to another user's private topic.
- `404 NOT_FOUND` if the topic does not exist.

### Unsubscribe from Topic

```http
DELETE /api/topics/:topicId/subscribe
```

**Success `200 OK`**:

```json
{
  "topicId": "topic_123",
  "subscribed": false
}
```

Unsubscribing when not subscribed is safe and idempotent.

Unsubscribing changes active tracking state but does not delete the topic itself.

**Errors**:

- `403 FORBIDDEN` if a user attempts to unsubscribe from another user's private topic.
- `404 NOT_FOUND` if the topic does not exist.

---

## Paper Contracts

All paper endpoints require authentication. Normal user paper list and detail access is scoped to the authenticated user's active tracked topics unless a narrower or explicitly documented access rule is stated. A paper is in a user's tracked-topic scope when it has at least one `PaperTopic` association whose `Topic` has a matching `UserTopic` subscription for the current user. Summary generation is an explicitly documented exception: any authenticated user may generate or read the cached summary for any existing stored paper by ID.

### List Papers

```http
GET /api/papers?page=1&pageSize=20&keyword=agent&topicId=topic_123&category=cs.AI&author=Alice&publishedFrom=2026-01-01&publishedTo=2026-05-27
```

**Query Parameters**:

| Name | Type | Required | Notes |
| --- | --- | --- | --- |
| `page` | integer | No | Defaults to `1` |
| `pageSize` | integer | No | Defaults to `20` |
| `keyword` | string | No | Search title/abstract where supported |
| `topicId` | string | No | Filter by associated topic within the authenticated user's tracked-topic scope |
| `category` | string | No | Filter by arXiv category |
| `author` | string | No | Filter by author name |
| `publishedFrom` | date | No | Inclusive arXiv publication-date lower bound |
| `publishedTo` | date | No | Inclusive arXiv publication-date upper bound |

**Behavior**:

- The default list returns only papers associated with topics the authenticated user currently tracks through `UserTopic`.
- Search and filter parameters are applied after the tracked-topic scope is enforced; they must not expand results to untracked topics.
- `publishDate` is sourced from arXiv Atom `<published>`. The application database `updatedAt` timestamp and arXiv Atom `<updated>` are separate concepts; arXiv `<updated>` is not currently stored as a separate paper field.
- The frontend **New** feed tab is implemented client-side by calling this list endpoint with `publishedFrom` and `publishedTo` set to today/yesterday while preserving the user's other search filters.
- If `topicId` is provided but the authenticated user does not track that topic, return `200 OK` with an empty `items` array instead of revealing whether the topic exists.
- If the authenticated user tracks no topics, return `200 OK` with an empty paginated result.

**Success `200 OK`**:

```json
{
  "items": [
    {
      "id": "2401.12345",
      "title": "Example Paper Title",
      "authors": ["Alice Nguyen", "Bob Tran"],
      "categories": ["cs.AI", "cs.LG"],
      "publishDate": "2026-05-01T00:00:00.000Z",
      "sourceLink": "https://arxiv.org/abs/2401.12345",
      "pdfLink": "https://arxiv.org/pdf/2401.12345",
      "summary": "Short generated summary when available.",
      "isFavorited": false,
      "topics": [
        {
          "id": "topic_123",
          "name": "Machine Learning"
        }
      ]
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalItems": 1,
  "totalPages": 1
}
```

No matches, no tracked topics, or filters outside the user's tracked-topic scope return an empty `items` array with `200 OK`.

### Trigger Manual Paper Fetch

```http
POST /api/papers/fetch?maxResults=1
```

**Auth**: Required admin role

Triggers an admin-only fetch cycle for local smoke testing. The automatic scheduler remains controlled by `ARXIV_FETCH_ENABLED`; this endpoint is a manual operational path and must still use the same arXiv service throttling, category-aware query construction, and duplicate-safe paper ingestion rules as scheduled fetches.

**Query Parameters**:

| Name | Type | Required | Notes |
| --- | --- | --- | --- |
| `maxResults` | integer | No | Optional positive integer forwarded to each arXiv topic query; useful for local smoke tests such as `maxResults=1` |

**Success `202 Accepted`**:

```json
{
  "results": [
    {
      "topicId": "topic_123",
      "status": "completed",
      "fetchedCount": 10,
      "createdCount": 3,
      "deduplicatedCount": 7
    },
    {
      "topicId": "topic_456",
      "status": "failed",
      "code": "UPSTREAM_ERROR",
      "message": "Unable to fetch papers from arXiv."
    }
  ]
}
```

**Behavior**:

- Only topics with at least one active `UserTopic` subscriber are fetched.
- Each topic query combines the topic search text with selected category filters, such as `"AI agents" AND (cat:cs.AI OR cat:cs.LG)`.
- Per-topic failures are returned in the `results` array with `status: "failed"`; successful topics emit `fetch.completed`, and failed topics emit `fetch.failed`.

**Errors**:

- `400 VALIDATION_ERROR` if `maxResults` is not a single positive integer.
- `403 FORBIDDEN` if the authenticated user is not an admin.

### Get Paper Detail

```http
GET /api/papers/:paperId
```

**Success `200 OK`**:

```json
{
  "paper": {
    "id": "2401.12345",
    "title": "Example Paper Title",
    "abstract": "Original arXiv abstract text...",
    "authors": ["Alice Nguyen", "Bob Tran"],
    "categories": ["cs.AI", "cs.LG"],
    "publishDate": "2026-05-01T00:00:00.000Z",
    "sourceLink": "https://arxiv.org/abs/2401.12345",
    "pdfLink": "https://arxiv.org/pdf/2401.12345",
    "summary": "Short generated summary when available.",
    "isFavorited": false,
    "topics": [
      {
        "id": "topic_123",
        "name": "Machine Learning"
      }
    ],
    "createdAt": "2026-05-27T00:00:00.000Z",
    "updatedAt": "2026-05-27T00:00:00.000Z"
  }
}
```

**Behavior**:

- Normal users may retrieve paper details only when the paper is accessible through their tracked-topic scope or another explicitly documented access rule such as a future saved/favorited-paper detail policy.
- The `topics` array should include topic references relevant to the accessible paper context and must not expose another user's private topic details.

**Errors**:

- `404 NOT_FOUND` if the paper does not exist or is outside the authenticated user's accessible paper scope.

### Generate or Read Summary

```http
POST /api/papers/:paperId/summary
```

**Success `200 OK`**:

```json
{
  "paperId": "2401.12345",
  "summary": "Short generated summary.",
  "cached": true
}
```

**Behavior**:

- Any authenticated user may generate or read the cached summary for any existing stored paper by ID. Unlike paper list and detail retrieval, this endpoint is not scoped to the user's currently tracked topics.
- If `Paper.summary` exists and is valid, return it with `cached: true`.
- If missing, call the summarization service, store the result, return it with `cached: false`, and emit `paper.summarized`.
- Controllers must not call external model clients directly.

**Errors**:

- `404 NOT_FOUND` if the paper does not exist.
- `502 UPSTREAM_ERROR` if the summarization provider fails and no cached summary exists.

---

## Favorite Contracts

All favorite endpoints require authentication.

### Favorite Paper

```http
POST /api/papers/:paperId/favorite
```

**Success `200 OK`**:

```json
{
  "paperId": "2401.12345",
  "favorited": true
}
```

Favoriting repeatedly is idempotent and must not create duplicate `Favorite` records.

**Errors**:

- `404 NOT_FOUND` if the paper does not exist.

### Unfavorite Paper

```http
DELETE /api/papers/:paperId/favorite
```

**Success `200 OK`**:

```json
{
  "paperId": "2401.12345",
  "favorited": false
}
```

Unfavoriting a non-favorited paper is safe and idempotent.

**Errors**:

- `404 NOT_FOUND` if the paper does not exist.

### List Current User Favorites

```http
GET /api/favorites?page=1&pageSize=20
```

**Success `200 OK`**:

```json
{
  "items": [
    {
      "paperId": "2401.12345",
      "createdAt": "2026-05-27T00:00:00.000Z",
      "paper": {
        "id": "2401.12345",
        "title": "Example Paper Title",
        "authors": ["Alice Nguyen", "Bob Tran"],
        "publishDate": "2026-05-01T00:00:00.000Z",
        "sourceLink": "https://arxiv.org/abs/2401.12345",
        "summary": "Short generated summary when available."
      }
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalItems": 1,
  "totalPages": 1
}
```

---

## Insight Contracts

All insight endpoints require authentication. Insight results are derived from stored papers that are visible through the authenticated user's tracked-topic scope and do not create persistent database rows.

### Related Papers

```http
GET /api/insights/papers/:paperId/related?limit=5
```

**Query Parameters**:

| Name | Type | Required | Notes |
| --- | --- | --- | --- |
| `limit` | integer | No | Defaults to service behavior; maximum `20` |

**Success `200 OK`**:

```json
{
  "related": [
    {
      "paperId": "2401.67890",
      "title": "Related Paper Title",
      "score": 12.5,
      "reasons": ["shared_topic", "shared_category", "shared_title_terms"]
    }
  ]
}
```

**Scoring**:

- Shared topic: `+4` per shared topic.
- Shared arXiv category: `+3` per shared category.
- Shared author: `+5` per shared author.
- Shared title token: `+1` per overlapping non-stopword title token.
- Shared abstract token: `+0.5` per overlapping non-stopword abstract token.

Only candidates with a score greater than `0` are returned, sorted by score descending and then title ascending.

### Topic Trends

```http
GET /api/insights/topics/trends?since=2026-05-01T00:00:00.000Z
```

**Query Parameters**:

| Name | Type | Required | Notes |
| --- | --- | --- | --- |
| `since` | date | No | Count only papers with `publishDate >= since` |

**Success `200 OK`**:

```json
{
  "trends": [
    {
      "topicId": "topic_123",
      "topicName": "Machine Learning",
      "paperCount": 7
    }
  ]
}
```

Results are sorted by `paperCount` descending and then topic name ascending.

### Must-Read Papers

```http
GET /api/insights/papers/must-read?limit=5
```

**Query Parameters**:

| Name | Type | Required | Notes |
| --- | --- | --- | --- |
| `limit` | integer | No | Defaults to service behavior; maximum `50` |

**Success `200 OK`**:

```json
{
  "items": [
    {
      "paperId": "2401.12345",
      "title": "Example Paper Title",
      "score": 28.25
    }
  ]
}
```

**Scoring**:

```text
score = recencyScore + favoriteScore + summaryScore + topicScore
```

- `recencyScore = max(0, 30 - ageDays)` where `ageDays` is based on arXiv `publishDate`.
- `favoriteScore = favoriteCount * 5`.
- `summaryScore = 3` when a cached summary exists, otherwise `0`.
- `topicScore = number of associated tracked topics`.

Scores are rounded to 2 decimals, sorted descending, and then title ascending.

### Duplicate Candidates

```http
GET /api/insights/papers/duplicates?threshold=0.6
```

**Query Parameters**:

| Name | Type | Required | Notes |
| --- | --- | --- | --- |
| `threshold` | number | No | Similarity threshold from `0` to `1`; defaults to service behavior |

**Success `200 OK`**:

```json
{
  "candidates": [
    {
      "leftPaperId": "2401.12345",
      "rightPaperId": "2401.67890",
      "score": 0.72,
      "reasons": ["similar_title", "shared_category"]
    }
  ]
}
```

**Scoring**:

```text
score = titleSimilarity * 0.6 + abstractSimilarity * 0.25 + categorySimilarity * 0.15
```

Each component uses Jaccard similarity over title tokens, abstract tokens, or arXiv category sets. Candidates at or above the threshold are returned sorted by score descending.

---

## SSE Contract

### Open Event Stream

```http
GET /api/sse
```

**Auth**: Required

**Request Headers**:

```http
Authorization: Bearer <jwt-access-token>
Accept: text/event-stream
```

**Success `200 OK` Headers**:

```http
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive
```

The server may send an initial connection event:

```text
event: connected
data: {"userId":"usr_123","connectedAt":"2026-05-27T00:00:00.000Z"}

```

The Express handler must listen for disconnects:

```ts
req.on('close', () => {
  // remove listeners, clear timers, release connection resources
});
```

### Event Envelope

Each typed event uses this payload shape:

```json
{
  "eventId": "evt_123",
  "sentAt": "2026-05-27T00:00:00.000Z",
  "data": {}
}
```

### `paper.created`

Emitted after a paper is newly stored from arXiv.

```text
event: paper.created
data: {"eventId":"evt_123","sentAt":"2026-05-27T00:00:00.000Z","data":{"paperId":"2401.12345","title":"Example Paper Title","topicIds":["topic_123"]}}

```

### `paper.summarized`

Emitted after a missing summary is generated and persisted.

```text
event: paper.summarized
data: {"eventId":"evt_124","sentAt":"2026-05-27T00:00:00.000Z","data":{"paperId":"2401.12345","summaryAvailable":true}}

```

### `fetch.completed`

Emitted after a fetch cycle completes successfully.

```text
event: fetch.completed
data: {"eventId":"evt_125","sentAt":"2026-05-27T00:00:00.000Z","data":{"topicId":"topic_123","fetchedCount":10,"createdCount":3,"deduplicatedCount":7}}

```

### `fetch.failed`

Emitted after a fetch cycle fails due to arXiv unavailability, invalid upstream data, or another recoverable fetch error.

```text
event: fetch.failed
data: {"eventId":"evt_126","sentAt":"2026-05-27T00:00:00.000Z","data":{"topicId":"topic_123","code":"UPSTREAM_ERROR","message":"Unable to fetch papers from arXiv."}}

```

---

## Internal Service Boundary Contracts

These are not public HTTP endpoints, but they define expectations needed for test-first implementation.

### arXiv Fetch Service

```ts
type ArxivSearchInput = {
  query: string;
  topicId?: string;
  maxResults?: number;
};

type ArxivPaperMetadata = {
  id: string; // canonical arXiv ID
  title: string;
  abstract: string;
  authors: string[];
  categories: string[];
  publishDate: string;
  sourceLink: string;
  pdfLink?: string;
};
```

Rules:

- All outbound arXiv requests pass through this service.
- Requests are serialized and spaced by at least `ARXIV_RATE_LIMIT_MS`, default `3000`.
- Returned IDs are canonicalized before persistence.

### Daily arXiv Fetch Scheduler

```ts
type FetchSchedulerOptions = {
  intervalMs?: number; // defaults to 86400000, once per day
  maxResults?: number;
  enabled?: boolean;
  runImmediately?: boolean;
};
```

Rules:

- Automatic fetching runs once per day when `ARXIV_FETCH_ENABLED="true"`.
- The default scheduler interval is `86400000` milliseconds.
- A scheduler cycle MUST NOT start if a previous scheduler cycle is still running.
- The scheduler must stop during backend graceful shutdown.
- `POST /api/papers/fetch?maxResults=...` remains available only to admins for manual local smoke testing.

### Summarization Service

```ts
type SummarizeInput = {
  paperId: string;
  abstract: string;
};

type SummarizeResult = {
  summary: string;
};
```

Rules:

- `paper.service.ts` checks `Paper.summary` before invoking the provider.
- Provider selection is controlled by `SUMMARIZATION_PROVIDER`, which supports `ollama` and `extractive`; `ollama` is the default.
- The Ollama provider calls `POST {OLLAMA_BASE_URL}/api/generate` with `stream: false`, the configured `OLLAMA_MODEL`, and a prompt requiring two concise sentences without invented details.
- The default Ollama configuration is `OLLAMA_BASE_URL="http://localhost:11434"`, `OLLAMA_MODEL="qwen2.5:1.5b"`, and `OLLAMA_TIMEOUT_MS="30000"`.
- Ollama generation uses low-temperature, short-output settings (`temperature: 0.2`, `num_predict: 180`) to keep summaries concise.
- Empty abstracts, empty Ollama responses, non-OK Ollama responses, connection failures, and timeouts are converted to client-safe API errors.
- The extractive provider is deterministic and returns the first sentence, or a short trimmed slice when no sentence boundary exists.
- The provider interface must be mockable in Vitest.
- The backend performs a best-effort summarization warm-up on startup; warm-up failure is logged but does not stop the API server.

## Contract Test Checklist

- Register rejects weak passwords and duplicate username/email.
- Login returns JWT and safe user profile for valid credentials.
- Protected endpoints return `401 UNAUTHORIZED` without a valid Bearer token.
- Topic create/update normalizes names and prevents accidental duplicates.
- Topic subscribe/unsubscribe operations are idempotent.
- Paper list supports pagination and empty results.
- Paper storage uses canonical arXiv ID and conflict-safe upsert behavior.
- Summary endpoint returns cached summaries without invoking the provider again.
- Favorite/unfavorite operations are idempotent per user and paper.
- SSE emits typed `paper.created`, `paper.summarized`, `fetch.completed`, and `fetch.failed` events.
- SSE disconnect handling performs `req.on('close')` cleanup.