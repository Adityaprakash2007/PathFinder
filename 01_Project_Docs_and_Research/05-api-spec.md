# 05 — REST API Specification

Base URL: `http://localhost:3000` (all protected routes require `Authorization: Bearer <token>`).

## Health & Auth
- `GET /api/health` — Returns `{ ok, hasGeminiKey, mongoActive, counsellorAuthMode, adminAuthMode }`.
- `POST /api/auth/guest` — Creates guest student session (requires `consentAccepted: true`).
- `POST /api/auth/student/register` — Registers student account (`bcryptjs` hash + JWT).
- `POST /api/auth/student/login` — Authenticates student account.
- `GET /api/auth/counsellor/status`, `POST /api/auth/counsellor/setup`, `POST /api/auth/counsellor/login`.
- `GET /api/auth/admin/status`, `POST /api/auth/admin/setup`, `POST /api/auth/admin/login`.

## Student Profile, RIASEC & Privacy
- `POST /api/profile/riasec` *(auth)* — Scores 30-question RIASEC quiz answers and saves `riasecResult` to profile.
- `PATCH /api/profile/preferences` *(auth)* — Updates `comfortMode`, `accessibilityMode`, `preferredLanguage`, or academic context.
- `DELETE /api/profile` *(auth)* — Permanently deletes student profile, roadmaps, and counsellor requests ("Delete My Data").

## Curated Directories
- `GET /api/careers?category=&budget=&q=` — Lists active careers.
- `POST /api/careers/:id/view` — Records anonymized view counter for counsellor analytics.
- `GET /api/colleges?exam=&state=&feeLevel=&type=&q=` — Filters colleges.
- `GET /api/scholarships?category=&state=&classLevel=&q=` — Filters scholarships.
- `GET /api/exams?careerId=&q=` — Filters entrance exams.

## AI Chat, Matching & Roadmaps
- `POST /api/recommendations` *(auth)* — Runs deterministic rule-based ranker (with RIASEC weights) + Gemini explanations (or explicit rule-based fallback).
- `POST /api/chat` *(auth)* — Runs pre-AI safeguarding classifier first (`URGENT` skips Gemini completely), supports `comfortMode`, `language` (`en`/`hi`/`ta`), and `offlineFallback`.
- `GET /api/roadmaps`, `POST /api/roadmaps` *(auth)* — Lists and saves personalized roadmaps.
- `PATCH /api/roadmaps/:id/progress` *(auth)* — Updates `completedSteps: number[]` milestones.

## Counsellor Triage, Analytics & Admin CRUD
- `GET /api/requests/mine`, `POST /api/requests`, `POST /api/requests/:id/reply` *(auth)*.
- `GET /api/counsellor/requests`, `PATCH /api/counsellor/requests/:id`, `POST /api/counsellor/requests/:id/reply` *(counsellor/admin)*.
- `GET /api/counsellor/analytics` *(counsellor/admin)* — Returns weekly volume, priority counts, status breakdown, and top-explored careers.
- `GET /api/admin/overview` *(admin)*.
- `POST/PATCH/DELETE /api/admin/careers/:id?`, `/api/admin/colleges/:id?`, `/api/admin/scholarships/:id?`, `/api/admin/exams/:id?` *(admin)*.
- `GET /api/blueprint`, `GET /api/export-zip`.
