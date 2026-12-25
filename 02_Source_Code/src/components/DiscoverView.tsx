import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Compass, FileDown, HeartHandshake, Send, Sparkles, Trash2 } from 'lucide-react';
import { pathfinderApi } from '../api/client';
import { SCHOLARSHIPS_CATALOG } from '../data/scholarships';
import { UI_TRANSLATIONS } from '../i18n/translations';
import {
  CareerItem,
  CareerRecommendation,
  ChatMessage,
  LanguageCode,
  SavedRoadmap,
  StudentProfile,
} from '../types/pathfinder';
import { downloadStudentCareerPdf } from '../utils/pdfReport';
import { MarkdownMessage } from './MarkdownMessage';

interface Props {
  token: string | null;
  profile: StudentProfile | null;
  careers: CareerItem[];
  language: LanguageCode;
  messages: ChatMessage[];
  recommendations: CareerRecommendation[];
  savedRoadmaps: SavedRoadmap[];
  onAuthenticated: (token: string, profile: StudentProfile) => void;
  onOpenProfilePanel: () => void;
  onRecommendationsChange: (recs: CareerRecommendation[]) => void;
  onMessagesChange: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  onSelectCareer: (career: CareerItem) => void;
  onRequestCounsellor: (careerTitle?: string) => void;
}

const DEFAULT_PREVIEW_PROFILE: StudentProfile = {
  id: 'preview',
  name: 'Student Explorer',
  role: 'guest',
  grade: 'Class 11',
  stream: 'Undecided',
  state: 'All India',
  subjects: ['Mathematics', 'English'],
  interests: ['technology', 'design'],
  hobbies: [],
  budgetTier: 'low',
  constraints: 'Looking for affordable public degrees or scholarships',
  consentAccepted: true,
  isUnder18: true,
  parentConsentAccepted: false,
  comfortMode: false,
};

const STANDARD_STARTERS = [
  'I enjoy biology and computers, what options exist beyond MBBS?',
  'Which emerging careers do not require JEE or heavy physics?',
  'I need an affordable path with government colleges or scholarships.',
];

const COMFORT_STARTERS = [
  'I do not know where to start and feel a little overwhelmed.',
  'I am scared of picking the wrong stream after Class 10.',
  'My family expects a degree we might not afford—can we explore gentle alternatives?',
];

export const DiscoverView: React.FC<Props> = ({
  token,
  profile,
  careers,
  language,
  messages,
  recommendations,
  savedRoadmaps,
  onAuthenticated,
  onOpenProfilePanel,
  onRecommendationsChange,
  onMessagesChange,
  onSelectCareer,
  onRequestCounsellor,
}) => {
  const t = UI_TRANSLATIONS[language];
  const activeProfile = profile || DEFAULT_PREVIEW_PROFILE;
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [streamingStarted, setStreamingStarted] = useState(false);
  const [chatError, setChatError] = useState('');
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState('');
  const [offlineMode, setOfflineMode] = useState(false);
  const [guestConsent, setGuestConsent] = useState(true);
  const [guestUnder18, setGuestUnder18] = useState(true);
  const [guestParentConsent, setGuestParentConsent] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: streamingStarted ? 'auto' : 'smooth', block: 'end' });
  }, [messages, sending, streamingStarted]);

  const starters = activeProfile.comfortMode ? COMFORT_STARTERS : STANDARD_STARTERS;

  const ensureSessionToken = async (): Promise<{ authToken: string; authProfile: StudentProfile }> => {
    if (token && profile) {
      return { authToken: token, authProfile: profile };
    }
    if (!guestConsent) {
      throw new Error('Please tick the educational privacy consent checkbox below to start chatting.');
    }
    if (guestUnder18 && !guestParentConsent) {
      throw new Error(
        'Under-18 students require parent or guardian approval (DPDP Act 2023). Please tick the guardian consent box below, or uncheck "Under 18" if you are 18+.'
      );
    }
    const guestRes = await pathfinderApi.guestEntry({
      name: activeProfile.name,
      grade: activeProfile.grade,
      stream: activeProfile.stream,
      state: activeProfile.state,
      subjects: activeProfile.subjects,
      interests: activeProfile.interests,
      budgetTier: activeProfile.budgetTier,
      constraints: activeProfile.constraints,
      comfortMode: activeProfile.comfortMode,
      isUnder18: guestUnder18,
      parentConsentAccepted: guestParentConsent,
      consentAccepted: guestConsent,
      preferredLanguage: language,
    });
    onAuthenticated(guestRes.token, guestRes.profile);
    return { authToken: guestRes.token, authProfile: guestRes.profile };
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    setChatError('');
    if (!token || !profile) {
      if (!guestConsent) {
        setChatError('Please tick the educational privacy consent checkbox below to start chatting.');
        return;
      }
      if (guestUnder18 && !guestParentConsent) {
        setChatError(
          'Under-18 students require parent or guardian approval (DPDP Act 2023). Please tick the guardian consent box below, or uncheck "Under 18" if you are 18+.'
        );
        return;
      }
    }

    const studentMsg: ChatMessage = {
      id: `m-${Date.now()}`,
      sender: 'student',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, studentMsg];
    onMessagesChange(nextMessages);
    setInput('');
    setSending(true);
    setStreamingStarted(false);

    const assistantId = `m-${Date.now() + 1}`;
    let hasReceivedFirstChunk = false;

    try {
      const { authToken, authProfile } = await ensureSessionToken();
      const historyPayload = nextMessages.slice(-5).map((m) => ({
        sender: m.sender,
        text: m.text.slice(0, 6000),
      }));

      const res = await pathfinderApi.sendChatMessageStream(
        authToken,
        {
          message: trimmed,
          history: historyPayload.slice(0, -1),
          comfortMode: authProfile.comfortMode,
          language,
          offlineFallback: offlineMode,
          profile: authProfile,
        },
        {
          onChunk: (chunkText) => {
            if (!hasReceivedFirstChunk) {
              hasReceivedFirstChunk = true;
              setStreamingStarted(true);
              onMessagesChange((prev) => [
                ...prev,
                {
                  id: assistantId,
                  sender: 'assistant',
                  text: chunkText,
                  timestamp: new Date().toISOString(),
                },
              ]);
            } else {
              onMessagesChange((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, text: m.text + chunkText } : m))
              );
            }
          },
        }
      );

      const finalAssistantMsg: ChatMessage = {
        id: assistantId,
        sender: 'assistant',
        text: res.reply,
        timestamp: new Date().toISOString(),
        suggestedCareers: res.suggestedCareerIds,
        flaggedForHuman: res.flaggedForHuman,
        flagReason: res.flagReason,
        fallbackUsed: res.fallbackUsed,
      };

      onMessagesChange((prev) => {
        const exists = prev.some((m) => m.id === assistantId);
        return exists ? prev.map((m) => (m.id === assistantId ? finalAssistantMsg : m)) : [...prev, finalAssistantMsg];
      });
      setFollowUps(res.followUpQuestions || []);
    } catch (err) {
      onMessagesChange(messages);
      setInput(trimmed);
      setChatError(err instanceof Error ? err.message : 'Unable to connect to guidance service.');
    } finally {
      setSending(false);
      setStreamingStarted(false);
    }
  };

  const fetchRecommendations = async () => {
    setRecLoading(true);
    setRecError('');
    try {
      const { authToken, authProfile } = await ensureSessionToken();
      const res = await pathfinderApi.getRecommendations(authToken, {
        ...authProfile,
        offlineFallback: offlineMode,
      });
      onRecommendationsChange(res.recommendations);
    } catch (err) {
      setRecError(err instanceof Error ? err.message : 'Unable to generate recommendations.');
    } finally {
      setRecLoading(false);
    }
  };

  const handleClearChatHistory = async () => {
    setChatError('');
    if (!token) {
      onMessagesChange([]);
      setFollowUps([]);
      return;
    }
    try {
      await pathfinderApi.clearChatHistory(token);
      onMessagesChange([]);
      setFollowUps([]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to clear chat history.');
    }
  };

  const careerById = (id: string) => careers.find((c) => c.id === id);

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      {/* Left: Conversational AI Guidance Studio */}
      <div className="flex min-h-[560px] flex-col rounded-xl border border-[#E2E8F0] bg-white lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2EBF6] p-5">
          <div>
            <h2 className="text-lg font-semibold text-[#1E293B]">AI Career Exploration Chat</h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              <span>{activeProfile.comfortMode ? 'Comfort Mode: Gentle Pace' : 'Standard Guidance Mode'}</span>
              <span aria-hidden="true"> · </span>
              <span>{offlineMode ? 'Offline Rule-Based Mode' : 'Gemini + Catalog Grounded'}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-2.5 py-1.5 text-[11px] font-medium text-[#1E293B]">
              <input
                type="checkbox"
                checked={offlineMode}
                onChange={(e) => setOfflineMode(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[#3B6FB6]"
              />
              <span>Rule-Based Offline Mode</span>
            </label>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearChatHistory}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs font-medium text-[#92400E] hover:border-[#D97706]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear History</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onRequestCounsellor()}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#1E293B] hover:border-[#3B6FB6] hover:bg-white"
            >
              <HeartHandshake className="h-3.5 w-3.5 text-[#3B6FB6]" />
              <span>Ask Human Counsellor</span>
            </button>
          </div>
        </div>

        <div className="max-h-[460px] flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="space-y-5 py-6">
              <div>
                <p className="text-sm font-medium text-[#1E293B]">
                  {activeProfile.comfortMode
                    ? 'Take your time. There is no rush to have everything figured out.'
                    : 'Start with a question or pick a prompt below.'}
                </p>
                <p className="mt-1 text-sm text-[#475569]">
                  Share subjects you enjoy, worries about costs or exams, or careers you want explained in plain language.
                </p>
              </div>
              <div className="space-y-2">
                {starters.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-left text-sm text-[#1E293B] transition-colors hover:border-[#3B6FB6] hover:bg-white"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'student' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    msg.sender === 'student'
                      ? 'bg-[#3B6FB6] text-white'
                      : 'border border-[#E5EAF2] bg-[#F8FAFC] text-[#1E293B]'
                  }`}
                >
                  {msg.fallbackUsed && (
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#3B6FB6]">
                      Rule-Based Offline Guidance (Non-AI)
                    </p>
                  )}
                  <MarkdownMessage
                    text={msg.text}
                    tone={msg.sender === 'student' ? 'inverted' : 'default'}
                  />

                  {msg.suggestedCareers && msg.suggestedCareers.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-[#E2E8F0] pt-3">
                      <p className="text-xs font-medium text-[#475569]">Explore these matching pathways:</p>
                      <div className="flex flex-wrap gap-2">
                        {msg.suggestedCareers.map((cid) => {
                          const c = careerById(cid);
                          if (!c) return null;
                          return (
                            <button
                              key={cid}
                              type="button"
                              onClick={() => onSelectCareer(c)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#C9DAF0] bg-[#F4F7FB] px-2.5 py-1 text-xs font-medium text-[#2E5696] hover:border-[#3B6FB6] hover:bg-[#3B6FB6] hover:text-white"
                            >
                              <span>{c.title}</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {msg.flaggedForHuman && (
                    <div className="mt-3 space-y-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                      <div className="flex items-center gap-1.5 font-semibold text-[#B45309]">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>Supportive Human Follow-Up Available</span>
                      </div>
                      <p>
                        PathFinder is an educational guide and cannot offer medical or psychological diagnoses. Speaking
                        with a trusted school counsellor or adult can help.
                      </p>
                      <button
                        type="button"
                        onClick={() => onRequestCounsellor()}
                        className="rounded-md bg-[#3B6FB6] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2E5696]"
                      >
                        Request Counsellor Support (Anonymous Option Available)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {sending && !streamingStarted && (
            <div className="flex flex-col items-start">
              <div className="max-w-[78%] rounded-xl border border-[#E2EBF6] bg-[#F4F7FB] px-4 py-3 text-xs text-[#2E5696]">
                <div className="flex items-center gap-2 font-medium">
                  <span className="inline-flex gap-1" aria-hidden="true">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#3B6FB6] [animation-delay:-0.3s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#3B6FB6] [animation-delay:-0.15s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#3B6FB6]" />
                  </span>
                  <span>Preparing your structured guidance...</span>
                </div>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {followUps.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-[#E2EBF6] bg-[#F4F7FB] px-5 py-2.5">
            {followUps.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-left text-xs text-[#1E293B] hover:border-[#3B6FB6]"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {chatError && (
          <div className="mx-5 mb-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
            {chatError}
          </div>
        )}

        {!token && (
          <div className="mx-5 mb-3 space-y-2 rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-3 text-xs text-[#1E293B]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#2E5696]">Quick Start Consent (DPDP Act 2023)</span>
              <button
                type="button"
                onClick={onOpenProfilePanel}
                className="font-medium text-[#3B6FB6] hover:underline"
              >
                Customize Subjects / Sign In →
              </button>
            </div>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={guestConsent}
                onChange={(e) => setGuestConsent(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#3B6FB6]"
              />
              <span>
                I consent to educational career guidance ({' '}
                <Link to="/privacy" className="text-[#3B6FB6] underline">
                  Privacy Notice
                </Link>
                ).
              </span>
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={guestUnder18}
                  onChange={(e) => setGuestUnder18(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#3B6FB6]"
                />
                <span>I am under 18</span>
              </label>
              {guestUnder18 && (
                <label className="flex cursor-pointer items-center gap-2 font-medium text-[#26457A]">
                  <input
                    type="checkbox"
                    checked={guestParentConsent}
                    onChange={(e) => setGuestParentConsent(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#3B6FB6]"
                  />
                  <span>Parent / Guardian approves this session (required under 18)</span>
                </label>
              )}
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-[#E2EBF6] p-4"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              activeProfile.comfortMode
                ? 'Share whatever is on your mind—there are no wrong questions...'
                : t.chatPlaceholder
            }
            className="flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#3B6FB6] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#2E5696] disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            <span>{t.sendBtn}</span>
          </button>
        </form>
      </div>

      {/* Right: Explainable Recommendations Deck */}
      <div className="space-y-5 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
        <div className="flex items-start justify-between gap-3 border-b border-[#E2EBF6] pb-4">
          <div>
            <h3 className="text-lg font-semibold text-[#1E293B]">Personalized Career Matches</h3>
            <p className="mt-1 text-xs text-[#475569]">
              <span>{activeProfile.grade}</span>
              <span aria-hidden="true"> · </span>
              <span>{activeProfile.stream}</span>
              <span aria-hidden="true"> · </span>
              <span>Budget: {activeProfile.budgetTier}</span>
              {activeProfile.riasecResult && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono font-semibold text-[#2E5696]">
                    RIASEC: {activeProfile.riasecResult.topThree.join('')}
                  </span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={fetchRecommendations}
            disabled={recLoading}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#3B6FB6] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#2E5696] disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{recLoading ? 'Matching...' : 'Generate Matches'}</span>
          </button>
        </div>

        {!activeProfile.riasecResult && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
            <span className="text-[#334155]">
              Boost accuracy by completing the 30-question Career Interest Quiz (RIASEC).
            </span>
            <Link
              to="/quiz"
              className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#3B6FB6] hover:underline"
            >
              <Compass className="h-3.5 w-3.5" />
              Take Quiz →
            </Link>
          </div>
        )}

        {recError && (
          <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
            {recError}
          </div>
        )}

        {recommendations.length === 0 ? (
          <div className="space-y-3 py-4">
            <p className="text-sm text-[#334155]">
              Click <strong className="text-[#1E293B]">Generate Matches</strong> to see top traditional, emerging, and vocational careers tailored
              to your subjects ({activeProfile.subjects.join(', ') || 'General'}), interests (
              {activeProfile.interests.join(', ') || 'Exploring'}), RIASEC code, and budget preferences.
            </p>
            <p className="text-xs text-[#475569]">
              Each recommendation explains why it fits, simplifies costs/exams, and lists an affordable alternative route.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {recommendations.some((r) => r.fallbackUsed) && (
              <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] font-medium text-[#92400E]">
                Showing deterministic rule-based explanations (offline mode or Gemini unavailable).
              </div>
            )}

            {recommendations.map((rec) => (
              <div key={rec.career.id} className="space-y-2.5 rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-[#475569]">
                      <span>{rec.career.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono font-semibold text-[#2E5696] tabular-nums">
                        {rec.matchScore}% alignment
                      </span>
                    </div>
                    <h4 className="mt-0.5 text-base font-semibold text-[#1E293B]">{rec.career.title}</h4>
                  </div>
                </div>

                <p className="text-sm text-[#334155]">
                  <strong className="font-medium text-[#1E293B]">Why it fits:</strong> {rec.whyItFits}
                </p>
                <p className="text-xs text-[#475569]">
                  <strong className="font-medium text-[#1E293B]">Eligibility & Cost:</strong> {rec.practicalNote}{' '}
                  <span className="ml-1 inline-block rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                    {t.verifyOnOfficialSite}
                  </span>
                </p>
                <p className="rounded-md border border-[#C9DAF0] bg-[#F4F7FB] p-2.5 text-xs text-[#2E5696]">
                  <strong className="font-semibold text-[#26457A]">Alternative Route:</strong> {rec.suggestedAlternative}
                </p>

                <div className="flex items-center justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectCareer(rec.career)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B6FB6] hover:underline"
                  >
                    <span>Open Roadmap & Full Details</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                downloadStudentCareerPdf({
                  profile: activeProfile,
                  recommendations,
                  roadmaps: savedRoadmaps,
                  scholarships: SCHOLARSHIPS_CATALOG,
                  language,
                })
              }
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#2E5696] bg-[#26457A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2E5696]"
            >
              <FileDown className="h-4 w-4 text-[#C9DAF0]" />
              <span>{t.downloadReport}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
