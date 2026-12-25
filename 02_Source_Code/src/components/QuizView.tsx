import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, RotateCcw, Sparkles } from 'lucide-react';
import { pathfinderApi } from '../api/client';
import { UI_TRANSLATIONS } from '../i18n/translations';
import { RIASEC_DESCRIPTIONS_I18N, RIASEC_QUESTIONS } from '../data/riasecQuiz';
import { CareerItem, LanguageCode, RiasecCode, RiasecResult, StudentProfile } from '../types/pathfinder';

interface Props {
  token: string | null;
  profile: StudentProfile | null;
  careers: CareerItem[];
  language: LanguageCode;
  onRiasecSaved: (result: RiasecResult, updatedProfile?: StudentProfile) => void;
  onExploreCareer: (career: CareerItem) => void;
}

const LIKERT_OPTIONS_I18N: Record<LanguageCode, Array<{ value: number; label: string }>> = {
  en: [
    { value: 1, label: 'Not like me at all' },
    { value: 2, label: 'A little like me' },
    { value: 3, label: 'Neutral / Unsure' },
    { value: 4, label: 'Mostly like me' },
    { value: 5, label: 'Very much like me' },
  ],
  hi: [
    { value: 1, label: 'बिल्कुल मेरे जैसा नहीं' },
    { value: 2, label: 'थोड़ा-बहुत मेरे जैसा' },
    { value: 3, label: 'तटस्थ / निश्चित नहीं' },
    { value: 4, label: 'काफी हद तक मेरे जैसा' },
    { value: 5, label: 'पूरी तरह मेरे जैसा' },
  ],
  ta: [
    { value: 1, label: 'என்னைப் போலவே இல்லை' },
    { value: 2, label: 'சிறிது என்னைப் போல' },
    { value: 3, label: 'நடுநிலை / உறுதியில்லை' },
    { value: 4, label: 'பெரும்பாலும் என்னைப் போல' },
    { value: 5, label: 'மிகவும் என்னைப் போல' },
  ],
};

const QUIZ_COPY: Record<
  LanguageCode,
  {
    eyebrow: string;
    retake: string;
    noticeTitle: string;
    noticeBody: string;
    topThreeHeading: string;
    useInDiscover: string;
    sampleAreas: string;
    fullProfileHeading: string;
    aligningWith: string;
    aligningDesc: string;
    publicCost: string;
    exploreDetails: string;
    checkSkillGap: string;
    questionOf: (curr: number, total: number) => string;
    answeredCount: (count: number) => string;
    themePrefix: string;
    previous: string;
    next: string;
    calculating: string;
    answerAll: (count: number, total: number) => string;
    seeResults: string;
    codePrefix: string;
  }
> = {
  en: {
    eyebrow: 'RIASEC / Holland Interest Exploration',
    retake: 'Retake 30-Question Quiz',
    noticeTitle: 'Important Notice:',
    noticeBody:
      'This is a career interest quiz, not a psychological test. Your answers simply help identify which types of activities you enjoy right now and weight your PathFinder recommendations accordingly. Interests naturally grow and change.',
    topThreeHeading: 'Your Top 3 Interest Letters',
    useInDiscover: 'Use in Discover Matches',
    sampleAreas: 'Sample areas:',
    fullProfileHeading: 'Full 6-Dimension Score Profile (Max 25 per Code)',
    aligningWith: 'Careers Aligning With',
    aligningDesc:
      'These pathways share activity themes with your top interest codes. Click any option to inspect eligibility, costs, and free learning links.',
    publicCost: 'Public cost:',
    exploreDetails: 'Explore Details',
    checkSkillGap: 'Check Skill Gap →',
    questionOf: (c, tot) => `Question ${c} of ${tot}`,
    answeredCount: (c) => `${c} answered`,
    themePrefix: 'Theme:',
    previous: 'Previous',
    next: 'Next',
    calculating: 'Calculating...',
    answerAll: (c, tot) => `Answer all questions (${c}/${tot})`,
    seeResults: 'See My Interest Results',
    codePrefix: 'Code',
  },
  hi: {
    eyebrow: 'RIASEC / हॉलैंड रुचि अन्वेषण',
    retake: '30-प्रश्न क्विज़ फिर से दें',
    noticeTitle: 'महत्वपूर्ण सूचना:',
    noticeBody:
      'यह एक करियर रुचि क्विज़ है, कोई मनोवैज्ञानिक या योग्यता परीक्षा नहीं। आपके उत्तर केवल यह पहचानने में मदद करते हैं कि आपको किस प्रकार की गतिविधियाँ अभी पसंद हैं, और इसी के अनुसार सुझाव दिखाते हैं। समय के साथ रुचियाँ बदल और बढ़ सकती हैं।',
    topThreeHeading: 'आपके शीर्ष 3 रुचि अक्षर (Holland Code)',
    useInDiscover: 'Discover मिलान में उपयोग करें',
    sampleAreas: 'उदाहरण क्षेत्र:',
    fullProfileHeading: 'पूर्ण 6-आयामी स्कोर प्रोफ़ाइल (अधिकतम 25 प्रति कोड)',
    aligningWith: 'इन रुचि कोड से जुड़े करियर:',
    aligningDesc:
      'ये करियर विकल्प आपके शीर्ष रुचि कोड से मेल खाते हैं। पात्रता, शुल्क और मुफ़्त सीखने के लिंक देखने के लिए विवरण खोलें।',
    publicCost: 'सरकारी / कम शुल्क अनुमान:',
    exploreDetails: 'विवरण देखें',
    checkSkillGap: 'स्किल-गैप जांचें →',
    questionOf: (c, tot) => `प्रश्न ${c} / ${tot}`,
    answeredCount: (c) => `${c} उत्तर दिए गए`,
    themePrefix: 'थीम:',
    previous: 'पिछला',
    next: 'अगला',
    calculating: 'गणना हो रही है...',
    answerAll: (c, tot) => `सभी प्रश्नों के उत्तर दें (${c}/${tot})`,
    seeResults: 'मेरा रुचि परिणाम देखें',
    codePrefix: 'कोड',
  },
  ta: {
    eyebrow: 'RIASEC / ஹாலண்ட் ஆர்வ ஆய்வு',
    retake: '30-கேள்வி வினாடி வினாவை மீண்டும் எடு',
    noticeTitle: 'முக்கிய அறிவிப்பு:',
    noticeBody:
      'இது ஒரு தொழில் ஆர்வ வினாடி வினா மட்டுமே, உளவியல் சோதனை அல்ல. தற்போது நீங்கள் எந்த வகையான செயல்களை விரும்புகிறீர்கள் என்பதை அறியவும், அதற்கு ஏற்ப PathFinder பரிந்துரைகளை வழங்கவும் மட்டுமே இது உதவுகிறது.',
    topThreeHeading: 'உங்கள் முதல் 3 ஆர்வ எழுத்துகள்',
    useInDiscover: 'Discover பொருத்தங்களில் பயன்படுத்து',
    sampleAreas: 'மாதிரி துறைகள்:',
    fullProfileHeading: 'முழு 6-பரிமாண மதிப்பெண் சுயவிவரம் (ஒவ்வொன்றிற்கும் அதிகபட்சம் 25)',
    aligningWith: 'பொருந்தும் தொழில்கள்:',
    aligningDesc:
      'இந்தத் தொழில்கள் உங்கள் முதன்மை ஆர்வக் குறியீடுகளுடன் ஒத்துப்போகின்றன. தகுதி, கட்டணம் மற்றும் இலவச கற்றல் இணைப்புகளைப் பார்க்க விவரங்களைத் திறக்கவும்.',
    publicCost: 'அரசு / பொதுக் கட்டண மதிப்பீடு:',
    exploreDetails: 'விவரங்களைப் பார்',
    checkSkillGap: 'திறன் இடைவெளி சரிபார் →',
    questionOf: (c, tot) => `கேள்வி ${c} / ${tot}`,
    answeredCount: (c) => `${c} பதிலளிக்கப்பட்டன`,
    themePrefix: 'கருப்பொருள்:',
    previous: 'முந்தையது',
    next: 'அடுத்தது',
    calculating: 'கணக்கிடுகிறது...',
    answerAll: (c, tot) => `அனைத்து கேள்விகளுக்கும் பதிலளிக்கவும் (${c}/${tot})`,
    seeResults: 'என் ஆர்வ முடிவுகளைப் பார்',
    codePrefix: 'குறியீடு',
  },
};

export const QuizView: React.FC<Props> = ({
  token,
  profile,
  careers,
  language,
  onRiasecSaved,
  onExploreCareer,
}) => {
  const t = UI_TRANSLATIONS[language];
  const copy = QUIZ_COPY[language];
  const descriptions = RIASEC_DESCRIPTIONS_I18N[language];
  const likertOptions = LIKERT_OPTIONS_I18N[language];

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [localResult, setLocalResult] = useState<RiasecResult | null>(profile?.riasecResult ?? null);
  const [retaking, setRetaking] = useState(!profile?.riasecResult);

  const totalQuestions = RIASEC_QUESTIONS.length;
  const activeQuestion = RIASEC_QUESTIONS[currentIdx];
  const answeredCount = Object.keys(answers).length;
  const activeResult = retaking ? null : localResult || profile?.riasecResult || null;

  const matchedCareers = useMemo(() => {
    if (!activeResult) return [];
    const topSet = new Set(activeResult.topThree);
    return careers
      .map((c) => {
        const overlap = (c.riasecCodes || []).filter((code) => topSet.has(code)).length;
        const primaryHit = c.riasecCodes?.[0] === activeResult.topThree[0] ? 2 : 0;
        return { career: c, weight: overlap * 3 + primaryHit };
      })
      .filter((x) => x.weight > 0)
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 6);
  }, [activeResult, careers]);

  function computeLocalRiasec(): RiasecResult {
    const scores: Record<RiasecCode, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
    for (const q of RIASEC_QUESTIONS) {
      scores[q.code] += answers[q.id] || 3;
    }
    const order: RiasecCode[] = ['R', 'I', 'A', 'S', 'E', 'C'];
    const sorted = [...order].sort((a, b) => scores[b] - scores[a]);
    return {
      topThree: [sorted[0], sorted[1], sorted[2]],
      scores,
      completedAt: new Date().toISOString(),
    };
  }

  const handleSelectOption = (val: number) => {
    const next = { ...answers, [activeQuestion.id]: val };
    setAnswers(next);
    if (currentIdx < totalQuestions - 1) {
      setTimeout(() => setCurrentIdx((i) => Math.min(i + 1, totalQuestions - 1)), 120);
    }
  };

  const handleSubmitQuiz = async () => {
    setError('');
    setSubmitting(true);
    try {
      if (token) {
        const res = await pathfinderApi.submitRiasecQuiz(token, answers);
        setLocalResult(res.riasecResult);
        setRetaking(false);
        onRiasecSaved(res.riasecResult, res.profile);
      } else {
        const result = computeLocalRiasec();
        setLocalResult(result);
        setRetaking(false);
        onRiasecSaved(result);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save quiz result.');
    } finally {
      setSubmitting(false);
    }
  };

  const startRetake = () => {
    setAnswers({});
    setCurrentIdx(0);
    setRetaking(true);
    setError('');
  };

  const questionPrompt =
    language === 'hi' ? activeQuestion.hi : language === 'ta' ? activeQuestion.ta : activeQuestion.prompt;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2E5696]">
              {copy.eyebrow}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[#1E293B]">{t.quizTitle}</h1>
            <p className="mt-1.5 text-sm text-[#475569]">{t.quizDisclaimer}</p>
          </div>
          {activeResult && !retaking && (
            <button
              type="button"
              onClick={startRetake}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:border-[#3B6FB6]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#3B6FB6]" />
              {copy.retake}
            </button>
          )}
        </div>

        <div className="mt-4 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
          <strong className="text-[#78350F]">{copy.noticeTitle}</strong> {copy.noticeBody}
        </div>
      </div>

      {activeResult && !retaking ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2EBF6] pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                  {copy.topThreeHeading}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-3xl font-bold tracking-wider text-[#2E5696] tabular-nums">
                    {activeResult.topThree.join(' – ')}
                  </span>
                  <span className="text-sm text-[#334155]">
                    ({activeResult.topThree.map((c) => descriptions[c].shortLabel).join(' · ')})
                  </span>
                </div>
              </div>
              <Link
                to="/"
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#3B6FB6] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2E5696]"
              >
                <Sparkles className="h-4 w-4" />
                {copy.useInDiscover}
              </Link>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {activeResult.topThree.map((code, idx) => {
                const desc = descriptions[code];
                return (
                  <div key={code} className="rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#3B6FB6]">
                        #{idx + 1} · {copy.codePrefix} {code}
                      </span>
                      <span className="font-mono text-sm font-bold text-[#1E293B] tabular-nums">
                        {activeResult.scores[code]}/25
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-[#1E293B]">{desc.name}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#334155]">{desc.summary}</p>
                    <p className="mt-2 text-[11px] font-semibold text-[#2E5696]">
                      {copy.sampleAreas} {desc.exampleFields.slice(0, 3).join(', ')}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-6">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                {copy.fullProfileHeading}
              </h3>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {(['R', 'I', 'A', 'S', 'E', 'C'] as RiasecCode[]).map((code) => {
                  const val = activeResult.scores[code] || 0;
                  const pct = Math.round((val / 25) * 100);
                  return (
                    <div key={code} className="rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] px-3 py-2">
                      <div className="flex items-center justify-between text-xs font-medium text-[#1E293B]">
                        <span>
                          <strong>{code}</strong> · {descriptions[code].shortLabel}
                        </span>
                        <span className="font-mono tabular-nums">{val}/25</span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E2EBF6]">
                        <div
                          className="h-full rounded-full bg-[#3B6FB6] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
            <h2 className="text-lg font-bold text-[#1E293B]">
              {copy.aligningWith} {activeResult.topThree.join('')}
            </h2>
            <p className="mt-1 text-xs text-[#475569]">{copy.aligningDesc}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {matchedCareers.map(({ career }) => (
                <div
                  key={career.id}
                  className="flex flex-col justify-between rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-4"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#2E5696]">
                      <span>{career.category}</span>
                      <span className="font-mono">RIASEC: {career.riasecCodes.join('·')}</span>
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-[#1E293B]">{career.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-[#334155]">{career.summary}</p>
                    <p className="mt-2 text-[11px] text-[#475569]">
                      {copy.publicCost} {career.costRange.publicOption}{' '}
                      <span className="ml-1 inline-block rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                        {t.verifyOnOfficialSite}
                      </span>
                    </p>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <Link
                      to="/careers"
                      onClick={() => onExploreCareer(career)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1E293B] hover:border-[#3B6FB6]"
                    >
                      <Compass className="h-3.5 w-3.5 text-[#3B6FB6]" />
                      {copy.exploreDetails}
                    </Link>
                    <Link
                      to="/skills"
                      className="text-xs font-semibold text-[#2E5696] hover:underline"
                    >
                      {copy.checkSkillGap}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
            <span className="tabular-nums">{copy.questionOf(currentIdx + 1, totalQuestions)}</span>
            <span className="tabular-nums">{copy.answeredCount(answeredCount)}</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E2EBF6]">
            <div
              className="h-full rounded-full bg-[#3B6FB6] transition-all"
              style={{ width: `${Math.round(((currentIdx + 1) / totalQuestions) * 100)}%` }}
            />
          </div>

          <div className="mt-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2E5696]">
              {copy.themePrefix} {descriptions[activeQuestion.code].shortLabel}
            </p>
            <h2 className="mt-2 text-xl font-bold leading-snug text-[#1E293B]">{questionPrompt}</h2>
          </div>

          <div className="mt-6 space-y-2.5">
            {likertOptions.map((opt) => {
              const selected = answers[activeQuestion.id] === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleSelectOption(opt.value)}
                  className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left text-sm font-medium transition ${
                    selected
                      ? 'border-[#3B6FB6] bg-[#3B6FB6] text-white'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#1E293B] hover:border-[#3B6FB6] hover:bg-white'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span className="font-mono text-xs tabular-nums">{opt.value}/5</span>
                </button>
              );
            })}
          </div>

          {error && (
            <p className="mt-4 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
              {error}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2EBF6] pt-4">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#E2EBF6] disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {copy.previous}
            </button>

            <div className="flex items-center gap-2">
              {currentIdx < totalQuestions - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(totalQuestions - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B6FB6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2E5696]"
                >
                  {copy.next}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting || answeredCount < totalQuestions}
                  onClick={handleSubmitQuiz}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B6FB6] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2E5696] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {submitting
                    ? copy.calculating
                    : answeredCount < totalQuestions
                      ? copy.answerAll(answeredCount, totalQuestions)
                      : copy.seeResults}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
