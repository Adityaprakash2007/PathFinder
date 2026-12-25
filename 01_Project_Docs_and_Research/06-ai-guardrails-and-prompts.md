# 06 — AI Guardrails, Pre-AI Safety Triage & Prompt Architecture

## 1. Core Ethical & Safety Rules
1. **Pre-AI High-Risk Interception:** Before sending any student chat message to Gemini in `POST /api/chat`, `classifySafeguardingSignals(message)` scans for crisis or severe distress phrases (`hopeless`, `end my life`, `self harm`, `abuse`, `panic attack`, etc.). When `priority === 'URGENT'`, **Gemini is skipped completely** and an immediate human-counsellor + Indian 24x7 helpline response (`Tele-MANAS 14416`, `Childline 1098`) is returned.
2. **Non-Diagnostic & Non-Deterministic Framing:** Prompts forbid medical/psychological diagnoses, forbid guaranteeing admission/income/future success, and label the 30-question RIASEC quiz clearly as *"a career interest quiz, not a psychological test"*.
3. **Zero PII to LLM:** `buildAnonymizedContext()` sends only grade, stream, subjects, interests, RIASEC top 3 codes, budget sensitivity, and practical constraints—never student names, emails, or IDs.
4. **Catalog Grounding & Uncertain Data:** Gemini is instructed to reference curated `CAREERS_CATALOG` IDs and remind students to confirm exact cutoffs, fees, and dates on official portals.
5. **Transparent Fallback Mode:** When `GEMINI_API_KEY` is absent, fails, or the student checks *Rule-Based Offline Mode*, PathFinder returns deterministic rule-based responses clearly tagged `fallbackUsed: true` (`"Rule-Based Offline Guidance (Non-AI)"`).

## 2. Comfort Mode & Multilingual Prompt Controls
- **Comfort Mode (`comfortMode: true`):** Adjusts system instruction to short, reassuring paragraphs, validates uncertainty, and asks at most one gentle guiding question at a time.
- **Language Support (`en` | `hi` | `ta`):** Instructs Gemini to respond in clear, everyday Hindi (Devanagari) or Tamil while keeping structured JSON fields predictable.
