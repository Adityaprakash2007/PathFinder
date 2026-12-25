# PathFinder — System Architecture & Schemas (MERN + Gemini AI)

## 1. High-Level Four-Layer MERN-AI Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│ 1. FRONTEND (React.js + Vite + React Router + TypeScript + Tailwind)    │
│  • Routes: / (Discover), /careers, /roadmaps, /counsellor, /admin,      │
│    /blueprint                                                           │
│  • JWT Bearer token held safely in React memory                         │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │ REST JSON + Authorization: Bearer <JWT>
┌──────────────────────────────────▼──────────────────────────────────────┐
│ 2. BACKEND (Node.js + Express.js)                                       │
│  • Middleware: helmet, cors, express-rate-limit, morgan, zod validation │
│  • Auth & RBAC: jsonwebtoken + bcryptjs (student, counsellor, admin)    │
│  • Rule-Based Engine: server/recommendationLogic.mjs                    │
│  • ZIP Packager: server/zipBuilder.ts (JSZip)                           │
└──────────────┬───────────────────────────────────────┬──────────────────┘
               │                                       │
┌──────────────▼──────────────────┐     ┌──────────────▼──────────────────┐
│ 3. AI LAYER (@google/genai)     │     │ 4. DATABASE (MongoDB + Mongoose)│
│  • Model: gemini-4-hydrogen     │     │  • Models in server/models/     │
│  • Career Chatbot (Comfort Mode)│     │    mongooseModels.ts:           │
│  • Explains Rule-Based Matches  │     │    User, Career, Conversation,  │
│  • Counsellor Concern Summaries │     │    CounsellorRequest, Roadmap   │
│  • Non-Diagnostic Guardrails    │     │  • Local JSON store fallback    │
└─────────────────────────────────┘     └─────────────────────────────────┘
```

---

## 2. REST API Endpoints

| Role / Access | Method | Endpoint | Validation & Purpose |
|---|---|---|---|
| Public | `GET` | `/api/health` | Health, Gemini key, MongoDB, and passcode status |
| Public | `POST` | `/api/auth/guest` | `guestAuthSchema` → issues Guest JWT |
| Public | `POST` | `/api/auth/student/register` | `studentRegisterSchema` → `bcryptjs` hash + Student JWT |
| Public | `POST` | `/api/auth/student/login` | `studentLoginSchema` → verifies `bcryptjs` + Student JWT |
| Public | `POST` | `/api/auth/counsellor/setup` & `/login` | First-run claim or login → Counsellor JWT |
| Public | `POST` | `/api/auth/admin/setup` & `/login` | First-run claim or login → Admin JWT |
| Public | `GET` | `/api/careers` | Query catalog by category, budgetFit, and search term |
| Student / Guest | `POST` | `/api/recommendations` | Rule-based ranking (`rankCareersRuleBased`) + Gemini explanation |
| Student / Guest | `POST` | `/api/chat` | `chatRequestSchema` + safeguarding check + Gemini reply |
| Student / Guest | `GET` / `POST` | `/api/roadmaps` | Retrieve or save phase-by-phase roadmaps |
| Student / Guest | `GET` / `POST` | `/api/requests/mine`, `/api/requests` | Submit anonymous/named request + AI summary + Priority |
| Counsellor / Admin | `GET` / `PATCH` / `POST` | `/api/counsellor/requests/*` | View priority queue, edit AI summary, update status, reply |
| Admin Only | `GET` / `POST` | `/api/admin/overview`, `/api/admin/careers` | Platform stats, student list, publish new career |
| Public | `GET` | `/api/export-zip` | Download `PathFinder_Complete_Project.zip` |

---

## 3. MongoDB / Mongoose Models (`server/models/mongooseModels.ts`)

- **UserModel:** `userId`, `name`, `email`, `passwordHash` (`bcryptjs`), `role` (`student | counsellor | admin | guest`), `grade`, `stream`, `subjects[]`, `interests[]`, `budgetTier`, `constraints`, `consentAccepted`, `comfortMode`.
- **CareerModel:** `id`, `title`, `category`, `stream`, `summary`, `eligibility`, `recommendedSubjects[]`, `interestTags[]`, `requiredDegree`, `duration`, `entranceExams[]`, `costRange{publicOption, privateOption, budgetFit}`, `scholarships[]`, `coreSkills[]`, `roadmapSteps[]`, `alternativePathways[]`.
- **ConversationModel:** `userId`, `comfortMode`, `selectedCareerContext`, `messages[]`.
- **CounsellorRequestModel:** `id`, `studentId`, `studentDisplay`, `safeguardRef`, `isAnonymous`, `selectedCareerTitle`, `studentNote`, `aiSummary`, `priority`, `status`, `messages[]`.
- **RoadmapModel:** `id`, `studentId`, `careerId`, `careerTitle`, `includeAlternative`, `customNote`, `steps[]`.
