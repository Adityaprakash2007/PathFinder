import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  CareerItem,
  CareerRecommendation,
  CourseItem,
  LanguageCode,
  PriorityLevel,
  StudentProfile,
} from '../src/types/pathfinder';
import {
  containsMetaLeakage,
  ensureHelplineSupportInReply,
  executeWithRetryAndFallback,
  getGeminiModelCandidates,
  parseAndValidateChatResponse,
  parseAndValidateCounsellorSummary,
  parseAndValidateRecommendations,
  redactPII,
  resolveGeminiModel,
  summarizeCatalogForPrompt,
} from './aiResponseParser.mjs';
import { rankCareersRuleBased, rankCoursesForStudent } from './recommendationLogic.mjs';

export { ensureHelplineSupportInReply, summarizeCatalogForPrompt };

let cachedCatalogSummary: { key: string; text: string } | null = null;
function getCachedCatalogPromptSummary(catalog: CareerItem[]): string {
  const key = `${catalog.length}:${catalog[0]?.id || ''}:${catalog[catalog.length - 1]?.id || ''}`;
  if (cachedCatalogSummary && cachedCatalogSummary.key === key) {
    return cachedCatalogSummary.text;
  }
  const text = summarizeCatalogForPrompt(catalog);
  cachedCatalogSummary = { key, text };
  return text;
}

export function getGeminiModel(): string {
  return resolveGeminiModel(process.env.GEMINI_MODEL);
}

function isModelSelectionError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    /unexpected model name format/i.test(msg) ||
    /not_found/i.test(msg) ||
    /is not found for api version/i.test(msg) ||
    /is not supported for generatecontent/i.test(msg) ||
    /\b404\b/.test(msg)
  );
}

function supportsThinkingLevel(model: string): boolean {
  return /^gemini-[34]/i.test(model);
}

function getFastChatCandidates(): string[] {
  const rawOverride = process.env.GEMINI_MODEL?.trim();
  const base = getGeminiModelCandidates(rawOverride);
  // If user didn't explicitly pin a valid override, prefer gemini-3.1-flash-lite first for lowest latency
  const resolved = rawOverride ? resolveGeminiModel(rawOverride) : '';
  const hasExplicitOverride = Boolean(
    rawOverride && resolved === rawOverride.replace(/^['"]|['"]$/g, '').replace(/^models\//i, '').trim()
  );
  if (hasExplicitOverride) return base;
  const preferred = ['gemini-3.1-flash-lite', 'gemini-4-hydrogen', 'gemini-2.5-flash'];
  const seen = new Set(preferred);
  for (const m of base) {
    if (!seen.has(m)) {
      seen.add(m);
      preferred.push(m);
    }
  }
  return preferred;
}

function applyThinkingConfig(
  model: string,
  baseConfig: Record<string, unknown>,
  requestedLevel?: ThinkingLevel,
  preferMinimal = false
): Record<string, unknown> {
  if (!supportsThinkingLevel(model) || baseConfig.thinkingConfig) {
    return baseConfig;
  }
  if (preferMinimal && /^gemini-3\.1-flash-lite/i.test(model)) {
    return { ...baseConfig, thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } };
  }
  if (requestedLevel) {
    // ThinkingLevel.MINIMAL is unsupported on gemini-4-* models; clamp to LOW
    const safeLevel =
      requestedLevel === ThinkingLevel.MINIMAL && /^gemini-4/i.test(model)
        ? ThinkingLevel.LOW
        : requestedLevel;
    return { ...baseConfig, thinkingConfig: { thinkingLevel: safeLevel } };
  }
  return baseConfig;
}

async function generateContentWithModelFallback(
  ai: GoogleGenAI,
  request: {
    contents: unknown;
    config?: Record<string, unknown>;
    thinkingLevel?: ThinkingLevel;
    preferFastModels?: boolean;
    preferMinimalThinking?: boolean;
  }
) {
  const candidates = request.preferFastModels
    ? getFastChatCandidates()
    : getGeminiModelCandidates(process.env.GEMINI_MODEL);
  let lastError: unknown;
  for (const model of candidates) {
    try {
      const configWithThinking = applyThinkingConfig(
        model,
        { ...(request.config || {}) },
        request.thinkingLevel,
        request.preferMinimalThinking
      );
      return await ai.models.generateContent({
        model,
        contents: request.contents as never,
        config: configWithThinking as never,
      });
    } catch (err) {
      lastError = err;
      if (isModelSelectionError(err)) {
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function generateContentStreamWithModelFallback(
  ai: GoogleGenAI,
  request: {
    contents: unknown;
    config?: Record<string, unknown>;
    thinkingLevel?: ThinkingLevel;
    preferMinimalThinking?: boolean;
  }
) {
  const candidates = getFastChatCandidates();
  let lastError: unknown;
  for (const model of candidates) {
    try {
      const configWithThinking = applyThinkingConfig(
        model,
        { ...(request.config || {}) },
        request.thinkingLevel,
        request.preferMinimalThinking
      );
      const stream = await ai.models.generateContentStream({
        model,
        contents: request.contents as never,
        config: configWithThinking as never,
      });
      return { model, stream };
    } catch (err) {
      lastError = err;
      if (isModelSelectionError(err)) {
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export function hasConfiguredGeminiKey(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

let cachedClient: { apiKey: string; client: GoogleGenAI } | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.');
  }
  if (cachedClient && cachedClient.apiKey === apiKey) {
    return cachedClient.client;
  }
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  cachedClient = { apiKey, client };
  return client;
}

export function buildAnonymizedContext(profile?: Partial<StudentProfile>): string {
  if (!profile) return 'Grade: Unspecified, Stream: Undecided, Budget sensitivity: Moderate.';
  // STRICTLY NO PII (no name, email, phone, or studentId)
  const knownPii = [profile.name, profile.email, profile.id].filter(Boolean) as string[];
  const safeConstraints = redactPII(profile.constraints || 'None noted', knownPii);
  return [
    `Grade: ${profile.grade || 'School Student'}`,
    `Stream: ${profile.stream || 'Undecided'}`,
    `State: ${profile.state || 'All India'}`,
    `Subjects: ${(profile.subjects || []).join(', ') || 'Not specified'}`,
    `Interests: ${(profile.interests || []).join(', ') || 'Exploring'}`,
    `Hobbies: ${(profile.hobbies || []).join(', ') || 'Not specified'}`,
    `RIASEC Top 3: ${profile.riasecResult?.topThree?.join('-') || 'Not taken yet'}`,
    `Budget Preference: ${profile.budgetTier || 'moderate'}`,
    `Practical Constraints: ${safeConstraints}`,
  ].join(' | ');
}

function getLanguageInstruction(language: LanguageCode = 'en'): string {
  if (language === 'hi') {
    return 'LANGUAGE: Write the reply and follow-up questions in simple, everyday Hindi (Devanagari script) appropriate for an Indian school student, keeping technical/career/exam terms clear in English brackets where helpful.';
  }
  if (language === 'ta') {
    return 'LANGUAGE: Write the reply and follow-up questions in clear, everyday Tamil (Tamil script) appropriate for an Indian school student, keeping technical/career/exam terms clear in English brackets where helpful.';
  }
  return 'LANGUAGE: Write in simple, beginner-friendly English using easy words. Explain technical terms whenever they appear and avoid unnecessarily complicated vocabulary.';
}

const CHAT_FORMATTING_AND_EXPLANATION_RULES = `RESPONSE FORMATTING & EXPLANATION RULES (FOLLOW CAREFULLY):
Golden Rule: Answer the exact question first, then explain step by step in simple words with practical examples and clean labelled diagrams wherever useful.
1. Beginner-Friendly Teaching:
   - Never assume the student already knows the basics; define technical terms simply when introduced.
   - Keep paragraphs short (1-3 sentences max) and avoid filler or repetition.
   - If a question is genuinely ambiguous, ask a brief clarifying question instead of guessing wildly.
2. Adaptive Structure (include ONLY relevant sections—never force unused headings):
   - Use clear Markdown headings (\`##\`, \`###\`), **bold keywords**, bullet points for key facts, and numbered steps for processes.
   - For general/conceptual topics: choose relevant sections from Introduction, Definition, Step-by-Step Explanation / Working, Practical Example, Simple Labelled Diagram (in a \`\`\`text\`\`\` block), Advantages / Disadvantages, and Conclusion.
3. Comparisons:
   - Prefer a clean Markdown table, explain differences simply with an example if helpful, and explicitly call out the **Most Important Difference**.
4. Programming & Technical Questions:
   - Start simple before advanced; explain the logic first, provide clean code in a fenced language block (never \`\`\`json\`\`\`), explain code line by line (key functions & variables), and show the **Expected Output**.
5. Academic & Exam Preparation:
   - Write in an exam-ready format with definitions, labelled diagrams, examples, and scoring keywords.
   - Match depth to allotted marks (2, 5, 8, 10, or 15 marks) when specified; otherwise keep general answers crisp (~180-320 words) for fast reading.
   - If previous-year papers/questions are shared, identify and explain the most frequently repeated questions first.
6. Diagrams & Flowcharts:
   - Use clean, simple, properly labelled ASCII diagrams/flowcharts inside \`\`\`text\`\`\` fences for workflows or architectures, and briefly explain each key component.`;

export function buildUrgentSafeguardingChatReply(language: LanguageCode = 'en'): {
  reply: string;
  suggestedCareerIds: string[];
  followUpQuestions: string[];
} {
  if (language === 'hi') {
    return {
      reply:
        'आप जो साझा कर रहे हैं वह बहुत महत्वपूर्ण है, और आपको इस समय अकेले परेशान होने की ज़रूरत नहीं है। कृपया अभी किसी भरोसेमंद वयस्क (माता-पिता, शिक्षक या स्कूल काउंसलर) से बात करें। नीचे दिए गए "Request Counsellor Support" बटन से आप हमारे स्कूल काउंसलर को तुरंत संदेश भेज सकते हैं। भारत में आप Tele-MANAS (14416 या 1800-891-4416) या Childline (1098) पर भी 24x7 मुफ्त और गोपनीय मदद ले सकते हैं।',
      suggestedCareerIds: [],
      followUpQuestions: ['क्या आप अभी स्कूल काउंसलर सपोर्ट फॉर्म खोलना चाहेंगे?'],
    };
  }
  if (language === 'ta') {
    return {
      reply:
        'நீங்கள் பகிர்வது மிகவும் முக்கியமானது; இதனை நீங்கள் தனியாக எதிர்கொள்ள வேண்டியதில்லை. தயவுசெய்து உடனே நம்பிக்கையான பெரியவர் (பெற்றோர், ஆசிரியர் அல்லது பள்ளி ஆலோசகர்) ஒருவரிடம் பேசுங்கள். கீழே உள்ள "Request Counsellor Support" பொத்தான் மூலம் எங்கள் பள்ளி ஆலோசகருக்கு உடனடி செய்தி அனுப்பலாம். இந்தியாவில் Tele-MANAS (14416 அல்லது 1800-891-4416) மற்றும் Childline (1098) 24x7 இலவச உதவியை வழங்குகின்றன.',
      suggestedCareerIds: [],
      followUpQuestions: ['பள்ளி ஆலோசகர் உதவிப் படிவத்தை இப்போதே திறக்கலாமா?'],
    };
  }
  return {
    reply:
      'Thank you for sharing honestly—what you are carrying matters, and you do not have to figure this out alone. Please reach out right away to a trusted adult such as a parent, teacher, or your school counsellor. You can use the "Request Counsellor Support" button on this page (anonymously if you prefer) so a human counsellor can follow up promptly. If you need immediate free, confidential support in India, you can also call Tele-MANAS at 14416 (or 1800-891-4416) or Childline at 1098 anytime.',
    suggestedCareerIds: [],
    followUpQuestions: ['Would you like to open the Request Counsellor Support form right now?'],
  };
}

export function buildRuleBasedChatFallback(params: {
  message: string;
  comfortMode: boolean;
  profile?: Partial<StudentProfile>;
  catalog: CareerItem[];
  language?: LanguageCode;
}): {
  reply: string;
  suggestedCareerIds: string[];
  followUpQuestions: string[];
  fallbackUsed: true;
} {
  const words = params.message
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);
  const combinedInterests = [...(params.profile?.interests || []), ...words];

  const ranked = rankCareersRuleBased(params.catalog, {
    subjects: params.profile?.subjects || [],
    interests: combinedInterests,
    budgetTier: params.profile?.budgetTier || 'moderate',
    riasecTopThree: params.profile?.riasecResult?.topThree,
  }).slice(0, 3) as Array<{ career: CareerItem; score: number }>;

  const careerBullets = ranked
    .map(
      (r, idx) =>
        `${idx + 1}. **${r.career.title}** (${r.career.category})\n   - **Public Option:** ${r.career.costRange.publicOption}\n   - **Private Option:** ${r.career.costRange.privateOption}\n   - **Key Exams:** ${r.career.entranceExams.slice(0, 2).join(', ') || 'Merit / State Entrance'}`
    )
    .join('\n');

  const intro = params.comfortMode
    ? 'Take a calm breath—there is no rush to lock everything today. Here is a gentle, structured starting point from PathFinder’s offline catalog matching:'
    : '### Matched Pathways (Rule-Based Offline Guidance)\n\nHere are the top catalog matches for your subjects and interests:';

  const langNote =
    params.language === 'hi'
      ? '\n\n> **नोट:** यह ऑफ़लाइन नियम-आधारित सुझाव है; लाइव AI मोड बंद या अनुपलब्ध है।'
      : params.language === 'ta'
        ? '\n\n> **குறிப்பு:** இது ஆஃப்லைன் விதி-அடிப்படையிலான வழிகாட்டல்; நேரடி AI சேவை தற்போது பயன்படுத்தப்படவில்லை.'
        : '';

  return {
    reply: `${intro}\n\n${careerBullets}\n\n### Next Steps\n- Open **Careers Explorer** to compare fees, eligibility, and **scholarships** side by side.\n- Check exact dates and fees on official exam/college websites (marked *Verify on Official Site*).${langNote}`,
    suggestedCareerIds: ranked.map((r) => r.career.id),
    followUpQuestions: [
      'Would you like to compare government vs. private costs for these options?',
      'Have you tried the 30-question Career Interest Quiz to refine your RIASEC code?',
    ],
    fallbackUsed: true,
  };
}

export function buildRuleBasedRecommendationsFallback(
  profile: Partial<StudentProfile>,
  scoredCareers: Array<{ career: CareerItem; score: number }>
): CareerRecommendation[] {
  return scoredCareers.slice(0, 4).map(({ career, score }) => {
    const matchedSubjects = (career.recommendedSubjects || []).filter((s) =>
      (profile.subjects || []).some((ps) => s.toLowerCase().includes(ps.toLowerCase()))
    );
    const riasecHits = (career.riasecCodes || []).filter((c) =>
      profile.riasecResult?.topThree?.includes(c)
    );
    const alt = career.alternativePathways[0];
    return {
      career,
      matchScore: score,
      whyItFits: `Rule-based alignment (${score}%): matches ${
        matchedSubjects.length ? `your subjects (${matchedSubjects.join(', ')})` : `${career.stream} stream foundations`
      }${riasecHits.length ? ` and your RIASEC code (${riasecHits.join('/')})` : ''}. Explore this as one option—it is not a guarantee.`,
      practicalNote: `Public route: ${career.costRange.publicOption} · Key exams: ${career.entranceExams.slice(0, 2).join(', ')}.`,
      suggestedAlternative: alt
        ? `${alt.title}: ${alt.whenToChoose} (${alt.estimatedCost})`
        : 'Explore public university degree seats and National Scholarship Portal schemes.',
      fallbackUsed: true,
    };
  });
}

export async function generateCareerChatResponse(params: {
  message: string;
  history: Array<{ sender: 'student' | 'assistant'; text: string }>;
  comfortMode: boolean;
  profile?: Partial<StudentProfile>;
  catalog: CareerItem[];
  language?: LanguageCode;
}): Promise<{
  reply: string;
  suggestedCareerIds: string[];
  followUpQuestions: string[];
  fallbackUsed: boolean;
}> {
  const ai = getGeminiClient();
  const model = getGeminiModel();
  const validIds = params.catalog.map((c) => c.id);

  const comfortTone = params.comfortMode
    ? 'COMFORT MODE IS ACTIVE: Use extra warm, gentle, reassuring, low-pressure language. Keep paragraphs short, validate uncertainty, and ask at most one gentle guiding question at a time.'
    : 'Standard friendly school-student tone: clear, encouraging, structured, and easy to understand.';

  const systemInstruction = `You are PathFinder, a friendly, patient AI career exploration & study guide for Indian school students (Classes 8-12).
${comfortTone}
${getLanguageInstruction(params.language)}

${CHAT_FORMATTING_AND_EXPLANATION_RULES}

STRICT GUARDRAILS:
1. When career guidance is relevant, ground suggestions in PathFinder's curated catalog below (including non-traditional/vocational options, approximate public vs. private costs, scholarships, and affordable alternatives) and explain briefly WHY they fit without guaranteeing outcomes.
2. Remind students briefly to verify exact dates/fees on official sites; NEVER invent exact ranks/dates or make clinical diagnoses.
3. Return ONLY raw valid JSON matching the schema—put the Markdown answer inside "reply", with no outer \`\`\`json\`\`\` fences and no meta-talk.

CURATED PATHFINDER CAREERS:
${getCachedCatalogPromptSummary(params.catalog)}

ANONYMIZED STUDENT CONTEXT (no PII):
${buildAnonymizedContext(params.profile)}`;

  const knownPii = [params.profile?.name, params.profile?.email, params.profile?.id].filter(Boolean) as string[];
  const conversationContents = [
    ...params.history.slice(-4).map((m) => ({
      role: m.sender === 'student' ? ('user' as const) : ('model' as const),
      parts: [{ text: redactPII(m.text, knownPii).slice(0, 1000) }],
    })),
    {
      role: 'user' as const,
      parts: [{ text: redactPII(params.message, knownPii) }],
    },
  ];

  const { value, fallbackUsed, error } = await executeWithRetryAndFallback(
    async () => {
      const response = await generateContentWithModelFallback(ai, {
        contents: conversationContents,
        thinkingLevel: ThinkingLevel.LOW,
        preferFastModels: true,
        preferMinimalThinking: true,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Concise, well-structured Markdown response (target 150-280 words).',
              },
              suggestedCareerIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Up to 3 matching career IDs from the curated catalog.',
              },
              followUpQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Up to 2 short, supportive follow-up questions to help explore further.',
              },
            },
            required: ['reply', 'suggestedCareerIds', 'followUpQuestions'],
          },
        },
      });

      return parseAndValidateChatResponse(response.text ?? '', validIds);
    },
    () =>
      buildRuleBasedChatFallback({
        message: params.message,
        comfortMode: params.comfortMode,
        profile: params.profile,
        catalog: params.catalog,
        language: params.language,
      })
  );

  if (fallbackUsed && error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(
      `Gemini chat validation/call failed after retry (model=${model}); deterministic fallback used:`,
      msg
    );
  }

  return {
    reply: value.reply,
    suggestedCareerIds: value.suggestedCareerIds,
    followUpQuestions: value.followUpQuestions,
    fallbackUsed,
  };
}

function matchSuggestedCareersFromTextAndProfile(
  replyText: string,
  userMessage: string,
  profile: Partial<StudentProfile> | undefined,
  catalog: CareerItem[]
): string[] {
  const lowerReply = replyText.toLowerCase();
  const matchedIds: string[] = [];

  for (const c of catalog) {
    const titleLower = c.title.toLowerCase();
    const shortTitle = titleLower.split(/[,&(]/)[0]?.trim();
    if (
      lowerReply.includes(c.id.toLowerCase()) ||
      lowerReply.includes(titleLower) ||
      (shortTitle && shortTitle.length >= 6 && lowerReply.includes(shortTitle))
    ) {
      matchedIds.push(c.id);
    }
    if (matchedIds.length >= 3) break;
  }

  if (matchedIds.length < 2) {
    const words = userMessage
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2);
    const ranked = rankCareersRuleBased(catalog, {
      subjects: profile?.subjects || [],
      interests: [...(profile?.interests || []), ...words],
      budgetTier: profile?.budgetTier || 'moderate',
      riasecTopThree: profile?.riasecResult?.topThree,
    }) as Array<{ career: CareerItem; score: number }>;

    for (const r of ranked) {
      if (!matchedIds.includes(r.career.id)) {
        matchedIds.push(r.career.id);
      }
      if (matchedIds.length >= 3) break;
    }
  }

  return matchedIds.slice(0, 3);
}

function getContextualFollowUps(language: LanguageCode = 'en'): string[] {
  if (language === 'hi') {
    return [
      'क्या आप सरकारी बनाम प्राइवेट कॉलेज की फीस की तुलना देखना चाहेंगे?',
      'क्या आप संबंधित छात्रवृत्ति और प्रवेश परीक्षा की जानकारी चाहते हैं?',
    ];
  }
  if (language === 'ta') {
    return [
      'அரசு மற்றும் தனியார் கல்லூரி கட்டண ஒப்பீட்டைப் பார்க்க விரும்புகிறீர்களா?',
      'இதற்கான கல்வி உதவித்தொகை மற்றும் நுழைவுத் தேர்வு விவரங்கள் வேண்டுமா?',
    ];
  }
  return [
    'Would you like to compare government vs. private college costs for these options?',
    'Should we check scholarships and upcoming entrance exam dates for this path?',
  ];
}

export async function streamCareerChatResponse(
  params: {
    message: string;
    history: Array<{ sender: 'student' | 'assistant'; text: string }>;
    comfortMode: boolean;
    profile?: Partial<StudentProfile>;
    catalog: CareerItem[];
    language?: LanguageCode;
  },
  onChunk: (textChunk: string) => void
): Promise<{
  reply: string;
  suggestedCareerIds: string[];
  followUpQuestions: string[];
  fallbackUsed: boolean;
}> {
  const ai = getGeminiClient();

  const comfortTone = params.comfortMode
    ? 'COMFORT MODE IS ACTIVE: Use extra warm, gentle, reassuring, low-pressure language. Keep paragraphs short, validate uncertainty, and ask only one gentle question at the end.'
    : 'Standard friendly school-student tone: clear, encouraging, structured, and easy to understand.';

  const systemInstruction = `You are PathFinder, a friendly, patient AI career exploration & study guide for Indian school students (Classes 8-12).
${comfortTone}
${getLanguageInstruction(params.language)}

${CHAT_FORMATTING_AND_EXPLANATION_RULES}
- Stream the clean Markdown answer directly (DO NOT wrap the whole response in JSON or outer code fences).

STRICT GUARDRAILS:
1. When career guidance is relevant, ground suggestions in PathFinder's curated catalog below (noting approximate public vs. private costs, scholarships, and affordable alternatives) and explain briefly WHY they fit without guaranteeing outcomes.
2. Remind students to verify exact dates/fees on official sites; NEVER invent exact dates/ranks or make clinical diagnoses.
3. Output ONLY the student-facing Markdown response—no self-talk or meta commentary.

CURATED PATHFINDER CAREERS:
${getCachedCatalogPromptSummary(params.catalog)}

ANONYMIZED STUDENT CONTEXT (no PII):
${buildAnonymizedContext(params.profile)}`;

  const knownPii = [params.profile?.name, params.profile?.email, params.profile?.id].filter(Boolean) as string[];
  const conversationContents = [
    ...params.history.slice(-4).map((m) => ({
      role: m.sender === 'student' ? ('user' as const) : ('model' as const),
      parts: [{ text: redactPII(m.text, knownPii).slice(0, 800) }],
    })),
    {
      role: 'user' as const,
      parts: [{ text: redactPII(params.message, knownPii) }],
    },
  ];

  try {
    const { stream } = await generateContentStreamWithModelFallback(ai, {
      contents: conversationContents,
      thinkingLevel: ThinkingLevel.LOW,
      preferMinimalThinking: true,
      config: {
        systemInstruction,
      },
    });

    let fullText = '';
    for await (const chunk of stream) {
      const part = chunk.text || '';
      if (part) {
        fullText += part;
        onChunk(part);
      }
    }

    const cleaned = fullText.trim();
    if (!cleaned || containsMetaLeakage(cleaned)) {
      throw new Error('Empty or meta-leaked streamed reply');
    }

    return {
      reply: cleaned,
      suggestedCareerIds: matchSuggestedCareersFromTextAndProfile(
        cleaned,
        params.message,
        params.profile,
        params.catalog
      ),
      followUpQuestions: getContextualFollowUps(params.language),
      fallbackUsed: false,
    };
  } catch (err) {
    console.warn(
      'Gemini streaming chat failed; falling back to rule-based guidance:',
      err instanceof Error ? err.message : err
    );
    return buildRuleBasedChatFallback({
      message: params.message,
      comfortMode: params.comfortMode,
      profile: params.profile,
      catalog: params.catalog,
      language: params.language,
    });
  }
}

export async function generatePersonalizedRecommendations(
  profile: Partial<StudentProfile>,
  scoredCareers: Array<{ career: CareerItem; score: number }>
): Promise<CareerRecommendation[]> {
  const ai = getGeminiClient();
  const model = getGeminiModel();

  const topCandidates = scoredCareers.slice(0, 4);
  const candidateIds = topCandidates.map(({ career }) => career.id);
  const candidateSummary = topCandidates
    .map(
      ({ career, score }) =>
        `ID: ${career.id} | Title: ${career.title} | Category: ${career.category} | RIASEC: ${(career.riasecCodes || []).join(',')} | Score: ${score} | Public Cost: ${career.costRange.publicOption} | Private Cost: ${career.costRange.privateOption} | Scholarships: ${career.scholarships.slice(0, 2).join(', ')} | Alternative: ${career.alternativePathways[0]?.title || 'N/A'}`
    )
    .join('\n');

  const { value, fallbackUsed, error } = await executeWithRetryAndFallback(
    async () => {
      const response = await generateContentWithModelFallback(ai, {
        thinkingLevel: ThinkingLevel.LOW,
        contents: `Student context (anonymized): ${buildAnonymizedContext(profile)}

Candidate careers from PathFinder catalog:
${candidateSummary}

For each candidate career ID, write:
1. whyItFits: 1-2 clear sentences explaining why this career may align with their interests/subjects/RIASEC code (without guaranteeing it is the best choice).
2. practicalNote: 1 sentence covering eligibility, entrance exam, or cost/scholarship fit.
3. suggestedAlternative: 1 sentence summarizing an alternative/more affordable route if the primary path is unsuitable or unaffordable.`,
        config: {
          systemInstruction:
            'You are PathFinder. Provide grounded, non-deterministic career explanations tailored to Indian school students and their budget/practical constraints. Return ONLY raw valid JSON.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                careerId: { type: Type.STRING },
                whyItFits: { type: Type.STRING },
                practicalNote: { type: Type.STRING },
                suggestedAlternative: { type: Type.STRING },
              },
              required: ['careerId', 'whyItFits', 'practicalNote', 'suggestedAlternative'],
            },
          },
        },
      });

      const rationales = parseAndValidateRecommendations(response.text ?? '', candidateIds);
      const map = new Map(rationales.map((r) => [r.careerId, r]));

      return topCandidates.map(({ career, score }) => {
        const r = map.get(career.id);
        return {
          career,
          matchScore: score,
          whyItFits: r?.whyItFits || career.whyStudentsLoveIt,
          practicalNote: r?.practicalNote || `Public pathway: ${career.costRange.publicOption}`,
          suggestedAlternative:
            r?.suggestedAlternative ||
            (career.alternativePathways[0]
              ? `${career.alternativePathways[0].title}: ${career.alternativePathways[0].whenToChoose}`
              : 'Explore public university degree options with scholarships.'),
          fallbackUsed: false,
        };
      });
    },
    () => buildRuleBasedRecommendationsFallback(profile, scoredCareers)
  );

  if (fallbackUsed && error) {
    console.warn(
      `Gemini recommendations validation/call failed after retry (model=${model}); deterministic fallback used:`,
      error instanceof Error ? error.message : error
    );
  }

  return value;
}

export async function generateCounsellorSummaryWithAI(params: {
  studentNote: string;
  selectedCareerTitle?: string;
  recentMessages: Array<{ sender: string; text: string }>;
  baselinePriority: PriorityLevel;
  knownIdentifiers?: string[];
}): Promise<{ summary: string; priority: PriorityLevel; reason: string; fallbackUsed?: boolean }> {
  const ai = getGeminiClient();
  const model = getGeminiModel();
  const known = params.knownIdentifiers || [];

  const transcript = params.recentMessages
    .slice(-8)
    .map((m) => `${m.sender.toUpperCase()}: ${redactPII(m.text, known)}`)
    .join('\n');
  const safeStudentNote = redactPII(params.studentNote, known);

  const { value, fallbackUsed } = await executeWithRetryAndFallback(
    async () => {
      const response = await generateContentWithModelFallback(ai, {
        thinkingLevel: ThinkingLevel.LOW,
        contents: `Summarize this student's career counselling request for a school counsellor (no PII, no medical/psychological diagnosis).
Selected Career Context: ${params.selectedCareerTitle || 'Undecided'}
Student Note: ${safeStudentNote}
Recent Chat Excerpt:
${transcript || 'No prior chat messages.'}
Baseline Keyword Triage: ${params.baselinePriority}`,
        config: {
          systemInstruction:
            'Create a concise 2-3 sentence objective summary for a school counsellor. Classify priority as URGENT (safety/severe distress), ELEVATED (strong academic/family/financial stress), or STANDARD (routine career planning). NEVER diagnose mental health or medical conditions. Return ONLY raw valid JSON.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              priority: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
            required: ['summary', 'priority', 'reason'],
          },
        },
      });

      const parsed = parseAndValidateCounsellorSummary(response.text ?? '');
      let priority: PriorityLevel = params.baselinePriority;
      if (params.baselinePriority === 'URGENT') {
        priority = 'URGENT';
      } else if (params.baselinePriority === 'ELEVATED' && parsed.priority === 'STANDARD') {
        priority = 'ELEVATED';
      } else {
        priority = parsed.priority;
      }

      return {
        summary: parsed.summary,
        priority,
        reason: parsed.reason,
        fallbackUsed: false,
      };
    },
    () => ({
      summary: `${params.selectedCareerTitle ? `Context: ${params.selectedCareerTitle}. ` : ''}${params.studentNote.slice(0, 240)}`,
      priority: params.baselinePriority,
      reason: 'Rule-based safeguarding summary used after AI validation fallback.',
      fallbackUsed: true,
    })
  );

  return {
    ...value,
    fallbackUsed,
  };
}

export function buildCourseAssistantFallback(params: {
  question: string;
  courses: CourseItem[];
  careers: CareerItem[];
  profile?: Partial<StudentProfile>;
  courseA?: CourseItem;
  courseB?: CourseItem;
}): {
  answer: string;
  recommendedCourseIds: string[];
  fallbackUsed: true;
} {
  const words = params.question
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);

  const ranked = rankCoursesForStudent(
    params.courses,
    {
      ...params.profile,
      interests: [...(params.profile?.interests || []), ...words],
    },
    params.careers
  ).slice(0, 3);

  const pairIntro =
    params.courseA && params.courseB
      ? `Comparing **${params.courseA.name}** vs **${params.courseB.name}**:\n- **${params.courseA.name}:** ${params.courseA.summary} (Public fees: ${params.courseA.approxFees.govtEstimate})\n- **${params.courseB.name}:** ${params.courseB.summary} (Public fees: ${params.courseB.approxFees.govtEstimate})\n\n`
      : '';

  const bullets = ranked
    .map(
      (r, idx) =>
        `${idx + 1}. **${r.course.name}** (${r.matchScore}% match)\n   - **Why it fits:** ${r.whyRecommended}\n   - **Fees & Exams:** ${r.course.approxFees.govtEstimate} · Exams: ${r.course.entranceExams.slice(0, 2).join(', ')}`
    )
    .join('\n');

  return {
    answer: `### Course Decision Guide\n\n${pairIntro}${bullets}\n\n*Verify exact admission rules and fees on official university portals before applying.*`,
    recommendedCourseIds: ranked.map((r) => r.course.id),
    fallbackUsed: true,
  };
}

export async function generateCourseAssistantResponse(params: {
  question: string;
  courses: CourseItem[];
  careers: CareerItem[];
  profile?: Partial<StudentProfile>;
  courseA?: CourseItem;
  courseB?: CourseItem;
  language?: LanguageCode;
}): Promise<{
  answer: string;
  recommendedCourseIds: string[];
  fallbackUsed: boolean;
}> {
  if (!hasConfiguredGeminiKey()) {
    return buildCourseAssistantFallback(params);
  }

  const ai = getGeminiClient();
  const knownPii = [params.profile?.name, params.profile?.email, params.profile?.id].filter(Boolean) as string[];
  const safeQuestion = redactPII(params.question, knownPii);

  const courseDigest = params.courses
    .map(
      (c) =>
        `${c.id}: ${c.name} | Level: ${c.level} | Streams: ${c.streamTags.join('/')} | Duration: ${c.duration} | Govt Fee: ${c.approxFees.govtEstimate} | Exams: ${c.entranceExams.slice(0, 3).join(', ')}`
    )
    .join('\n');

  const compareFocus =
    params.courseA && params.courseB
      ? `Currently selected comparison: ${params.courseA.name} vs ${params.courseB.name}.`
      : 'No active pair selected.';

  const validCourseIds = new Set(params.courses.map((c) => c.id));

  const { value, fallbackUsed } = await executeWithRetryAndFallback(
    async () => {
      const response = await generateContentWithModelFallback(ai, {
        thinkingLevel: ThinkingLevel.LOW,
        preferFastModels: true,
        preferMinimalThinking: true,
        contents: `Student Question: ${safeQuestion}
${compareFocus}
Anonymized Profile: ${buildAnonymizedContext(params.profile)}

Curated Courses Catalog:
${courseDigest}`,
        config: {
          systemInstruction: `You are PathFinder's Course Advisor for Indian school students.
${getLanguageInstruction(params.language)}
Rules:
1. Give a structured, beginner-friendly Markdown answer (short headings, bullets, comparison points if comparing 2 courses).
2. Ground every course mention in the curated catalog provided. Never declare one course "universally best"—explain trade-offs (eligibility, fees, practical depth, career scope).
3. Never invent fees, rankings, or guaranteed placement figures. Return ONLY valid JSON.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              recommendedCourseIds: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['answer', 'recommendedCourseIds'],
          },
        },
      });

      const raw = (response.text || '').replace(/^```json\s*|```\s*$/g, '').trim();
      const parsed = JSON.parse(raw) as { answer?: string; recommendedCourseIds?: string[] };
      if (!parsed.answer || containsMetaLeakage(parsed.answer)) {
        throw new Error('Invalid course assistant JSON');
      }
      return {
        answer: parsed.answer.trim(),
        recommendedCourseIds: (parsed.recommendedCourseIds || [])
          .filter((id) => validCourseIds.has(id))
          .slice(0, 4),
        fallbackUsed: false,
      };
    },
    () => buildCourseAssistantFallback(params)
  );

  return value.fallbackUsed ? value : { ...value, fallbackUsed };
}

