import { z } from 'zod';

/**
 * Strips markdown code fences and extracts the outermost JSON object or array
 * from raw LLM output, handling nested braces/brackets inside string literals.
 */
export function extractJsonText(raw, expectedShape = 'auto') {
  if (typeof raw !== 'string') {
    throw new Error('AI output is not a string.');
  }

  let cleaned = raw.trim();
  if (!cleaned) {
    throw new Error('AI output is empty.');
  }

  // Strip an outer markdown wrapper fence ONLY if it appears before the JSON root
  // (so inner ```code``` blocks inside JSON string fields are never truncated).
  const firstRawObj = cleaned.indexOf('{');
  const firstRawArr = cleaned.indexOf('[');
  const firstJsonAnchor =
    expectedShape === 'object'
      ? firstRawObj
      : expectedShape === 'array'
        ? firstRawArr
        : Math.min(firstRawObj === -1 ? Infinity : firstRawObj, firstRawArr === -1 ? Infinity : firstRawArr);

  const openFenceMatch = cleaned.match(/```(?:json|JSON|[a-zA-Z0-9_-]*)?\s*/);
  if (openFenceMatch && openFenceMatch.index !== undefined && openFenceMatch.index < firstJsonAnchor) {
    cleaned = cleaned.slice(openFenceMatch.index + openFenceMatch[0].length).trim();
  }

  const firstObj = cleaned.indexOf('{');
  const firstArr = cleaned.indexOf('[');

  let startIdx = -1;
  let openChar = '{';
  let closeChar = '}';

  if (expectedShape === 'object') {
    startIdx = firstObj;
    openChar = '{';
    closeChar = '}';
  } else if (expectedShape === 'array') {
    startIdx = firstArr;
    openChar = '[';
    closeChar = ']';
  } else {
    if (firstObj !== -1 && (firstArr === -1 || firstObj < firstArr)) {
      startIdx = firstObj;
      openChar = '{';
      closeChar = '}';
    } else if (firstArr !== -1) {
      startIdx = firstArr;
      openChar = '[';
      closeChar = ']';
    }
  }

  if (startIdx === -1) {
    throw new Error('No JSON structure found in AI output.');
  }

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = startIdx; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\' && inString) {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === openChar) {
      depth += 1;
    } else if (ch === closeChar) {
      depth -= 1;
      if (depth === 0) {
        return cleaned.slice(startIdx, i + 1);
      }
    }
  }

  throw new Error('Unterminated JSON structure in AI output.');
}

/**
 * Detects leaked prompt/thinking meta-text or markdown fences inside model text.
 */
export function containsMetaLeakage(text) {
  if (typeof text !== 'string') return true;
  const s = text.trim();
  if (!s) return true;

  // Reject leaked JSON wrapper fences or unmatched fences while allowing clean Markdown code/diagram blocks
  if (/```json\b/i.test(s)) return true;
  const fenceCount = (s.match(/```/g) || []).length;
  if (fenceCount % 2 !== 0) return true;

  const metaPatterns = [
    /^\s*wait\b/i,
    /\bwait\s*[,!—:-]/i,
    /\bwait\s+(?:no|sorry|actually|hold on|let me|let's|i need to|i meant)\b/i,
    /\blet me reset\b/i,
    /\boutput only json\b/i,
    /\bjson only\b/i,
    /\bi will output\b.*\bjson\b/i,
    /\bsystem instruction\b/i,
  ];

  return metaPatterns.some((pattern) => pattern.test(s));
}

export function createChatResponseSchema(validCareerIds = []) {
  const validSet = new Set(validCareerIds);
  const careerIdSchema =
    validSet.size > 0
      ? z.string().trim().refine((id) => validSet.has(id), {
          message: 'Suggested career ID must exist in the PathFinder catalog.',
        })
      : z.string().trim().min(1);

  return z.object({
    reply: z
      .string()
      .trim()
      .min(1, 'Reply must not be empty.')
      .refine((val) => !containsMetaLeakage(val), {
        message: 'Reply contains leaked meta-text or code fences.',
      }),
    suggestedCareerIds: z.array(careerIdSchema).max(10),
    followUpQuestions: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .refine((q) => !containsMetaLeakage(q), {
            message: 'Follow-up question contains meta-text.',
          })
      )
      .max(6),
  });
}

export function parseAndValidateChatResponse(rawText, validCareerIds = []) {
  const jsonSlice = extractJsonText(rawText, 'object');
  const parsedJson = JSON.parse(jsonSlice);
  const schema = createChatResponseSchema(validCareerIds);
  const validated = schema.parse(parsedJson);

  return {
    reply: validated.reply,
    suggestedCareerIds: Array.from(new Set(validated.suggestedCareerIds)).slice(0, 3),
    followUpQuestions: validated.followUpQuestions.slice(0, 2),
  };
}

export function createRecommendationsSchema(validCareerIds = []) {
  const validSet = new Set(validCareerIds);
  const careerIdSchema =
    validSet.size > 0
      ? z.string().trim().refine((id) => validSet.has(id), {
          message: 'Recommendation careerId must exist in candidate careers.',
        })
      : z.string().trim().min(1);

  return z
    .array(
      z.object({
        careerId: careerIdSchema,
        whyItFits: z
          .string()
          .trim()
          .min(1)
          .refine((val) => !containsMetaLeakage(val), {
            message: 'whyItFits contains meta-text.',
          }),
        practicalNote: z
          .string()
          .trim()
          .min(1)
          .refine((val) => !containsMetaLeakage(val), {
            message: 'practicalNote contains meta-text.',
          }),
        suggestedAlternative: z
          .string()
          .trim()
          .min(1)
          .refine((val) => !containsMetaLeakage(val), {
            message: 'suggestedAlternative contains meta-text.',
          }),
      })
    )
    .min(1);
}

export function parseAndValidateRecommendations(rawText, candidateCareerIds = []) {
  const jsonSlice = extractJsonText(rawText, 'array');
  const parsedJson = JSON.parse(jsonSlice);
  const schema = createRecommendationsSchema(candidateCareerIds);
  return schema.parse(parsedJson);
}

export const counsellorSummarySchema = z.object({
  summary: z
    .string()
    .trim()
    .min(1)
    .refine((val) => !containsMetaLeakage(val), {
      message: 'Summary contains meta-text.',
    }),
  priority: z.enum(['URGENT', 'ELEVATED', 'STANDARD']),
  reason: z
    .string()
    .trim()
    .min(1)
    .refine((val) => !containsMetaLeakage(val), {
      message: 'Reason contains meta-text.',
    }),
});

export function parseAndValidateCounsellorSummary(rawText) {
  const jsonSlice = extractJsonText(rawText, 'object');
  const parsedJson = JSON.parse(jsonSlice);
  return counsellorSummarySchema.parse(parsedJson);
}

export function summarizeCatalogForPrompt(catalog = []) {
  return catalog
    .map((c) => {
      const tags = (c.interestTags || []).slice(0, 5).join(',');
      return `- [${c.id}] ${c.title} (${c.category}) | tags: ${tags}`;
    })
    .join('\n');
}

export function redactPII(text = '', knownIdentifiers = []) {
  let out = String(text || '');
  out = out.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email redacted]');
  out = out.replace(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, '[phone redacted]');
  for (const ident of knownIdentifiers) {
    const clean = String(ident || '').trim();
    if (clean.length >= 2) {
      const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      out = out.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), '[student]');
    }
  }
  return out;
}

export function getVerifiedHelplineNotice(language = 'en') {
  if (language === 'hi') {
    return 'यदि आप तनाव, परीक्षा के डर या किसी भी दबाव से गुज़र रहे हैं, तो कृपया अपने माता-पिता, शिक्षक या स्कूल काउंसलर जैसे किसी भरोसेमंद वयस्क से बात करें। भारत में 24x7 मुफ्त और गोपनीय सहायता के लिए Tele-MANAS (14416 या 1800-891-4416) या Childline (1098) पर कॉल कर सकते हैं।';
  }
  if (language === 'ta') {
    return 'தேர்வு பயம், மன அழுத்தம் அல்லது சிரமம் இருந்தால் தயவுசெய்து பெற்றோர், ஆசிரியர் அல்லது பள்ளி ஆலோசகர் போன்ற நம்பிக்கையான பெரியவரிடம் பேசுங்கள். இந்தியாவில் 24x7 இலவச மற்றும் ரகசிய உதவிக்கு Tele-MANAS (14416 அல்லது 1800-891-4416) மற்றும் Childline (1098) எண்களை அழைக்கலாம்.';
  }
  return 'If things feel heavy right now, please also talk to a trusted adult such as a parent, teacher, or your school counsellor. In India, you can call Tele-MANAS at 14416 (or 1800-891-4416) or Childline at 1098 anytime for free, confidential support.';
}

export function ensureHelplineSupportInReply(reply, priority, language = 'en') {
  const base = String(reply || '').trim();
  if (priority !== 'URGENT' && priority !== 'ELEVATED') {
    return base;
  }
  const hasTeleManas = base.includes('14416') && base.includes('1800-891-4416');
  const hasChildline = base.includes('1098');
  if (hasTeleManas && hasChildline) {
    return base;
  }
  const notice = getVerifiedHelplineNotice(language);
  return base ? `${base}\n\n${notice}` : notice;
}

/**
 * Executes an async AI operation with 1 automatic retry before returning the
 * deterministic fallback result (with fallbackUsed: true).
 */
export async function executeWithRetryAndFallback(attemptFn, fallbackFn) {
  let lastError;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const value = await attemptFn(attempt);
      return { value, fallbackUsed: false, attempts: attempt };
    } catch (err) {
      lastError = err;
    }
  }
  const fallback = await fallbackFn(lastError);
  return { value: fallback, fallbackUsed: true, attempts: 2, error: lastError };
}

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_GEMINI_MODELS = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'];
const DEPRECATED_GEMINI_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
]);

/**
 * Validates and normalizes an optional GEMINI_MODEL override so malformed
 * placeholders (e.g. "AAAAA") or deprecated model IDs fall back cleanly.
 */
export function resolveGeminiModel(rawModel) {
  const cleaned = String(rawModel || '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/^models\//i, '')
    .trim();

  if (!cleaned) return DEFAULT_GEMINI_MODEL;
  if (DEPRECATED_GEMINI_MODELS.has(cleaned.toLowerCase())) {
    return DEFAULT_GEMINI_MODEL;
  }
  if (!/^gemini-\d+(?:\.\d+)?-[a-z0-9-]+$/i.test(cleaned)) {
    return DEFAULT_GEMINI_MODEL;
  }
  return cleaned;
}

export function getGeminiModelCandidates(rawModel) {
  const primary = resolveGeminiModel(rawModel);
  const seen = new Set([primary]);
  const candidates = [primary];
  for (const candidate of FALLBACK_GEMINI_MODELS) {
    if (!seen.has(candidate)) {
      seen.add(candidate);
      candidates.push(candidate);
    }
  }
  return candidates;
}
