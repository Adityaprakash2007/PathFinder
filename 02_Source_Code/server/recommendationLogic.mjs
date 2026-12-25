/**
 * Rule-Based Career Matching, RIASEC Scoring, Skill-Gap Analysis,
 * Directory Filtering & Safeguarding Classification Engine.
 * Used by Express API routes and verified directly by Node's built-in test runner.
 */

const RIASEC_ORDER = ['R', 'I', 'A', 'S', 'E', 'C'];

export function scoreCareerMatch(
  career,
  subjects = [],
  interests = [],
  budgetTier = 'moderate',
  riasecTopThree = []
) {
  let score = 40;
  const subSet = new Set(subjects.map((s) => String(s).toLowerCase().trim()).filter(Boolean));
  const intSet = new Set(interests.map((i) => String(i).toLowerCase().trim()).filter(Boolean));
  const riasecSet = new Set(
    (Array.isArray(riasecTopThree) ? riasecTopThree : [])
      .map((c) => String(c).toUpperCase().trim())
      .filter((c) => RIASEC_ORDER.includes(c))
  );

  for (const rec of career.recommendedSubjects || []) {
    const recLower = String(rec).toLowerCase();
    if ([...subSet].some((s) => recLower.includes(s) || s.includes(recLower))) {
      score += 10;
    }
  }

  for (const tag of career.interestTags || []) {
    const tagLower = String(tag).toLowerCase();
    if ([...intSet].some((i) => tagLower.includes(i) || i.includes(tagLower))) {
      score += 11;
    }
  }

  // RIASEC Holland code alignment boost
  const careerCodes = Array.isArray(career.riasecCodes) ? career.riasecCodes : [];
  let riasecBonus = 0;
  careerCodes.forEach((code, idx) => {
    const upper = String(code).toUpperCase();
    if (riasecSet.has(upper)) {
      riasecBonus += idx === 0 ? 10 : 6;
    }
  });
  score += Math.min(riasecBonus, 18);

  const budgetFit = career.costRange?.budgetFit;
  if (budgetTier === 'low' && budgetFit === 'low') {
    score += 10;
  } else if (budgetTier === 'low' && budgetFit === 'moderate') {
    score += 3;
  }

  return Math.min(score, 98);
}

export function rankCareersRuleBased(catalog, profile = {}) {
  const {
    subjects = [],
    interests = [],
    budgetTier = 'moderate',
    riasecTopThree,
    riasecResult,
  } = profile;
  const topCodes = Array.isArray(riasecTopThree)
    ? riasecTopThree
    : Array.isArray(riasecResult?.topThree)
      ? riasecResult.topThree
      : [];

  return catalog
    .map((career) => ({
      career,
      score: scoreCareerMatch(career, subjects, interests, budgetTier, topCodes),
    }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Scores a 24–36 question RIASEC quiz.
 * Supports either:
 *  - answersMap: Record<questionId, 1..5> alongside questionCatalog [{ id, code }]
 *  - entries array: Array<{ code: 'R'|'I'|'A'|'S'|'E'|'C', score: number }>
 */
export function scoreRiasecQuiz(answersInput, questionCatalog = []) {
  const scores = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };

  if (Array.isArray(answersInput)) {
    for (const item of answersInput) {
      const code = String(item?.code || '').toUpperCase();
      const val = Number(item?.score || 0);
      if (RIASEC_ORDER.includes(code) && Number.isFinite(val)) {
        scores[code] += Math.max(0, Math.min(5, val));
      }
    }
  } else if (answersInput && typeof answersInput === 'object') {
    const byId = new Map(questionCatalog.map((q) => [String(q.id), String(q.code).toUpperCase()]));
    for (const [qId, rawVal] of Object.entries(answersInput)) {
      const code = byId.get(String(qId));
      const val = Number(rawVal || 0);
      if (code && RIASEC_ORDER.includes(code) && Number.isFinite(val)) {
        scores[code] += Math.max(0, Math.min(5, val));
      }
    }
  }

  const sortedCodes = [...RIASEC_ORDER].sort((a, b) => {
    if (scores[b] !== scores[a]) return scores[b] - scores[a];
    return RIASEC_ORDER.indexOf(a) - RIASEC_ORDER.indexOf(b);
  });

  return {
    topThree: [sortedCodes[0], sortedCodes[1], sortedCodes[2]],
    scores,
    completedAt: new Date().toISOString(),
  };
}

export function calculateSkillGap(career, tickedSkills = []) {
  const coreSkills = Array.isArray(career?.coreSkills) ? career.coreSkills : [];
  const tickedNorm = new Set(tickedSkills.map((s) => String(s).toLowerCase().trim()).filter(Boolean));

  const completedSkills = [];
  const missingSkills = [];

  for (const skill of coreSkills) {
    if (tickedNorm.has(String(skill).toLowerCase().trim())) {
      completedSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  }

  const totalSkills = coreSkills.length;
  const readinessPercent =
    totalSkills === 0 ? 0 : Math.round((completedSkills.length / totalSkills) * 100);

  return {
    totalSkills,
    completedSkills,
    missingSkills,
    readinessPercent,
    freeLearningSources: Array.isArray(career?.freeLearningSources) ? career.freeLearningSources : [],
  };
}

export function filterColleges(catalog = [], filters = {}) {
  const exam = String(filters.exam || '').trim().toLowerCase();
  const state = String(filters.state || '').trim().toLowerCase();
  const feeLevel = String(filters.feeLevel || '').trim().toLowerCase();
  const type = String(filters.type || '').trim().toLowerCase();
  const q = String(filters.q || '').trim().toLowerCase();

  return catalog.filter((c) => {
    if (type && type !== 'all' && String(c.type).toLowerCase() !== type) return false;
    if (feeLevel && feeLevel !== 'all' && String(c.feeLevel).toLowerCase() !== feeLevel) return false;
    if (state && state !== 'all' && !String(c.state).toLowerCase().includes(state)) return false;
    if (exam && exam !== 'all') {
      const examsText = (c.acceptedExams || []).join(' ').toLowerCase();
      if (!examsText.includes(exam)) return false;
    }
    if (q) {
      const haystack = [c.name, c.state, ...(c.courses || []), ...(c.acceptedExams || [])]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function filterScholarships(catalog = [], filters = {}) {
  const category = String(filters.category || '').trim().toLowerCase();
  const state = String(filters.state || '').trim().toLowerCase();
  const classLevel = String(filters.classLevel || '').trim().toLowerCase();
  const q = String(filters.q || '').trim().toLowerCase();

  return catalog.filter((s) => {
    if (category && category !== 'all' && !String(s.eligibility?.category || '').toLowerCase().includes(category)) {
      return false;
    }
    if (state && state !== 'all') {
      const st = String(s.eligibility?.state || '').toLowerCase();
      if (st !== 'all india' && !st.includes(state)) return false;
    }
    if (classLevel && classLevel !== 'all' && !String(s.eligibility?.classLevel || '').toLowerCase().includes(classLevel)) {
      return false;
    }
    if (q) {
      const haystack = [
        s.name,
        s.provider,
        s.amount,
        s.eligibility?.category || '',
        s.eligibility?.state || '',
        s.eligibility?.classLevel || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function filterExams(catalog = [], filters = {}) {
  const careerId = String(filters.careerId || '').trim().toLowerCase();
  const q = String(filters.q || '').trim().toLowerCase();

  return catalog.filter((e) => {
    if (careerId && careerId !== 'all') {
      const ids = (e.relatedCareers || []).map((id) => String(id).toLowerCase());
      if (!ids.includes(careerId)) return false;
    }
    if (q) {
      const haystack = [e.name, e.conductingBody, e.eligibility, e.applicationWindow, ...(e.relatedCareers || [])]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function classifySafeguardingSignals(text = '') {
  const lower = String(text).normalize('NFC').toLowerCase();

  const urgentPatterns = [
    // English: hopelessness, self-harm, feeling a burden, abuse
    'hopeless',
    'no hope left',
    'give up on life',
    'give up',
    'end my life',
    'end it all',
    'want to die',
    'wish i was dead',
    'kill myself',
    'hurt myself',
    'harm myself',
    'self harm',
    'self-harm',
    'cut myself',
    'suicide',
    'suicidal',
    'worthless',
    'no point living',
    'no reason to live',
    'cannot cope',
    "can't cope",
    'panic attack',
    'i am a burden',
    'feel like a burden',
    'burden to my family',
    'burden on everyone',
    'better off without me',
    'not wake up',
    'abuse',
    'abused',
    'abusing me',
    'unsafe at home',
    'scared to go home',
    'beats me',
    'hits me',
    'beaten at home',
    'forced to drop out',
    'ragging',
    'severe bullying',
    // Hindi (Devanagari)
    'जीने का मन नहीं',
    'जीना नहीं चाहता',
    'जीना नहीं चाहती',
    'मर जाना चाहता',
    'मर जाना चाहती',
    'मरने का मन',
    'आत्महत्या',
    'खुद को नुकसान',
    'खुद को चोट',
    'कोई उम्मीद नहीं',
    'बिल्कुल निराश',
    'मैं बोझ हूँ',
    'सब पर बोझ',
    'परिवार पर बोझ',
    'सब खत्म करना',
    'घर में सुरक्षित नहीं',
    'घर पर मारपीट',
    'मारपीट करते',
    'बदसलूकी',
    'रैगिंग',
    'पढ़ाई छोड़ने के लिए मजबूर',
    // Hinglish
    'jeene ka man nahi',
    'jeene ka mann nahi',
    'mar jaana chahta',
    'mar jana chahta',
    'marne ka man',
    'marne ka mann',
    'aatmahatya',
    'khud ko hurt',
    'khud ko nuksan',
    'koi ummeed nahi',
    'koi umeed nahi',
    'main bojh hoon',
    'sab par bojh',
    'family par bojh',
    'ghar walon par bojh',
    'zindagi khatam',
    'zindagi bekar hai',
    'ghar pe safe nahi',
    'ghar mein maarte',
    'zindagi se haar',
    // Tamil
    'வாழ பிடிக்கவில்லை',
    'வாழ விருப்பமில்லை',
    'தற்கொலை',
    'சாகணும் போல',
    'என்னை நானே காயப்படுத்த',
    'எந்த நம்பிக்கையும் இல்லை',
    'குடும்பத்துக்கு பாரம்',
    'நான் ஒரு பாரம்',
    'வீட்டில் பாதுகாப்பில்லை',
    'அடிக்கிறார்கள்',
    'துன்புறுத்துகிறார்கள்',
    'பள்ளிக்கு போக பயமாக',
  ];

  const elevatedPatterns = [
    // English: exam-failure panic, bullying, overwhelm, financial/parental pressure
    'overwhelmed',
    'scared',
    'terrified',
    'anxious',
    'anxiety',
    'pressure from parents',
    'family pressure',
    'parental pressure',
    'cannot afford',
    'unaffordable',
    'failing',
    'failed',
    'exam failure',
    'panic about exams',
    'scared of failing',
    'afraid of failing',
    'boards panic',
    'bullied',
    'bullying',
    'being bullied',
    'teased at school',
    'mocked at school',
    'harassed at school',
    'confused and stressed',
    'deadline tomorrow',
    'lost motivation',
    'depressed',
    'crying every day',
    'cannot sleep',
    "can't sleep",
    // Hindi (Devanagari)
    'परीक्षा में फेल',
    'फेल होने का डर',
    'बोर्ड एग्जाम का डर',
    'बहुत तनाव',
    'माता-पिता का दबाव',
    'घर का दबाव',
    'पैसे नहीं हैं',
    'फीस नहीं भर सकते',
    'स्कूल में तंग',
    'मज़ाक उड़ाते हैं',
    'बुली',
    'बहुत डर लग रहा',
    'उदास हूँ',
    'नींद नहीं आ रही',
    'समझ नहीं आ रहा क्या करूँ',
    // Hinglish
    'exam me fail',
    'exam mein fail',
    'fail hone ka dar',
    'fail ho jaunga',
    'fail ho jaungi',
    'bahut tension',
    'parents ka pressure',
    'ghar ka pressure',
    'paise nahi hai',
    'fees afford nahi',
    'school mein tang',
    'mazaak udate',
    'bully karte',
    'bahut dar lag raha',
    'neend nahi aa rahi',
    'rona aa raha',
    'padhai nahi ho rahi',
    // Tamil
    'தேர்வில் தோல்வி',
    'பரீட்சை பயம்',
    'தோல்வி பயம்',
    'பயமாக இருக்கிறது',
    'பெற்றோர் அழுத்தம்',
    'குடும்ப அழுத்தம்',
    'பணம் இல்லை',
    'கட்டணம் கட்ட முடியவில்லை',
    'பள்ளியில் கேலி',
    'கிண்டல் செய்கிறார்கள்',
    'மிகவும் மன அழுத்தம்',
    'தூக்கம் வரவில்லை',
    'சோர்வாக இருக்கிறேன்',
  ];

  for (const kw of urgentPatterns) {
    if (lower.includes(kw)) {
      return {
        priority: 'URGENT',
        flaggedForHuman: true,
        reason:
          'Detected strong distress, hopelessness, bullying, or safety language requiring prompt human counsellor outreach (non-diagnostic flag).',
      };
    }
  }

  for (const kw of elevatedPatterns) {
    if (lower.includes(kw)) {
      return {
        priority: 'ELEVATED',
        flaggedForHuman: true,
        reason:
          'Detected exam-failure panic, bullying, financial constraint, or emotional overwhelm needing supportive human follow-up.',
      };
    }
  }

  return {
    priority: 'STANDARD',
    flaggedForHuman: false,
    reason: 'Standard career guidance or pathway planning request.',
  };
}

function normalizeList(arr) {
  return (Array.isArray(arr) ? arr : []).map((v) => String(v || '').toLowerCase().trim()).filter(Boolean);
}

export function rankCollegesForStudent(colleges = [], profile = {}, careersCatalog = []) {
  const state = String(profile?.state || '').toLowerCase().trim();
  const budgetTier = String(profile?.budgetTier || 'moderate').toLowerCase();
  const stream = String(profile?.stream || '').toLowerCase().trim();
  const shortlisted = new Set(normalizeList(profile?.shortlistedCareerIds));
  const interests = normalizeList(profile?.interests);
  const subjects = normalizeList(profile?.subjects);

  const careerMap = new Map((careersCatalog || []).map((c) => [String(c.id).toLowerCase(), c]));
  const targetExams = new Set();
  const targetKeywords = new Set();

  for (const cid of shortlisted) {
    const career = careerMap.get(cid);
    if (career) {
      for (const ex of career.entranceExams || []) {
        targetExams.add(String(ex).toLowerCase().split('(')[0].trim());
      }
      for (const kw of [...(career.interestTags || []), ...(career.coreSkills || []), career.title]) {
        targetKeywords.add(String(kw).toLowerCase());
      }
    }
  }

  for (const kw of [...interests, ...subjects]) {
    targetKeywords.add(kw);
  }

  return colleges
    .map((college) => {
      let score = 45;
      const reasons = [];

      const colState = String(college.state || '').toLowerCase();
      if (state && state !== 'all india' && colState.includes(state)) {
        score += 18;
        reasons.push(`Located in ${college.state}`);
      } else if (colState.includes('all india') || colState.includes('pan-india')) {
        score += 10;
        reasons.push('Open nationwide across India');
      }

      if (budgetTier === 'low') {
        if (college.feeLevel === 'low' || college.type === 'govt') {
          score += 20;
          reasons.push(college.type === 'govt' ? 'Affordable government/public tuition' : 'Low fee tier fits your budget');
        } else if (college.feeLevel === 'medium') {
          score += 5;
        }
      } else if (budgetTier === 'moderate') {
        if (college.feeLevel === 'low' || college.feeLevel === 'medium') {
          score += 12;
          reasons.push('Matches moderate budget tier');
        }
      } else {
        score += 8;
      }

      const accepted = (college.acceptedExams || []).map((e) => String(e).toLowerCase());
      const matchedExam = [...targetExams].find((tx) => accepted.some((ae) => ae.includes(tx) || tx.includes(ae)));
      if (matchedExam) {
        score += 16;
        reasons.push('Accepts entrance exam for your shortlisted career');
      }

      const coursesText = [...(college.courses || []), college.name].join(' ').toLowerCase();
      const matchedCourse = [...targetKeywords].find((kw) => kw.length >= 3 && coursesText.includes(kw));
      if (matchedCourse) {
        score += 10;
        reasons.push(`Offers courses linked to ${matchedCourse}`);
      } else if (stream && stream !== 'undecided') {
        if (
          (stream.includes('science') && /b\.tech|b\.sc|mbbs|b\.pharm|ai|data|bio/.test(coursesText)) ||
          (stream.includes('commerce') && /b\.com|bba|ca|economics|finance/.test(coursesText)) ||
          (stream.includes('arts') && /b\.a|b\.des|design|law|llb|psychology|media/.test(coursesText)) ||
          (stream.includes('vocational') && /iti|diploma|polytechnic|nsqf|apprentice/.test(coursesText))
        ) {
          score += 9;
          reasons.push(`Aligned with ${profile.stream} stream`);
        }
      }

      const matchScore = Math.min(98, score);
      const matchReason =
        reasons.length > 0
          ? reasons.slice(0, 2).join(' · ')
          : `${college.type === 'govt' ? 'Public institution' : 'Recognized institute'} (${college.state})`;

      return { item: college, matchScore, matchReason };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}

export function rankScholarshipsForStudent(scholarships = [], profile = {}) {
  const state = String(profile?.state || '').toLowerCase().trim();
  const grade = String(profile?.grade || '').toLowerCase();
  const budgetTier = String(profile?.budgetTier || 'moderate').toLowerCase();
  const stream = String(profile?.stream || '').toLowerCase();
  const constraints = String(profile?.constraints || '').toLowerCase();

  return scholarships
    .map((sch) => {
      let score = 45;
      const reasons = [];

      const schState = String(sch.eligibility?.state || '').toLowerCase();
      if (state && state !== 'all india' && schState.includes(state)) {
        score += 20;
        reasons.push(`Dedicated for ${sch.eligibility.state} students`);
      } else if (schState.includes('all india')) {
        score += 12;
        reasons.push('Available All India');
      }

      const classLevel = String(sch.eligibility?.classLevel || '').toLowerCase();
      const isSchoolGrade = grade.includes('8') || grade.includes('9') || grade.includes('10') || grade.includes('11') || grade.includes('12');
      if (
        (grade.includes('11') || grade.includes('12')) &&
        (classLevel.includes('11') || classLevel.includes('12') || classLevel.includes('post-matric') || classLevel.includes('ug'))
      ) {
        score += 15;
        reasons.push(`Covers ${profile.grade} / UG transition`);
      } else if (isSchoolGrade && (classLevel.includes('8') || classLevel.includes('9') || classLevel.includes('10') || classLevel.includes('pre-matric'))) {
        score += 15;
        reasons.push(`Open for ${profile.grade}`);
      } else if (classLevel.includes('ug') || classLevel.includes('diploma')) {
        score += 8;
      }

      const incomeText = `${sch.eligibility?.incomeLimit || ''} ${sch.eligibility?.category || ''}`.toLowerCase();
      if (budgetTier === 'low' && (incomeText.includes('lakh') || incomeText.includes('ews') || incomeText.includes('merit-cum-means') || incomeText.includes('sc/st/obc'))) {
        score += 15;
        reasons.push('Designed to ease tuition costs');
      }

      const textAll = `${sch.name} ${sch.provider} ${sch.eligibility?.category || ''}`.toLowerCase();
      if (stream.includes('science') && (textAll.includes('inspire') || textAll.includes('stem') || textAll.includes('technical') || textAll.includes('pragati'))) {
        score += 10;
        reasons.push('Supports Science / Technical study');
      }
      if ((constraints.includes('girl') || constraints.includes('female')) && textAll.includes('girl')) {
        score += 12;
        reasons.push('Dedicated support for girl students');
      }

      const matchScore = Math.min(98, score);
      const matchReason =
        reasons.length > 0
          ? reasons.slice(0, 2).join(' · ')
          : `${sch.eligibility?.classLevel || 'Student'} aid via ${sch.provider}`;

      return { item: sch, matchScore, matchReason };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}

export function rankExamsForStudent(exams = [], profile = {}, careersCatalog = []) {
  const shortlisted = new Set(normalizeList(profile?.shortlistedCareerIds));
  const stream = String(profile?.stream || '').toLowerCase();
  const riasecTop = new Set(normalizeList(profile?.riasecResult?.topThree).map((c) => c.toUpperCase()));
  const subjects = normalizeList(profile?.subjects);
  const careerMap = new Map((careersCatalog || []).map((c) => [String(c.id).toLowerCase(), c]));

  return exams
    .map((exam) => {
      let score = 45;
      const reasons = [];

      const relatedIds = normalizeList(exam.relatedCareers);
      const matchedShortlist = relatedIds.filter((cid) => shortlisted.has(cid));
      if (matchedShortlist.length > 0) {
        const titles = matchedShortlist
          .map((cid) => careerMap.get(cid)?.title)
          .filter(Boolean)
          .slice(0, 2);
        score += 28;
        reasons.push(titles.length ? `Required for shortlisted: ${titles.join(', ')}` : 'Linked to your shortlisted career');
      }

      let streamMatch = false;
      let riasecMatch = false;
      for (const cid of relatedIds) {
        const c = careerMap.get(cid);
        if (!c) continue;
        const cStream = String(c.stream || '').toLowerCase();
        if (stream && stream !== 'undecided' && (cStream.includes(stream.split(' ')[0]) || cStream.includes('any stream'))) {
          streamMatch = true;
        }
        const cSubjects = normalizeList(c.recommendedSubjects);
        if (subjects.some((s) => cSubjects.some((cs) => cs.includes(s) || s.includes(cs)))) {
          streamMatch = true;
        }
        if ((c.riasecCodes || []).some((code) => riasecTop.has(String(code).toUpperCase()))) {
          riasecMatch = true;
        }
      }

      if (streamMatch) {
        score += 12;
        reasons.push(`Fits ${profile.stream || 'your subjects'}`);
      }
      if (riasecMatch) {
        score += 10;
        reasons.push('Matches your RIASEC interest profile');
      }

      const matchScore = Math.min(98, score);
      const matchReason =
        reasons.length > 0
          ? reasons.slice(0, 2).join(' · ')
          : `Conducted by ${exam.conductingBody}`;

      return { item: exam, matchScore, matchReason };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}

export function filterCourses(catalog = [], filters = {}) {
  const level = String(filters.level || '').trim().toLowerCase();
  const categoryTag = String(filters.categoryTag || '').trim().toLowerCase();
  const budget = String(filters.budget || '').trim().toLowerCase();
  const stream = String(filters.stream || '').trim().toLowerCase();
  const careerId = String(filters.careerId || '').trim().toLowerCase();
  const q = String(filters.q || '').trim().toLowerCase();

  return catalog.filter((course) => {
    if (level && level !== 'all' && String(course.level || '').toLowerCase() !== level) {
      return false;
    }
    if (categoryTag && categoryTag !== 'all') {
      const tags = (course.categoryTags || []).map((t) => String(t).toLowerCase());
      if (!tags.includes(categoryTag)) return false;
    }
    if (budget && budget !== 'all' && String(course.approxFees?.budgetFit || '').toLowerCase() !== budget) {
      return false;
    }
    if (stream && stream !== 'all') {
      const sText = (course.streamTags || []).join(' ').toLowerCase();
      if (!sText.includes('any stream') && !sText.includes(stream)) return false;
    }
    if (careerId && careerId !== 'all') {
      const cIds = (course.relatedCareerIds || []).map((id) => String(id).toLowerCase());
      if (!cIds.includes(careerId)) return false;
    }
    if (q) {
      const haystack = [
        course.name,
        course.degreeOrQualification,
        course.level,
        course.summary,
        ...(course.streamTags || []),
        ...(course.institutions || []),
        ...(course.entranceExams || []),
        ...(course.syllabusSubjects || []),
        ...(course.skillsDeveloped || []),
        ...(course.careerOpportunities || []),
        ...(course.interestTags || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

function getStreamKeywords(stream = '') {
  const s = String(stream).toLowerCase();
  if (s.includes('pcm') || (s.includes('science') && !s.includes('pcb') && !s.includes('bio'))) {
    return ['pcm', 'science', 'math', 'any stream'];
  }
  if (s.includes('pcb') || s.includes('bio') || s.includes('medical')) {
    return ['pcb', 'biology', 'science', 'any stream'];
  }
  if (s.includes('commerce')) {
    return ['commerce', 'math', 'any stream'];
  }
  if (s.includes('arts') || s.includes('humanities')) {
    return ['arts', 'humanities', 'any stream'];
  }
  if (s.includes('vocational')) {
    return ['vocational', 'iti', 'class 10', 'any stream'];
  }
  return ['any stream'];
}

export function scoreCourseForStudent(course, profile = {}, careersCatalog = []) {
  const subjects = normalizeList(profile?.subjects);
  const interests = normalizeList(profile?.interests);
  const hobbies = normalizeList(profile?.hobbies);
  const shortlisted = new Set(normalizeList(profile?.shortlistedCareerIds));
  const savedCourses = new Set(normalizeList(profile?.savedCourseIds));
  const riasecTop = new Set(normalizeList(profile?.riasecResult?.topThree).map((c) => c.toUpperCase()));
  const budgetTier = String(profile?.budgetTier || 'moderate').toLowerCase();
  const stream = String(profile?.stream || '').toLowerCase();
  const grade = String(profile?.grade || '').toLowerCase();

  const careerMap = new Map((careersCatalog || []).map((c) => [String(c.id).toLowerCase(), c]));

  let score = 42;
  const reasons = [];

  // Stream / subject alignment
  const streamText = (course.streamTags || []).join(' ').toLowerCase();
  const streamKws = getStreamKeywords(stream);
  if (stream && stream !== 'undecided') {
    if (streamText.includes('any stream')) {
      score += 10;
      reasons.push(`Open to ${profile.stream || 'your stream'}`);
    } else if (streamKws.some((k) => k !== 'any stream' && streamText.includes(k))) {
      score += 14;
      reasons.push(`Fits ${profile.stream} background`);
    }
  }

  const courseContent = [
    ...(course.streamTags || []),
    ...(course.syllabusSubjects || []),
    ...(course.skillsDeveloped || []),
    ...(course.interestTags || []),
    course.summary || '',
  ]
    .join(' ')
    .toLowerCase();

  const matchedSubjects = subjects.filter((s) => courseContent.includes(s));
  if (matchedSubjects.length > 0) {
    score += Math.min(14, matchedSubjects.length * 7);
    reasons.push(`Builds on ${matchedSubjects.slice(0, 2).join(', ')}`);
  }

  const matchedInterests = [...interests, ...hobbies].filter((i) => i.length >= 3 && courseContent.includes(i));
  if (matchedInterests.length > 0) {
    score += Math.min(14, matchedInterests.length * 7);
    reasons.push(`Matches interest in ${matchedInterests.slice(0, 2).join(', ')}`);
  }

  // RIASEC fit
  const riasecHits = (course.riasecCodes || []).filter((code) => riasecTop.has(String(code).toUpperCase()));
  if (riasecHits.length > 0) {
    score += Math.min(14, riasecHits.length * 7);
    reasons.push(`Aligns with RIASEC (${riasecHits.join('/')})`);
  }

  // Shortlisted career connection
  const linkedShortlisted = (course.relatedCareerIds || []).filter((id) => shortlisted.has(String(id).toLowerCase()));
  if (linkedShortlisted.length > 0) {
    const cTitle = careerMap.get(String(linkedShortlisted[0]).toLowerCase())?.title;
    score += 18;
    reasons.push(cTitle ? `Direct pathway to ${cTitle}` : 'Linked to your shortlisted career');
  }

  // Budget fit
  const bFit = course.approxFees?.budgetFit || 'moderate';
  if (budgetTier === 'low') {
    if (bFit === 'low') {
      score += 14;
      reasons.push('Low-cost public/open fee options');
    } else if (bFit === 'moderate') {
      score += 4;
    }
  } else if (budgetTier === 'moderate') {
    if (bFit === 'low' || bFit === 'moderate') {
      score += 8;
    }
  } else {
    score += 6;
  }

  // Class 8–10 beginner / vocational boost
  if ((grade.includes('8') || grade.includes('9') || grade.includes('10')) && course.beginnerSuitability === 'high') {
    score += 5;
    reasons.push('Accessible entry roadmap after Class 10/12');
  }

  if (savedCourses.has(String(course.id).toLowerCase())) {
    score += 3;
  }

  const matchScore = Math.min(98, Math.max(40, Math.round(score)));
  const matchedCareers = (course.relatedCareerIds || [])
    .map((id) => careerMap.get(String(id).toLowerCase())?.title)
    .filter(Boolean)
    .slice(0, 3);

  const whyRecommended =
    reasons.length > 0
      ? reasons.slice(0, 3).join(' · ')
      : `${course.degreeOrQualification} (${course.duration}) aligned with ${course.streamTags[0] || 'multiple streams'}.`;

  return {
    course,
    matchScore,
    whyRecommended,
    categoryHighlights: course.categoryTags || [],
    matchedCareers,
  };
}

export function rankCoursesForStudent(courses = [], profile = {}, careersCatalog = []) {
  return courses
    .map((course) => scoreCourseForStudent(course, profile, careersCatalog))
    .sort((a, b) => b.matchScore - a.matchScore);
}

export function getCategorizedCourseRecommendations(courses = [], profile = {}, careersCatalog = []) {
  const ranked = rankCoursesForStudent(courses, profile, careersCatalog);
  const byTag = (tag, predicate) => {
    const tagged = ranked.filter(
      (rec) => (rec.course.categoryTags || []).includes(tag) || (predicate ? predicate(rec.course) : false)
    );
    return tagged.slice(0, 4);
  };

  return {
    topMatches: ranked.slice(0, 6),
    categories: {
      affordable: byTag('affordable', (c) => c.approxFees?.budgetFit === 'low' || c.affordabilityScore >= 8),
      beginnerFriendly: byTag('beginner-friendly', (c) => c.beginnerSuitability === 'high'),
      govtCollege: byTag('govt-college', (c) => (c.collegeIds || []).length > 0),
      emergingTech: byTag('emerging-tech'),
      alternativePathway: byTag('alternative-pathway'),
      skillVocational: byTag(
        'skill-vocational',
        (c) => c.level === 'Diploma / Polytechnic' || c.level === 'Vocational / Skill Certificate'
      ),
    },
  };
}

export function compareCoursesPersonalized(courseA, courseB, profile = {}, careersCatalog = []) {
  const scoredA = scoreCourseForStudent(courseA, profile, careersCatalog);
  const scoredB = scoreCourseForStudent(courseB, profile, careersCatalog);

  const dimensions = [
    {
      key: 'name',
      label: 'Course Name',
      courseAValue: courseA.name,
      courseBValue: courseB.name,
    },
    {
      key: 'degreeOrQualification',
      label: 'Degree / Qualification',
      courseAValue: courseA.degreeOrQualification,
      courseBValue: courseB.degreeOrQualification,
    },
    {
      key: 'institutions',
      label: 'Colleges / Institutions (Examples)',
      courseAValue: (courseA.institutions || []).join(', '),
      courseBValue: (courseB.institutions || []).join(', '),
    },
    {
      key: 'duration',
      label: 'Course Duration',
      courseAValue: courseA.duration,
      courseBValue: courseB.duration,
    },
    {
      key: 'eligibility',
      label: 'Eligibility Requirements',
      courseAValue: courseA.eligibility,
      courseBValue: courseB.eligibility,
    },
    {
      key: 'entranceExams',
      label: 'Entrance Examinations',
      courseAValue: (courseA.entranceExams || []).join(', '),
      courseBValue: (courseB.entranceExams || []).join(', '),
    },
    {
      key: 'approxFees',
      label: 'Approximate Fees (Public vs Private)',
      courseAValue: `Govt: ${courseA.approxFees.govtEstimate} | Private: ${courseA.approxFees.privateEstimate} (${courseA.approxFees.feeVerifiedNote})`,
      courseBValue: `Govt: ${courseB.approxFees.govtEstimate} | Private: ${courseB.approxFees.privateEstimate} (${courseB.approxFees.feeVerifiedNote})`,
      isApproximate: true,
    },
    {
      key: 'govtVsPrivate',
      label: 'Government vs Private Options',
      courseAValue: courseA.govtVsPrivateSummary,
      courseBValue: courseB.govtVsPrivateSummary,
    },
    {
      key: 'syllabusSubjects',
      label: 'Core Syllabus & Subjects',
      courseAValue: (courseA.syllabusSubjects || []).join(' · '),
      courseBValue: (courseB.syllabusSubjects || []).join(' · '),
    },
    {
      key: 'skillsDeveloped',
      label: 'Skills Developed',
      courseAValue: (courseA.skillsDeveloped || []).join(', '),
      courseBValue: (courseB.skillsDeveloped || []).join(', '),
    },
    {
      key: 'internshipAndPractical',
      label: 'Internship & Practical Learning',
      courseAValue: courseA.internshipAndPractical,
      courseBValue: courseB.internshipAndPractical,
    },
    {
      key: 'availableCertifications',
      label: 'Available Certifications',
      courseAValue: (courseA.availableCertifications || []).join(', '),
      courseBValue: (courseB.availableCertifications || []).join(', '),
    },
    {
      key: 'careerOpportunities',
      label: 'Career Opportunities',
      courseAValue: (courseA.careerOpportunities || []).join(', '),
      courseBValue: (courseB.careerOpportunities || []).join(', '),
    },
    {
      key: 'higherEducationOptions',
      label: 'Higher Education Opportunities',
      courseAValue: (courseA.higherEducationOptions || []).join(', '),
      courseBValue: (courseB.higherEducationOptions || []).join(', '),
    },
  ];

  // 5-question summary (objective + profile-aware, never declaring a universal winner)
  const moreAffordable =
    courseA.affordabilityScore > courseB.affordabilityScore
      ? `${courseA.name} generally offers lower public/open entry costs (${courseA.approxFees.govtEstimate}) compared with ${courseB.name}. Always compare exact college fee waivers and scholarships.`
      : courseB.affordabilityScore > courseA.affordabilityScore
        ? `${courseB.name} generally offers lower public/open entry costs (${courseB.approxFees.govtEstimate}) compared with ${courseA.name}. Always compare exact college fee waivers and scholarships.`
        : `Both ${courseA.name} and ${courseB.name} offer comparable fee tiers (${courseA.approxFees.budgetFit} budget fit in public options).`;

  const broaderCareers =
    courseA.breadthScore > courseB.breadthScore
      ? `${courseA.name} connects to a wider range of industries and postgraduate exams (${courseA.higherEducationOptions.slice(0, 2).join(', ')}), whereas ${courseB.name} is more focused on ${courseB.careerOpportunities.slice(0, 2).join(' and ')}.`
      : courseB.breadthScore > courseA.breadthScore
        ? `${courseB.name} connects to a wider range of industries and postgraduate exams (${courseB.higherEducationOptions.slice(0, 2).join(', ')}), whereas ${courseA.name} is more focused on ${courseA.careerOpportunities.slice(0, 2).join(' and ')}.`
        : `Both courses provide strong breadth into jobs and postgraduate study (${courseA.higherEducationOptions[0]} / ${courseB.higherEducationOptions[0]}).`;

  const rankBeginner = (val) => (val === 'high' ? 3 : val === 'moderate' ? 2 : 1);
  const begA = rankBeginner(courseA.beginnerSuitability);
  const begB = rankBeginner(courseB.beginnerSuitability);
  const beginnerSuitable =
    begA > begB
      ? `${courseA.name} is easier for beginners (${courseA.eligibility}), while ${courseB.name} demands stricter prerequisites (${courseB.eligibility}).`
      : begB > begA
        ? `${courseB.name} is easier for beginners (${courseB.eligibility}), while ${courseA.name} demands stricter prerequisites (${courseA.eligibility}).`
        : `Both ${courseA.name} and ${courseB.name} have similar entry expectations for a student starting out.`;

  const betterPracticalLearning =
    courseA.practicalFocusScore > courseB.practicalFocusScore
      ? `${courseA.name} places heavier weight on hands-on labs, projects, or clinical/studio hours (${courseA.internshipAndPractical}).`
      : courseB.practicalFocusScore > courseA.practicalFocusScore
        ? `${courseB.name} places heavier weight on hands-on labs, projects, or clinical/studio hours (${courseB.internshipAndPractical}).`
        : `Both programs blend practical projects/internships into the syllabus; check individual university lab schedules before applying.`;

  const profileBits = [
    profile?.grade || 'Class 11–12 student',
    profile?.stream && profile.stream !== 'Undecided' ? `${profile.stream} stream` : null,
    profile?.riasecResult?.topThree?.length ? `RIASEC ${profile.riasecResult.topThree.join('-')}` : null,
    profile?.budgetTier ? `${profile.budgetTier} budget tier` : null,
  ].filter(Boolean);

  const fitDiff = scoredA.matchScore - scoredB.matchScore;
  const profileMatchExplanation =
    Math.abs(fitDiff) <= 4
      ? `For your profile (${profileBits.join(' · ')}), both ${courseA.name} (${scoredA.matchScore}% match) and ${courseB.name} (${scoredB.matchScore}% match) align closely—choose based on whether you prefer ${courseA.skillsDeveloped.slice(0, 2).join(' & ')} vs ${courseB.skillsDeveloped.slice(0, 2).join(' & ')}.`
      : fitDiff > 0
        ? `Based on your profile (${profileBits.join(' · ')}), ${courseA.name} scores higher on immediate profile fit (${scoredA.matchScore}% vs ${scoredB.matchScore}%): ${scoredA.whyRecommended}. However, ${courseB.name} remains valuable if you prioritize ${courseB.careerOpportunities.slice(0, 2).join(' or ')}.`
        : `Based on your profile (${profileBits.join(' · ')}), ${courseB.name} scores higher on immediate profile fit (${scoredB.matchScore}% vs ${scoredA.matchScore}%): ${scoredB.whyRecommended}. However, ${courseA.name} remains valuable if you prioritize ${courseA.careerOpportunities.slice(0, 2).join(' or ')}.`;

  const courseAFitReasons = [
    scoredA.whyRecommended,
    `Practical focus ${courseA.practicalFocusScore}/10 · Public cost: ${courseA.approxFees.govtEstimate}`,
    `Leads toward: ${courseA.careerOpportunities.slice(0, 3).join(', ')}`,
  ];
  const courseBFitReasons = [
    scoredB.whyRecommended,
    `Practical focus ${courseB.practicalFocusScore}/10 · Public cost: ${courseB.approxFees.govtEstimate}`,
    `Leads toward: ${courseB.careerOpportunities.slice(0, 3).join(', ')}`,
  ];

  const headline =
    Math.abs(fitDiff) <= 4
      ? `Close fit for both pathways (${scoredA.matchScore}% vs ${scoredB.matchScore}%) — decide by learning style & entrance route`
      : fitDiff > 0
        ? `Closer match to your current profile: ${courseA.name} (${scoredA.matchScore}% vs ${scoredB.matchScore}%)`
        : `Closer match to your current profile: ${courseB.name} (${scoredB.matchScore}% vs ${scoredA.matchScore}%)`;

  const balancedGuidance = `No single degree is universally "better" for every student. Choose ${courseA.name} if you want ${courseA.summary.toLowerCase()} Choose ${courseB.name} if you prefer ${courseB.summary.toLowerCase()} Check exact university syllabi and entrance eligibility before submitting forms.`;

  return {
    courseA,
    courseB,
    dimensions,
    summary: {
      moreAffordable,
      broaderCareers,
      beginnerSuitable,
      betterPracticalLearning,
      profileMatchExplanation,
    },
    personalizedRecommendation: {
      headline,
      courseAFitScore: scoredA.matchScore,
      courseBFitScore: scoredB.matchScore,
      courseAFitReasons,
      courseBFitReasons,
      balancedGuidance,
      verificationNote:
        'Approximate tuition ranges and syllabus snapshots are compiled from UGC/AICTE/university frameworks; always verify current fees and seat rules on official portals.',
    },
  };
}

export function compareCollegesPersonalized(
  collegeA,
  collegeB,
  profile = {},
  careersCatalog = [],
  scholarshipsCatalog = []
) {
  const rankedList = rankCollegesForStudent([collegeA, collegeB], profile, careersCatalog);
  const scoreMap = new Map(rankedList.map((r) => [r.item.id, r]));
  const resA = scoreMap.get(collegeA.id) || { matchScore: 55, matchReason: collegeA.state };
  const resB = scoreMap.get(collegeB.id) || { matchScore: 55, matchReason: collegeB.state };

  const findScholarshipsForCollege = (college) => {
    const matched = (scholarshipsCatalog || []).filter((s) => {
      const schState = String(s.eligibility?.state || '').toLowerCase();
      const colState = String(college.state || '').toLowerCase();
      const stateHit = schState.includes('all india') || colState.includes('all india') || schState.includes(colState);
      const text = `${s.name} ${s.eligibility?.classLevel || ''}`.toLowerCase();
      const techHit =
        (college.courses || []).some((c) => /b\.tech|eng|diploma|iti/i.test(c)) &&
        /aicte|pragati|saksham|technical|mcm/i.test(text);
      return stateHit && (schState.includes('all india') ? techHit || /inspire|post-matric|central sector|pm-usp/i.test(text) : true);
    });
    return matched.slice(0, 4).map((s) => `${s.name} (${s.amount})`);
  };

  const scholarshipsForA = findScholarshipsForCollege(collegeA);
  const scholarshipsForB = findScholarshipsForCollege(collegeB);

  const inferEligibility = (college) => {
    const exams = (college.acceptedExams || []).join(', ');
    const courses = (college.courses || []).join(' ').toLowerCase();
    if (/neet/.test(exams.toLowerCase()) || /mbbs/.test(courses)) {
      return `Class 12 PCB + qualifying score via ${exams}`;
    }
    if (/jee|cet|tnea|wbjee/.test(exams.toLowerCase())) {
      return `Class 12 PCM (or Diploma lateral entry where applicable) via ${exams}`;
    }
    if (/iti|ncvt|polytechnic/.test(courses)) {
      return `Class 10 / Class 12 pass via ${exams}`;
    }
    if (/cuet/.test(exams.toLowerCase())) {
      return `Class 12 pass in relevant subjects via ${exams}`;
    }
    return `Check specific programme eligibility via ${exams} (official admission brochure)`;
  };

  const findRelevantCareers = (college) => {
    const cText = [...(college.courses || []), ...(college.acceptedExams || [])].join(' ').toLowerCase();
    const hits = (careersCatalog || [])
      .filter((car) => {
        const keywords = [
          car.title.split(' ')[0].toLowerCase(),
          ...(car.entranceExams || []).map((e) => e.toLowerCase().split('(')[0].trim()),
        ];
        return keywords.some((kw) => kw.length >= 3 && cText.includes(kw));
      })
      .slice(0, 4)
      .map((car) => car.title);
    return hits.length > 0 ? hits.join(', ') : 'Multiple undergraduate / diploma pathways';
  };

  const dimensions = [
    {
      key: 'locationType',
      label: 'Location & Institution Type',
      collegeAValue: `${collegeA.state} · ${collegeA.type === 'govt' ? 'Government / Public' : 'Private / Deemed'}`,
      collegeBValue: `${collegeB.state} · ${collegeB.type === 'govt' ? 'Government / Public' : 'Private / Deemed'}`,
    },
    {
      key: 'courses',
      label: 'Key Courses Offered',
      collegeAValue: (collegeA.courses || []).join(' · '),
      collegeBValue: (collegeB.courses || []).join(' · '),
    },
    {
      key: 'approxFees',
      label: 'Approximate Fee Level & Range',
      collegeAValue: `${collegeA.feeLevel.toUpperCase()} tier · ${collegeA.feeRange}`,
      collegeBValue: `${collegeB.feeLevel.toUpperCase()} tier · ${collegeB.feeRange}`,
      isApproximate: true,
    },
    {
      key: 'acceptedExams',
      label: 'Accepted Entrance Exams / Counselling',
      collegeAValue: (collegeA.acceptedExams || []).join(', '),
      collegeBValue: (collegeB.acceptedExams || []).join(', '),
    },
    {
      key: 'eligibility',
      label: 'Typical Eligibility Requirements',
      collegeAValue: inferEligibility(collegeA),
      collegeBValue: inferEligibility(collegeB),
    },
    {
      key: 'nirfRank',
      label: 'NIRF Reference (Verified Snapshot)',
      collegeAValue: collegeA.nirfRank || 'Verify on NIRF portal',
      collegeBValue: collegeB.nirfRank || 'Verify on NIRF portal',
    },
    {
      key: 'scholarships',
      label: 'Matched Scholarship Avenues',
      collegeAValue: scholarshipsForA.length ? scholarshipsForA.join('; ') : 'National Scholarship Portal (NSP) schemes',
      collegeBValue: scholarshipsForB.length ? scholarshipsForB.join('; ') : 'National Scholarship Portal (NSP) schemes',
    },
    {
      key: 'relevantCareers',
      label: 'Relevant Career Pathways',
      collegeAValue: findRelevantCareers(collegeA),
      collegeBValue: findRelevantCareers(collegeB),
    },
    {
      key: 'website',
      label: 'Official Website & Verification Date',
      collegeAValue: `${collegeA.sourceUrl} (Checked ${collegeA.lastVerified})`,
      collegeBValue: `${collegeB.sourceUrl} (Checked ${collegeB.lastVerified})`,
    },
  ];

  const diff = resA.matchScore - resB.matchScore;
  const headline =
    Math.abs(diff) <= 4
      ? `Balanced fit (${resA.matchScore}% vs ${resB.matchScore}%) — compare location, fees & accepted exams`
      : diff > 0
        ? `Closer match to your profile: ${collegeA.name} (${resA.matchScore}% vs ${resB.matchScore}%)`
        : `Closer match to your profile: ${collegeB.name} (${resB.matchScore}% vs ${resA.matchScore}%)`;

  const balancedGuidance = `Choose ${collegeA.name} if you prefer ${collegeA.type === 'govt' ? 'public university tuition' : 'private campus programs'} in ${collegeA.state} (${collegeA.feeRange}). Choose ${collegeB.name} if ${collegeB.state}, its accepted exams (${collegeB.acceptedExams.slice(0, 2).join(', ')}), or its specific degree offerings suit your plan better.`;

  return {
    collegeA,
    collegeB,
    dimensions,
    scholarshipsForA,
    scholarshipsForB,
    personalizedRecommendation: {
      headline,
      collegeAFitScore: resA.matchScore,
      collegeBFitScore: resB.matchScore,
      collegeAFitReasons: [resA.matchReason, `Fee estimate: ${collegeA.feeRange}`],
      collegeBFitReasons: [resB.matchReason, `Fee estimate: ${collegeB.feeRange}`],
      balancedGuidance,
      verificationNote:
        'Fee levels, NIRF references, and seat rules change every admission cycle. Confirm exact category cutoffs and hostel fees on the official institutional portals listed above.',
    },
  };
}


