# Lost & Found Detective

**Autonomous AI-Powered Lost & Found Platform** built with the MERN stack, Google Gemini Vision & Embeddings (`@google/genai`), Zod structured validation, Socket.IO real-time telemetry, and a 5-agent backend orchestration pipeline.

---

## 1. Project Overview

Lost & Found Detective connects lost-item reports with found-item submissions across campuses, institutions, and public venues. Instead of static keyword lists, every submission triggers a coordinated **5-agent AI pipeline** that:

1. Extracts objective visual traits from uploaded photos using **Gemini Vision**.
2. Scores candidate matches using weighted multi-factor intelligence (**image similarity, semantic description, item characteristics, campus location proximity, and chronological compatibility**).
3. Protects rightful owners by generating **dynamic ownership verification questions** from confidential finder notes that are **never exposed publicly**.
4. Alerts relevant users in real time via **Socket.IO**.
5. Coordinates safe campus handovers with **administrator approval** and recovery tracking.

---

## 2. Technology Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, Framer Motion, React Router v7, Axios, Lucide React, Recharts, Socket.IO Client
- **Backend:** Node.js, Express.js, MongoDB + Mongoose (with automatic `mongodb-memory-server` fallback if `MONGO_URI` is empty), JWT, bcryptjs, Multer, Socket.IO, Zod
- **AI Layer:** Google Gemini API (`@google/genai` — `gemini-2.5-flash` for vision/structured JSON + `gemini-embedding-001` for semantic embeddings)
- **Media Storage:** Cloudinary (with automatic local `/uploads` fallback when Cloudinary keys are not set)

---

## 3. Architecture & Multi-Agent Workflow

```text
User Submits Lost / Found Report (with optional images & private clues)
        │
        ▼
[Agent Orchestrator] ──► Logs live telemetry to AgentLog + Socket.IO ('admins')
   ├──► 1. Image Intelligence Agent (Gemini Vision + Embeddings -> ItemReport.aiAnalysis)
   ├──► 2. Intelligent Matching Agent (Category-filtered weighted scoring -> Match)
   │          • Image Similarity:        30%
   │          • Semantic Description:    25%
   │          • Item Characteristics:    20%
   │          • Location Proximity:      15%
   │          • Timestamp Compatibility: 10%
   ├──► 3. Ownership Verification Agent (Private details -> 3-5 questions & evaluation)
   ├──► 4. Notification Agent (MongoDB Notification + Socket.IO real-time push)
   └──► 5. Recovery Coordination Agent (Safe campus hub + Admin approval + Confirmation)
```

### AI Agent Responsibilities

1. **Image Intelligence Agent** (`backend/agents/imageIntelligenceAgent.js`): Analyzes uploaded images via Gemini Vision to extract object type, category, dominant colors, material, visually identifiable brand, features, and unique wear marks without inventing unseen details.
2. **Intelligent Matching Agent** (`backend/agents/intelligentMatchingAgent.js`): Filters opposite-type reports by category first, computes embeddings + Gemini visual/semantic comparison + deterministic campus zone & timestamp scoring, and outputs a 0–100 confidence score and explanation.
3. **Ownership Verification Agent** (`backend/agents/ownershipVerificationAgent.js`): Reads `privateIdentifyingDetails` exclusively on the server, generates 3–4 non-leaking challenge questions, and evaluates claimant answers using Gemini + deterministic calibration rules (`Passed`, `Admin Review`, or `Failed`).
4. **Notification Agent** (`backend/agents/notificationAgent.js`): Persists notifications and delivers instant Socket.IO alerts to relevant claimants, finders, and admins.
5. **Recovery Coordination Agent** (`backend/agents/recoveryCoordinationAgent.js`): Recommends safe campus handover locations, tracks scheduling, enforces admin approval before releasing contact details, and confirms completed recoveries.

---

## 4. Environment Variables

Copy `backend/.env.example` to `backend/.env` and configure:

```env
PORT=5000
MONGO_URI=                   # Optional: MongoDB URI (auto-uses mongodb-memory-server if empty)
JWT_SECRET=your_jwt_secret
GEMINI_API_KEY=              # Google Gemini API key from Google AI Studio
CLOUDINARY_CLOUD_NAME=       # Optional: Cloudinary credentials (falls back to local /uploads if empty)
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
CLIENT_URL=http://localhost:5173
```

---

## 5. Installation & Running Locally

### Backend
```bash
cd backend
npm install
# Optional: copy .env.example to .env and add your GEMINI_API_KEY & MONGO_URI
npm run seed   # Seeds 5 lost, 5 found, matches, verifications & agent logs (when using persistent MONGO_URI)
npm run dev    # Starts API & Socket.IO on http://localhost:5000 (auto-seeds if DB is empty)
```

### Frontend
```bash
cd frontend
npm install
npm run dev    # Starts Vite dev server on http://localhost:5173
```

---

## 6. REST API Endpoints

### Authentication
- `POST /api/auth/register` — Register a regular user
- `POST /api/auth/login` — Authenticate and receive JWT
- `GET /api/auth/me` — Get current authenticated user

### Items
- `POST /api/items/lost` — Submit lost item report (multipart images) + run AI pipeline
- `POST /api/items/found` — Submit found item report with `privateIdentifyingDetails` + run AI pipeline
- `GET /api/items` — Explore public reports (`q`, `reportType`, `category`, `location`, `status`)
- `GET /api/items/my-reports` — Get current user's reports
- `GET /api/items/:id` — Get public item details & associated matches
- `GET /api/items/stats/public` — Landing page aggregate statistics

### Matching & Verification
- `GET /api/matches` — List matches relevant to current user (or all for admin)
- `GET /api/matches/:id` — Get match details, score breakdown, and handover state
- `POST /api/matches/:id/verify` — Prepare verification questions
- `GET /api/verification/:matchId` — Retrieve verification questions & evaluation
- `POST /api/verification/:matchId/submit` — Submit claimant verification answers

### Notifications, Recovery & AI Assistant
- `GET /api/notifications` — List user notifications & unread count
- `PATCH /api/notifications/:id/read` — Mark notification as read
- `PATCH /api/notifications/read-all` — Mark all notifications as read
- `POST /api/recovery/:matchId/schedule` — Schedule handover location & time
- `PATCH /api/recovery/:matchId/confirm` — Admin approve or confirm item handover/recovery
- `POST /api/chatbot/message` — Send message & conversation history to Gemini-powered Lost & Found Assistant

### Admin
- `GET /api/admin/dashboard` — KPI counts, category/status analytics, recent matches
- `GET /api/admin/reports` — Manage all lost & found reports
- `GET /api/admin/agent-logs` — Inspect AI agent execution telemetry
- `PATCH /api/admin/matches/:id/status` — Approve, reject, or resolve disputed matches

---

## 7. Demo Workflow (Pre-Seeded Accounts)

Use the one-click buttons on `/login`:

| Role | Email | Password | What to Demo |
| :--- | :--- | :--- | :--- |
| **Claimant** | `alex@campus.edu` | `Password123!` | View 88% MacBook match, answer NASA sticker/golden retriever verification questions, confirm Wallet handover |
| **Finder** | `maya@campus.edu` | `Password123!` | Inspect found reports & receive real-time handover notifications |
| **Admin** | `admin@campus.edu` | `AdminPassword123!` | View Recharts analytics, real-time Socket.IO Agent Activity Monitor, approve/reject disputed matches |

### Included Seed Test Scenarios
1. **Strong Match + Passed Verification:** Black Leather Bifold Wallet (93% confidence, scheduled at Central Library Front Desk).
2. **Strong Match + Pending Verification:** MacBook Pro 14" (88% confidence, ready for interactive verification on `/verification/:matchId`).
3. **Weak Match (Admin Review):** Blue Canvas Backpack vs Navy Nylon Daypack (54% confidence, flagged for admin review).
4. **Failed Verification:** University Student ID Card (claimant failed confidential ID digits/department/lanyard check).
5. **Non-Match:** Linear Algebra Textbook vs Organic Chemistry Lab Manual (excluded below match threshold).
