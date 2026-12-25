# PathFinder — Major & Minor Requirements Breakdown

This document classifies every **Major** and **Minor** requirement needed to build, secure, test, and present the PathFinder MERN-AI project.

---

## Part 1: Major Requirements (Core Functional & Architectural Pillars)

### M1. Multi-Role Authentication & RBAC (`JWT` + `bcryptjs`)
- **Student & Guest Entry (`FR-01`, `FR-02`):** Register/login with `bcryptjs`-hashed passwords or enter as Guest with explicit Privacy & Consent verification, capturing class/grade, stream, subjects, interests, and budget tier.
- **Counsellor & Admin Roles (`FR-09`, `FR-12`):** JWT tokens carry signed role claims (`student`, `counsellor`, `admin`, `guest`) verified by Express middleware (`requireAuth`, `requireCounsellor`, `requireAdmin`).

### M2. AI Career Chatbot & Comfort Mode (`FR-03`, `FR-11`)
- Multi-turn Gemini chat endpoint (`POST /api/chat`) grounded in the career catalog.
- **Comfort Mode:** Gentler, low-pressure conversation starters and supportive phrasing for hesitant students.
- **Safeguarding Hook:** Automatically checks messages for distress/overwhelm signals and surfaces a human-support prompt.

### M3. Rule-Based Matching + Gemini Explanation Engine (`FR-04`)
- **Rule-Based Logic (`server/recommendationLogic.mjs`):** Deterministically scores and ranks careers by matching student subjects, interest tags, and budget tier.
- **Gemini Explanation Layer:** Generates personalized *"Why It Fits"*, practical cost/exam notes, and affordable alternative routes for the top-ranked careers.
- **Multi-Career Comparison:** Side-by-side table comparing up to 3 careers across eligibility, exams, public/private costs, and alternative routes.

### M4. Structured Career Database & Admin Publishing (`FR-05`, PRD §4)
- Curated catalog of 12+ traditional & emerging careers with eligibility, degrees, entrance exams, public vs. private fee ranges, scholarships, skills, certifications, and alternative pathways.
- **Admin Console (`/admin`):** Allows authenticated administrators to inspect platform metrics, review registered student accounts, and publish new career pathways.

### M5. Interactive Step-by-Step Career Roadmap Builder (`FR-06`)
- Phase-wise roadmap from School Foundation → Admissions → Undergraduate/Diploma → Career Launch.
- Toggleable **Alternative / Budget-Friendly Route** and personal note saving persisted per user.

### M6. Counsellor Support, AI Concern Summarizer & Priority Triage (`FR-07`–`FR-11`)
- Student support request form with **Anonymous Messaging** (`SFG-XXXX` safeguard reference masking).
- Gemini generates an editable **AI Concern Summary** and assists **Priority Flagging** (`URGENT`, `ELEVATED`, `STANDARD`) without making medical/psychological diagnoses.
- Protected Counsellor Dashboard (`/counsellor`) for reviewing cases, editing summaries, updating status, and replying to students.

---

## Part 2: Minor Requirements (Production Hygiene, Validation, Testing & Academic Deliverables)

### m1. Express Security & Observability Middleware
- `helmet` for HTTP security headers (iframe-safe preview configuration).
- `cors` restricted to allowed origins (no wildcard `*` on authenticated routes).
- `express-rate-limit` protecting `/api/*`, auth, and AI routes from abuse.
- `zod` input validation on every POST/PATCH payload (`server/validation.ts`).
- `morgan` HTTP request logging.

### m2. MongoDB (Mongoose) + Zero-Config Fallback
- Complete Mongoose schemas (`server/models/mongooseModels.ts`) connecting automatically when `MONGODB_URI` is provided, with local atomic JSON store fallback for frictionless demos.

### m3. Client Routing & Token Hygiene
- `react-router-dom` SPA navigation (`/`, `/careers`, `/roadmaps`, `/counsellor`, `/admin`, `/blueprint`).
- JWT tokens kept in React state (in memory), never stored in `localStorage`.

### m4. Automated Logic Tests & API Testing
- **Node Built-In Test Runner (`npm test` → `node --test tests/*.test.mjs`):** Unit tests verifying rule-based career ranking and safeguarding priority classification.
- **Postman Collection (`docs/PathFinder_Postman_Collection.json`):** Ready-to-import endpoint verification suite.

### m5. Git/GitHub & Complete Project ZIP Packaging
- `.env.example` (no secrets), `.gitignore`, README, Viva guide, and turnkey `PathFinder_Complete_Project.zip`.
