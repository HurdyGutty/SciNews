# Technical Blueprint: Database & Authentication (plan.md)

This document details the database schema blueprint and the structured directory paths for the Express MVC+Service backend.

---

## 1. Database Schema Blueprint (Prisma ORM)

Below is the complete, production-grade Prisma schema modeling users, topics, papers, subscriptions, and favorites, with fully defined types, cascade actions, indexes, and natural keys.

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

/// Core User entity representing registered accounts
model User {
  id           String      @id @default(uuid())
  username     String      @unique
  email        String      @unique
  passwordHash String
  role         String      @default("USER")
  createdAt    DateTime    @default(now())
  updatedAt    DateTime    @updatedAt
  
  // Relations
  topics       UserTopic[]
  favorites    Favorite[]

  @@map("users")
}

/// Global topics tracked by users
model Topic {
  id        String      @id @default(uuid())
  name      String      @unique
  createdAt DateTime    @default(now())
  updatedAt DateTime    @updatedAt

  // Relations
  users     UserTopic[]

  @@map("topics")
}

/// Paper entity storing metadata and generated summary.
/// Uses the unique arXiv ID as a natural, deterministic primary key to prevent duplicate entries.
model Paper {
  id          String     @id // e.g. "arXiv:2304.12345"
  title       String
  abstract    String     @db.Text
  authors     String     // Stored as formatted comma-separated list or JSON
  publishDate DateTime
  sourceLink  String
  summary     String?    @db.Text // Nullable until asynchronously summarized
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt

  // Relations
  favoritedBy Favorite[]

  @@map("papers")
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

  @@id([userId, paperId])
  @@map("favorites")
}
```

---

## 2. Express Backend Architecture: Directory Layout

To fulfill the strict **Separation of Concerns** (Express HTTP layer decoupled from Prisma and business domain logic), the backend code is structured under a strict Layered MVC + Service hierarchy:

```
src/
├── controllers/          # HTTP web mechanics (parses req, returns res, sets status codes)
│   ├── auth.controller.ts
│   ├── topic.controller.ts
│   └── paper.controller.ts
│
├── services/             # Pure business domain logic (TDD-testable, mockable, framework-free)
│   ├── auth.service.ts
│   ├── topic.service.ts
│   ├── paper.service.ts
│   └── sse.service.ts
│
├── models/               # Prisma schema, database clients, and custom type definitions
│   └── prisma.ts
│
├── routes/               # Routing mappings connecting endpoints to Controllers
│   ├── auth.routes.ts
│   ├── topic.routes.ts
│   └── paper.routes.ts
│   └── index.ts
│
├── middleware/           # HTTP pre-processors (authentication, error handling, rate-limiters)
│   ├── auth.middleware.ts
│   └── error.middleware.ts
│
└── server.ts             # Server boots, configuration, database connection initialization
```

### Architectural Roles & Interactions:
1.  **Routes** map paths (e.g., `/api/auth/register`) to dedicated **Controllers**.
2.  **Controllers** handle Express-specific elements (extracting headers, request validation results, cookies, query parameters). They delegate actual application tasks directly to the **Services**.
3.  **Services** contain pure, environment-independent business rules (e.g., comparing hash values, communicating with third-party APIs, enforcing rate limits, creating paper models). They make raw queries via **Prisma** but do not leak Express request/response cycles, rendering them completely testable in **Vitest** without launching an active HTTP server.
