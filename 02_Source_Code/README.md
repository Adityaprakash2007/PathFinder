# PathFinder — AI-Assisted Career Counselling Platform for Indian School Students

PathFinder helps school students (Classes 8–12) move from career confusion to informed, affordable, step-by-step pathways—combining deterministic rule-based matching, a 30-question RIASEC Interest Quiz, a Skill-Gap Analyzer, verified Indian College/Scholarship/Exam directories, Gemini AI explanations with an explicit offline fallback, and a human counsellor triage & analytics dashboard.

---

## Architecture & Stack
- **Frontend:** React 19 + TypeScript + Vite + React Router + Tailwind CSS + jsPDF (Career Report PDF export)
- **Backend:** Node.js + Express (`server.ts`) with `helmet`, `cors`, `express-rate-limit`, `zod`, and `morgan`
- **Database:** Unified `StoreRepository` interface (`server/repository.ts`) with `MongoStoreRepository` (`server/models/mongooseModels.ts`, active whenever `MONGODB_URI` is connected) and `JsonStoreRepository` (`data/store.json` atomic write-queued fallback when `MONGODB_URI` is omitted)
- **AI & Guardrails:** Server-side `@google/genai` (`server/gemini.ts`) using `GEMINI_MODEL` (defaults to `gemini-3.5-flash-lite`) + pre-AI safeguarding keyword triage (`server/recommendationLogic.mjs`). High-risk distress messages skip Gemini completely and escalate immediately with Indian helpline numbers (`Tele-MANAS 14416 / 1800-891-4416`, `Childline 1098`).
- **Auth & RBAC:** JWT (`jsonwebtoken`) + `bcryptjs` hashing for `student`, `guest`, `counsellor`, and `admin` roles, DPDP Act 2023 minor/guardian consent, and `JWT_SECRET` enforcement in production.
- **Testing:** Node built-in test runner (`npm test`) and Postman Collection (`postman/PathFinder.postman_collection.json`)

---

## Local Setup & Run Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:
- `GEMINI_API_KEY`: Optional at runtime (when unset, PathFinder automatically activates clearly labeled rule-based offline guidance; when set, live Gemini explanations and multilingual Hindi/Tamil replies run server-side).
- `GEMINI_MODEL`: Optional Gemini model override (defaults to `gemini-3.5-flash-lite`).
- `JWT_SECRET`: Required when `NODE_ENV=production` (`>= 16` chars). In development, PathFinder persists a generated secret in git-ignored `.jwt-secret`.
- `MONGODB_URI`: Optional MongoDB Atlas or local Docker URI (`mongodb://localhost:27017/pathfinder`). When omitted, PathFinder stores records atomically in `data/store.json`.
- `COUNSELLOR_PASSCODE` / `ADMIN_PASSCODE`: Environment passcodes (required in production unless `ALLOW_FIRST_RUN_SETUP=true`).

### 3. Seed & Migrate Local Store to MongoDB
```bash
# Seed catalogs & sample cases (local store + MongoDB if MONGODB_URI is set)
npm run seed

# Migrate existing data/store.json records (users, guests, roadmaps, requests, chats, slots, views) into MongoDB
MONGODB_URI="mongodb://localhost:27017/pathfinder" npm run migrate:mongo
```

### 4. Run Automated Tests
```bash
npm test
```

### 5. Start Full-Stack Dev Server (Port 3000)
```bash
npm run dev
```
Open `http://localhost:3000` in your browser.

---

## Key Features Implemented
1. **30-Question RIASEC Career Interest Quiz (`/quiz`)** — One question at a time, explicitly labeled *"Career interest quiz — not a psychological test"*, storing top 3 Holland codes on the student profile and weighting career recommendations.
2. **42+ Career Explorer (`/careers`)** — Covers Traditional, Emerging, Creative & Design, Healthcare & Impact, Commerce & Policy, and Vocational & Skilled Trades, including *"A Day in the Life"*, free NPTEL/SWAYAM courses, entrance exams, and budget-friendly alternatives.
3. **Skill-Gap Analyzer (`/skills`)** — Interactive core-skill checklist, readiness percentage, missing skills list, and free learning portals.
4. **Colleges, Scholarships & Exams Directories (`/colleges`, `/scholarships`, `/exams`)** — Filterable Indian institutions, central/state scholarship schemes, and entrance timelines with official verification links.
5. **Interactive Roadmaps & PDF Report (`/roadmaps`)** — Milestone progress checkboxes, completion badges, and one-click `jsPDF` Career Report download.
6. **Multilingual & Accessible UI** — English, Hindi, and Tamil support, Comfort Mode, Accessibility Mode (larger type, high contrast, reduced motion), and **"Delete My Data"** privacy control.
7. **Counsellor Desk & Admin Console (`/counsellor`, `/admin`)** — Anonymous safeguard mode, priority triage queue, weekly analytics charts, and live CRUD over careers, colleges, scholarships, and exams.
