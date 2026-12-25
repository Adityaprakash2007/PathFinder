import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  Compass,
  Cpu,
  GitCompare,
  Landmark,
  Layers,
  Palette,
  Route,
  Search,
  Sparkles,
  Stethoscope,
  Target,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import { COLLEGES_CATALOG } from '../data/colleges';
import { COURSES_CATALOG } from '../data/courses';
import { CareerItem, CourseItem, StudentProfile } from '../types/pathfinder';
import { formatDifficultyLabel } from './CourseDetailsModal';

interface Props {
  careers: CareerItem[];
  profile: StudentProfile | null;
  onOpenCourseDetails: (course: CourseItem) => void;
  onOpenCareerRoadmap: (career: CareerItem) => void;
  onOpenOnboarding: () => void;
}

const POPULAR_CATEGORIES = [
  {
    id: 'engineering',
    title: 'Engineering',
    subtitle: 'Core, Robotics, Renewable & Mechanical',
    icon: Wrench,
    query: 'B.Tech',
  },
  {
    id: 'computer-science',
    title: 'Computer Science',
    subtitle: 'Software, Data Science, AI & Cybersecurity',
    icon: Cpu,
    query: 'Computer',
  },
  {
    id: 'medical',
    title: 'Medical',
    subtitle: 'MBBS, Allied Health, Biotech & Public Health',
    icon: Stethoscope,
    query: 'Medical',
  },
  {
    id: 'business',
    title: 'Business',
    subtitle: 'Finance, Management, Economics & Analytics',
    icon: TrendingUp,
    query: 'Commerce',
  },
  {
    id: 'design',
    title: 'Design',
    subtitle: 'UI/UX, Product Design, Media & Architecture',
    icon: Palette,
    query: 'Design',
  },
  {
    id: 'science',
    title: 'Science',
    subtitle: 'Pure Sciences, Research, Forensic & Biotech',
    icon: BookOpen,
    query: 'B.Sc',
  },
  {
    id: 'govt',
    title: 'Government Careers',
    subtitle: 'Civil Services, Law, Defence & Public Policy',
    icon: Landmark,
    query: 'Govt',
  },
];

const WHY_CHOOSE_ITEMS = [
  {
    title: 'Personalized Career Guidance',
    description:
      'Matches your school subjects, interests, RIASEC traits, and family budget constraints instead of one-size-fits-all hype.',
    icon: Sparkles,
  },
  {
    title: 'Smart Course Comparison',
    description:
      'Compare any two degrees across 14 transparent parameters—fees, syllabus, eligibility, practical projects, and outcomes.',
    icon: GitCompare,
  },
  {
    title: 'Skill Gap Analysis',
    description:
      'Benchmark your current skills against target roles and unlock zero-fee NPTEL and SWAYAM learning resources.',
    icon: Target,
  },
  {
    title: 'Structured Career Roadmaps',
    description:
      'Step-by-step Beginner, Intermediate, and Advanced plans complete with entrance timelines and backup pathways.',
    icon: Route,
  },
  {
    title: 'Scholarship & College Clarity',
    description:
      'Discover public universities, tuition waivers, and verified official government portals before committing fees.',
    icon: Award,
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Take Assessment or Set Profile',
    description:
      'Enter your class, stream, and budget or complete the 30-question RIASEC interest quiz in under 4 minutes.',
  },
  {
    step: '02',
    title: 'Explore & Compare Courses',
    description:
      'Filter verified degrees and vocational pathways by cost, difficulty, and duration, then compare finalists side by side.',
  },
  {
    step: '03',
    title: 'Follow Your Roadmap',
    description:
      'Save a structured career roadmap, track skills and exam dates on your dashboard, or chat with a school counsellor.',
  },
];

export const HomeView: React.FC<Props> = ({
  careers,
  profile,
  onOpenCourseDetails,
  onOpenCareerRoadmap,
  onOpenOnboarding,
}) => {
  const navigate = useNavigate();
  const [heroSearch, setHeroSearch] = useState('');

  const trendingCourses = useMemo(() => {
    const preferredIds = ['btech-cse', 'bca', 'bs-data-science-iitm', 'mbbs', 'bcom-hons', 'bdes-ux'];
    const map = new Map(COURSES_CATALOG.map((c) => [c.id, c]));
    return preferredIds.map((id) => map.get(id)).filter(Boolean) as CourseItem[];
  }, []);

  const popularCareers = useMemo(() => {
    const preferredIds = [
      'software-engineering-web',
      'ai-data-science',
      'healthcare-medicine-mbbs',
      'ui-ux-product-design',
      'chartered-accountancy-finance',
      'civil-services-public-policy',
    ];
    const map = new Map(careers.map((c) => [c.id, c]));
    const picked = preferredIds.map((id) => map.get(id)).filter(Boolean) as CareerItem[];
    return picked.length >= 4 ? picked : careers.slice(0, 6);
  }, [careers]);

  const searchPreview = useMemo(() => {
    const q = heroSearch.trim().toLowerCase();
    if (q.length < 2) return null;
    const matchedCourses = COURSES_CATALOG.filter((c) =>
      `${c.name} ${c.summary} ${c.level} ${c.interestTags.join(' ')}`.toLowerCase().includes(q)
    ).slice(0, 3);
    const matchedCareers = careers
      .filter((c) => `${c.title} ${c.category} ${c.summary}`.toLowerCase().includes(q))
      .slice(0, 3);
    const matchedColleges = COLLEGES_CATALOG.filter((col) =>
      `${col.name} ${col.state} ${col.courses.join(' ')}`.toLowerCase().includes(q)
    ).slice(0, 2);
    return { matchedCourses, matchedCareers, matchedColleges };
  }, [heroSearch, careers]);

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroSearch.trim();
    if (!q) {
      navigate('/courses');
      return;
    }
    navigate(`/courses?q=${encodeURIComponent(q)}`);
  };

  return (
    <div className="space-y-14">
      {/* A. Hero Section */}
      <section className="relative overflow-hidden rounded-2xl border border-[#26457A] bg-gradient-to-br from-[#26457A] via-[#2E5696] to-[#1E3A6D] px-6 py-12 text-white shadow-sm md:px-12 md:py-16">
        <div className="mx-auto max-w-4xl space-y-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#C9DAF0]">
            PathFinder · Discover Your Path. Build Your Future.
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-white text-balance sm:text-4xl md:text-5xl">
            Find the Right Course. Discover Your Future.
          </h1>
          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-[#E2EBF6] md:text-base">
            An explainable Indian career & education guidance platform helping students compare degrees transparently,
            discover realistic public & scholarship options, analyze skill gaps, and follow step-by-step career roadmaps.
          </p>

          {/* Hero Search Bar */}
          <div className="relative mx-auto max-w-2xl text-left">
            <form
              onSubmit={handleHeroSubmit}
              className="flex flex-col gap-2 rounded-xl border border-[#3B6FB6] bg-white p-1.5 shadow-lg sm:flex-row sm:items-center dark:border-[#334155] dark:bg-[#0F172A]"
            >
              <div className="flex flex-1 items-center gap-2.5 px-3">
                <Search className="h-4 w-4 shrink-0 text-[#475569] dark:text-slate-400" />
                <input
                  type="text"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="Search careers, courses, or colleges (e.g., BCA, Data Science, NIT, Design)..."
                  aria-label="Search careers, courses, and colleges"
                  className="w-full bg-transparent py-2 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-400"
                />
              </div>
              <button
                type="submit"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#2E5696] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#26457A]"
              >
                <span>Search</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </form>

            {searchPreview &&
              (searchPreview.matchedCourses.length > 0 ||
                searchPreview.matchedCareers.length > 0 ||
                searchPreview.matchedColleges.length > 0) && (
                <div className="absolute left-0 right-0 top-full z-20 mt-2 rounded-xl border border-[#E2E8F0] bg-white p-3 text-[#1E293B] shadow-xl dark:border-[#334155] dark:bg-[#0F172A] dark:text-slate-100">
                  {searchPreview.matchedCourses.length > 0 && (
                    <div className="mb-2">
                      <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[#3B6FB6]">Courses</p>
                      {searchPreview.matchedCourses.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onOpenCourseDetails(c)}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-[#F4F7FB] dark:hover:bg-[#1E293B]"
                        >
                          <span className="font-medium">{c.name}</span>
                          <span className="text-[11px] text-[#64748B] dark:text-slate-400">{c.duration}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {searchPreview.matchedCareers.length > 0 && (
                    <div className="mb-2">
                      <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[#4F46E5] dark:text-indigo-300">
                        Careers
                      </p>
                      {searchPreview.matchedCareers.map((car) => (
                        <button
                          key={car.id}
                          type="button"
                          onClick={() => onOpenCareerRoadmap(car)}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-[#F4F7FB] dark:hover:bg-[#1E293B]"
                        >
                          <span className="font-medium">{car.title}</span>
                          <span className="text-[11px] text-[#64748B] dark:text-slate-400">{car.category}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {searchPreview.matchedColleges.length > 0 && (
                    <div>
                      <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[#2E5696] dark:text-[#93C5FD]">
                        Colleges
                      </p>
                      {searchPreview.matchedColleges.map((col) => (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => navigate(`/colleges?q=${encodeURIComponent(col.name)}`)}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-[#F4F7FB] dark:hover:bg-[#1E293B]"
                        >
                          <span className="font-medium">{col.name}</span>
                          <span className="text-[11px] text-[#64748B] dark:text-slate-400">{col.state}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
          </div>

          {/* Primary CTAs */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/courses')}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-[#26457A] shadow-sm transition hover:bg-[#F4F7FB]"
            >
              <Layers className="h-4 w-4" />
              <span>Explore Courses</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/recommendations')}
              className="inline-flex items-center gap-2 rounded-lg border border-[#60A5FA]/50 bg-[#1E3A6D]/70 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#3B6FB6]"
            >
              <Compass className="h-4 w-4 text-[#C9DAF0]" />
              <span>Discover Your Career</span>
            </button>
            {!profile && (
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="inline-flex items-center gap-2 rounded-lg border border-white/30 px-4 py-2.5 text-sm font-medium text-[#E2EBF6] transition hover:bg-white/10"
              >
                <span>Personalize Profile</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* B. Popular Career Categories */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6] dark:text-[#93C5FD]">
              Explore Domains
            </p>
            <h2 className="mt-1 text-2xl font-bold text-[#1E293B] dark:text-white">Popular Career Categories</h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/careers')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
          >
            <span>Browse all {careers.length} careers</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {POPULAR_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate(`/courses?q=${encodeURIComponent(cat.query)}`)}
                className="group flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 text-left transition hover:border-[#3B6FB6] hover:shadow-sm dark:border-[#1E293B] dark:bg-[#111A2E] dark:hover:border-[#60A5FA]"
              >
                <div>
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#2E5696] dark:bg-[#1E293B] dark:text-[#93C5FD]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3.5 text-base font-bold text-[#1E293B] group-hover:text-[#2E5696] dark:text-white dark:group-hover:text-[#93C5FD]">
                    {cat.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#475569] dark:text-slate-400">{cat.subtitle}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#3B6FB6] dark:text-[#93C5FD]">
                  <span>Explore domain</span>
                  <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* C. Trending Courses */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6] dark:text-[#93C5FD]">
              Curriculum Verified
            </p>
            <h2 className="mt-1 text-2xl font-bold text-[#1E293B] dark:text-white">Trending Courses</h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/courses')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
          >
            <span>Explore all {COURSES_CATALOG.length} courses</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {trendingCourses.map((course) => (
            <article
              key={course.id}
              className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 transition hover:border-[#C9DAF0] dark:border-[#1E293B] dark:bg-[#111A2E]"
            >
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3B6FB6] dark:text-[#93C5FD]">
                  {course.level} · {formatDifficultyLabel(course.beginnerSuitability)}
                </p>
                <h3 className="mt-1.5 text-base font-bold text-[#1E293B] dark:text-white">{course.name}</h3>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                  {course.summary}
                </p>

                <dl className="mt-4 space-y-1.5 border-t border-[#F1F5F9] pt-3 text-xs dark:border-[#1E293B]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#64748B] dark:text-slate-400">Duration</dt>
                    <dd className="font-medium text-[#1E293B] dark:text-slate-200">{course.duration}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="shrink-0 text-[#64748B] dark:text-slate-400">Govt Approx.</dt>
                    <dd className="truncate text-right font-medium text-[#1E293B] dark:text-slate-200">
                      {course.approxFees.govtEstimate}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#64748B] dark:text-slate-400">Difficulty</dt>
                    <dd className="font-medium text-[#2E5696] dark:text-[#93C5FD]">
                      {formatDifficultyLabel(course.beginnerSuitability)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-[#F1F5F9] pt-3.5 dark:border-[#1E293B]">
                <button
                  type="button"
                  onClick={() => onOpenCourseDetails(course)}
                  className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#0F172A] dark:text-slate-200 dark:hover:bg-[#1E293B]"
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
          ))}
        </div>
      </section>

      {/* D. Popular Career Paths */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4F46E5] dark:text-indigo-300">
              Structured Outcomes
            </p>
            <h2 className="mt-1 text-2xl font-bold text-[#1E293B] dark:text-white">Popular Career Paths</h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/roadmap')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
          >
            <span>Open Career Roadmap</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {popularCareers.map((career) => (
            <article
              key={career.id}
              className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 dark:border-[#1E293B] dark:bg-[#111A2E]"
            >
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4F46E5] dark:text-indigo-300">
                  {career.category} · {career.stream}
                </p>
                <h3 className="mt-1.5 text-base font-bold text-[#1E293B] dark:text-white">{career.title}</h3>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                  {career.summary}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3.5 dark:border-[#1E293B]">
                <span className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                  {career.requiredDegree}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenCareerRoadmap(career)}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
                >
                  <span>Explore Career</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* E. Why Choose PathFinder */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-[#F4F7FB] p-6 md:p-10 dark:border-[#1E293B] dark:bg-[#111A2E]">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6] dark:text-[#93C5FD]">
            Built for Indian Students & Families
          </p>
          <h2 className="mt-1 text-2xl font-bold text-[#1E293B] dark:text-white">Why Choose PathFinder?</h2>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {WHY_CHOOSE_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1E293B] dark:bg-[#0B1120]"
              >
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#2E5696] dark:bg-[#1E293B] dark:text-[#93C5FD]">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="mt-3 text-sm font-bold text-[#1E293B] dark:text-white">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#475569] dark:text-slate-300">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* F. How PathFinder Works */}
      <section className="space-y-6">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6] dark:text-[#93C5FD]">
            3 Clear Steps
          </p>
          <h2 className="mt-1 text-2xl font-bold text-[#1E293B] dark:text-white">How PathFinder Works</h2>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]"
            >
              <span className="font-mono text-xs font-bold text-[#4F46E5] tabular-nums dark:text-indigo-300">
                STEP {item.step}
              </span>
              <h3 className="mt-2 text-base font-bold text-[#1E293B] dark:text-white">{item.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#475569] dark:text-slate-300">{item.description}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/quiz')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2E5696] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#26457A]"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Start Interest Quiz</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/colleges')}
            className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-5 py-2.5 text-xs font-semibold text-[#1E293B] hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#111A2E] dark:text-slate-200 dark:hover:bg-[#1E293B]"
          >
            <Building2 className="h-4 w-4 text-[#3B6FB6]" />
            <span>Explore Colleges & Scholarships</span>
          </button>
        </div>
      </section>
    </div>
  );
};
