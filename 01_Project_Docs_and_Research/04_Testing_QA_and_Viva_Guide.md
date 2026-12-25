# PathFinder — Testing, QA Plan, 8-Phase Schedule & Viva Guide

## 1. PRD Traceability Matrix (`FR-01` to `FR-12`)

| Req ID | Description | Backend Route | Frontend Route / Module | Verification |
|---|---|---|---|---|
| `FR-01` | Student profile / guest entry | `POST /api/auth/student/register`, `/guest` | `/` (`StudentOnboardingPanel`) | Verified |
| `FR-02` | Collect preferences with consent | `zod` `consentAccepted: true` gate | Consent Checkbox Gate | Verified |
| `FR-03` | Conversational career guidance | `POST /api/chat` | `/` (`DiscoverView`) | Verified |
| `FR-04` | Rule-based recommendations + AI reasons | `POST /api/recommendations` | `/` (`DiscoverView`) & `/careers` | Verified |
| `FR-05` | Eligibility, skills, exams, costs, scholarships | `GET /api/careers` | `/careers` (`CareersExplorerView`) | Verified |
| `FR-06` | Structured, saveable career roadmap | `GET/POST /api/roadmaps` | `/roadmaps` (`RoadmapView`) | Verified |
| `FR-07` | Request human counsellor support | `POST /api/requests` | `/counsellor` | Verified |
| `FR-08` | Concise AI concern summary | `POST /api/requests` | `/counsellor` | Verified |
| `FR-09` | Protected Counsellor & Admin Dashboards | `GET /api/counsellor/requests`, `/api/admin/overview` | `/counsellor` & `/admin` | Verified |
| `FR-10` | Priority flags for urgent human review | `classifySafeguardingSignals` + AI | Priority Queue (`URGENT/ELEVATED/STANDARD`) | Verified |
| `FR-11` | Comfort Mode & Anonymous Messaging | `POST /api/chat`, `POST /api/requests` | Toolbar Toggle & Anonymous Switch | Verified |
| `FR-12` | Secure storage & JWT/bcrypt RBAC | `helmet`, `cors`, `rate-limit`, `zod`, `jwt`, `bcryptjs` | Role-gated APIs | Verified |

---

## 2. Automated Logic Testing (Node Built-In Test Runner)

Run unit tests directly without external test frameworks:
```bash
npm test
# Executes: node --test tests/*.test.mjs
```
**Covered Logic (`tests/logic.test.mjs`):**
1. Rule-based scoring prioritizes Biology + Coding + Low Budget toward Bioinformatics over Robotics.
2. Rule-based scoring prioritizes Arts + Psychology + Design toward UX & Digital Product Design.
3. Score normalization caps alignment scores at 98.
4. Safeguarding classifier assigns `URGENT` (`flaggedForHuman: true`) on distress language, `ELEVATED` on parental/financial pressure, and `STANDARD` on routine queries.

---

## 3. API Testing via Postman (`docs/PathFinder_Postman_Collection.json`)
Import the Postman collection to test Auth (`student`, `counsellor`, `admin`), Zod validation errors (`400`), RBAC rejections (`401`/`403`), rule-based + Gemini recommendations, chat, roadmaps, and counsellor replies.

---

## 4. Expected Faculty Viva Questions & Answers

1. **Q: Why combine rule-based recommendation logic with Gemini instead of using AI alone?**
   - **A:** Rule-based scoring (`server/recommendationLogic.mjs`) guarantees deterministic, explainable rankings grounded in subjects, interests, and budget constraints—and can be unit-tested with `node --test`. Gemini then generates clear, student-friendly explanations for why each matched career fits and what affordable alternatives exist.
2. **Q: How are Express APIs secured against common attacks?**
   - **A:** We use `helmet` for HTTP security headers, scoped `cors`, `express-rate-limit` to throttle auth/AI endpoints, `zod` schemas to validate every payload, `morgan` for request logging, `bcryptjs` for password hashing, and `jsonwebtoken` (JWT) for role-based access (`student`, `counsellor`, `admin`).
3. **Q: How does PathFinder handle database persistence in demos vs. production?**
   - **A:** Mongoose models (`server/models/mongooseModels.ts`) connect automatically to MongoDB when `MONGODB_URI` is provided in `.env`, and fall back seamlessly to an atomic local store when `MONGODB_URI` is omitted so the app works immediately for academic evaluation.
