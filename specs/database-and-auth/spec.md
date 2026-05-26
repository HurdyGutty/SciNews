# Specification: Database & Authentication (spec.md)

This specification details the functional acceptance criteria for user authentication, topic management, paper storage, smart summarization, real-time data syncing, exploration, and favoriting capabilities for the PaperTracker & Summarizer system, modeled after the `spec-kit` guidelines.

---

## 1. Authentication & User Management (Đăng ký, đăng nhập)

### 1.1 Registration (Đăng ký)
*   **User Action**: A user can register by providing a unique username, valid email, and strong password (at least 8 characters with 1 uppercase letter, 1 lowercase letter, 1 digit and 1 special character).
*   **System Action**:
    *   Validate that username and email are not already registered.
    *   Hash the password securely before saving (e.g., using bcrypt).
    *   Store the user with a default role.
*   **Acceptance Criteria**:
    *   Successful registration creates a database record and returns a success response.
    *   Password must have at least 8 characters with 1 uppercase letter, 1 lowercase letter, 1 digit and 1 special character, handle via Zod. If not it is an invalid input format.
    *   Duplicate username or email registration returns a client-friendly error (e.g., `409 Conflict`).
    *   Invalid input formats (e.g., bad email syntax) fail with clear validation errors (`400 Bad Request`).

### 1.2 Login (Đăng nhập)
*   **User Action**: A user can log in with their registered credentials (email/username and password).
*   **System Action**:
    *   Retrieve the user record from the database.
    *   Verify the password hash.
    *   Issue a secure JWT token or session.
*   **Acceptance Criteria**:
    *   Valid credentials return a session/token.
    *   Invalid credentials return a consistent error (`401 Unauthorized`) without revealing whether the email or password was wrong.

---

## 2. Topic Management (Thêm, sửa, xóa chủ đề theo dõi)

### 2.1 User Topic CRUD
*   **User Action**: Users can manage topics of interest to follow (e.g. AI, Machine Learning, Stock Prediction, AI Agents).
*   **System Action**:
    *   CRUD operations on topics in the global topics collection.
    *   Link/unlink users to tracked topics via the `UserTopic` join relationship.
*   **Acceptance Criteria**:
    *   Users can subscribe (track) or unsubscribe (untrack) from topics.
    *   Deleting a topic untracks it from all users but retains already fetched papers.

---

## 3. Paper Retrieval & Metadata Storage

### 3.1 Fetching arXiv Papers
*   **System Action**: Automatically query arXiv for new research papers based on user-tracked topics, filtering by keywords (từ khóa), topics (chủ đề), or authors (tác giả).
*   **Rate-Limiting**: All external fetching routines targeting the arXiv API must be strictly serialized and throttled to respect their maximum rate limit of 1 request per 3 seconds. Overlapping concurrent fetches are strictly forbidden.
*   **Acceptance Criteria**:
    *   The system successfully retrieves and parses the XML feed from arXiv.
    *   The database utilizes the unique arXiv ID as a natural primary key or unique index.
    *   **Overlap Guard**: When overlapping topic/keyword searches return the same paper, the database uses an `upsert` or `INSERT ... ON CONFLICT DO NOTHING` strategy to prevent duplicate rows and unique-constraint database failures.

---

## 4. Smart Summarization & Caching (Tóm tắt từ abstract)

### 4.1 AI-Powered Summarization
*   **System Action**: Take a newly fetched paper abstract and generate a short, high-fidelity summary of its main points using an external AI model / LLM API.
*   **Caching First Strategy**: To prevent unnecessary LLM API costs and execution delays, the backend must check if a valid summary already exists for a specific paper entry before triggering a new external model summary call.
*   **Acceptance Criteria**:
    *   If a summary already exists, return the cached summary immediately without hitting the LLM API.
    *   If a summary is missing, invoke the summarization service, save the output in the `Paper` database record, and serve it.

---

## 5. Content Exploration & Search

### 5.1 Feed, Detail View, and Search Filter
*   **User Action**: Browse the paper feed, view full details (title, abstract, authors, date published, source link, and smart summary), and filter papers.
*   **Acceptance Criteria**:
    *   Users can filter papers by category, tracked topic, or custom search queries.
    *   Opening a detailed view displays original metadata alongside the generated smart summary.

---

## 6. Real-Time Data Syncing (Server-Sent Events)

### 6.1 Server-Sent Events (SSE) Delivery
*   **System Action**: Maintain open HTTP SSE connections to the decoupled frontend client. Instantly stream new events to the UI when papers are automatically fetched, compiled, or summarized.
*   **Connection Lifecycle Cleanup**: To avoid severe memory leaks, Express SSE request handlers must explicitly listen to client disconnect events (`req.on('close')`) to clear active timers, close connection handles, and clean up listeners.
*   **Acceptance Criteria**:
    *   Clients subscribe to `/api/sse` and dynamically see paper feeds update without manually refreshing the browser.
    *   Disconnecting a tab terminates backend resources and listeners gracefully with zero resource leakage.

---

## 7. Favorite Papers (Lưu paper yêu thích)

### 7.1 Star/Favorite Action
*   **User Action**: Users can bookmark/star specific papers.
*   **System Action**: Write a record in the `Favorite` table linking `User` and `Paper`.
*   **Acceptance Criteria**:
    *   Users can toggle favorites (star/unstar).
    *   Deleting a user or paper cleans up associated favorite records cascadingly.

---

## 8. Advanced Capabilities (+2 Points Specifications)

### 8.1 Recommendations & Analytics
*   **Related Paper Recommendations**: Recommend similar research articles based on shared authors or overlapping tracked topics.
*   **Similarity Detection**: Flag highly similar or duplicated papers to keep the feed clean.
*   **Topic Trends & Must-Read Scoring**: Generate statistical analytics on trending topics over time and calculate rating/readability scores for papers.
