import { jsPDF } from 'jspdf';
import { RIASEC_DESCRIPTIONS_I18N } from '../data/riasecQuiz';
import {
  CareerRecommendation,
  CollegeComparisonResult,
  CollegeItem,
  CourseComparisonResult,
  CourseItem,
  LanguageCode,
  SavedComparison,
  SavedRoadmap,
  ScholarshipItem,
  StudentProfile,
} from '../types/pathfinder';

const fontBase64Cache = new Map<string, string>();

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return btoa(parts.join(''));
}

async function loadUnicodeFontForLanguage(
  doc: jsPDF,
  language: LanguageCode
): Promise<string> {
  if (language === 'en') return 'helvetica';

  const fontMeta =
    language === 'hi'
      ? {
          fileName: 'NotoSansDevanagari-Regular.ttf',
          family: 'NotoSansDevanagari',
          url: '/fonts/NotoSansDevanagari-Regular.ttf',
        }
      : {
          fileName: 'NotoSansTamil-Regular.ttf',
          family: 'NotoSansTamil',
          url: '/fonts/NotoSansTamil-Regular.ttf',
        };

  try {
    let base64 = fontBase64Cache.get(fontMeta.fileName);
    if (!base64) {
      const response = await fetch(fontMeta.url);
      if (!response.ok) return 'helvetica';
      const buffer = await response.arrayBuffer();
      base64 = arrayBufferToBase64(buffer);
      fontBase64Cache.set(fontMeta.fileName, base64);
    }
    doc.addFileToVFS(fontMeta.fileName, base64);
    doc.addFont(fontMeta.fileName, fontMeta.family, 'normal');
    doc.addFont(fontMeta.fileName, fontMeta.family, 'bold');
    return fontMeta.family;
  } catch {
    return 'helvetica';
  }
}

interface PdfLabels {
  title: string;
  subtitlePrefix: string;
  subtitleSuffix: string;
  s1Title: string;
  student: string;
  academicStage: string;
  stream: string;
  subjects: string;
  interests: string;
  notSpecified: string;
  exploringOpenly: string;
  practicalContext: string;
  budgetSensitivity: string;
  guestSession: string;
  s2Title: string;
  topThreeLabel: string;
  scoresWord: string;
  quizIncomplete: string;
  s3Title: string;
  matchLabel: string;
  whyFits: string;
  eligibilityCost: string;
  alternativeRoute: string;
  noRecs: string;
  s4Title: string;
  pathwayLabel: string;
  milestonesCompleted: string;
  doneMark: string;
  nextMark: string;
  noRoadmaps: string;
  s5Title: string;
  verifyPortalNote: string;
  s6Title: string;
  steps: string[];
  disclaimer: string;
}

const PDF_LABELS: Record<LanguageCode, PdfLabels> = {
  en: {
    title: 'PathFinder — Student Career Exploration Report',
    subtitlePrefix: 'Generated on',
    subtitleSuffix: 'Explainable Career Guidance',
    s1Title: '1. Student Profile Summary',
    student: 'Student:',
    academicStage: 'Academic Stage:',
    stream: 'Stream:',
    subjects: 'Current Subjects:',
    interests: 'Interests:',
    notSpecified: 'Not specified',
    exploringOpenly: 'Exploring openly',
    practicalContext: 'Practical Context:',
    budgetSensitivity: 'budget sensitivity',
    guestSession: 'Guest exploration session (no personal profile saved yet).',
    s2Title: '2. Career Interest Quiz Result (Not a Psychological Test)',
    topThreeLabel: 'Top 3 Holland Codes:',
    scoresWord: 'Scores',
    quizIncomplete:
      'Career Interest Quiz not completed yet. Take the 30-question RIASEC quiz inside PathFinder for interest-weighted matching.',
    s3Title: '3. Top Career Matches & Explainable Reasons',
    matchLabel: '% match',
    whyFits: 'Why It Fits:',
    eligibilityCost: 'Eligibility & Cost (verify on official site):',
    alternativeRoute: 'Alternative Route:',
    noRecs:
      'Generate AI or Rule-Based Career Matches in the Discover tab to include your personalized career explanations here.',
    s4Title: '4. Saved Career Roadmaps & Milestones',
    pathwayLabel: 'Pathway:',
    milestonesCompleted: 'milestones completed',
    doneMark: '[Done]',
    nextMark: '[Next]',
    noRoadmaps: 'No saved roadmaps yet. Save a pathway from Discover or Careers Explorer to track milestones.',
    s5Title: '5. Key Indian Scholarships & Financial Aid (Verify on Official Portals)',
    verifyPortalNote: 'Verify current annual deadlines & income caps on official .gov.in portal.',
    s6Title: '6. Practical Next Steps',
    steps: [
      '1. Shortlist 2-3 careers and review their Class 11-12 subject eligibility.',
      '2. Check missing skills in the Skill-Gap Analyzer and start one free NPTEL/SWAYAM course.',
      '3. Verify entrance exam dates, fees, and NIRF/scholarship figures on official NTA/institute sites.',
      '4. Share this summary with your parents/guardians or a school counsellor to discuss realistic routes.',
    ],
    disclaimer:
      'Guidance Disclaimer: This PathFinder report is for educational career exploration only. It is not a psychological assessment, diagnostic evaluation, or guarantee of admission or employment, and does not replace advice from a qualified school counsellor. Verify all fees, ranks, scholarships, and exam dates on official portals.',
  },
  hi: {
    title: 'PathFinder — छात्र करियर अन्वेषण रिपोर्ट',
    subtitlePrefix: 'निर्मित दिनांक',
    subtitleSuffix: 'स्पष्ट छात्र करियर मार्गदर्शन',
    s1Title: '1. छात्र प्रोफ़ाइल सारांश',
    student: 'छात्र:',
    academicStage: 'शैक्षणिक स्तर:',
    stream: 'स्ट्रीम:',
    subjects: 'वर्तमान विषय:',
    interests: 'रुचियाँ:',
    notSpecified: 'निर्दिष्ट नहीं',
    exploringOpenly: 'खुले विकल्प देख रहे हैं',
    practicalContext: 'व्यावहारिक स्थिति:',
    budgetSensitivity: 'बजट प्राथमिकता',
    guestSession: 'अतिथि सत्र (अभी कोई व्यक्तिगत प्रोफ़ाइल सहेजी नहीं गई है)।',
    s2Title: '2. करियर रुचि क्विज़ परिणाम (कोई मनोवैज्ञानिक परीक्षण नहीं)',
    topThreeLabel: 'शीर्ष 3 हॉलैंड कोड:',
    scoresWord: 'अंक',
    quizIncomplete:
      'करियर रुचि क्विज़ अभी पूरा नहीं हुआ है। सटीक मिलान के लिए PathFinder में 30-प्रश्न RIASEC क्विज़ लें।',
    s3Title: '3. शीर्ष करियर मिलान और स्पष्ट कारण',
    matchLabel: '% मिलान',
    whyFits: 'यह क्यों उपयुक्त है:',
    eligibilityCost: 'पात्रता और अनुमानित शुल्क (आधिकारिक साइट पर सत्यापित करें):',
    alternativeRoute: 'वैकल्पिक / किफ़ायती मार्ग:',
    noRecs:
      'व्यक्तिगत करियर विवरण शामिल करने के लिए Discover टैब में करियर मिलान तैयार करें।',
    s4Title: '4. सहेजे गए करियर रोडमैप और चरण',
    pathwayLabel: 'मार्ग:',
    milestonesCompleted: 'चरण पूर्ण',
    doneMark: '[पूर्ण]',
    nextMark: '[अगला]',
    noRoadmaps: 'अभी कोई रोडमैप सहेजा नहीं गया है। चरण ट्रैक करने के लिए एक करियर रोडमैप सहेजें।',
    s5Title: '5. प्रमुख भारतीय छात्रवृत्तियाँ (आधिकारिक पोर्टल पर सत्यापित करें)',
    verifyPortalNote: 'वर्तमान अंतिम तिथि और आय सीमा की पुष्टि आधिकारिक .gov.in पोर्टल पर करें।',
    s6Title: '6. अगले व्यावहारिक कदम',
    steps: [
      '1. 2-3 करियर शॉर्टलिस्ट करें और कक्षा 11-12 के आवश्यक विषयों की जाँच करें।',
      '2. स्किल-गैप विश्लेषक में कमियाँ देखें और एक मुफ़्त NPTEL/SWAYAM कोर्स शुरू करें।',
      '3. सभी प्रवेश परीक्षा तिथियाँ, कॉलेज फ़ीस और छात्रवृत्ति शर्तें आधिकारिक साइट पर सत्यापित करें।',
      '4. इस रिपोर्ट को अपने माता-पिता/अभिभावक या स्कूल काउंसलर के साथ साझा करें।',
    ],
    disclaimer:
      'मार्गदर्शन अस्वीकरण: यह PathFinder रिपोर्ट केवल शैक्षणिक करियर अन्वेषण के लिए है। यह कोई मनोवैज्ञानिक मूल्यांकन या प्रवेश की गारंटी नहीं है, और योग्य काउंसलर की सलाह का विकल्प नहीं है। कृपया सभी शुल्क, रैंक, छात्रवृत्ति और परीक्षा तिथियाँ आधिकारिक वेबसाइट पर सत्यापित करें।',
  },
  ta: {
    title: 'PathFinder — மாணவர் தொழில் ஆய்வு அறிக்கை',
    subtitlePrefix: 'உருவாக்கப்பட்ட தேதி',
    subtitleSuffix: 'தெளிவான தொழில் வழிகாட்டுதல்',
    s1Title: '1. மாணவர் சுயவிவரச் சுருக்கம்',
    student: 'மாணவர்:',
    academicStage: 'கல்வி நிலை:',
    stream: 'பிரிவு:',
    subjects: 'தற்போதைய பாடங்கள்:',
    interests: 'ஆர்வங்கள்:',
    notSpecified: 'குறிப்பிடப்படவில்லை',
    exploringOpenly: 'பொதுவான ஆய்வு',
    practicalContext: 'நடைமுறை சூழல்:',
    budgetSensitivity: 'பட்ஜெட் நிலை',
    guestSession: 'விருந்தினர் அமர்வு (தனிப்பட்ட சுயவிவரம் இன்னும் சேமிக்கப்படவில்லை).',
    s2Title: '2. தொழில் ஆர்வ வினாடி வினா முடிவு (உளவியல் சோதனை அல்ல)',
    topThreeLabel: 'முதல் 3 ஹாலண்ட் குறியீடுகள்:',
    scoresWord: 'மதிப்பெண்கள்',
    quizIncomplete:
      'ஆர்வ வினாடி வினா இன்னும் முடிக்கப்படவில்லை. சிறந்த பொருத்தத்திற்கு PathFinder-இல் 30-கேள்வி RIASEC வினாடி வினாவை எடுக்கவும்.',
    s3Title: '3. சிறந்த தொழில் பொருத்தங்களும் காரணங்களும்',
    matchLabel: '% பொருத்தம்',
    whyFits: 'ஏன் பொருந்துகிறது:',
    eligibilityCost: 'தகுதி & கட்டண மதிப்பீடு (அதிகாரப்பூர்வ தளத்தில் சரிபார்க்கவும்):',
    alternativeRoute: 'மாற்று / குறைந்த செலவுப் பாதை:',
    noRecs:
      'உங்கள் தனிப்பயனாக்கப்பட்ட தொழில் பரிந்துரைகளைச் சேர்க்க Discover பகுதியில் பொருத்தங்களை உருவாக்கவும்.',
    s4Title: '4. சேமிக்கப்பட்ட தொழில் வழிகாட்டிகள் & மைல்கற்கள்',
    pathwayLabel: 'பாதை:',
    milestonesCompleted: 'மைல்கற்கள் முடிந்தன',
    doneMark: '[முடிந்தது]',
    nextMark: '[அடுத்து]',
    noRoadmaps: 'இதுவரை வழிகாட்டி எதுவும் சேமிக்கப்படவில்லை. மைல்கற்களைக் கண்காணிக்க ஒன்றைச் சேமிக்கவும்.',
    s5Title: '5. முக்கிய இந்திய கல்வி உதவித்தொகைகள் (அதிகாரப்பூர்வ தளத்தில் சரிபார்க்கவும்)',
    verifyPortalNote: 'நடப்பு ஆண்டு காலக்கெடு மற்றும் வருமான வரம்பை .gov.in தளத்தில் சரிபார்க்கவும்.',
    s6Title: '6. அடுத்த நடைமுறை படிகள்',
    steps: [
      '1. 2-3 தொழில்களைத் தேர்ந்தெடுத்து 11-12 பாடத் தகுதிகளைச் சரிபார்க்கவும்.',
      '2. திறன் இடைவெளி பகுதியில் உள்ள இடைவெளிகளைப் பார்த்து இலவச NPTEL/SWAYAM பாடத்தைத் தொடங்கவும்.',
      '3. தேர்வுத் தேதிகள், கட்டணங்கள், NIRF மற்றும் உதவித்தொகை தகவல்களை அதிகாரப்பூர்வ தளங்களில் சரிபார்க்கவும்.',
      '4. இந்த அறிக்கையை உங்கள் பெற்றோர்/பாதுகாவலர் அல்லது பள்ளி ஆலோசகருடன் பகிரவும்.',
    ],
    disclaimer:
      'வழிகாட்டுதல் அறிவிப்பு: இந்த PathFinder அறிக்கை கல்வித் தொழில் ஆய்விற்காக மட்டுமே. இது உளவியல் மதிப்பீடு அல்லது சேர்க்கை உத்தரவாதம் அல்ல; தகுதியான பள்ளி ஆலோசகரின் ஆலோசனைக்கு மாற்றாகாது. அனைத்து கட்டணங்கள், தரவரிசைகள், உதவித்தொகை மற்றும் தேர்வுத் தேதிகளை அதிகாரப்பூர்வ இணையதளங்களில் சரிபார்க்கவும்.',
  },
};

export async function downloadStudentCareerPdf(params: {
  profile: StudentProfile | null;
  recommendations: CareerRecommendation[];
  roadmaps: SavedRoadmap[];
  scholarships: ScholarshipItem[];
  language?: LanguageCode;
  savedCourses?: CourseItem[];
  savedColleges?: CollegeItem[];
  courseComparisons?: SavedComparison[];
  collegeComparisons?: SavedComparison[];
  skillReadinessPercent?: number;
}) {
  const language: LanguageCode = params.language || params.profile?.preferredLanguage || 'en';
  const labels = PDF_LABELS[language];
  const riasecDescriptions = RIASEC_DESCRIPTIONS_I18N[language];

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const activeFont = await loadUnicodeFontForLanguage(doc, language);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 48;

  const ensureSpace = (needed = 40) => {
    if (y + needed > pageHeight - 64) {
      doc.addPage();
      y = 48;
    }
  };

  const writeHeading = (text: string) => {
    ensureSpace(34);
    doc.setFont(activeFont, 'bold');
    doc.setFontSize(13);
    doc.setTextColor(46, 86, 150); // #2E5696
    doc.text(text, margin, y);
    y += 8;
    doc.setDrawColor(226, 232, 240); // #E2E8F0
    doc.line(margin, y, pageWidth - margin, y);
    y += 16;
  };

  const writeBody = (text: string, boldPrefix?: string) => {
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59); // #1E293B
    const fullText = boldPrefix ? `${boldPrefix} ${text}` : text;
    const lines = doc.splitTextToSize(fullText, maxWidth) as string[];
    ensureSpace(lines.length * 14 + 6);
    doc.setFont(activeFont, 'normal');
    doc.text(lines, margin, y);
    y += lines.length * 14 + 4;
  };

  // Title Banner
  doc.setFillColor(46, 86, 150); // #2E5696
  doc.rect(0, 0, pageWidth, 82, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont(activeFont, 'bold');
  doc.setFontSize(17);
  doc.text(labels.title, margin, 36);
  doc.setFont(activeFont, 'normal');
  doc.setFontSize(10);
  const dateText = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  doc.text(`${labels.subtitlePrefix} ${dateText}  |  ${labels.subtitleSuffix}`, margin, 58);
  y = 108;

  // 1. Profile Summary
  writeHeading(labels.s1Title);
  if (params.profile) {
    writeBody(params.profile.name, labels.student);
    writeBody(`${params.profile.grade} · ${labels.stream} ${params.profile.stream}`, labels.academicStage);
    writeBody(
      params.profile.subjects.length ? params.profile.subjects.join(', ') : labels.notSpecified,
      labels.subjects
    );
    writeBody(
      params.profile.interests.length ? params.profile.interests.join(', ') : labels.exploringOpenly,
      labels.interests
    );
    writeBody(
      `${params.profile.budgetTier.toUpperCase()} ${labels.budgetSensitivity}${params.profile.constraints ? ` — ${params.profile.constraints}` : ''}`,
      labels.practicalContext
    );
  } else {
    writeBody(labels.guestSession);
  }
  y += 6;

  // 2. RIASEC Result
  writeHeading(labels.s2Title);
  if (params.profile?.riasecResult) {
    const { topThree, scores } = params.profile.riasecResult;
    const codeStr = topThree.join(' - ');
    writeBody(
      `${codeStr} (${labels.scoresWord} — R:${scores.R}, I:${scores.I}, A:${scores.A}, S:${scores.S}, E:${scores.E}, C:${scores.C})`,
      labels.topThreeLabel
    );
    topThree.forEach((code) => {
      const desc = riasecDescriptions[code];
      writeBody(`${desc.name}: ${desc.summary}`);
    });
  } else {
    writeBody(labels.quizIncomplete);
  }
  y += 6;

  // 3. Top Matched Careers
  writeHeading(labels.s3Title);
  if (params.recommendations.length > 0) {
    params.recommendations.slice(0, 4).forEach((rec, idx) => {
      writeBody(
        `${rec.career.title} (${rec.matchScore}${labels.matchLabel} · ${rec.career.category})`,
        `${idx + 1}.`
      );
      writeBody(rec.whyItFits, labels.whyFits);
      writeBody(rec.practicalNote, labels.eligibilityCost);
      writeBody(rec.suggestedAlternative, labels.alternativeRoute);
      y += 4;
    });
  } else {
    writeBody(labels.noRecs);
  }
  y += 6;

  // 4. Saved Roadmaps
  writeHeading(labels.s4Title);
  if (params.roadmaps.length > 0) {
    params.roadmaps.slice(0, 3).forEach((rm) => {
      const completed = rm.completedSteps?.length || 0;
      const total = rm.steps.length;
      writeBody(
        `${rm.careerTitle} (${completed}/${total} ${labels.milestonesCompleted})`,
        labels.pathwayLabel
      );
      rm.steps.forEach((step, idx) => {
        const doneMark = rm.completedSteps?.includes(idx) ? labels.doneMark : labels.nextMark;
        writeBody(`${doneMark} ${step.phase}: ${step.title} (${step.timeline})`);
      });
      y += 4;
    });
  } else {
    writeBody(labels.noRoadmaps);
  }
  y += 6;

  // 5. Relevant Scholarships
  writeHeading(labels.s5Title);
  params.scholarships.slice(0, 5).forEach((s) => {
    writeBody(`${s.name} — ${s.amount} (${s.officialUrl})`);
  });
  writeBody(labels.verifyPortalNote);
  y += 6;

  // 6. Next Steps & Mandatory Disclaimer
  if (
    (params.savedCourses && params.savedCourses.length > 0) ||
    (params.savedColleges && params.savedColleges.length > 0) ||
    (params.courseComparisons && params.courseComparisons.length > 0) ||
    (params.collegeComparisons && params.collegeComparisons.length > 0) ||
    params.skillReadinessPercent !== undefined
  ) {
    writeHeading('Saved Courses, Colleges & Comparison History');
    if (params.skillReadinessPercent !== undefined) {
      writeBody(`${params.skillReadinessPercent}% average core-skill readiness across tracked careers.`, 'Skill Readiness:');
    }
    if (params.savedCourses?.length) {
      writeBody(params.savedCourses.map((c) => `${c.name} (${c.duration})`).join('; '), 'Saved Courses:');
    }
    if (params.savedColleges?.length) {
      writeBody(params.savedColleges.map((c) => `${c.name} (${c.state})`).join('; '), 'Saved Colleges:');
    }
    if (params.courseComparisons?.length) {
      writeBody(
        params.courseComparisons.slice(0, 4).map((c) => `${c.itemATitle} vs ${c.itemBTitle}`).join('; '),
        'Course Comparisons:'
      );
    }
    if (params.collegeComparisons?.length) {
      writeBody(
        params.collegeComparisons.slice(0, 4).map((c) => `${c.itemATitle} vs ${c.itemBTitle}`).join('; '),
        'College Comparisons:'
      );
    }
    y += 6;
  }

  writeHeading(labels.s6Title);
  labels.steps.forEach((line) => writeBody(line));

  // Footer disclaimer on last page
  ensureSpace(64);
  y += 10;
  doc.setFont(activeFont, 'bold');
  doc.setFontSize(8.5);
  const dLines = doc.splitTextToSize(labels.disclaimer, maxWidth - 16) as string[];
  const boxHeight = Math.max(48, dLines.length * 12 + 18);
  doc.setFillColor(244, 247, 251); // #F4F7FB
  doc.rect(margin, y, maxWidth, boxHeight, 'F');
  doc.setTextColor(71, 85, 105); // #475569
  doc.text(dLines, margin + 8, y + 14);

  const safeName = (params.profile?.name || 'Student').replace(/[^a-z0-9]+/gi, '_');
  doc.save(`PathFinder_Career_Report_${safeName}.pdf`);
}

export async function downloadCourseComparisonPdf(
  result: CourseComparisonResult,
  profile: StudentProfile | null,
  language: LanguageCode = 'en'
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const activeFont = await loadUnicodeFontForLanguage(doc, language);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const maxWidth = pageWidth - margin * 2;
  let y = 46;

  const ensureSpace = (needed = 40) => {
    if (y + needed > pageHeight - 60) {
      doc.addPage();
      y = 46;
    }
  };

  const writeSection = (title: string) => {
    ensureSpace(32);
    doc.setFont(activeFont, 'bold');
    doc.setFontSize(12);
    doc.setTextColor(38, 69, 122);
    doc.text(title, margin, y);
    y += 6;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y, pageWidth - margin, y);
    y += 15;
  };

  const writeLine = (label: string, text: string) => {
    doc.setFontSize(9.5);
    const full = label ? `${label}: ${text}` : text;
    const lines = doc.splitTextToSize(full, maxWidth) as string[];
    ensureSpace(lines.length * 13 + 6);
    doc.setFont(activeFont, 'normal');
    doc.setTextColor(30, 41, 59);
    doc.text(lines, margin, y);
    y += lines.length * 13 + 4;
  };

  doc.setFillColor(38, 69, 122);
  doc.rect(0, 0, pageWidth, 82, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont(activeFont, 'bold');
  doc.setFontSize(16);
  doc.text('PathFinder — Course Comparison Report', margin, 34);
  doc.setFont(activeFont, 'normal');
  doc.setFontSize(10);
  doc.text(`${result.courseA.name}  vs  ${result.courseB.name}`, margin, 54);
  if (profile) {
    doc.setFontSize(8.5);
    doc.text(
      `Profile: ${profile.grade} · ${profile.stream} · Budget: ${profile.budgetTier.toUpperCase()}`,
      margin,
      70
    );
  }
  y = 104;

  writeSection('1. Personalized Comparison Summary');
  writeLine('Headline', result.personalizedRecommendation.headline);
  writeLine(
    'Profile Fit',
    `${result.courseA.name}: ${result.personalizedRecommendation.courseAFitScore}% | ${result.courseB.name}: ${result.personalizedRecommendation.courseBFitScore}%`
  );
  writeLine('Affordability', result.summary.moreAffordable);
  writeLine('Career Breadth', result.summary.broaderCareers);
  writeLine('Beginner Suitability', result.summary.beginnerSuitable);
  writeLine('Practical Learning', result.summary.betterPracticalLearning);
  writeLine('Profile Match', result.summary.profileMatchExplanation);
  writeLine('Balanced Guidance', result.personalizedRecommendation.balancedGuidance);
  y += 6;

  writeSection('2. Side-by-Side 14-Parameter Breakdown');
  for (const dim of result.dimensions) {
    ensureSpace(50);
    doc.setFont(activeFont, 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(79, 70, 229);
    doc.text(dim.label + (dim.isApproximate ? ' (Approx.)' : ''), margin, y);
    y += 13;
    writeLine(result.courseA.name, dim.courseAValue);
    writeLine(result.courseB.name, dim.courseBValue);
    y += 2;
  }

  ensureSpace(56);
  y += 8;
  doc.setFillColor(244, 247, 251);
  const noteLines = doc.splitTextToSize(
    result.personalizedRecommendation.verificationNote,
    maxWidth - 16
  ) as string[];
  const boxH = Math.max(40, noteLines.length * 12 + 16);
  doc.rect(margin, y, maxWidth, boxH, 'F');
  doc.setFont(activeFont, 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(noteLines, margin + 8, y + 14);

  const fileSlug = `${result.courseA.id}_vs_${result.courseB.id}`.replace(/[^a-z0-9_-]+/gi, '_');
  doc.save(`PathFinder_Course_Comparison_${fileSlug}.pdf`);
}

export async function downloadCollegeComparisonPdf(
  result: CollegeComparisonResult,
  profile: StudentProfile | null,
  language: LanguageCode = 'en'
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const activeFont = await loadUnicodeFontForLanguage(doc, language);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const maxWidth = pageWidth - margin * 2;
  let y = 46;

  const ensureSpace = (needed = 40) => {
    if (y + needed > pageHeight - 60) {
      doc.addPage();
      y = 46;
    }
  };

  const writeLine = (label: string, text: string) => {
    doc.setFontSize(9.5);
    const full = label ? `${label}: ${text}` : text;
    const lines = doc.splitTextToSize(full, maxWidth) as string[];
    ensureSpace(lines.length * 13 + 6);
    doc.setFont(activeFont, 'normal');
    doc.setTextColor(30, 41, 59);
    doc.text(lines, margin, y);
    y += lines.length * 13 + 4;
  };

  doc.setFillColor(38, 69, 122);
  doc.rect(0, 0, pageWidth, 82, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont(activeFont, 'bold');
  doc.setFontSize(16);
  doc.text('PathFinder — College Comparison Report', margin, 34);
  doc.setFont(activeFont, 'normal');
  doc.setFontSize(10);
  doc.text(`${result.collegeA.name}  vs  ${result.collegeB.name}`, margin, 54);
  if (profile) {
    doc.setFontSize(8.5);
    doc.text(`Student: ${profile.grade} · ${profile.state || 'All India'} · Budget: ${profile.budgetTier.toUpperCase()}`, margin, 70);
  }
  y = 104;

  writeLine('Personalized Summary', result.personalizedRecommendation.headline);
  writeLine(
    'Fit Scores',
    `${result.collegeA.name}: ${result.personalizedRecommendation.collegeAFitScore}% | ${result.collegeB.name}: ${result.personalizedRecommendation.collegeBFitScore}%`
  );
  writeLine('Balanced Guidance', result.personalizedRecommendation.balancedGuidance);
  y += 10;

  for (const dim of result.dimensions) {
    ensureSpace(46);
    doc.setFont(activeFont, 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(79, 70, 229);
    doc.text(dim.label, margin, y);
    y += 13;
    writeLine(result.collegeA.name, dim.collegeAValue);
    writeLine(result.collegeB.name, dim.collegeBValue);
    y += 2;
  }

  ensureSpace(48);
  y += 8;
  writeLine('Verification Note', result.personalizedRecommendation.verificationNote);

  const fileSlug = `${result.collegeA.id}_vs_${result.collegeB.id}`.replace(/[^a-z0-9_-]+/gi, '_');
  doc.save(`PathFinder_College_Comparison_${fileSlug}.pdf`);
}

