import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  BookmarkCheck,
  Building2,
  CheckSquare,
  ExternalLink,
  FileDown,
  Search,
  Sparkles,
  Square,
} from 'lucide-react';
import { pathfinderApi } from '../api/client';
import { UI_TRANSLATIONS } from '../i18n/translations';
import { CollegeComparisonResult, CollegeItem, LanguageCode, StudentProfile } from '../types/pathfinder';
import { downloadCollegeComparisonPdf } from '../utils/pdfReport';

interface Props {
  language: LanguageCode;
  studentToken?: string | null;
  profile?: StudentProfile | null;
  onProfileUpdated?: (profile: StudentProfile) => void;
  onOpenOnboarding?: () => void;
}

export const CollegesView: React.FC<Props> = ({
  language,
  studentToken,
  profile,
  onProfileUpdated,
  onOpenOnboarding,
}) => {
  const t = UI_TRANSLATIONS[language];
  const [colleges, setColleges] = useState<CollegeItem[]>([]);
  const [matchMap, setMatchMap] = useState<Record<string, { matchScore: number; matchReason: string }>>({});
  const [smartSort, setSmartSort] = useState(Boolean(studentToken));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [examFilter, setExamFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [feeFilter, setFeeFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [savedOnly, setSavedOnly] = useState(false);
  const [query, setQuery] = useState('');

  const [localSavedColleges, setLocalSavedColleges] = useState<string[]>([]);
  const savedCollegeIds = profile?.savedCollegeIds ?? localSavedColleges;

  // Side-by-Side College Comparison state
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [comparison, setComparison] = useState<CollegeComparisonResult | null>(null);
  const [comparing, setComparing] = useState(false);
  const [compareError, setCompareError] = useState('');
  const [savingComparison, setSavingComparison] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    let active = true;
    pathfinderApi
      .listColleges()
      .then((res) => {
        if (active) setColleges(res.colleges);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load colleges.');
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
        for (const m of res.colleges) {
          map[m.item.id] = { matchScore: m.matchScore, matchReason: m.matchReason };
        }
        setMatchMap(map);
        setSmartSort(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [studentToken, profile?.state, profile?.budgetTier, profile?.stream, profile?.shortlistedCareerIds]);

  const uniqueStates = useMemo(
    () => Array.from(new Set(colleges.map((c) => c.state))).sort(),
    [colleges]
  );

  const uniqueExams = useMemo(
    () => Array.from(new Set(colleges.flatMap((c) => c.acceptedExams))).sort(),
    [colleges]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = colleges.filter((c) => {
      if (savedOnly && !savedCollegeIds.includes(c.id)) return false;
      if (typeFilter !== 'all' && c.type !== typeFilter) return false;
      if (feeFilter !== 'all' && c.feeLevel !== feeFilter) return false;
      if (stateFilter !== 'all' && c.state !== stateFilter) return false;
      if (examFilter !== 'all' && !c.acceptedExams.includes(examFilter)) return false;
      if (q) {
        const text = [c.name, c.state, ...c.courses, ...c.acceptedExams].join(' ').toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
    if (smartSort && Object.keys(matchMap).length > 0) {
      return [...list].sort(
        (a, b) => (matchMap[b.id]?.matchScore || 0) - (matchMap[a.id]?.matchScore || 0)
      );
    }
    return list;
  }, [
    colleges,
    savedOnly,
    savedCollegeIds,
    typeFilter,
    feeFilter,
    stateFilter,
    examFilter,
    query,
    smartSort,
    matchMap,
  ]);

  const handleToggleSaveCollege = async (collegeId: string) => {
    const exists = savedCollegeIds.includes(collegeId);
    const optimistic = exists
      ? savedCollegeIds.filter((id) => id !== collegeId)
      : [collegeId, ...savedCollegeIds];
    setLocalSavedColleges(optimistic);
    if (profile && onProfileUpdated) {
      onProfileUpdated({ ...profile, savedCollegeIds: optimistic });
    }
    if (studentToken) {
      try {
        const res = await pathfinderApi.toggleSavedCollege(studentToken, collegeId);
        if (res.profile && onProfileUpdated) {
          onProfileUpdated(res.profile);
        }
      } catch {}
    }
  };

  const toggleCompareCollege = (collegeId: string) => {
    setSavedNotice('');
    setCompareError('');
    setCompareIds((prev) => {
      if (prev.includes(collegeId)) return prev.filter((id) => id !== collegeId);
      if (prev.length >= 2) return [prev[1], collegeId];
      return [...prev, collegeId];
    });
  };

  const runComparison = async (idA: string, idB: string) => {
    if (!idA || !idB || idA === idB) {
      setCompareError('Select two different colleges to compare side by side.');
      return;
    }
    setComparing(true);
    setCompareError('');
    setSavedNotice('');
    try {
      const res = await pathfinderApi.compareColleges(
        idA,
        idB,
        studentToken,
        profile || undefined
      );
      setComparison(res.comparison);
      if (studentToken) {
        pathfinderApi.trackRecentView(studentToken, 'college', idA).catch(() => {});
      }
    } catch (err) {
      setCompareError(err instanceof Error ? err.message : 'Unable to compare selected colleges.');
    } finally {
      setComparing(false);
    }
  };

  const handleSaveCollegeComparison = async () => {
    if (!comparison) return;
    if (!studentToken) {
      if (onOpenOnboarding) onOpenOnboarding();
      return;
    }
    setSavingComparison(true);
    setSavedNotice('');
    try {
      await pathfinderApi.saveComparison(studentToken, {
        type: 'college',
        itemAId: comparison.collegeA.id,
        itemBId: comparison.collegeB.id,
      });
      setSavedNotice('College comparison saved to your Student Dashboard.');
    } catch (err) {
      setCompareError(err instanceof Error ? err.message : 'Unable to save college comparison.');
    } finally {
      setSavingComparison(false);
    }
  };

  const selectedCollegeObjects = useMemo(
    () => compareIds.map((id) => colleges.find((c) => c.id === id)).filter(Boolean) as CollegeItem[],
    [compareIds, colleges]
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6]">
              Public & Private Institution Directory
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[#1E293B]">{t.collegesTitle}</h1>
            <p className="mt-1.5 text-sm text-[#475569]">
              Filter Indian colleges, universities, polytechnics, and skill institutes, bookmark favorites, or select any
              two institutions to compare fees, exams, scholarships, and career fit side by side.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSavedOnly((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                savedOnly
                  ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#2E5696] hover:border-[#4F46E5]'
              }`}
            >
              <BookmarkCheck className="h-3.5 w-3.5" />
              <span>Saved ({savedCollegeIds.length})</span>
            </button>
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
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search college, course (e.g. B.Des, B.Sc., ITI)..."
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
            />
          </div>

          <select
            aria-label="Filter by entrance exam"
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
            className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:outline-none"
          >
            <option value="all">All Exams</option>
            {uniqueExams.map((ex) => (
              <option key={ex} value={ex}>
                {ex}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by state"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:outline-none"
          >
            <option value="all">All States</option>
            {uniqueStates.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              aria-label="Filter by fee level"
              value={feeFilter}
              onChange={(e) => setFeeFilter(e.target.value)}
              className="w-1/2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-2 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:outline-none"
            >
              <option value="all">Any Fee</option>
              <option value="low">Low Fee</option>
              <option value="medium">Medium Fee</option>
              <option value="high">High Fee</option>
            </select>
            <select
              aria-label="Filter by institute type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-1/2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-2 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:outline-none"
            >
              <option value="all">Govt & Pvt</option>
              <option value="govt">Govt</option>
              <option value="private">Private</option>
            </select>
          </div>
        </div>

        {/* College Comparison Selector Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#26457A]">
            <ArrowLeftRight className="h-4 w-4 text-[#4F46E5]" />
            <span className="font-semibold">Side-by-Side College Comparison:</span>
            {selectedCollegeObjects.length === 0 && (
              <span className="text-[#475569]">Select any 2 colleges below using their Compare checkbox.</span>
            )}
            {selectedCollegeObjects.length === 1 && (
              <span>
                Selected <strong>{selectedCollegeObjects[0].name}</strong> — pick 1 more college to compare.
              </span>
            )}
            {selectedCollegeObjects.length === 2 && (
              <span>
                <strong>{selectedCollegeObjects[0].name}</strong> vs{' '}
                <strong>{selectedCollegeObjects[1].name}</strong>
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {compareIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCompareIds([]);
                  setComparison(null);
                  setCompareError('');
                  setSavedNotice('');
                }}
                className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#1E293B]"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              disabled={compareIds.length !== 2 || comparing}
              onClick={() => runComparison(compareIds[0], compareIds[1])}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4F46E5] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>{comparing ? 'Comparing...' : 'Compare 2 Colleges'}</span>
            </button>
          </div>
        </div>
        {compareError && (
          <p className="mt-2 text-xs font-medium text-[#92400E]">{compareError}</p>
        )}
      </div>

      {/* Side-by-Side College Comparison Result */}
      {comparison && (
        <section className="space-y-5 rounded-xl border border-[#C7D2FE] bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#4F46E5]">
                Personalized College Comparison
              </p>
              <h2 className="mt-1 text-xl font-bold text-[#1E293B]">
                {comparison.collegeA.name} vs {comparison.collegeB.name}
              </h2>
              <p className="mt-1 text-sm text-[#334155]">
                {comparison.personalizedRecommendation.headline}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingComparison}
                onClick={handleSaveCollegeComparison}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] px-3 py-1.5 text-xs font-semibold text-[#4338CA] hover:bg-[#E0E7FF] disabled:opacity-60"
              >
                <BookmarkCheck className="h-3.5 w-3.5" />
                <span>{savingComparison ? 'Saving...' : 'Save Comparison'}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadCollegeComparisonPdf(comparison, profile || null, language)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#26457A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2E5696]"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>Download PDF</span>
              </button>
            </div>
          </div>

          {savedNotice && (
            <div className="rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] px-3.5 py-2 text-xs font-medium text-[#4338CA]">
              {savedNotice}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#1E293B]">{comparison.collegeA.name}</h3>
                <span className="font-mono text-sm font-bold text-[#2E5696] tabular-nums">
                  {comparison.personalizedRecommendation.collegeAFitScore}% profile fit
                </span>
              </div>
              <ul className="mt-2 space-y-1 text-xs text-[#334155]">
                {comparison.personalizedRecommendation.collegeAFitReasons.map((r) => (
                  <li key={r}>• {r}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#1E293B]">{comparison.collegeB.name}</h3>
                <span className="font-mono text-sm font-bold text-[#4F46E5] tabular-nums">
                  {comparison.personalizedRecommendation.collegeBFitScore}% profile fit
                </span>
              </div>
              <ul className="mt-2 space-y-1 text-xs text-[#334155]">
                {comparison.personalizedRecommendation.collegeBFitReasons.map((r) => (
                  <li key={r}>• {r}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-4 text-xs leading-relaxed text-[#26457A]">
            <strong>Balanced Recommendation: </strong>
            {comparison.personalizedRecommendation.balancedGuidance}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                  <th className="w-48 px-3 py-2.5 font-semibold">Parameter</th>
                  <th className="px-3 py-2.5 font-bold text-[#1E293B]">{comparison.collegeA.name}</th>
                  <th className="px-3 py-2.5 font-bold text-[#1E293B]">{comparison.collegeB.name}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EBF6]">
                {comparison.dimensions.map((dim) => (
                  <tr key={dim.key}>
                    <td className="px-3 py-2.5 font-semibold text-[#1E293B]">
                      {dim.label}
                      {dim.isApproximate && (
                        <span className="ml-1.5 inline-block rounded border border-[#FDE68A] bg-[#FFFBEB] px-1 py-0.5 text-[10px] font-medium text-[#92400E]">
                          Verify
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-[#334155]">
                      {dim.key === 'website' ? (
                        <a
                          href={comparison.collegeA.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#3B6FB6] hover:underline"
                        >
                          <span>{dim.collegeAValue}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ) : (
                        dim.collegeAValue
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-[#334155]">
                      {dim.key === 'website' ? (
                        <a
                          href={comparison.collegeB.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#3B6FB6] hover:underline"
                        >
                          <span>{dim.collegeBValue}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ) : (
                        dim.collegeBValue
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-[11px] text-[#475569]">
            {comparison.personalizedRecommendation.verificationNote}
          </p>
        </section>
      )}

      {loading && <p className="text-sm text-[#475569]">Loading colleges...</p>}
      {error && <p className="text-sm text-[#92400E]">{error}</p>}

      {!loading && !error && (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((col) => {
            const match = matchMap[col.id];
            const isSaved = savedCollegeIds.includes(col.id);
            const isCompared = compareIds.includes(col.id);
            return (
              <article
                key={col.id}
                className={`flex flex-col justify-between rounded-xl border bg-white p-5 transition-colors ${
                  isCompared ? 'border-[#4F46E5] ring-1 ring-[#4F46E5]' : 'border-[#E2E8F0]'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
                    <span className="font-semibold uppercase tracking-wider text-[#2E5696]">
                      {col.type === 'govt' ? 'Government / Public' : 'Private / Deemed'} · {col.state}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums">
                      Fee: {col.feeLevel.toUpperCase()} · Verified {col.lastVerified}
                    </span>
                  </div>

                  <div className="mt-2 flex items-start justify-between gap-3">
                    <h2 className="flex items-start gap-2 text-base font-bold text-[#1E293B]">
                      <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#3B6FB6]" />
                      <span>{col.name}</span>
                    </h2>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleSaveCollege(col.id)}
                        title="Save college to wishlist"
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium ${
                          isSaved
                            ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#4F46E5] hover:text-[#4F46E5]'
                        }`}
                      >
                        {isSaved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                        <span>{isSaved ? 'Saved' : 'Save'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleCompareCollege(col.id)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium ${
                          isCompared
                            ? 'border-[#3B6FB6] bg-[#3B6FB6] text-white'
                            : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#3B6FB6] hover:text-[#3B6FB6]'
                        }`}
                      >
                        {isCompared ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
                        <span>Compare</span>
                      </button>
                    </div>
                  </div>

                  {match && (
                    <div className="mt-2.5 rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] px-3 py-2 text-xs text-[#26457A]">
                      <span className="font-mono font-semibold text-[#2E5696]">{match.matchScore}% match</span>
                      <span aria-hidden="true"> · </span>
                      <span>Why this matches you: {match.matchReason}</span>
                    </div>
                  )}

                  <div className="mt-3 space-y-1.5 text-xs text-[#334155]">
                    <p>
                      <strong className="text-[#1E293B]">Key Courses:</strong> {col.courses.join(', ')}
                    </p>
                    <p>
                      <strong className="text-[#1E293B]">Accepted Exams:</strong> {col.acceptedExams.join(', ')}
                    </p>
                    <p className="tabular-nums">
                      <strong className="text-[#1E293B]">Approx. Fee Range:</strong> {col.feeRange}{' '}
                      <span className="ml-1 inline-block rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                        {t.verifyOnOfficialSite}
                      </span>
                    </p>
                    <p>
                      <strong className="text-[#1E293B]">NIRF / Standing:</strong> {col.nirfRank}{' '}
                      <span className="ml-1 inline-block rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                        {t.verifyOnOfficialSite}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#E2EBF6] pt-3">
                  <a
                    href={col.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B6FB6] hover:underline"
                  >
                    Official Website
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <span className="text-[11px] text-[#475569]">Verify current cutoff & fee on portal</span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#475569]">
          No colleges matched those filters. Try clearing the saved filter, exam filter, or state filter.
        </div>
      )}
    </div>
  );
};
