import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSkillGap,
  classifySafeguardingSignals,
  compareCollegesPersonalized,
  compareCoursesPersonalized,
  filterColleges,
  filterCourses,
  filterExams,
  filterScholarships,
  getCategorizedCourseRecommendations,
  rankCareersRuleBased,
  rankCollegesForStudent,
  rankExamsForStudent,
  rankScholarshipsForStudent,
  scoreCareerMatch,
  scoreRiasecQuiz,
} from '../server/recommendationLogic.mjs';

const SAMPLE_CATALOG = [
  {
    id: 'bioinformatics-comp-bio',
    title: 'Bioinformatics & Computational Biology',
    recommendedSubjects: ['Biology', 'Chemistry', 'Mathematics', 'Computer Science'],
    interestTags: ['biology', 'medicine', 'coding', 'research', 'science', 'healthcare'],
    riasecCodes: ['I', 'R', 'C'],
    coreSkills: ['Python', 'Biology Foundations', 'Data Analysis', 'Statistics'],
    freeLearningSources: [{ title: 'NPTEL Bioinformatics', provider: 'NPTEL', url: 'https://nptel.ac.in/' }],
    costRange: { budgetFit: 'low' },
  },
  {
    id: 'ux-product-design',
    title: 'UX & Digital Product Design',
    recommendedSubjects: ['Fine Arts', 'Psychology', 'Computer Applications', 'English'],
    interestTags: ['design', 'art', 'creativity', 'psychology', 'technology', 'empathy'],
    riasecCodes: ['A', 'S', 'I'],
    coreSkills: ['Wireframing', 'User Research', 'Visual Design', 'Prototyping'],
    freeLearningSources: [{ title: 'SWAYAM Design Thinking', provider: 'SWAYAM', url: 'https://swayam.gov.in/' }],
    costRange: { budgetFit: 'moderate' },
  },
  {
    id: 'robotics-embedded-iot',
    title: 'Robotics, Mechatronics & Embedded IoT',
    recommendedSubjects: ['Physics', 'Mathematics', 'Computer Science', 'Electronics'],
    interestTags: ['hardware', 'robotics', 'coding', 'physics', 'engineering', 'puzzles'],
    riasecCodes: ['R', 'I'],
    coreSkills: ['C/Python', 'Circuit Basics', 'CAD', 'Microcontrollers'],
    freeLearningSources: [],
    costRange: { budgetFit: 'moderate' },
  },
];

test('rule-based matching prioritizes Bioinformatics for Biology + Coding + Low Budget student', () => {
  const ranked = rankCareersRuleBased(SAMPLE_CATALOG, {
    subjects: ['Biology', 'Chemistry'],
    interests: ['biology', 'coding', 'research'],
    budgetTier: 'low',
  });

  assert.equal(ranked[0].career.id, 'bioinformatics-comp-bio');
  assert.ok(ranked[0].score > ranked[1].score);
});

test('rule-based matching prioritizes UX Design for Arts + Psychology + Design student', () => {
  const ranked = rankCareersRuleBased(SAMPLE_CATALOG, {
    subjects: ['Psychology', 'Fine Arts', 'English'],
    interests: ['design', 'creativity', 'empathy'],
    budgetTier: 'moderate',
  });

  assert.equal(ranked[0].career.id, 'ux-product-design');
});

test('RIASEC topThree boosts careers sharing Holland codes', () => {
  const baseScore = scoreCareerMatch(SAMPLE_CATALOG[1], [], [], 'moderate', []);
  const boostedScore = scoreCareerMatch(SAMPLE_CATALOG[1], [], [], 'moderate', ['A', 'S', 'E']);
  assert.ok(boostedScore > baseScore);
});

test('scoreCareerMatch caps score at 98', () => {
  const score = scoreCareerMatch(
    SAMPLE_CATALOG[0],
    ['Biology', 'Chemistry', 'Mathematics', 'Computer Science'],
    ['biology', 'medicine', 'coding', 'research', 'science', 'healthcare'],
    'low',
    ['I', 'R', 'C']
  );
  assert.equal(score, 98);
});

test('scoreRiasecQuiz computes deterministic top 3 Holland codes from 30 questions', () => {
  const catalog = [];
  const answers = {};
  const codes = ['R', 'I', 'A', 'S', 'E', 'C'];
  let id = 1;
  for (const code of codes) {
    for (let i = 0; i < 5; i++) {
      catalog.push({ id, code });
      answers[id] = code === 'A' ? 5 : code === 'S' ? 4 : code === 'I' ? 3 : 1;
      id++;
    }
  }
  const result = scoreRiasecQuiz(answers, catalog);
  assert.deepEqual(result.topThree, ['A', 'S', 'I']);
  assert.equal(result.scores.A, 25);
  assert.equal(result.scores.S, 20);
  assert.equal(result.scores.I, 15);
});

test('calculateSkillGap calculates readiness percent and missing skills cleanly', () => {
  const gap = calculateSkillGap(SAMPLE_CATALOG[0], ['Python', 'Statistics']);
  assert.equal(gap.totalSkills, 4);
  assert.equal(gap.completedSkills.length, 2);
  assert.equal(gap.missingSkills.length, 2);
  assert.equal(gap.readinessPercent, 50);
  assert.equal(gap.freeLearningSources.length, 1);
});

test('filterColleges, filterScholarships, and filterExams filter accurately', () => {
  const colleges = [
    {
      id: 'c1',
      name: 'University of Delhi',
      state: 'Delhi',
      type: 'govt',
      courses: ['B.Sc. Computer Science'],
      acceptedExams: ['CUET-UG'],
      feeLevel: 'low',
    },
    {
      id: 'c2',
      name: 'Private Design School',
      state: 'Maharashtra',
      type: 'private',
      courses: ['B.Des UX'],
      acceptedExams: ['NID DAT'],
      feeLevel: 'high',
    },
  ];
  assert.equal(filterColleges(colleges, { exam: 'CUET-UG', feeLevel: 'low' }).length, 1);
  assert.equal(filterColleges(colleges, { state: 'Maharashtra', type: 'private' }).length, 1);

  const scholarships = [
    {
      id: 's1',
      name: 'AICTE Pragati',
      provider: 'AICTE',
      amount: '50,000',
      eligibility: { category: 'Girl Students', state: 'All India', classLevel: 'UG / Diploma' },
    },
  ];
  assert.equal(filterScholarships(scholarships, { category: 'Girl', state: 'Delhi' }).length, 1);

  const exams = [
    {
      id: 'e1',
      name: 'CUET-UG',
      conductingBody: 'NTA',
      eligibility: 'Class 12',
      applicationWindow: 'Feb-Mar',
      relatedCareers: ['bioinformatics-comp-bio'],
    },
  ];
  assert.equal(filterExams(exams, { careerId: 'bioinformatics-comp-bio' }).length, 1);
  assert.equal(filterExams(exams, { careerId: 'unknown-career' }).length, 0);
});

test('safeguarding classifier flags urgent distress cues as URGENT', () => {
  const res = classifySafeguardingSignals('I feel completely hopeless and cannot cope with exams.');
  assert.equal(res.priority, 'URGENT');
  assert.equal(res.flaggedForHuman, true);

  assert.equal(classifySafeguardingSignals('I feel like I am a burden to my family').priority, 'URGENT');
  assert.equal(classifySafeguardingSignals('My uncle beats me and it is unsafe at home').priority, 'URGENT');
  assert.equal(classifySafeguardingSignals('अब जीने का मन नहीं करता, मैं परिवार पर बोझ हूँ').priority, 'URGENT');
  assert.equal(classifySafeguardingSignals('Mujhe jeene ka mann nahi, main sab par bojh hoon').priority, 'URGENT');
  assert.equal(classifySafeguardingSignals('எந்த நம்பிக்கையும் இல்லை, வாழ பிடிக்கவில்லை').priority, 'URGENT');
});

test('safeguarding classifier flags parental, exam-failure panic, bullying, and financial stress as ELEVATED', () => {
  const res = classifySafeguardingSignals('There is heavy pressure from parents and we cannot afford private fees.');
  assert.equal(res.priority, 'ELEVATED');
  assert.equal(res.flaggedForHuman, true);

  assert.equal(classifySafeguardingSignals('I am scared of failing my Class 12 board exam').priority, 'ELEVATED');
  assert.equal(classifySafeguardingSignals('Some seniors are bullying and mocking me at school').priority, 'ELEVATED');
  assert.equal(classifySafeguardingSignals('परीक्षा में फेल होने का बहुत डर लग रहा है').priority, 'ELEVATED');
  assert.equal(classifySafeguardingSignals('Exam mein fail hone ka dar hai aur school mein tang karte hain').priority, 'ELEVATED');
  assert.equal(classifySafeguardingSignals('தேர்வில் தோல்வி பயமாக இருக்கிறது, பெற்றோர் அழுத்தம் அதிகம்').priority, 'ELEVATED');
});

test('safeguarding classifier marks routine career queries as STANDARD', () => {
  const res = classifySafeguardingSignals('Which entrance exams are needed for UX design after Class 12?');
  assert.equal(res.priority, 'STANDARD');
  assert.equal(res.flaggedForHuman, false);
});

test('smart matching ranks colleges, scholarships, and exams using state, budget, and shortlist', () => {
  const profile = {
    state: 'Tamil Nadu',
    budgetTier: 'low',
    grade: 'Class 12',
    stream: 'Science (PCM / PCB)',
    shortlistedCareerIds: ['bioinformatics-comp-bio'],
    riasecResult: { topThree: ['I', 'R', 'C'] },
    subjects: ['Biology', 'Computer Science'],
    interests: ['coding'],
  };
  const careers = [
    {
      id: 'bioinformatics-comp-bio',
      title: 'Bioinformatics & Computational Biology',
      stream: 'Science',
      entranceExams: ['CUET-UG'],
      recommendedSubjects: ['Biology', 'Computer Science'],
      interestTags: ['biology', 'coding'],
      coreSkills: ['Python'],
      riasecCodes: ['I', 'R', 'C'],
    },
  ];
  const colleges = [
    {
      id: 'c-priv',
      name: 'Expensive Private Institute',
      state: 'Maharashtra',
      type: 'private',
      courses: ['BBA'],
      acceptedExams: ['SET'],
      feeLevel: 'high',
    },
    {
      id: 'c-tn',
      name: 'Anna University Public Biotech',
      state: 'Tamil Nadu',
      type: 'govt',
      courses: ['B.Sc. Bioinformatics', 'Computer Science'],
      acceptedExams: ['CUET-UG'],
      feeLevel: 'low',
    },
  ];
  const rankedColleges = rankCollegesForStudent(colleges, profile, careers);
  assert.equal(rankedColleges[0].item.id, 'c-tn');
  assert.ok(rankedColleges[0].matchScore > rankedColleges[1].matchScore);
  assert.ok(rankedColleges[0].matchReason.includes('Tamil Nadu'));

  const scholarships = [
    {
      id: 's1',
      name: 'NSP Post-Matric Scholarship',
      provider: 'Govt of India',
      eligibility: { category: 'SC/ST/OBC/EWS', incomeLimit: '2.5 Lakh', state: 'All India', classLevel: 'Class 11–12 / UG' },
    },
    {
      id: 's2',
      name: 'TN Chief Minister Fellowship',
      provider: 'Govt of Tamil Nadu',
      eligibility: { category: 'Merit-cum-Means', incomeLimit: '3 Lakh', state: 'Tamil Nadu', classLevel: 'Class 12 / UG' },
    },
  ];
  const rankedSch = rankScholarshipsForStudent(scholarships, profile);
  assert.equal(rankedSch[0].item.id, 's2');
  assert.ok(rankedSch[0].matchReason.length > 5);

  const exams = [
    { id: 'e-law', name: 'CLAT', conductingBody: 'Consortium', relatedCareers: ['corporate-law'] },
    { id: 'e-cuet', name: 'CUET-UG', conductingBody: 'NTA', relatedCareers: ['bioinformatics-comp-bio'] },
  ];
  const rankedExams = rankExamsForStudent(exams, profile, careers);
  assert.equal(rankedExams[0].item.id, 'e-cuet');
  assert.ok(rankedExams[0].matchReason.includes('Bioinformatics'));
});

test('filterCourses, getCategorizedCourseRecommendations, compareCoursesPersonalized, and compareCollegesPersonalized work accurately', () => {
  const sampleCourses = [
    {
      id: 'bca',
      name: 'Bachelor of Computer Applications (BCA)',
      degreeOrQualification: 'B.C.A.',
      level: 'Undergraduate Degree',
      streamTags: ['Any Stream', 'Commerce', 'Science'],
      institutions: ['DU / IPU', 'IGNOU'],
      collegeIds: ['c-govt'],
      duration: '3 Years',
      eligibility: 'Class 12 passed (any stream at many universities)',
      entranceExams: ['CUET-UG', 'IPU CET'],
      approxFees: {
        govtEstimate: 'Approx. 12,000-45,000/yr',
        privateEstimate: 'Approx. 90,000-2L/yr',
        budgetFit: 'low',
        feeVerifiedNote: 'Verify on portal',
      },
      govtVsPrivateSummary: 'IGNOU and state universities are very affordable.',
      syllabusSubjects: ['Python', 'Java', 'DBMS', 'Web Development'],
      skillsDeveloped: ['Application Coding', 'SQL', 'Web Basics'],
      internshipAndPractical: 'High lab and final-year project focus',
      availableCertifications: ['NPTEL Java'],
      careerOpportunities: ['Software Developer', 'QA Analyst'],
      relatedCareerIds: ['bioinformatics-comp-bio'],
      higherEducationOptions: ['MCA', 'MBA'],
      riasecCodes: ['I', 'R', 'C'],
      interestTags: ['coding', 'software'],
      categoryTags: ['affordable', 'beginner-friendly', 'govt-college'],
      beginnerSuitability: 'high',
      practicalFocusScore: 8,
      affordabilityScore: 8,
      breadthScore: 8,
      summary: 'applied coding degree open across streams.',
    },
    {
      id: 'bsc-cs',
      name: 'B.Sc. Computer Science',
      degreeOrQualification: 'B.Sc. (Hons.) Computer Science',
      level: 'Undergraduate Degree',
      streamTags: ['Science (PCM)'],
      institutions: ['University of Delhi', 'Jadavpur University'],
      collegeIds: ['c-govt'],
      duration: '3 Years',
      eligibility: 'Class 12 with Mathematics',
      entranceExams: ['CUET-UG'],
      approxFees: {
        govtEstimate: 'Approx. 10,000-30,000/yr',
        privateEstimate: 'Approx. 70,000-1.6L/yr',
        budgetFit: 'low',
        feeVerifiedNote: 'Verify on portal',
      },
      govtVsPrivateSummary: 'Central and state universities provide strong math+CS foundations.',
      syllabusSubjects: ['Discrete Mathematics', 'Algorithms', 'Operating Systems'],
      skillsDeveloped: ['Algorithms', 'Math Modeling', 'Systems Coding'],
      internshipAndPractical: 'Balances theory and lab coursework',
      availableCertifications: ['NPTEL Algorithms'],
      careerOpportunities: ['Software Engineer', 'Data Analyst', 'Research Assistant'],
      relatedCareerIds: ['bioinformatics-comp-bio'],
      higherEducationOptions: ['M.Sc. CS', 'MCA', 'M.Tech'],
      riasecCodes: ['I', 'C', 'R'],
      interestTags: ['math', 'algorithms', 'coding'],
      categoryTags: ['affordable', 'govt-college', 'emerging-tech'],
      beginnerSuitability: 'moderate',
      practicalFocusScore: 7,
      affordabilityScore: 9,
      breadthScore: 9,
      summary: 'theoretical and mathematical computing degree.',
    },
  ];

  assert.equal(filterCourses(sampleCourses, { categoryTag: 'beginner-friendly' }).length, 1);
  assert.equal(filterCourses(sampleCourses, { q: 'algorithms' }).length, 1);

  const profile = {
    grade: 'Class 12',
    stream: 'Science (PCM)',
    subjects: ['Mathematics', 'Computer Science'],
    interests: ['coding', 'algorithms'],
    budgetTier: 'low',
    riasecResult: { topThree: ['I', 'C', 'R'] },
    shortlistedCareerIds: ['bioinformatics-comp-bio'],
  };

  const catRecs = getCategorizedCourseRecommendations(sampleCourses, profile, SAMPLE_CATALOG);
  assert.equal(catRecs.topMatches.length, 2);
  assert.ok(catRecs.categories.affordable.length >= 1);
  assert.ok(catRecs.categories.beginnerFriendly.length >= 1);

  const courseCmp = compareCoursesPersonalized(sampleCourses[0], sampleCourses[1], profile, SAMPLE_CATALOG);
  assert.equal(courseCmp.dimensions.length, 14);
  assert.ok(courseCmp.summary.moreAffordable.includes('B.Sc. Computer Science'));
  assert.ok(courseCmp.summary.beginnerSuitable.includes('BCA'));
  assert.ok(courseCmp.summary.betterPracticalLearning.includes('BCA'));
  assert.ok(courseCmp.personalizedRecommendation.balancedGuidance.includes('No single degree is universally'));

  const colleges = [
    {
      id: 'c-govt',
      name: 'University of Delhi (North Campus)',
      state: 'Delhi',
      type: 'govt',
      courses: ['B.Sc. Computer Science', 'B.Com (Hons)'],
      acceptedExams: ['CUET-UG'],
      feeLevel: 'low',
      feeRange: '15,000 - 30,000/yr',
      nirfRank: 'Top 15 University (NIRF)',
      sourceUrl: 'https://admission.uod.ac.in/',
      lastVerified: '2026-02',
    },
    {
      id: 'c-priv',
      name: 'Symbiosis International University',
      state: 'Maharashtra',
      type: 'private',
      courses: ['BCA', 'BBA', 'B.Des'],
      acceptedExams: ['SET'],
      feeLevel: 'high',
      feeRange: '2.2L - 3.5L/yr',
      nirfRank: 'Top 50 University (NIRF)',
      sourceUrl: 'https://siu.edu.in/',
      lastVerified: '2026-02',
    },
  ];
  const scholarships = [
    {
      id: 's1',
      name: 'Central Sector Scholarship (PM-USP)',
      provider: 'Ministry of Education',
      amount: '12,000 - 20,000/yr',
      eligibility: { category: 'Merit', incomeLimit: '4.5 Lakh', state: 'All India', classLevel: 'UG' },
    },
  ];

  const colCmp = compareCollegesPersonalized(colleges[0], colleges[1], profile, SAMPLE_CATALOG, scholarships);
  assert.equal(colCmp.dimensions.length, 9);
  assert.ok(colCmp.personalizedRecommendation.collegeAFitScore >= colCmp.personalizedRecommendation.collegeBFitScore);
  assert.ok(colCmp.scholarshipsForA.length >= 1);
});

