import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, Calendar, CalendarPlus, Download, ExternalLink, Mail, Search, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { pathfinderApi } from '../api/client';
import { UI_TRANSLATIONS } from '../i18n/translations';
import { CareerItem, ExamItem, LanguageCode, StudentProfile } from '../types/pathfinder';
import { downloadExamsIcs } from '../utils/icsCalendar';

interface Props {
  careers: CareerItem[];
  language: LanguageCode;
  studentToken?: string | null;
  profile?: StudentProfile | null;
  onProfileUpdated?: (profile: StudentProfile) => void;
}

const MONTH_ORDER = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function getTimelineSortWeight(windowText: string): number {
  const lower = windowText.toLowerCase();
  const idx = MONTH_ORDER.findIndex((m) => lower.includes(m));
  return idx === -1 ? 99 : idx;
}

export const ExamsView: React.FC<Props> = ({
  careers,
  language,
  studentToken,
  profile,
  onProfileUpdated,
}) => {
  const t = UI_TRANSLATIONS[language];
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [matchMap, setMatchMap] = useState<Record<string, { matchScore: number; matchReason: string }>>({});
  const [smartSort, setSmartSort] = useState(Boolean(studentToken));
  const [localSavedIds, setLocalSavedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [careerFilter, setCareerFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [sendingExamReminders, setSendingExamReminders] = useState(false);
  const [examReminderNote, setExamReminderNote] = useState('');

  const savedExamIds = profile?.savedExamIds ?? localSavedIds;
  const emailRemindersEnabled = Boolean(
    profile?.role === 'student' &&
      profile?.notificationPreferences?.emailRemindersOptIn &&
      profile?.notificationPreferences?.examDeadlines !== false
  );

  const careerTitleMap = useMemo(
    () => new Map(careers.map((c) => [c.id, c.title])),
    [careers]
  );

  useEffect(() => {
    let active = true;
    pathfinderApi
      .listExams()
      .then((res) => {
        if (active) setExams(res.exams);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load exams.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!studentToken) {
      setMatchMap({});
      return;
    }
    let active = true;
    pathfinderApi
      .getSmartMatches(studentToken)
      .then((res) => {
        if (!active) return;
        const map: Record<string, { matchScore: number; matchReason: string }> = {};
        for (const m of res.exams) {
          map[m.item.id] = { matchScore: m.matchScore, matchReason: m.matchReason };
        }
        setMatchMap(map);
        setSmartSort(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [studentToken, profile?.stream, profile?.shortlistedCareerIds, profile?.riasecResult]);

  const toggleSaveExam = async (examId: string) => {
    const exists = savedExamIds.includes(examId);
    const optimistic = exists
      ? savedExamIds.filter((id) => id !== examId)
      : [examId, ...savedExamIds];
    setLocalSavedIds(optimistic);
    if (profile && onProfileUpdated) {
      onProfileUpdated({ ...profile, savedExamIds: optimistic });
    }
    if (studentToken) {
      try {
        const res = await pathfinderApi.toggleSavedExam(studentToken, examId);
        if (res.profile && onProfileUpdated) onProfileUpdated(res.profile);
      } catch {}
    }
  };

  const handleSendExamReminders = async () => {
    if (!studentToken) return;
    setSendingExamReminders(true);
    setExamReminderNote('');
    try {
      const res = await pathfinderApi.sendMyReminders(studentToken, 'exams');
      if (res.examsSent > 0) {
        setExamReminderNote(`Emailed ${res.examsSent} saved exam reminder${res.examsSent > 1 ? 's' : ''}.`);
      } else if (res.skippedAlreadySent > 0) {
        setExamReminderNote('Reminders for these saved exam windows were already sent (no duplicates).');
      } else {
        setExamReminderNote('No new exam reminders needed right now.');
      }
    } catch (err) {
      setExamReminderNote(err instanceof Error ? err.message : 'Unable to send exam reminders.');
    } finally {
      setSendingExamReminders(false);
    }
  };

  const trackedExams = useMemo(() => {
    return exams
      .filter((e) => savedExamIds.includes(e.id))
      .sort((a, b) => getTimelineSortWeight(a.applicationWindow) - getTimelineSortWeight(b.applicationWindow));
  }, [exams, savedExamIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = exams.filter((e) => {
      if (careerFilter !== 'all' && !e.relatedCareers.includes(careerFilter)) return false;
      if (q) {
        const hay = [e.name, e.conductingBody, e.eligibility, e.applicationWindow].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (smartSort && Object.keys(matchMap).length > 0) {
      return [...list].sort(
        (a, b) => (matchMap[b.id]?.matchScore || 0) - (matchMap[a.id]?.matchScore || 0)
      );
    }
    return list;
  }, [exams, careerFilter, query, smartSort, matchMap]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6]">
              National & Skill Entrance Tests
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[#1E293B]">{t.examsTitle}</h1>
            <p className="mt-1.5 text-sm text-[#475569]">
              Typical application months vary each year—treat every timeline below as indicative and confirm exact dates on
              the official conducting body portal.
            </p>
          </div>
          {studentToken && Object.keys(matchMap).length > 0 && (
            <button
              type="button"
              onClick={() => setSmartSort((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                smartSort
                  ? 'border-[#3B6FB6] bg-[#3B6FB6] text-white'
                  : 'border-[#CBD5E1] bg-[#F4F7FB] text-[#2E5696]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{smartSort ? 'Smart Match Order: On' : 'Smart Match Order: Off'}</span>
            </button>
          )}
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search CUET, JEE, NEET, UCEED, CLAT, ITI..."
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
            />
          </div>

          <select
            aria-label="Filter exams by related career"
            value={careerFilter}
            onChange={(e) => setCareerFilter(e.target.value)}
            className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:outline-none"
          >
            <option value="all">All Related Careers</option>
            {careers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Saved Exam Deadline Tracker Timeline */}
      {trackedExams.length > 0 && (
        <section className="rounded-xl border border-[#C9DAF0] bg-[#F4F7FB] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[#26457A]">
                <CalendarPlus className="h-4 w-4 text-[#2E5696]" />
                <span>My Exam Deadline Tracker ({trackedExams.length})</span>
              </h2>
              <p className="mt-0.5 text-xs text-[#475569]">
                Ordered by indicative application window. Download `.ics` calendar reminders (7-day alert) and confirm
                final dates on official portals.
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadExamsIcs(trackedExams)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#2E5696] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#26457A]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download All Reminders (.ics)</span>
            </button>
          </div>

          <div className="mt-4 space-y-2.5 border-l-2 border-[#3B6FB6] pl-4">
            {trackedExams.map((ex) => (
              <div
                key={ex.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3"
              >
                <div>
                  <p className="font-mono text-xs font-semibold text-[#2E5696]">
                    {ex.applicationWindow}{' '}
                    <span className="ml-1 inline-block rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 font-sans text-[10px] font-semibold text-[#92400E]">
                      {t.verifyOnOfficialSite}
                    </span>
                  </p>
                  <p className="text-sm font-bold text-[#1E293B]">{ex.name}</p>
                  <p className="text-xs text-[#475569]">{ex.conductingBody}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadExamsIcs([ex], `${ex.id}_reminder.ics`)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#C9DAF0] bg-[#F4F7FB] px-2.5 py-1.5 text-xs font-semibold text-[#2E5696] hover:bg-[#E2EBF6]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>.ics</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSaveExam(ex.id)}
                    className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#1E293B]"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          {studentToken && profile?.role === 'student' && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#C9DAF0] pt-3 text-xs">
              <div className="flex items-center gap-2 text-[#26457A]">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                {emailRemindersEnabled ? (
                  <span>Opt-in exam email reminders are active for your account.</span>
                ) : (
                  <span>
                    Want email alerts for saved exam windows?{' '}
                    <Link to="/profile" className="font-semibold underline">
                      Opt in under Profile & Settings
                    </Link>
                  </span>
                )}
              </div>
              {emailRemindersEnabled && (
                <button
                  type="button"
                  disabled={sendingExamReminders}
                  onClick={handleSendExamReminders}
                  className="rounded-md border border-[#3B6FB6] bg-white px-3 py-1.5 text-xs font-semibold text-[#2E5696] hover:bg-[#E2EBF6] disabled:opacity-60"
                >
                  {sendingExamReminders ? 'Sending...' : 'Email Exam Reminders'}
                </button>
              )}
              {examReminderNote && (
                <p className="w-full text-[11px] font-medium text-[#2E5696]">{examReminderNote}</p>
              )}
            </div>
          )}
        </section>
      )}

      {loading && <p className="text-sm text-[#475569]">Loading exams...</p>}
      {error && <p className="text-sm text-[#92400E]">{error}</p>}

      {!loading && !error && (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((ex) => {
            const match = matchMap[ex.id];
            const isSaved = savedExamIds.includes(ex.id);
            return (
              <article key={ex.id} className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#475569]">
                    <span className="font-semibold text-[#2E5696]">{ex.conductingBody}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px]">Verified {ex.lastVerified}</span>
                      <button
                        type="button"
                        onClick={() => toggleSaveExam(ex.id)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium ${
                          isSaved
                            ? 'border-[#3B6FB6] bg-[#3B6FB6] text-white'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#2E5696] hover:border-[#3B6FB6]'
                        }`}
                      >
                        {isSaved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                        <span>{isSaved ? 'Tracked' : 'Save Exam'}</span>
                      </button>
                    </div>
                  </div>
                  <h2 className="mt-1.5 flex items-start gap-2 text-base font-bold text-[#1E293B]">
                    <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#3B6FB6]" />
                    <span>{ex.name}</span>
                  </h2>
                  {match && (
                    <div className="mt-2.5 rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] px-3 py-2 text-xs text-[#26457A]">
                      <span className="font-mono font-semibold text-[#2E5696]">{match.matchScore}% match</span>
                      <span aria-hidden="true"> · </span>
                      <span>Why this matches you: {match.matchReason}</span>
                    </div>
                  )}
                  <div className="mt-3 space-y-1.5 text-xs text-[#334155]">
                    <p>
                      <strong className="text-[#1E293B]">Eligibility:</strong> {ex.eligibility}
                    </p>
                    <p>
                      <strong className="text-[#1E293B]">Typical Window:</strong> {ex.applicationWindow}{' '}
                      <span className="ml-1 inline-block rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                        {t.verifyOnOfficialSite}
                      </span>
                    </p>
                    <p>
                      <strong className="text-[#1E293B]">Linked Careers:</strong>{' '}
                      {ex.relatedCareers.map((id) => careerTitleMap.get(id) || id).join(', ')}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2EBF6] pt-3">
                  <div className="flex items-center gap-3">
                    <a
                      href={ex.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B6FB6] hover:underline"
                    >
                      Confirm on Official Site
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => downloadExamsIcs([ex], `${ex.id}_reminder.ics`)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E5696] hover:underline"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Calendar (.ics)</span>
                    </button>
                  </div>
                  <span className="text-[11px] font-medium text-[#B45309]">Verify exact dates on official portal</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

