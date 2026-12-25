# 01 — Project Analysis, Problem Statement & Gap Resolution

## 1. Problem Statement
Existing career portals often present dense, uncontextualized lists of traditional professions or generic aptitude scores without explaining *why* a pathway fits a school student's current subjects, budget realities, and personal curiosity—or what affordable alternatives exist if the primary exam or private fee is out of reach.

## 2. Core Objectives
1. **Expand beyond traditional choices:** Present 42+ Indian pathways spanning Emerging Tech, Creative & Design, Healthcare & Impact, Commerce & Policy, Vocational/Skilled Trades (ITI/Polytechnic), and Traditional tracks.
2. **Explain why a career fits:** Combine deterministic subject/interest/budget/RIASEC rule-scoring with plain-language explanations and explicit uncertainty disclaimers.
3. **Simplify practical hurdles:** Provide approximate public vs. private costs, key entrance exams, official scholarship portals, and free open learning courses (NPTEL/SWAYAM).
4. **Support student wellbeing:** Provide Comfort Mode, anonymous human counsellor messaging, pre-AI distress escalation, and easy data deletion.

## 3. Gaps Identified & Resolved in Phases 1–3
| Gap Area | Resolution Implemented |
|---|---|
| Static interest tagging only | Added 30-question RIASEC / Holland Interest Quiz (`src/data/riasecQuiz.ts`, `/quiz`) feeding into recommendation weights |
| No skill-readiness self-check | Added Skill-Gap Analyzer (`/skills`) with core skill checkboxes, readiness %, and free NPTEL/SWAYAM links |
| Missing college, scholarship, exam search | Added filterable Colleges, Scholarships, and Entrance Exams directories (`/colleges`, `/scholarships`, `/exams`) |
| Limited catalog & missing trades | Expanded catalog to 42+ careers including Vocational & Skilled Trades + "A Day in the Life" + 2+ official sources |
| No progress or offline report | Added milestone checkboxes on Roadmaps + `jsPDF` Career Report PDF export |
| Single-language & rigid UI | Added English/Hindi/Tamil translations + Accessibility Mode (larger text, high contrast, reduced motion) + Delete My Data |
| High-risk chat prompt leakage | Added pre-AI safeguarding classifier skipping Gemini entirely on `URGENT` cues with Indian helpline resources |
