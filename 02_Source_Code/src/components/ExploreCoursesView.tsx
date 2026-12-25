import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  BookmarkCheck,
  Building2,
  Clock,
  Filter,
  GitCompare,
  GraduationCap,
  Search,
  Star,
} from 'lucide-react';
import { COLLEGES_CATALOG } from '../data/colleges';
import { COURSES_CATALOG } from '../data/courses';
import { CourseItem, StudentProfile } from '../types/pathfinder';
import { formatDifficultyLabel } from './CourseDetailsModal';

interface Props {
  profile: StudentProfile | null;
  onOpenCourseDetails: (course: CourseItem) => void;
  onToggleSaveCourse: (courseId: string) => void;
}

const DOMAIN_FILTERS = [
  { id: 'all', label: 'All Categories' },
  { id: 'Computer', label: 'Computer Science & IT' },
  { id: 'Engineering', label: 'Engineering & Tech' },
  { id: 'Medical', label: 'Medical & Health' },
  { id: 'Business', label: 'Business & Commerce' },
  { id: 'Design', label: 'Design & Creative' },
  { id: 'Science', label: 'Science & Research' },
  { id: 'Law', label: 'Law & Public Policy' },
  { id: 'Vocational', label: 'Vocational & Skills' },
];

const PAGE_SIZE = 6;

function matchesDomain(c: CourseItem, domain: string): boolean {
  if (domain === 'all') return true;
  const hay = `${c.name} ${c.level} ${c.summary} ${c.streamTags.join(' ')} ${c.interestTags.join(' ')}`.toLowerCase();
  if (domain === 'Computer') return /computer|bca|data science|ai|software|cyber/.test(hay);
  if (domain === 'Engineering') return /b\.tech|engineering|polytechnic|diploma/.test(hay);
  if (domain === 'Medical') return /mbbs|medical|nursing|pharma|biotech|health/.test(hay);
  if (domain === 'Business') return /commerce|bba|b\.com|ca|finance|management|economics/.test(hay);
  if (domain === 'Design') return /design|b\.des|ui|ux|architecture|journalism|media/.test(hay);
  if (domain === 'Science') return /b\.sc|biotech|science|forensic|psychology/.test(hay);
  if (domain === 'Law') return /llb|law|policy|ba |arts|civil/.test(hay);
  if (domain === 'Vocational') return c.level === 'Vocational / Skill Certificate' || c.level === 'Diploma / Polytechnic';
  return true;
}

function getDurationYears(duration: string): number {
  const m = duration.match(/(\d+(?:\.\d+)?)\s*(?:–|-|to)?\s*(\d+(?:\.\d+)?)?\s*(year|yr|month)/i);
  if (!m) return 3;
  const num = parseFloat(m[1]);
  if (m[3].toLowerCase().startsWith('month')) return num / 12;
  return num;
}

function scoreProfileFit(c: CourseItem, profile: StudentProfile | null): number {
  if (!profile) return c.practicalFocusScore + c.affordabilityScore;
  let score = 0;
  if (profile.budgetTier === c.approxFees.budgetFit) score += 20;
  if (profile.budgetTier === 'low' && c.affordabilityScore >= 8) score += 15;
  const stream = (profile.stream || '').toLowerCase();
  if (stream && c.streamTags.join(' ').toLowerCase().includes(stream.split(' ')[0])) score += 20;
  const interests = new Set((profile.interests || []).map((i) => i.toLowerCase()));
  for (const tag of c.interestTags) {
    if (interests.has(tag.toLowerCase())) score += 8;
  }
  if (profile.riasecResult?.topThree) {
    for (const code of profile.riasecResult.topThree) {
      if (c.riasecCodes.includes(code)) score += 10;
    }
  }
  return score;
}

export const ExploreCoursesView: React.FC<Props> = ({
  profile,
  onOpenCourseDetails,
  onToggleSaveCourse,
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [domain, setDomain] = useState('all');
  const [budget, setBudget] = useState<'all' | 'low' | 'moderate' | 'flexible'>('all');
  const [durationFilter, setDurationFilter] = useState<'all' | 'short' | '3yr' | '4yr'>('all');
  const [difficulty, setDifficulty] = useState<'all' | 'high' | 'moderate' | 'challenging'>('all');
  const [deliveryMode, setDeliveryMode] = useState<'all' | 'online' | 'campus'>('all');
  const [institutionType, setInstitutionType] = useState<'all' | 'govt' | 'private'>('all');
  const [sortBy, setSortBy] = useState<'relevance' | 'affordable' | 'duration' | 'practical' | 'rating'>('relevance');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const paramQ = searchParams.get('q') || '';
    if (paramQ !== query) {
      setQuery(paramQ);
      setPage(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const collegeTypeMap = useMemo(() => new Map(COLLEGES_CATALOG.map((col) => [col.id, col.type])), []);

  const savedIds = profile?.savedCourseIds || [];

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = COURSES_CATALOG.filter((c) => {
      if (!matchesDomain(c, domain)) return false;
      if (budget !== 'all' && c.approxFees.budgetFit !== budget) return false;
      if (difficulty !== 'all' && c.beginnerSuitability !== difficulty) return false;

      const yrs = getDurationYears(c.duration);
      if (durationFilter === 'short' && yrs > 2) return false;
      if (durationFilter === '3yr' && (yrs < 2.5 || yrs > 3.5)) return false;
      if (durationFilter === '4yr' && yrs < 3.8) return false;

      const isOnline =
        c.level === 'Online / Hybrid Degree' || /online|open|ignou|swayam/i.test(`${c.name} ${c.institutions.join(' ')}`);
      if (deliveryMode === 'online' && !isOnline) return false;
      if (deliveryMode === 'campus' && c.level === 'Online / Hybrid Degree') return false;

      if (institutionType === 'govt') {
        const hasGovt =
          c.categoryTags.includes('govt-college') ||
          c.collegeIds.some((cid) => collegeTypeMap.get(cid) === 'govt') ||
          /govt|central|state|nit|iit|du|ignou/i.test(c.institutions.join(' '));
        if (!hasGovt) return false;
      } else if (institutionType === 'private') {
        const hasPrivate =
          c.collegeIds.some((cid) => collegeTypeMap.get(cid) === 'private') ||
          /private|autonomous|christ|symbiosis|manipal|srishti|ashoka/i.test(
            `${c.institutions.join(' ')} ${c.govtVsPrivateSummary}`
          );
        if (!hasPrivate) return false;
      }

      if (q) {
        const hay = [
          c.name,
          c.degreeOrQualification,
          c.level,
          c.summary,
          ...c.institutions,
          ...c.skillsDeveloped,
          ...c.syllabusSubjects,
          ...c.interestTags,
          ...c.careerOpportunities,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'affordable') return b.affordabilityScore - a.affordabilityScore;
      if (sortBy === 'duration') return getDurationYears(a.duration) - getDurationYears(b.duration);
      if (sortBy === 'practical') return b.practicalFocusScore - a.practicalFocusScore;
      if (sortBy === 'rating') {
        return (b.curatedRatingSummary?.averageRating || 4) - (a.curatedRatingSummary?.averageRating || 4);
      }
      return scoreProfileFit(b, profile) - scoreProfileFit(a, profile);
    });
  }, [
    query,
    domain,
    budget,
    durationFilter,
    difficulty,
    deliveryMode,
    institutionType,
    sortBy,
    profile,
    collegeTypeMap,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleCourses = filteredAndSorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleResetFilters = () => {
    setQuery('');
    setDomain('all');
    setBudget('all');
    setDurationFilter('all');
    setDifficulty('all');
    setDeliveryMode('all');
    setInstitutionType('all');
    setSortBy('relevance');
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header & Search */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6] dark:text-[#93C5FD]">
              Course Discovery Directory · {COURSES_CATALOG.length} Curated Pathways
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[#1E293B] dark:text-white">Explore Courses</h1>
            <p className="mt-1 text-sm text-[#475569] dark:text-slate-300">
              Filter verified Indian degrees, online hybrid programs, diplomas, and vocational tracks by cost, duration,
              difficulty, and institution type.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/compare-courses')}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#2E5696] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26457A]"
            >
              <GitCompare className="h-3.5 w-3.5" />
              <span>Compare Courses Side by Side</span>
            </button>
          </div>
        </div>

        {/* Search + Primary Filters */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search by course name, skill, degree, or institution..."
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={domain}
            onChange={(e) => {
              setDomain(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#1E293B] focus:border-[#3B6FB6] focus:outline-none dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
          >
            {DOMAIN_FILTERS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort courses"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#1E293B] focus:border-[#3B6FB6] focus:outline-none dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
          >
            <option value="relevance">Sort: Best Match for Profile</option>
            <option value="affordable">Sort: Most Affordable First</option>
            <option value="duration">Sort: Shortest Duration</option>
            <option value="practical">Sort: Highest Practical Focus</option>
            <option value="rating">Sort: Highest Curated Score</option>
          </select>
        </div>

        {/* Secondary Filter Controls */}
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 md:grid-cols-5">
          <select
            aria-label="Filter by fee budget"
            value={budget}
            onChange={(e) => {
              setBudget(e.target.value as typeof budget);
              setPage(1);
            }}
            className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#334155] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-200"
          >
            <option value="all">Fee Level: Any</option>
            <option value="low">Low Cost / Govt Aided</option>
            <option value="moderate">Moderate Fees</option>
            <option value="flexible">Flexible / Private</option>
          </select>

          <select
            aria-label="Filter by duration"
            value={durationFilter}
            onChange={(e) => {
              setDurationFilter(e.target.value as typeof durationFilter);
              setPage(1);
            }}
            className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#334155] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-200"
          >
            <option value="all">Duration: Any</option>
            <option value="short">Short (Up to 2 Years)</option>
            <option value="3yr">3 Years (Degree)</option>
            <option value="4yr">4+ Years (B.Tech / MBBS / Dual)</option>
          </select>

          <select
            aria-label="Filter by difficulty"
            value={difficulty}
            onChange={(e) => {
              setDifficulty(e.target.value as typeof difficulty);
              setPage(1);
            }}
            className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#334155] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-200"
          >
            <option value="all">Difficulty: Any</option>
            <option value="high">Beginner Friendly</option>
            <option value="moderate">Moderate</option>
            <option value="challenging">Competitive Entrance</option>
          </select>

          <select
            aria-label="Filter by delivery mode"
            value={deliveryMode}
            onChange={(e) => {
              setDeliveryMode(e.target.value as typeof deliveryMode);
              setPage(1);
            }}
            className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#334155] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-200"
          >
            <option value="all">Mode: Online & Campus</option>
            <option value="online">Online / Open / Hybrid</option>
            <option value="campus">Full-Time On-Campus</option>
          </select>

          <select
            aria-label="Filter by institution type"
            value={institutionType}
            onChange={(e) => {
              setInstitutionType(e.target.value as typeof institutionType);
              setPage(1);
            }}
            className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#334155] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-200"
          >
            <option value="all">Institutions: Govt & Private</option>
            <option value="govt">Govt / Public Options</option>
            <option value="private">Private / Autonomous</option>
          </select>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3 text-xs text-[#475569] dark:border-[#1E293B] dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
            <Filter className="h-3.5 w-3.5 text-[#3B6FB6]" />
            Showing {visibleCourses.length} of {filteredAndSorted.length} matching courses
          </span>
          {(query ||
            domain !== 'all' ||
            budget !== 'all' ||
            durationFilter !== 'all' ||
            difficulty !== 'all' ||
            deliveryMode !== 'all' ||
            institutionType !== 'all') && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
            >
              Reset all filters
            </button>
          )}
        </div>
      </section>

      {/* Results Grid */}
      {visibleCourses.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-10 text-center dark:border-[#1E293B] dark:bg-[#111A2E]">
          <p className="text-base font-semibold text-[#1E293B] dark:text-white">No courses matched those filters.</p>
          <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
            Try clearing a difficulty or mode filter to view more degrees and certifications.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="mt-4 rounded-lg bg-[#3B6FB6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2E5696]"
          >
            Show All {COURSES_CATALOG.length} Courses
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visibleCourses.map((course) => {
            const isSaved = savedIds.includes(course.id);
            return (
              <article
                key={course.id}
                className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 transition hover:border-[#3B6FB6] dark:border-[#1E293B] dark:bg-[#111A2E]"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3B6FB6] dark:text-[#93C5FD]">
                        {course.level} · {formatDifficultyLabel(course.beginnerSuitability)}
                      </p>
                      <h2 className="mt-1 text-base font-bold text-[#1E293B] dark:text-white">{course.name}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleSaveCourse(course.id)}
                      aria-label={isSaved ? `Remove ${course.name} from wishlist` : `Add ${course.name} to wishlist`}
                      className={`shrink-0 rounded-lg border p-2 transition ${
                        isSaved
                          ? 'border-[#2E5696] bg-[#EEF2FF] text-[#2E5696] dark:border-[#3B6FB6] dark:bg-[#1E293B] dark:text-[#93C5FD]'
                          : 'border-[#E2E8F0] text-[#64748B] hover:border-[#3B6FB6] hover:text-[#2E5696] dark:border-[#334155] dark:text-slate-400'
                      }`}
                    >
                      {isSaved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed text-[#475569] dark:text-slate-300">{course.summary}</p>

                  <div className="space-y-1.5 border-t border-[#F1F5F9] pt-3 text-xs dark:border-[#1E293B]">
                    <p className="flex items-start gap-1.5 text-[#334155] dark:text-slate-300">
                      <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3B6FB6]" />
                      <span>
                        <strong className="text-[#1E293B] dark:text-white">Institutions:</strong>{' '}
                        {course.institutions.slice(0, 2).join(', ')}
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5 text-[#334155] dark:text-slate-300">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-[#3B6FB6]" />
                      <span>
                        <strong className="text-[#1E293B] dark:text-white">Duration:</strong> {course.duration}
                      </span>
                    </p>
                    <p className="flex items-start gap-1.5 text-[#334155] dark:text-slate-300">
                      <GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3B6FB6]" />
                      <span>
                        <strong className="text-[#1E293B] dark:text-white">Eligibility:</strong> {course.eligibility}
                      </span>
                    </p>
                    <p className="text-[#334155] dark:text-slate-300">
                      <strong className="text-[#1E293B] dark:text-white">Approx. Govt Fee:</strong>{' '}
                      {course.approxFees.govtEstimate}
                    </p>
                    <p className="text-[#475569] dark:text-slate-400">
                      <strong className="text-[#1E293B] dark:text-white">Skills:</strong>{' '}
                      {course.skillsDeveloped.slice(0, 3).join(' · ')}
                    </p>
                  </div>

                  {course.curatedRatingSummary && (
                    <div className="flex items-center justify-between text-[11px] text-[#475569] dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#2E5696] tabular-nums dark:text-[#93C5FD]">
                        <Star className="h-3.5 w-3.5 fill-[#4F46E5] text-[#4F46E5]" />
                        {course.curatedRatingSummary.averageRating.toFixed(1)} / 5 ({course.curatedRatingSummary.reviewCount}{' '}
                        curated notes)
                      </span>
                      <span className="font-mono tabular-nums">Practical {course.practicalFocusScore}/10</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#F1F5F9] pt-3.5 dark:border-[#1E293B]">
                  <button
                    type="button"
                    onClick={() => onOpenCourseDetails(course)}
                    className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-200 dark:hover:bg-[#1E293B]"
                  >
                    View Details
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/compare-courses?courseA=${encodeURIComponent(course.id)}`)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#3B6FB6] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2E5696]"
                  >
                    <GitCompare className="h-3.5 w-3.5" />
                    <span>Compare</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-5 py-3.5 text-xs dark:border-[#1E293B] dark:bg-[#111A2E]">
          <span className="font-medium text-[#475569] tabular-nums dark:text-slate-400">
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#CBD5E1] px-3 py-1.5 font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-40 dark:border-[#334155] dark:text-slate-200 dark:hover:bg-[#1E293B]"
            >
              Previous
            </button>
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pNum) => (
              <button
                key={pNum}
                type="button"
                onClick={() => setPage(pNum)}
                className={`rounded-lg px-3 py-1.5 font-mono font-semibold tabular-nums ${
                  pNum === safePage
                    ? 'bg-[#2E5696] text-white'
                    : 'border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC] dark:border-[#334155] dark:text-slate-300 dark:hover:bg-[#1E293B]'
                }`}
              >
                {pNum}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-[#CBD5E1] px-3 py-1.5 font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-40 dark:border-[#334155] dark:text-slate-200 dark:hover:bg-[#1E293B]"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
