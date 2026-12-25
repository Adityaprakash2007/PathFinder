import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Building2,
  CheckSquare,
  Compass,
  ExternalLink,
  GraduationCap,
  Search,
  Square,
} from 'lucide-react';
import { pathfinderApi } from '../api/client';
import { COLLEGES_CATALOG } from '../data/colleges';
import { COURSES_CATALOG } from '../data/courses';
import { EXAMS_CATALOG } from '../data/exams';
import { UI_TRANSLATIONS } from '../i18n/translations';
import { CareerItem, LanguageCode, StudentProfile } from '../types/pathfinder';

interface Props {
  careers: CareerItem[];
  language?: LanguageCode;
  studentToken: string | null;
  profile: StudentProfile | null;
  onProfileUpdated: (profile: StudentProfile) => void;
  onBuildRoadmap: (career: CareerItem) => void;
  onRequestCounsellor: (careerTitle: string) => void;
  onCheckSkills: (careerId: string) => void;
  onCompareCourses?: (courseAId: string, courseBId: string) => void;
}

const CATEGORIES = [
  'All',
  'Emerging',
  'Creative & Design',
  'Healthcare & Impact',
  'Commerce & Policy',
  'Vocational & Skilled Trades',
  'Traditional',
] as const;

export const CareersExplorerView: React.FC<Props> = ({
  careers,
  language = 'en',
  studentToken,
  profile,
  onProfileUpdated,
  onBuildRoadmap,
  onRequestCounsellor,
  onCheckSkills,
  onCompareCourses,
}) => {
  const t = UI_TRANSLATIONS[language];
  const [category, setCategory] = useState<string>('All');
  const [budgetFilter, setBudgetFilter] = useState<'all' | 'low' | 'moderate'>('all');
  const [shortlistOnly, setShortlistOnly] = useState(false);
  const [localShortlist, setLocalShortlist] = useState<string[]>([]);
  const [localSavedCourses, setLocalSavedCourses] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(careers[0]?.id || '');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  const shortlistedIds = profile?.shortlistedCareerIds ?? localShortlist;
  const savedCourseIds = profile?.savedCourseIds ?? localSavedCourses;

  const toggleShortlist = async (careerId: string) => {
    const exists = shortlistedIds.includes(careerId);
    const optimistic = exists
      ? shortlistedIds.filter((id) => id !== careerId)
      : [careerId, ...shortlistedIds];
    setLocalShortlist(optimistic);
    if (profile) {
      onProfileUpdated({ ...profile, shortlistedCareerIds: optimistic });
    }
    if (studentToken) {
      try {
        const res = await pathfinderApi.toggleShortlistCareer(studentToken, careerId);
        if (res.profile) onProfileUpdated(res.profile);
      } catch {}
    }
  };

  const filtered = useMemo(() => {
    return careers.filter((c) => {
      if (shortlistOnly && !shortlistedIds.includes(c.id)) return false;
      if (category !== 'All' && c.category !== category) return false;
      if (budgetFilter !== 'all' && c.costRange.budgetFit !== budgetFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const hay = [
          c.title,
          c.summary,
          c.stream,
          c.category,
          ...c.entranceExams,
          ...c.coreSkills,
          ...c.interestTags,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [careers, category, budgetFilter, query, shortlistOnly, shortlistedIds]);

  const activeCareer =
    filtered.find((c) => c.id === selectedId) || filtered[0] || careers[0];

  const relatedExams = useMemo(() => {
    if (!activeCareer) return [];
    return EXAMS_CATALOG.filter(
      (ex) =>
        ex.relatedCareers.includes(activeCareer.id) ||
        activeCareer.entranceExams.some((name) =>
          ex.name.toLowerCase().includes(name.toLowerCase().split('(')[0].trim())
        )
    );
  }, [activeCareer]);

  const linkedCourses = useMemo(() => {
    if (!activeCareer) return [];
    const direct = COURSES_CATALOG.filter((c) => c.relatedCareerIds.includes(activeCareer.id));
    if (direct.length >= 2) return direct.slice(0, 4);
    const streamFallback = COURSES_CATALOG.filter(
      (c) =>
        !direct.some((d) => d.id === c.id) &&
        c.riasecCodes.some((r) => activeCareer.riasecCodes?.includes(r))
    );
    return [...direct, ...streamFallback].slice(0, 4);
  }, [activeCareer]);

  const linkedColleges = useMemo(() => {
    if (!activeCareer) return [];
    const courseCollegeIds = new Set(linkedCourses.flatMap((c) => c.collegeIds));
    return COLLEGES_CATALOG.filter(
      (col) =>
        courseCollegeIds.has(col.id) ||
        col.acceptedExams.some((ex) => activeCareer.entranceExams.includes(ex))
    ).slice(0, 4);
  }, [activeCareer, linkedCourses]);

  const toggleSaveCourse = async (courseId: string) => {
    const exists = savedCourseIds.includes(courseId);
    const optimistic = exists
      ? savedCourseIds.filter((id) => id !== courseId)
      : [courseId, ...savedCourseIds];
    setLocalSavedCourses(optimistic);
    if (profile) {
      onProfileUpdated({ ...profile, savedCourseIds: optimistic });
    }
    if (studentToken) {
      try {
        const res = await pathfinderApi.toggleSavedCourse(studentToken, courseId);
        if (res.profile) onProfileUpdated(res.profile);
      } catch {}
    }
  };

  const handleSelectCareer = (careerId: string) => {
    setSelectedId(careerId);
    pathfinderApi.trackCareerView(careerId).catch(() => {});
    if (studentToken) {
      pathfinderApi
        .trackRecentView(studentToken, 'career', careerId)
        .then((res) => {
          if (res.profile) onProfileUpdated(res.profile);
        })
        .catch(() => {});
    }
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const comparedCareers = careers.filter((c) => compareIds.includes(c.id));

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-xl font-semibold text-[#1E293B]">
              Career Explorer & Cost Comparison ({careers.length} Pathways)
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Explore traditional, emerging, creative, healthcare, policy, and vocational trades with day-in-the-life
              context, free learning links, approximate fees, scholarships, and affordable alternatives.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {shortlistedIds.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  setCompareIds(shortlistedIds.slice(0, 3));
                  setShowCompare(true);
                }}
                className="shrink-0 whitespace-nowrap rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] px-3.5 py-2 text-xs font-semibold text-[#2E5696] hover:bg-[#E2EBF6]"
              >
                Compare Shortlisted ({Math.min(shortlistedIds.length, 3)})
              </button>
            )}
            {compareIds.length >= 2 && (
              <button
                type="button"
                onClick={() => setShowCompare((v) => !v)}
                className="shrink-0 whitespace-nowrap rounded-lg bg-[#3B6FB6] px-4 py-2 text-xs font-medium text-white hover:bg-[#2E5696]"
              >
                {showCompare ? 'Hide Comparison' : `Compare Selected (${compareIds.length})`}
              </button>
            )}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search careers, exams, skills..."
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#E2EBF6] pt-5">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] p-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  category === cat
                    ? 'bg-[#3B6FB6] text-white shadow-sm'
                    : 'text-[#475569] hover:text-[#1E293B]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShortlistOnly((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                shortlistOnly
                  ? 'border-[#3B6FB6] bg-[#3B6FB6] text-white'
                  : 'border-[#E2E8F0] bg-[#F4F7FB] text-[#2E5696] hover:border-[#3B6FB6]'
              }`}
            >
              <BookmarkCheck className="h-3.5 w-3.5" />
              <span>Shortlisted ({shortlistedIds.length})</span>
            </button>

            <div className="flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] p-1">
              <button
                type="button"
                onClick={() => setBudgetFilter('all')}
                className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  budgetFilter === 'all' ? 'bg-[#3B6FB6] text-white shadow-sm' : 'text-[#475569] hover:text-[#1E293B]'
                }`}
              >
                All Budgets
              </button>
              <button
                type="button"
                onClick={() => setBudgetFilter('low')}
                className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  budgetFilter === 'low' ? 'bg-[#3B6FB6] text-white shadow-sm' : 'text-[#475569] hover:text-[#1E293B]'
                }`}
              >
                Low-Cost / Govt Friendly
              </button>
              <button
                type="button"
                onClick={() => setBudgetFilter('moderate')}
                className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  budgetFilter === 'moderate' ? 'bg-[#3B6FB6] text-white shadow-sm' : 'text-[#475569] hover:text-[#1E293B]'
                }`}
              >
                Moderate Cost
              </button>
            </div>
          </div>
        </div>
      </div>

      {showCompare && comparedCareers.length >= 2 && (
        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#1E293B]">Side-by-Side Career Comparison</h3>
            <button
              type="button"
              onClick={() => {
                setCompareIds([]);
                setShowCompare(false);
              }}
              className="text-xs font-medium text-[#475569] hover:text-[#1E293B]"
            >
              Clear selection
            </button>
          </div>
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-xs text-[#475569]">
                <th className="py-2.5 pr-4 font-medium">Dimension</th>
                {comparedCareers.map((c) => (
                  <th key={c.id} className="px-4 py-2.5 font-semibold text-[#1E293B]">
                    {c.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2EBF6]">
              <tr>
                <td className="py-3 pr-4 font-medium text-[#1E293B]">Stream / Eligibility</td>
                {comparedCareers.map((c) => (
                  <td key={c.id} className="px-4 py-3 text-[#475569]">
                    {c.eligibility}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium text-[#1E293B]">Duration</td>
                {comparedCareers.map((c) => (
                  <td key={c.id} className="px-4 py-3 text-[#475569] tabular-nums">
                    {c.duration}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium text-[#1E293B]">Key Entrance Exams</td>
                {comparedCareers.map((c) => (
                  <td key={c.id} className="px-4 py-3 text-[#475569]">
                    {c.entranceExams.join(', ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium text-[#1E293B]">Public Cost Estimate</td>
                {comparedCareers.map((c) => (
                  <td key={c.id} className="px-4 py-3 font-mono text-xs font-semibold text-[#2E5696] tabular-nums">
                    <div>{c.costRange.publicOption}</div>
                    <span className="mt-1 inline-block rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 font-sans text-[10px] font-semibold text-[#92400E]">
                      {t.verifyOnOfficialSite}
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium text-[#1E293B]">Private Cost Estimate</td>
                {comparedCareers.map((c) => (
                  <td key={c.id} className="px-4 py-3 font-mono text-xs text-[#475569] tabular-nums">
                    <div>{c.costRange.privateOption}</div>
                    <span className="mt-1 inline-block rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 font-sans text-[10px] font-semibold text-[#92400E]">
                      {t.verifyOnOfficialSite}
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium text-[#1E293B]">Alternative Route</td>
                {comparedCareers.map((c) => (
                  <td key={c.id} className="px-4 py-3 text-[#334155]">
                    {c.alternativePathways[0]?.title || 'Public Degree + Portfolio'}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-10 text-center">
          <Compass className="mx-auto mb-3 h-8 w-8 text-[#64748B]" />
          <p className="text-base font-medium text-[#1E293B]">No careers match these filters</p>
          <p className="mt-1 text-sm text-[#475569]">
            Try clearing your search term or switching back to All Categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setBudgetFilter('all');
              setQuery('');
            }}
            className="mt-4 rounded-lg bg-[#3B6FB6] px-4 py-2 text-xs font-medium text-white hover:bg-[#2E5696]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Career List */}
          <div className="max-h-[780px] space-y-3 overflow-y-auto pr-1 lg:col-span-5">
            {filtered.map((career) => {
              const isSelected = activeCareer?.id === career.id;
              const isCompared = compareIds.includes(career.id);
              return (
                <div
                  key={career.id}
                  onClick={() => handleSelectCareer(career.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && handleSelectCareer(career.id)}
                  className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                    isSelected
                      ? 'border-[#3B6FB6] bg-[#F4F7FB] ring-1 ring-[#3B6FB6]'
                      : 'border-[#E2E8F0] bg-white hover:border-[#3B6FB6]/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-[#475569]">
                        <span>{career.category}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="tabular-nums">{career.duration}</span>
                        {career.riasecCodes?.length > 0 && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono font-semibold text-[#2E5696]">
                              {career.riasecCodes.join('/')}
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1 text-base font-semibold text-[#1E293B]">{career.title}</h3>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleShortlist(career.id);
                        }}
                        title="Shortlist career"
                        className={`flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium ${
                          shortlistedIds.includes(career.id)
                            ? 'border-[#3B6FB6] bg-[#3B6FB6] text-white'
                            : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#3B6FB6] hover:text-[#3B6FB6]'
                        }`}
                      >
                        {shortlistedIds.includes(career.id) ? (
                          <BookmarkCheck className="h-3.5 w-3.5" />
                        ) : (
                          <Bookmark className="h-3.5 w-3.5" />
                        )}
                        <span>{shortlistedIds.includes(career.id) ? 'Saved' : 'Shortlist'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCompare(career.id);
                        }}
                        title="Compare career"
                        className="flex shrink-0 items-center gap-1 text-xs text-[#475569] hover:text-[#3B6FB6]"
                      >
                        {isCompared ? (
                          <CheckSquare className="h-4 w-4 text-[#3B6FB6]" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                        <span>Compare</span>
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-[#334155]">{career.summary}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-xs font-semibold text-[#2E5696] tabular-nums">
                    <span>Public: {career.costRange.publicOption.split('(')[0].trim()}</span>
                    <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 font-sans text-[10px] font-semibold text-[#92400E]">
                      {t.verifyOnOfficialSite}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Detailed View */}
          {activeCareer && (
            <div className="space-y-6 rounded-xl border border-[#E2E8F0] bg-white p-6 md:p-7 lg:col-span-7">
              <div className="border-b border-[#E2EBF6] pb-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
                  <div>
                    <span>{activeCareer.category}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{activeCareer.stream}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="tabular-nums">{activeCareer.duration}</span>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#2E5696]">
                    RIASEC: {activeCareer.riasecCodes?.join('·') || 'I'} · Verified {activeCareer.lastVerified || '2026-11'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="mt-1.5 text-2xl font-semibold text-[#1E293B] text-balance">
                    {activeCareer.title}
                  </h3>
                  <button
                    type="button"
                    onClick={() => toggleShortlist(activeCareer.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      shortlistedIds.includes(activeCareer.id)
                        ? 'border-[#3B6FB6] bg-[#3B6FB6] text-white'
                        : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#2E5696] hover:border-[#3B6FB6]'
                    }`}
                  >
                    {shortlistedIds.includes(activeCareer.id) ? (
                      <BookmarkCheck className="h-3.5 w-3.5" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" />
                    )}
                    <span>{shortlistedIds.includes(activeCareer.id) ? 'Shortlisted' : 'Add to Shortlist'}</span>
                  </button>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#334155]">{activeCareer.summary}</p>
                <p className="mt-2 text-sm font-semibold text-[#3B6FB6]">
                  Why students consider this: {activeCareer.whyStudentsLoveIt}
                </p>

                {activeCareer.dayInTheLife && (
                  <div className="mt-4 rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-3.5 text-xs leading-relaxed text-[#334155]">
                    <strong className="text-[#1E293B]">A Day in the Life:</strong> {activeCareer.dayInTheLife}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-6 text-sm md:grid-cols-2">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Eligibility & Degree
                  </h4>
                  <p className="mt-1.5 text-[#1E293B]">{activeCareer.eligibility}</p>
                  <p className="mt-1 text-xs text-[#475569]">{activeCareer.requiredDegree}</p>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Key Entrance Exams
                  </h4>
                  <p className="mt-1.5 text-[#1E293B]">{activeCareer.entranceExams.join(' · ')}</p>
                  <p className="mt-1 text-xs text-[#475569]">
                    Recommended subjects: {activeCareer.recommendedSubjects.join(', ')}
                  </p>
                  {relatedExams.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {relatedExams.map((ex) => (
                        <a
                          key={ex.id}
                          href={ex.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3B6FB6] hover:underline"
                        >
                          <span>{ex.name.split('(')[0].trim()}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                      Approximate Tuition Costs
                    </h4>
                    <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                      {t.verifyOnOfficialSite}
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-xs font-semibold text-[#2E5696] tabular-nums">
                    Public / Govt: {activeCareer.costRange.publicOption}
                  </p>
                  <p className="mt-1 font-mono text-xs text-[#475569] tabular-nums">
                    Private: {activeCareer.costRange.privateOption}
                  </p>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Scholarships & Aid
                  </h4>
                  <ul className="mt-1.5 space-y-1 text-xs text-[#334155]">
                    {activeCareer.scholarships.map((s) => (
                      <li key={s}>• {s}</li>
                    ))}
                  </ul>
                  <Link
                    to="/scholarships"
                    className="mt-1.5 inline-block text-xs font-semibold text-[#3B6FB6] hover:underline"
                  >
                    Open Scholarships Directory →
                  </Link>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Core Skills & Certifications
                  </h4>
                  <p className="mt-1.5 text-xs text-[#1E293B]">{activeCareer.coreSkills.join(' · ')}</p>
                  <p className="mt-1 text-xs text-[#475569]">
                    Certs: {activeCareer.certifications.join(', ')}
                  </p>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Industries & Entry Roles
                  </h4>
                  <p className="mt-1.5 text-xs text-[#1E293B]">{activeCareer.jobRoles.join(' · ')}</p>
                  <p className="mt-1 text-xs text-[#475569]">
                    Sectors: {activeCareer.industries.join(', ')}
                  </p>
                </div>
              </div>

              {linkedCourses.length > 0 && (
                <div className="border-t border-[#E2EBF6] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-[#1E293B]">
                        Recommended & Alternative Degree Courses
                      </h4>
                      <p className="text-xs text-[#475569]">
                        Degree and vocational pathways that prepare you for {activeCareer.title}.
                      </p>
                    </div>
                    {linkedCourses.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          const c1 = linkedCourses[0].id;
                          const c2 = linkedCourses[1].id;
                          if (onCompareCourses) onCompareCourses(c1, c2);
                        }}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#4F46E5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4338CA]"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                        <span>Compare Degree Courses</span>
                      </button>
                    )}
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {linkedCourses.map((course) => {
                      const isCourseSaved = savedCourseIds.includes(course.id);
                      return (
                        <div
                          key={course.id}
                          className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4F46E5]">
                                  {course.level} · {course.duration.split('(')[0].trim()}
                                </p>
                                <h5 className="mt-0.5 text-sm font-semibold text-[#1E293B]">
                                  {course.name}
                                </h5>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleSaveCourse(course.id)}
                                title="Bookmark course"
                                className={`rounded-md border p-1 ${
                                  isCourseSaved
                                    ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                                    : 'border-[#CBD5E1] bg-white text-[#475569] hover:border-[#4F46E5]'
                                }`}
                              >
                                {isCourseSaved ? (
                                  <BookmarkCheck className="h-3.5 w-3.5" />
                                ) : (
                                  <Bookmark className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                            <p className="mt-1.5 text-xs text-[#334155] line-clamp-2">{course.summary}</p>
                            <p className="mt-1.5 font-mono text-[11px] text-[#2E5696] tabular-nums">
                              Govt est.: {course.approxFees.govtEstimate}
                            </p>
                          </div>
                          <div className="mt-2.5 flex items-center justify-between border-t border-[#E2E8F0] pt-2 text-xs">
                            <span className="text-[#475569]">
                              Exams: {course.entranceExams.slice(0, 2).join(', ')}
                            </span>
                            <Link
                              to={`/compare-courses?courseA=${encodeURIComponent(course.id)}&courseB=${encodeURIComponent(
                                linkedCourses.find((x) => x.id !== course.id)?.id || (course.id === 'bca' ? 'bsc-cs' : 'bca')
                              )}`}
                              className="font-semibold text-[#4F46E5] hover:underline"
                            >
                              Compare →
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {linkedColleges.length > 0 && (
                    <div className="mt-4 rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#1E293B]">
                          <Building2 className="h-3.5 w-3.5 text-[#3B6FB6]" />
                          <span>Relevant Colleges Accepting Key Exams</span>
                        </span>
                        <Link to="/colleges" className="text-xs font-semibold text-[#3B6FB6] hover:underline">
                          Compare Colleges →
                        </Link>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {linkedColleges.map((col) => (
                          <div key={col.id} className="rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-xs">
                            <p className="font-semibold text-[#1E293B]">{col.name}</p>
                            <p className="text-[11px] text-[#475569]">
                              {col.type === 'govt' ? 'Govt' : 'Private'} · {col.state} · {col.feeRange}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeCareer.freeLearningSources && activeCareer.freeLearningSources.length > 0 && (
                <div className="border-t border-[#E2EBF6] pt-4">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    <GraduationCap className="h-3.5 w-3.5 text-[#2E5696]" />
                    <span>Free Open Learning Sources</span>
                  </h4>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {activeCareer.freeLearningSources.map((src) => (
                      <a
                        key={src.title}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#3B6FB6] hover:border-[#3B6FB6] hover:bg-white"
                      >
                        <span>
                          {src.title} ({src.provider})
                        </span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {activeCareer.alternativePathways.length > 0 && (
                <div className="border-t border-[#E2EBF6] pt-5">
                  <h4 className="text-sm font-semibold text-[#1E293B]">
                    Alternative / Budget-Friendly Pathway
                  </h4>
                  {activeCareer.alternativePathways.map((alt) => (
                    <div key={alt.title} className="mt-2 rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#26457A]">{alt.title}</span>
                        <span className="font-mono text-xs font-semibold text-[#2E5696] tabular-nums">
                          {alt.duration} · {alt.estimatedCost}
                          <span className="ml-2 inline-block rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 font-sans text-[10px] font-semibold text-[#92400E]">
                            {t.verifyOnOfficialSite}
                          </span>
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#475569]">{alt.whenToChoose}</p>
                      <ul className="mt-2 space-y-1 text-xs text-[#2E5696]">
                        {alt.steps.map((step, i) => (
                          <li key={i}>
                            {i + 1}. {step}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              {activeCareer.sourceUrls && activeCareer.sourceUrls.length > 0 && (
                <div className="border-t border-[#E2EBF6] pt-4 text-xs text-[#475569]">
                  <span className="font-semibold text-[#1E293B]">Official Reference Sources: </span>
                  {activeCareer.sourceUrls.map((url, idx) => (
                    <React.Fragment key={url}>
                      {idx > 0 && <span aria-hidden="true"> · </span>}
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-[11px] text-[#3B6FB6] hover:underline"
                      >
                        {url.replace(/^https?:\/\//, '')}
                      </a>
                    </React.Fragment>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2EBF6] pt-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onRequestCounsellor(activeCareer.title)}
                    className="shrink-0 whitespace-nowrap rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-3.5 py-2 text-xs font-medium text-[#1E293B] hover:bg-[#E2EBF6]"
                  >
                    Discuss with Human Counsellor
                  </button>
                  <button
                    type="button"
                    onClick={() => onCheckSkills(activeCareer.id)}
                    className="shrink-0 whitespace-nowrap rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#3B6FB6] hover:border-[#3B6FB6]"
                  >
                    Analyze Skill Gap
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onBuildRoadmap(activeCareer)}
                  className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#3B6FB6] px-4 py-2 text-xs font-medium text-white hover:bg-[#2E5696]"
                >
                  <span>Build Step-by-Step Roadmap</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
