# PathFinder — Project Analysis & Domain Research

## 1. Executive Synthesis of Problem Statement (Slides + PRD + MERN Architecture)

Combining the **PathFinder PRD (v1.0)**, the **Presentation Slides (Problem Statement & Objectives/Proposed Solution)**, and the **Finalized MERN-AI Technical Stack** yields a complete, academic-grade and production-structured platform:

- **Core Gap Identified:** Existing career guidance platforms often provide static psychometric scores or generic career lists without explaining *why* an option fits a student, what the *real financial/eligibility constraints* are, or *what alternative paths* exist when a primary route is unaffordable or unsuitable.
- **Vision:** Guide school students (Classes 8–12) from **Confusion → Exploration → Informed Choice → Actionable Roadmap**, while bridging safely to human counsellors when needed.
- **Role Boundary:** PathFinder acts as a **first point of exploration**, never a replacement for qualified counsellors and never a medical/psychological diagnostic tool.

---

## 2. Gap Analysis: Reconciling Presentation Slides vs. PRD

| Dimension | Presentation Slides Emphasis | PRD Coverage | PathFinder Unified Solution |
|---|---|---|---|
| **Beyond Traditional Choices** | Explicitly highlight non-traditional & emerging fields alongside engineering/medicine | Mentioned in Problem Statement | Curated catalog spans Emerging (Bioinformatics, Renewable Energy, Applied AI), Creative (UX Design, Interactive Media), Impact (Counselling, Public Policy), and Traditional tracks |
| **Explainable Fit ("Why It Fits")** | Emphasize *clear, personalized explanations* for each suggestion | FR-04 asks for suggestions; §5.3 asks for short reasons | **Rule-based matching engine** ranks careers deterministically by subjects, interests, and budget, and **Gemini AI** explains why each option fits |
| **Costs, Eligibility & Scholarships** | Explicitly simplify *eligibility, entrance exams, approximate costs, and scholarships* | PRD §17 put scholarships in Future Enhancements | Brought into the core Career Information model: Public vs. Private fee ranges, entrance exams, eligibility, and concrete scholarships |
| **Alternative Pathways** | *"Explore alternatives: other routes if the first choice is unsuitable or unaffordable"* | Not explicitly modeled in PRD §5.5 | Every career & roadmap includes an **Alternative / Budget-Friendly Route** (e.g., State B.Sc. + certifications, Polytechnic + lateral entry, BCA + NIMCET) |
| **Safeguarding & Comfort** | Implicit in student-friendly discovery | Strongly detailed in PRD §5.8–5.10 | Full Comfort Mode, privacy consent gate, institutional-safeguarded anonymous messaging, and AI-assisted Priority Flagging |

---

## 3. Domain Research: Why Rule-Based Matching + Gemini Explanation Works Best

1. **Deterministic Transparency:** Using a pure rule-based scoring engine (`server/recommendationLogic.mjs`) ensures career rankings are predictable, auditable, and testable with Node's built-in test runner (`node --test`).
2. **Human-Centered Explanation:** Gemini (`gemini-4-hydrogen`) then translates those ranked matches into clear, age-appropriate *"Why It Fits You"* prose, cost/eligibility pointers, and affordable alternative routes without hallucinating non-existent careers.
3. **Ethical Guardrails:** AI never diagnoses mental health or medical conditions; distressing phrases trigger a human-review safeguarding flag (`URGENT` / `ELEVATED`) on the Counsellor Dashboard.

---

## 4. Finalized MERN-AI Technology Stack

1. **Frontend:** React.js (Vite + TypeScript), React Router (`react-router-dom`), HTML, and Tailwind CSS.
2. **Backend:** Node.js + Express.js with `helmet` (security headers), `cors` (scoped origin checks), `express-rate-limit` (API & auth/AI throttling), `zod` (schema validation), and `morgan` (HTTP request logging).
3. **Database:** MongoDB via `mongoose` (`server/models/mongooseModels.ts`) for student profiles, careers, chat history, roadmaps, and counsellor requests—with automatic local store fallback when `MONGODB_URI` is omitted for instant preview.
4. **AI Layer:** Server-side `@google/genai` (Gemini API) for chatbot guidance, rule-based match explanations, and counsellor concern summaries.
5. **Authentication & RBAC:** JWT (`jsonwebtoken`) + `bcryptjs` password hashing supporting **Student**, **Counsellor**, and **Admin** roles.
6. **Testing & Version Control:** Postman collection (`docs/PathFinder_Postman_Collection.json`), Node's built-in test runner (`npm test` → `node --test`), and Git/GitHub.
