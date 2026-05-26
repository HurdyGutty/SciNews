# PaperTracker & Summarizer Constitution

## Core Principles

### I. Core Functional Requirements (Đồ án cuối kỳ CNCNPM)
The absolute primary goal is fulfilling the complete functional requirements specified for the "Hệ thống theo dõi và tóm tắt paper mới theo chủ đề" project:

1.  **Authentication (Đăng ký, đăng nhập)**
    *   Secure registration and login functionality for users to manage personal tracking topics and favorite papers.
2.  **Topic Management (Thêm, sửa, xóa chủ đề theo dõi)**
    *   Full CRUD capabilities allowing users to add, edit, and delete topics of interest (e.g., AI, Machine Learning, Stock Prediction, AI Agents, etc.).
3.  **Automatic Paper Fetching (Tự động lấy paper mới theo chủ đề)**
    *   The system must automatically retrieve new scientific articles from sources like arXiv based on the user's defined tracking topics.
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

### II. Frontend Tech Stack
*   **Framework**: React (using TypeScript) for highly reactive and modular component architectures.
*   **Routing**: React Router for smooth, client-side single-page navigation.
*   **Forms**: React Hook Form for lightweight, high-performance, and type-safe form validation and management.
*   **Styling**: Tailwind CSS for high-fidelity, clean, and responsive design systems.

### III. Backend Tech Stack
*   **Framework**: Express.js (using TypeScript) for designing robust, fast, and structured RESTful API endpoints.
*   **Database**: PostgreSQL as the robust, relational database for secure storage of users, topics, papers, and recommendations.
*   **ORM / Query Builder**: Prisma ORM for seamless, fully type-safe database queries, auto-generated TypeScript types, and intuitive schema migrations.

### IV. TypeScript First
We are using TypeScript for full type safety across both frontend and backend systems, ensuring robust compile-time validation and eliminating runtime type errors.

### V. Real-Time Data Syncing
For real-time client updates, implement Server-Sent Events (SSE) to notify the user interface instantly when new papers are fetched, processed, or summarized.

### VI. Clean Error Boundaries
All backend API endpoints and frontend components must cleanly handle error boundaries to maintain a resilient application state, prevent crashes, and show graceful fallback errors.

### VII. Test-First (TDD)
Every core feature starts with standalone, self-contained libraries with clear test suites. Ensure high coverage and predictable system behavior before integration.

## Governance
This constitution supersedes all other practices. All pull requests, architecture decisions, and code modifications must adhere strictly to these principles.

**Version**: 1.0.0 | **Ratified**: 2026-05-26 | **Last Amended**: 2026-05-26
