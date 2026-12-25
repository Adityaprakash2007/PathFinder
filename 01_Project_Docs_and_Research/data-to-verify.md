# Data Verification Checklist (`data-to-verify.md`)

All approximate tuition fees, NIRF standings, scholarship income ceilings, and entrance exam timelines in PathFinder are marked with verification notes in the dataset. Before institutional deployment or final academic viva submission, the team should verify the following entries against their live official portals:

## 1. Entrance Exam Windows (`src/data/exams.ts`)
- **CUET-UG** (`https://exams.nta.ac.in/CUET-UG/`) — Verify exact annual registration and exam dates for the current academic cycle.
- **JEE Main & JEE Advanced** (`https://jeemain.nta.nic.in/`) — Verify Session 1 & Session 2 registration dates.
- **NEET-UG** (`https://exams.nta.ac.in/NEET/`) — Verify registration deadline, syllabus updates, and state counselling portals.
- **UCEED & NID DAT & NIFT** (`https://www.uceed.iitb.ac.in/`, `https://admissions.nid.edu/`, `https://nift.ac.in/`) — Verify portfolio/studio test schedules and fee categories.
- **CLAT** (`https://consortiumofnlus.ac.in/`) — Verify current December/January exam cycle dates.
- **IAT (IISER Aptitude Test)** (`https://iiseradmission.in/`) — Verify SCB/IAT eligibility updates.
- **NATA, NFAT, NCHMCT JEE, AIIMS Paramedical, CA Foundation, State ITI/Polytechnic** — Verify state-specific admission notices.

## 2. College Tuition Fees & NIRF Ranks (`src/data/colleges.ts`)
- **IIT Madras BS Data Science** (`https://study.iitm.ac.in/ds/`) — Confirm latest per-credit fee and 50%–75% family income waiver brackets.
- **University of Delhi, BHU, Jamia Millia Islamia, State Universities** — Verify annual UG tuition for specific honours programs.
- **NITs / IIITs / Government Polytechnics / Govt ITIs** — Verify DASA/JoSAA/state fee waivers for SC/ST/EWS families.
- **Private & Autonomous Institutes (Manipal, Symbiosis, Christ, Ashoka, NID/NIFT)** — Mark and confirm latest annual tuition + hostel fees.

## 3. Scholarship Ceilings & Amounts (`src/data/scholarships.ts`)
- **PM-USP Central Sector Scheme** (`https://scholarships.gov.in/`) — Confirm current family income cap (historically ₹4.5L/yr) and Board percentile cutoff.
- **AICTE Pragati & Saksham** (`https://www.aicte-india.org/`) — Confirm current annual ₹50,000 limit and eligible degree/diploma institutions.
- **DST INSPIRE-SHE** (`https://online-inspire.gov.in/`) — Confirm Class 12 top 1% board cutoff table and annual ₹80,000 disbursement rules.
- **State Post-Matric & EWS Scholarships** — Verify specific state portal URLs for the school's state (e.g., UP, Maharashtra MahaDBT, Tamil Nadu, Karnataka SSP).

## 4. Career Fee Estimates (`src/data/careersCore12.ts`, `careersPart2.ts`, `careersPart3.ts`)
- Review every career record marked `"approximate, verify"` or `"verify on official portal"` in `costRange.publicOption` and `costRange.privateOption` during annual institutional review via the `/admin` Console.
