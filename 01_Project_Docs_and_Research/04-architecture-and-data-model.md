# 04 — System Architecture & Data Model

## 1. High-Level Architecture
- **Client SPA (`src/`):** React 19 + TypeScript + React Router v7 + Tailwind CSS + jsPDF. JWT tokens stay strictly in React state (never `localStorage`).
- **API & Middleware (`server.ts`):** Express server serving Vite dev middleware on port 3000 (or `dist/` static build in production), hardened with `helmet`, scoped `cors`, `express-rate-limit`, `morgan`, and `zod` input schemas (`server/validation.ts`).
- **Deterministic Engine (`server/recommendationLogic.mjs`):** Pure ES module running rule-based career scoring (subjects + interests + RIASEC overlap + budget fit), 30-question RIASEC quiz scorer, skill-gap calculator, college/scholarship/exam filters, and pre-AI safeguarding keyword classifier.
- **AI Gateway (`server/gemini.ts`):** Server-side `@google/genai` client sending anonymized academic context only (zero PII), with structured JSON schema output and deterministic rule-based fallback when offline or unconfigured.
- **Persistence Layer (`server/models/mongooseModels.ts` & `server/store.ts`):** MongoDB/Mongoose collections (`User`, `Career`, `College`, `Scholarship`, `Exam`, `Conversation`, `CounsellorRequest`, `Roadmap`) with seamless atomic JSON fallback (`data/store.json`).

## 2. Core Data Entities
1. **User / StudentProfile:** `id`, `name`, `email`, `role`, `grade`, `stream`, `subjects[]`, `interests[]`, `budgetTier`, `comfortMode`, `accessibilityMode`, `preferredLanguage`, `riasecResult: { topThree, scores, completedAt }`.
2. **CareerItem:** `id`, `title`, `category` (6 categories incl. Vocational & Skilled Trades), `stream`, `dayInTheLife`, `riasecCodes[]`, `eligibility`, `costRange`, `scholarships[]`, `coreSkills[]`, `freeLearningSources[]`, `sourceUrls[]`, `lastVerified`, `roadmapSteps[]`, `alternativePathways[]`.
3. **CollegeItem:** `id`, `name`, `state`, `type` (`govt`|`private`), `courses[]`, `acceptedExams[]`, `feeLevel`, `feeRange`, `nirfRank`, `sourceUrl`, `lastVerified`.
4. **ScholarshipItem:** `id`, `name`, `provider`, `eligibility` (`category`, `incomeLimit`, `state`, `classLevel`), `amount`, `officialUrl`, `lastVerified`.
5. **ExamItem:** `id`, `name`, `conductingBody`, `eligibility`, `officialUrl`, `applicationWindow`, `relatedCareers[]`, `lastVerified`.
6. **SavedRoadmap:** `id`, `studentId`, `careerId`, `careerTitle`, `includeAlternative`, `steps[]`, `completedSteps[]`.
7. **CounsellorRequest:** `id`, `studentId`, `studentDisplay`, `isAnonymous`, `safeguardRef`, `aiSummary`, `priority`, `priorityReason`, `status`, `messages[]`.
