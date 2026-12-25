import test from 'node:test';
import assert from 'node:assert/strict';
import {
  containsMetaLeakage,
  ensureHelplineSupportInReply,
  executeWithRetryAndFallback,
  extractJsonText,
  getGeminiModelCandidates,
  parseAndValidateChatResponse,
  parseAndValidateCounsellorSummary,
  parseAndValidateRecommendations,
  redactPII,
  resolveGeminiModel,
  summarizeCatalogForPrompt,
} from '../server/aiResponseParser.mjs';

const VALID_IDS = ['ai-ml-engineer', 'ux-product-design', 'bioinformatics-comp-bio'];

test('extractJsonText strips markdown fences and surrounding prose', () => {
  const raw = `Here is your JSON answer:\n\`\`\`json\n{"reply": "Explore {AI} carefully!", "suggestedCareerIds": ["ai-ml-engineer"], "followUpQuestions": ["Do you enjoy maths?"]}\n\`\`\`\nHope this helps!`;
  const extracted = extractJsonText(raw, 'object');
  const parsed = JSON.parse(extracted);
  assert.equal(parsed.reply, 'Explore {AI} carefully!');
  assert.deepEqual(parsed.suggestedCareerIds, ['ai-ml-engineer']);
});

test('extractJsonText strips prefix/suffix noise around arrays', () => {
  const raw = `Sure!\n[{"careerId":"ai-ml-engineer","whyItFits":"Fits PCM","practicalNote":"JEE Main","suggestedAlternative":"B.Sc. CS"}]\nDone.`;
  const extracted = extractJsonText(raw, 'array');
  const parsed = JSON.parse(extracted);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].careerId, 'ai-ml-engineer');
});

test('containsMetaLeakage detects meta-reset phrasing and code fences without false-positiving normal advice', () => {
  assert.equal(containsMetaLeakage('Wait no, let me reset and output only JSON!'), true);
  assert.equal(containsMetaLeakage('Wait, I made a mistake in formatting.'), true);
  assert.equal(containsMetaLeakage('Here is ```json code``` inside text.'), true);
  assert.equal(containsMetaLeakage('let me reset my previous answer'), true);
  assert.equal(containsMetaLeakage('You do not need to wait until Class 12 to explore coding.'), false);
});

test('parseAndValidateChatResponse accepts clean response and deduplicates up to 3 valid career IDs', () => {
  const raw = `\`\`\`json
  {
    "reply": "Since you enjoy Biology and coding, Bioinformatics is worth exploring.",
    "suggestedCareerIds": ["bioinformatics-comp-bio", "bioinformatics-comp-bio", "ai-ml-engineer"],
    "followUpQuestions": ["Have you taken the RIASEC quiz?", "Are you leaning towards PCMB?", "Extra third question"]
  }
  \`\`\``;
  const parsed = parseAndValidateChatResponse(raw, VALID_IDS);
  assert.equal(parsed.suggestedCareerIds.length, 2);
  assert.equal(parsed.followUpQuestions.length, 2);
});

test('parseAndValidateChatResponse rejects empty reply, unknown career IDs, and meta-text leakage', () => {
  assert.throws(() =>
    parseAndValidateChatResponse(
      JSON.stringify({ reply: '   ', suggestedCareerIds: [], followUpQuestions: [] }),
      VALID_IDS
    )
  );

  assert.throws(() =>
    parseAndValidateChatResponse(
      JSON.stringify({
        reply: 'Try this path!',
        suggestedCareerIds: ['invented-nonexistent-id'],
        followUpQuestions: ['Interested?'],
      }),
      VALID_IDS
    )
  );

  assert.throws(() =>
    parseAndValidateChatResponse(
      JSON.stringify({
        reply: 'Wait no, let me reset! ```json',
        suggestedCareerIds: ['ai-ml-engineer'],
        followUpQuestions: ['Interested?'],
      }),
      VALID_IDS
    )
  );
});

test('parseAndValidateRecommendations rejects invalid career IDs and empty fields', () => {
  assert.throws(() =>
    parseAndValidateRecommendations(
      JSON.stringify([
        {
          careerId: 'unknown-career',
          whyItFits: 'Fits well',
          practicalNote: 'Check fees',
          suggestedAlternative: 'B.Sc.',
        },
      ]),
      VALID_IDS
    )
  );

  const ok = parseAndValidateRecommendations(
    JSON.stringify([
      {
        careerId: 'ux-product-design',
        whyItFits: 'Matches creativity and psychology.',
        practicalNote: 'UCEED or NID DAT entrance.',
        suggestedAlternative: 'BA + UX certification via SWAYAM.',
      },
    ]),
    VALID_IDS
  );
  assert.equal(ok.length, 1);
});

test('parseAndValidateCounsellorSummary validates priority enum and rejects meta-text', () => {
  assert.throws(() =>
    parseAndValidateCounsellorSummary(
      JSON.stringify({ summary: 'Wait, let me reset', priority: 'STANDARD', reason: 'test' })
    )
  );
  const ok = parseAndValidateCounsellorSummary(
    JSON.stringify({
      summary: 'Student wants help comparing B.Sc. and B.Des budgets.',
      priority: 'STANDARD',
      reason: 'Routine academic and cost comparison.',
    })
  );
  assert.equal(ok.priority, 'STANDARD');
});

test('executeWithRetryAndFallback retries once on malformed output and falls back on second failure', async () => {
  let calls1 = 0;
  const recovered = await executeWithRetryAndFallback(
    async () => {
      calls1 += 1;
      if (calls1 === 1) {
        return parseAndValidateChatResponse('Wait no, let me reset', VALID_IDS);
      }
      return parseAndValidateChatResponse(
        JSON.stringify({
          reply: 'Bioinformatics blends coding and biology.',
          suggestedCareerIds: ['bioinformatics-comp-bio'],
          followUpQuestions: ['Do you have Biology in Class 11?'],
        }),
        VALID_IDS
      );
    },
    () => ({ reply: 'fallback', suggestedCareerIds: [], followUpQuestions: [], fallbackUsed: true })
  );
  assert.equal(recovered.attempts, 2);
  assert.equal(recovered.fallbackUsed, false);
  assert.equal(recovered.value.suggestedCareerIds[0], 'bioinformatics-comp-bio');

  let calls2 = 0;
  const fellBack = await executeWithRetryAndFallback(
    async () => {
      calls2 += 1;
      return parseAndValidateChatResponse('not json at all', VALID_IDS);
    },
    () => ({ reply: 'deterministic fallback', suggestedCareerIds: ['ai-ml-engineer'], followUpQuestions: [], fallbackUsed: true })
  );
  assert.equal(calls2, 2);
  assert.equal(fellBack.attempts, 2);
  assert.equal(fellBack.fallbackUsed, true);
  assert.equal(fellBack.value.reply, 'deterministic fallback');
});

test('summarizeCatalogForPrompt includes all careers beyond 45 in compact format', () => {
  const bigCatalog = Array.from({ length: 52 }, (_, i) => ({
    id: `career-${i + 1}`,
    title: `Career Title ${i + 1}`,
    category: 'STEM & Computing',
    interestTags: ['tag1', 'tag2', 'tag3'],
  }));
  const summary = summarizeCatalogForPrompt(bigCatalog);
  const lines = summary.split('\n');
  assert.equal(lines.length, 52);
  assert.ok(summary.includes('[career-52] Career Title 52 (STEM & Computing) | tags: tag1,tag2,tag3'));
});

test('ensureHelplineSupportInReply appends verified helplines in student language for ELEVATED and URGENT only', () => {
  const elevatedEn = ensureHelplineSupportInReply('Let us look at low-cost options.', 'ELEVATED', 'en');
  assert.ok(elevatedEn.includes('14416'));
  assert.ok(elevatedEn.includes('1800-891-4416'));
  assert.ok(elevatedEn.includes('1098'));
  assert.ok(elevatedEn.toLowerCase().includes('trusted adult'));

  const elevatedHi = ensureHelplineSupportInReply('आइए सरकारी विकल्प देखें।', 'ELEVATED', 'hi');
  assert.ok(elevatedHi.includes('14416') && elevatedHi.includes('1098'));
  assert.ok(elevatedHi.includes('भरोसेमंद वयस्क'));

  const elevatedTa = ensureHelplineSupportInReply('அரசு கல்லூரிகளைப் பார்க்கலாம்.', 'ELEVATED', 'ta');
  assert.ok(elevatedTa.includes('14416') && elevatedTa.includes('1098'));
  assert.ok(elevatedTa.includes('நம்பிக்கையான பெரியவரிடம்'));

  const standard = ensureHelplineSupportInReply('Consider B.Sc. Computer Science.', 'STANDARD', 'en');
  assert.equal(standard, 'Consider B.Sc. Computer Science.');
});

test('redactPII strips names, emails, and Indian mobile numbers before AI prompts', () => {
  const raw = 'Hi I am Aarav Sharma, reach me at aarav@school.in or +91 98765 43210.';
  const cleaned = redactPII(raw, ['Aarav Sharma', 'aarav@school.in']);
  assert.equal(cleaned.includes('Aarav Sharma'), false);
  assert.equal(cleaned.includes('aarav@school.in'), false);
  assert.equal(cleaned.includes('98765'), false);
});

test('resolveGeminiModel rejects placeholders/deprecated IDs and normalizes valid overrides', () => {
  assert.equal(resolveGeminiModel(undefined), 'gemini-4-hydrogen');
  assert.equal(resolveGeminiModel(''), 'gemini-4-hydrogen');
  assert.equal(resolveGeminiModel('AAAAA'), 'gemini-4-hydrogen');
  assert.equal(resolveGeminiModel('"MY_GEMINI_MODEL"'), 'gemini-4-hydrogen');
  assert.equal(resolveGeminiModel('gemini-1.5-flash'), 'gemini-4-hydrogen');
  assert.equal(resolveGeminiModel('gemini-2.0-flash'), 'gemini-4-hydrogen');
  assert.equal(resolveGeminiModel('models/gemini-4-hydrogen'), 'gemini-4-hydrogen');
  assert.equal(resolveGeminiModel('"gemini-3.1-flash-lite"'), 'gemini-3.1-flash-lite');
  assert.equal(resolveGeminiModel('gemini-2.5-flash'), 'gemini-2.5-flash');

  const candidates = getGeminiModelCandidates('gemini-2.5-flash');
  assert.equal(candidates[0], 'gemini-2.5-flash');
  assert.ok(candidates.includes('gemini-4-hydrogen'));
  assert.equal(new Set(candidates).size, candidates.length);
});

test('parseAndValidateChatResponse accepts structured Markdown replies with tables and diagram/code fences', () => {
  const structuredReply = [
    '## Comparison: AI vs Software Engineering',
    '',
    '| Path | Core Focus | Typical Public Cost |',
    '| --- | --- | --- |',
    '| **AI & Data Science** | Math & ML | Approx ₹40k–3.5L |',
    '',
    '### Pathway Flow',
    '```text',
    'Class 12 PCM -> CUET / JEE -> B.Tech / B.Sc.',
    '```',
  ].join('\n');

  const ok = parseAndValidateChatResponse(
    JSON.stringify({
      reply: structuredReply,
      suggestedCareerIds: ['ai-ml-engineer'],
      followUpQuestions: ['Would you like to see scholarship options?'],
    }),
    VALID_IDS
  );
  assert.ok(ok.reply.includes('| **AI & Data Science**'));
  assert.equal(containsMetaLeakage('Unclosed fence ```python\nprint(1)'), true);
});
