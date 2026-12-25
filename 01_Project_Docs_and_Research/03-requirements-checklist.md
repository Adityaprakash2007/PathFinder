# 03 — Functional & Non-Functional Requirements Checklist

## Major Features (Completed)
- [x] **Onboarding & Consent:** Guest session + Student Register/Login (`bcryptjs` + JWT), explicit consent checkbox.
- [x] **30-Question RIASEC Quiz (`/quiz`):** One question at a time, explicitly labeled *"Career interest quiz, not a psychological test"*, saved on profile, weighted in recommender.
- [x] **42+ Career Catalog (`/careers`):** Covers Traditional, Emerging, Creative & Design, Healthcare & Impact, Commerce & Policy, and Vocational & Skilled Trades; includes "A Day in the Life", cost comparison, scholarships, free learning sources, and 2+ official URLs.
- [x] **Skill-Gap Analyzer (`/skills`):** Pick career, tick owned skills, view missing skills, readiness %, and free NPTEL/SWAYAM courses.
- [x] **College & Course Finder (`/colleges`):** Filter by exam, state, fee level (`low`/`medium`/`high`), type (`govt`/`private`), and search query.
- [x] **Scholarships Directory (`/scholarships`):** Filter by category, state, class level; linked from Roadmaps and Careers.
- [x] **Entrance Exam Calendar (`/exams`):** Linked to careers, with official portal links and date-verification reminders.
- [x] **AI Chat + Rule-Based Fallback (`POST /api/chat`):** Comfort Mode, Hindi/Tamil/English support, pre-AI urgent safeguarding skip, transparent `fallbackUsed` offline mode.
- [x] **Roadmaps & Career Report PDF (`/roadmaps`):** Interactive milestone checkboxes, completion badges, and `jsPDF` Career Report download.
- [x] **Counsellor Portal & Analytics (`/counsellor`):** Anonymous safeguard messaging, priority triage (`URGENT`, `ELEVATED`, `STANDARD`), two-way replies, weekly/priority/status/career analytics.
- [x] **Admin Content Management (`/admin`):** Add, edit, and delete Careers, Colleges, Scholarships, and Exams live.

## Minor & Quality Requirements (Completed)
- [x] **School-Stage Guidance Pages (`/guidance`):** Choosing a Stream after Class 10, Subject Combinations for Class 11–12, Myths vs. Facts.
- [x] **Official Government Portals (`/resources`):** Ministry of Education, Samagra Shiksha, NCS, NSP, NIRF, SWAYAM, Skill India, Tele-MANAS.
- [x] **Accessibility & Privacy:** Accessibility Mode toggle (high contrast, larger type, reduced motion) + **"Delete My Data"** endpoint (`DELETE /api/profile`).
- [x] **Security & QA:** `helmet`, scoped `cors`, `express-rate-limit`, `zod`, zero client-side secrets, `npm run seed`, expanded `node --test` unit suite, Postman v2.1 collection.
