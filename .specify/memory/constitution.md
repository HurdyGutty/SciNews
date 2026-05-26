# PaperTracker & Summarizer Constitution

## Core Principles

### I. Core Functional Requirements (Đồ án cuối kỳ CNCNPM)
The absolute primary goal is fulfilling the complete functional requirements specified for the "Hệ thống theo dõi và tóm tắt paper mới theo chủ đề" project:

1.  **Authentication (Đăng ký, đăng nhập)**
    *   Secure registration and login functionality for users to manage personal tracking topics and favorite papers.
2.  **Topic Management (Thêm, sửa, xóa chủ đề theo dõi)**
    *   Full CRUD capabilities allowing users to add, edit, and delete topics of interest (e.g., AI, Machine Learning, Stock Prediction, AI Agents, etc.).
3.  **Automatic Paper Fetching (Tự động lấy paper mới theo chủ đề)**
    *   The system must automatically retrieve new scientific articles from sources like arXiv based on the user's defined tracking topics. The arXiv search integration must support querying by keywords (từ khóa), topics (chủ đề), and author (tác giả).
4.  **Metadata Storage (Lưu thông tin paper)**
    *   Save essential paper metadata to the database, including:
        *   Title (tiêu đề)
        *   Abstract (tóm tắt gốc)
        *   Authors (tác giả)
        *   Publication Date (ngày công bố)
        *   Source Link (đường dẫn nguồn)
5.  **Smart Summarization (Tóm tắt ngắn ý chính của paper từ abstract)**
    *   Automatically generate short, digestible summaries of the main ideas/points of each paper directly using its abstract.
6.  **Content Exploration (Hiển thị danh sách paper mới)**
    *   Provide an elegant feed/list displaying all newly fetched and summarized papers.
7.  **Search & Filtering (Tìm kiếm, lọc paper)**
    *   Enable users to search and filter articles by specific keywords or topics.
8.  **Detailed View (Xem chi tiết paper)**
    *   Provide a dedicated view for each paper to read its full details, abstract, and smart summary.
9.  **Favorite Papers (Lưu paper yêu thích)**
    *   Allow users to save/bookmark specific papers for quick retrieval and future reading.
10. **Advanced Capabilities (Chức năng nâng cao)**
    *   **Recommend Related Papers (Gợi ý paper liên quan)**: Intelligently recommend similar research papers.
    *   **Duplicate/Similarity Detection (Phát hiện paper trùng hoặc gần giống)**: Detect and flag highly similar/duplicate articles.
    *   **Notifications (Gửi thông báo khi có paper mới)**: Alert users when new papers matching their tracked topics are fetched.
    *   **Topic Trends (Thống kê xu hướng theo chủ đề)**: Generate analytics and statistics regarding popular topics over time.
    *   **Must-Read Scoring (Chấm điểm paper đáng đọc)**: Calculate and assign ratings to papers to highlight high-value reads.

### II. Layered Architecture & Separation of Concerns (MVC + Service Layer)
*   **Layered Folder Structure & Decoupled Presentation**: The system must adhere to a strict Layered Architecture. The backend is organized cleanly into `models` (or Prisma schemas/clients), `controllers`, and `services` directories. The presentation layer must be a completely decoupled frontend Single Page Application (SPA) living in a separate client directory (such as `frontend/` or `src/client/`) to prevent any old-school server-side template views from being rendered directly by the Express backend.
*   **Separation of Concerns**:
    *   **Web Server Mechanics Layer (Controllers/Routes)**: Express controllers and routes must strictly handle HTTP parsing, status codes, request routing, and sending responses. They must contain no business domain logic.
    *   **Business Logic Layer (Services)**: Business domain logic must be completely decoupled and encapsulated into dedicated, standalone Service modules. Services should be independent of direct web framework wrappers, making them completely mockable and testable in isolation.
    *   **Data Access Layer (Models/Prisma)**: Database access and schema definitions must remain completely abstracted. Services invoke models/Prisma clients but do not directly expose the database implementation details to the routing or presentation layers.

### III. Frontend Tech Stack
*   **Framework**: React (using TypeScript) for highly reactive and modular component architectures.
*   **Bundler / Build Tool**: Vite for ultra-fast compilation, bundling, and hot module replacement (HMR).
*   **Routing**: React Router for smooth, client-side single-page navigation.
*   **Forms**: React Hook Form for lightweight, high-performance, and type-safe form validation and management.
*   **Styling**: Tailwind CSS for high-fidelity, clean, and responsive design systems.

### IV. Backend Tech Stack
*   **Framework**: Express.js (using TypeScript) for designing robust, fast, and structured RESTful API endpoints.
*   **Database**: PostgreSQL as the robust, relational database for secure storage of users, topics, papers, and recommendations.
*   **ORM / Query Builder**: Prisma ORM for seamless, fully type-safe database queries, auto-generated TypeScript types, and intuitive schema migrations.

### V. TypeScript First
We are using TypeScript for full type safety across both frontend and backend systems, ensuring robust compile-time validation and eliminating runtime type errors.

### VI. Real-Time Data Syncing & SSE Connection Lifecycle
*   **SSE Implementation**: Server-Sent Events (SSE) must be used to notify the client user interface instantly when new papers are fetched, processed, or summarized.
*   **Disconnect & Resource Cleanup**: Express SSE request handlers must explicitly listen to client disconnect events using `req.on('close')`. Upon disconnect, the server must cleanly clear all active interval/timeout handlers, release open event emitter bindings, and close connection resources to prevent severe server memory leaks.

### VII. Clean Error Boundaries
All backend API endpoints and frontend components must cleanly handle error boundaries to maintain a resilient application state, prevent crashes, and show graceful fallback errors.

### VIII. Third-Party API & Scraper Isolation
*   **arXiv Rate-Limiting Guard**: All external fetching routines targeting the arXiv API must be strictly serialized and throttled to respect their maximum rate limit of 1 request per 3 seconds. Overlapping concurrent cron fetches are strictly forbidden.
*   **Caching First**: To prevent unnecessary LLM API usage, the backend must check if a valid summary already exists for a specific paper entry before triggering a new external model summary call.
*   **Multi-Topic Overlap Guard (Data Duplication Risk)**: To prevent duplicate paper entries and unique-constraint database failures when search results for overlapping topics, keywords, or authors return identical papers, the system must enforce a unique, deterministic natural key (such as the unique `arXiv ID`) in the papers database schema. All fetching routines must implement an `upsert` or `INSERT ... ON CONFLICT DO NOTHING` strategy when storing newly retrieved papers.

### IX. Test-First (TDD)
Every core feature starts with standalone, self-contained libraries. We mandate the use of **Vitest** for TDD and unit/integration testing to guarantee extreme speed, compatibility with Vite configuration, and complete type safety.

### X. Spec-Kit Planning Compliance
All specifications, plans, and task lists must follow the local spec-kit templates. The implementation plan's Constitution Check must explicitly verify compliance with the principles above before implementation begins.

## Governance
This constitution supersedes all other practices. All pull requests, architecture decisions, and code modifications must adhere strictly to these principles.

**Version**: 1.1.0 | **Ratified**: 2026-05-26 | **Last Amended**: 2026-05-27
