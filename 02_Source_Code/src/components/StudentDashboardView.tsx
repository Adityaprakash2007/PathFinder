import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookmarkCheck,
  Building2,
  Calendar,
  Compass,
  ExternalLink,
  FileDown,
  GitCompare,
  GraduationCap,
  Layers,
  Route,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { pathfinderApi } from '../api/client';
import { SCHOLARSHIPS_CATALOG } from '../data/scholarships';
import {
  CareerRecommendation,
  CourseItem,
  LanguageCode,
  StudentDashboardSummary,
  StudentProfile,
} from '../types/pathfinder';
import { downloadStudentCareerPdf } from '../utils/pdfReport';

interface Props {
  studentToken: string | null;
  profile: StudentProfile | null;
  language: LanguageCode;
  recommendations: CareerRecommendation[];
  onOpenOnboarding: () => void;
  onProfileUpdated: (profile: StudentProfile) => void;
  onOpenCourseDetails?: (course: CourseItem) => void;
}

type DashboardSectionTab = 'all' | 'overview' | 'learning' | 'career' | 'comparisons' | 'recommendations';

const SECTION_TABS: Array<{ id: DashboardSectionTab; label: string }> = [
  { id: 'all', label: 'All Sections' },
  { id: 'overview', label: 'Overview' },
  { id: 'learning', label: 'My Learning' },
  { id: 'career', label: 'My Career' },
  { id: 'comparisons', label: 'My Comparisons' },
  { id: 'recommendations', label: 'Recommendations' },
];

export const StudentDashboardView: React.FC<Props> = ({
  studentToken,
  profile,
  language,
  recommendations,
  onOpenOnboarding,
  onProfileUpdated,
  onOpenCourseDetails,
}) => {
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState<StudentDashboardSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeSection, setActiveSection] = useState<DashboardSectionTab>('all');

  useEffect(() => {
    if (!studentToken) {
      setDashboard(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    pathfinderApi
      .getDashboard(studentToken)
      .then((res) => {
        if (active) setDashboard(res.dashboard);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    studentToken,
    profile?.savedCourseIds?.length,
    profile?.savedCollegeIds?.length,
    profile?.shortlistedCareerIds?.length,
    profile?.savedExamIds?.length,
    profile?.recentlyViewedCourses?.length,
    profile?.riasecResult?.completedAt,
    profile?.skillProgress,
    profile?.grade,
    profile?.stream,
  ]);

  const handleRemoveSavedCourse = async (courseId: string) => {
    if (!studentToken) return;
    try {
      const res = await pathfinderApi.toggleSavedCourse(studentToken, courseId);
      if (res.profile) onProfileUpdated(res.profile);
    } catch {}
  };

  const handleRemoveSavedCollege = async (collegeId: string) => {
    if (!studentToken) return;
    try {
      const res = await pathfinderApi.toggleSavedCollege(studentToken, collegeId);
      if (res.profile) onProfileUpdated(res.profile);
    } catch {}
  };

  const handleDeleteComparison = async (id: string) => {
    if (!studentToken) return;
    try {
      await pathfinderApi.deleteComparison(studentToken, id);
      setDashboard((prev) =>
        prev
          ? {
              ...prev,
              courseComparisons: prev.courseComparisons.filter((c) => c.id !== id),
              collegeComparisons: prev.collegeComparisons.filter((c) => c.id !== id),
            }
          : null
      );
    } catch {}
  };

  const showSection = (sec: Exclude<DashboardSectionTab, 'all'>) =>
    activeSection === 'all' || activeSection === sec;

  if (!studentToken || !profile) {
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="rounded-xl border border-[#26457A] bg-[#2E5696] p-7 text-white">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#C9DAF0]">Personal Student Hub</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
            Your Personalized Education & Career Dashboard
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#E2EBF6]">
            Start a free student or guest session to unlock profile completion insights, saved & recently viewed
            courses, career roadmaps, skill readiness, saved comparisons, and your full Career Report PDF.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-[#2E5696] hover:bg-[#F4F7FB]"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Start Free Session / Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/courses')}
              className="inline-flex items-center gap-2 rounded-lg border border-[#3B6FB6] bg-[#26457A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B6FB6]"
            >
              <Layers className="h-4 w-4" />
              <span>Explore Courses</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      {/* Header + Section Switcher */}
      <section className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E2EBF6] pb-5 lg:flex-row lg:items-center dark:border-[#1E293B]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6] dark:text-[#93C5FD]">
              My Dashboard · {profile.grade} · {profile.stream} · {profile.state || 'All India'}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1E293B] dark:text-white">
              Welcome back, {profile.name}
            </h1>
            <p className="mt-1 text-sm text-[#475569] dark:text-slate-300">
              Track your profile completion, saved & recently viewed courses, career roadmaps, comparisons, and custom
              recommendations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:border-[#3B6FB6] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-200"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Profile & Settings</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadStudentCareerPdf({
                  profile,
                  recommendations,
                  roadmaps: dashboard?.savedRoadmaps || [],
                  scholarships: SCHOLARSHIPS_CATALOG,
                  language,
                })
              }
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#2E5696] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26457A]"
            >
              <FileDown className="h-3.5 w-3.5 text-[#C9DAF0]" />
              <span>Export Career Report (PDF)</span>
            </button>
          </div>
        </div>

        {/* 5-Section Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {SECTION_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                activeSection === tab.id
                  ? 'border-[#2E5696] bg-[#2E5696] text-white'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#3B6FB6] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
          {error}
        </div>
      )}

      {loading && !dashboard && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 text-sm text-[#475569] dark:border-[#1E293B] dark:bg-[#111A2E] dark:text-slate-300">
          Loading your personalized dashboard...
        </div>
      )}

      {dashboard && (
        <>
          {/* 1. OVERVIEW */}
          {showSection('overview') && (
            <section className="space-y-5 rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-[#1E293B] dark:text-white">Overview & Learning Activity</h2>
                  <p className="text-xs text-[#475569] dark:text-slate-400">
                    Career interests:{' '}
                    {profile.interests?.length ? profile.interests.join(', ') : 'Add interests in Profile & Settings'}
                    {profile.riasecResult ? ` · RIASEC Code: ${profile.riasecResult.topThree.join('')}` : ''}
                  </p>
                </div>
                <Link
                  to="/profile"
                  className="text-xs font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
                >
                  Complete Profile ({dashboard.profileCompletionPercent}%) →
                </Link>
              </div>

              {/* Profile Completion Progress */}
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-[#1E293B] dark:bg-[#0B1120]">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#1E293B] dark:text-white">Profile Completion Status</span>
                  <span className="font-mono text-[#2E5696] tabular-nums dark:text-[#93C5FD]">
                    {dashboard.profileCompletionPercent}%
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E2EBF6] dark:bg-[#1E293B]">
                  <div
                    className="h-full rounded-full bg-[#3B6FB6] transition-all"
                    style={{ width: `${dashboard.profileCompletionPercent}%` }}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-[#1E293B] dark:bg-[#0B1120]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#475569] dark:text-slate-400">
                    Roadmap Progress
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-bold text-[#2E5696] tabular-nums dark:text-[#93C5FD]">
                    {dashboard.overallRoadmapProgress.percent}%
                  </p>
                  <p className="mt-1 text-xs text-[#475569] tabular-nums dark:text-slate-400">
                    {dashboard.overallRoadmapProgress.completedSteps}/{dashboard.overallRoadmapProgress.totalSteps}{' '}
                    milestones done
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-[#1E293B] dark:bg-[#0B1120]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#475569] dark:text-slate-400">
                    Skill Readiness
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-bold text-[#4F46E5] tabular-nums dark:text-indigo-300">
                    {dashboard.overallSkillReadiness.averagePercent}%
                  </p>
                  <p className="mt-1 text-xs text-[#475569] tabular-nums dark:text-slate-400">
                    Across {dashboard.overallSkillReadiness.trackedCareers} tracked career(s)
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-[#1E293B] dark:bg-[#0B1120]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#475569] dark:text-slate-400">
                    Saved Courses & Colleges
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-bold text-[#1E293B] tabular-nums dark:text-white">
                    {dashboard.savedCourses.length + dashboard.savedColleges.length}
                  </p>
                  <p className="mt-1 text-xs text-[#475569] tabular-nums dark:text-slate-400">
                    {dashboard.savedCourses.length} courses · {dashboard.savedColleges.length} colleges
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-[#1E293B] dark:bg-[#0B1120]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#475569] dark:text-slate-400">
                    Saved Comparisons
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-bold text-[#1E293B] tabular-nums dark:text-white">
                    {dashboard.courseComparisons.length + dashboard.collegeComparisons.length}
                  </p>
                  <p className="mt-1 text-xs text-[#475569] tabular-nums dark:text-slate-400">
                    {dashboard.courseComparisons.length} course · {dashboard.collegeComparisons.length} college
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* 2. MY LEARNING */}
          {showSection('learning') && (
            <section className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BookmarkCheck className="h-4 w-4 text-[#3B6FB6]" />
                    <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
                      My Saved Courses ({dashboard.savedCourses.length})
                    </h2>
                  </div>
                  <Link to="/courses" className="text-xs font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]">
                    Browse Courses →
                  </Link>
                </div>
                {dashboard.savedCourses.length === 0 ? (
                  <p className="text-xs text-[#475569] dark:text-slate-400">
                    No bookmarked courses yet. Save courses from Explore Courses to track fees & syllabus here.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {dashboard.savedCourses.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]"
                      >
                        <div>
                          <p className="font-bold text-[#1E293B] dark:text-white">{c.name}</p>
                          <p className="text-[11px] text-[#475569] dark:text-slate-400">
                            {c.duration} · {c.approxFees.govtEstimate}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2.5">
                          {onOpenCourseDetails && (
                            <button
                              type="button"
                              onClick={() => onOpenCourseDetails(c)}
                              className="font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
                            >
                              View
                            </button>
                          )}
                          <Link
                            to={`/compare-courses?courseA=${encodeURIComponent(c.id)}`}
                            className="font-semibold text-[#4F46E5] hover:underline dark:text-indigo-300"
                          >
                            Compare
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleRemoveSavedCourse(c.id)}
                            aria-label={`Remove ${c.name}`}
                            className="text-[#64748B] hover:text-[#92400E]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-[#4F46E5]" />
                    <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
                      Recently Viewed Courses ({dashboard.recentlyViewedCourses?.length || 0})
                    </h2>
                  </div>
                  <span className="font-mono text-xs text-[#475569] tabular-nums dark:text-slate-400">
                    Milestones: {dashboard.overallRoadmapProgress.completedSteps}/
                    {dashboard.overallRoadmapProgress.totalSteps}
                  </span>
                </div>

                {!dashboard.recentlyViewedCourses?.length ? (
                  <p className="text-xs text-[#475569] dark:text-slate-400">
                    Open "View Details" on any course in Explore Courses to keep quick recent shortcuts here.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {dashboard.recentlyViewedCourses.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]"
                      >
                        <div>
                          <p className="font-bold text-[#1E293B] dark:text-white">{c.name}</p>
                          <p className="text-[11px] text-[#475569] dark:text-slate-400">
                            {c.level} · {c.duration}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2.5">
                          {onOpenCourseDetails && (
                            <button
                              type="button"
                              onClick={() => onOpenCourseDetails(c)}
                              className="font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
                            >
                              Reopen
                            </button>
                          )}
                          <Link
                            to={`/compare-courses?courseA=${encodeURIComponent(c.id)}`}
                            className="font-semibold text-[#4F46E5] hover:underline dark:text-indigo-300"
                          >
                            Compare
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 3. MY CAREER */}
          {showSection('career') && (
            <section className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Route className="h-4 w-4 text-[#2E5696]" />
                    <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
                      Saved Career Roadmaps ({dashboard.savedRoadmaps.length})
                    </h2>
                  </div>
                  <Link to="/roadmap" className="text-xs font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]">
                    Roadmap Builder →
                  </Link>
                </div>
                {dashboard.savedRoadmaps.length === 0 ? (
                  <p className="text-xs text-[#475569] dark:text-slate-400">
                    No saved career roadmaps yet. Pick a target career in Career Roadmap to track Beginner to Advanced
                    milestones.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {dashboard.savedRoadmaps.map((rm) => {
                      const done = rm.completedSteps?.length || 0;
                      const total = rm.steps.length || 1;
                      const pct = Math.round((done / total) * 100);
                      return (
                        <div
                          key={rm.id}
                          className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[#1E293B] dark:text-white">{rm.careerTitle}</span>
                            <span className="font-mono font-semibold text-[#2E5696] tabular-nums dark:text-[#93C5FD]">
                              {done}/{total} ({pct}%)
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E2EBF6] dark:bg-[#1E293B]">
                            <div className="h-full rounded-full bg-[#3B6FB6]" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="border-t border-[#E2EBF6] pt-3 dark:border-[#1E293B]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1E293B] dark:text-white">
                      Skill Readiness by Career
                    </span>
                    <Link to="/skills" className="text-xs font-semibold text-[#4F46E5] hover:underline dark:text-indigo-300">
                      Skill Analyzer →
                    </Link>
                  </div>
                  {dashboard.overallSkillReadiness.byCareer.length === 0 ? (
                    <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                      Visit Skill Analyzer to tick existing skills and measure career readiness.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {dashboard.overallSkillReadiness.byCareer.map((item) => (
                        <div key={item.careerId} className="text-xs">
                          <div className="flex justify-between">
                            <span className="font-medium text-[#334155] dark:text-slate-300">{item.careerTitle}</span>
                            <span className="font-mono font-semibold text-[#4F46E5] tabular-nums dark:text-indigo-300">
                              {item.readinessPercent}%
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EEF2FF] dark:bg-[#1E293B]">
                            <div
                              className="h-full rounded-full bg-[#4F46E5]"
                              style={{ width: `${item.readinessPercent}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Saved Colleges & Career Goals */}
              <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-[#2E5696]" />
                    <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
                      Saved Colleges ({dashboard.savedColleges.length})
                    </h2>
                  </div>
                  <Link to="/colleges" className="text-xs font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]">
                    Colleges Directory →
                  </Link>
                </div>
                {dashboard.savedColleges.length === 0 ? (
                  <p className="text-xs text-[#475569] dark:text-slate-400">
                    Bookmark colleges in the Colleges Directory to track fees and accepted exams.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {dashboard.savedColleges.map((col) => (
                      <div
                        key={col.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]"
                      >
                        <div>
                          <p className="font-bold text-[#1E293B] dark:text-white">{col.name}</p>
                          <p className="text-[11px] text-[#475569] dark:text-slate-400">
                            {col.state} · {col.type.toUpperCase()} · {col.feeRange}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveSavedCollege(col.id)}
                          aria-label={`Remove ${col.name}`}
                          className="text-[#64748B] hover:text-[#92400E]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {dashboard.recommendedCareers?.length > 0 && (
                  <div className="border-t border-[#E2EBF6] pt-3 dark:border-[#1E293B]">
                    <p className="text-xs font-bold text-[#1E293B] dark:text-white">Top Matched Career Paths</p>
                    <div className="mt-2 space-y-2">
                      {dashboard.recommendedCareers.slice(0, 3).map((entry) => (
                        <div
                          key={entry.career.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]"
                        >
                          <div>
                            <p className="font-semibold text-[#1E293B] dark:text-white">{entry.career.title}</p>
                            <p className="text-[11px] text-[#475569] dark:text-slate-400">{entry.matchReason}</p>
                          </div>
                          <Link
                            to={`/roadmap?career=${encodeURIComponent(entry.career.id)}`}
                            className="shrink-0 font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
                          >
                            Roadmap →
                          </Link>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 4. MY COMPARISONS */}
          {showSection('comparisons') && (
            <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
              <div className="flex items-center justify-between pb-4">
                <div className="flex items-center gap-2">
                  <GitCompare className="h-4 w-4 text-[#4F46E5]" />
                  <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
                    My Saved Course & College Comparisons
                  </h2>
                </div>
                <Link
                  to="/compare-courses"
                  className="text-xs font-semibold text-[#4F46E5] hover:underline dark:text-indigo-300"
                >
                  New Comparison →
                </Link>
              </div>
              {dashboard.courseComparisons.length === 0 && dashboard.collegeComparisons.length === 0 ? (
                <p className="text-xs text-[#475569] dark:text-slate-400">
                  No saved comparisons yet. Compare two courses or colleges side by side and click Save Comparison.
                </p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {[...dashboard.courseComparisons, ...dashboard.collegeComparisons].map((cmp) => (
                    <div
                      key={cmp.id}
                      className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]"
                    >
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#4F46E5] dark:text-indigo-300">
                          {cmp.type === 'course' ? 'Course Comparison' : 'College Comparison'}
                        </span>
                        <p className="mt-1 font-bold text-[#1E293B] dark:text-white">
                          {cmp.itemATitle} vs {cmp.itemBTitle}
                        </p>
                        <p className="mt-1 text-[#475569] dark:text-slate-400">{cmp.summaryHeadline}</p>
                        {cmp.notes && (
                          <p className="mt-1 italic text-[#2E5696] dark:text-[#93C5FD]">Note: {cmp.notes}</p>
                        )}
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-[#E2EBF6] pt-2.5 dark:border-[#1E293B]">
                        <Link
                          to={
                            cmp.type === 'course'
                              ? `/compare-courses?courseA=${encodeURIComponent(cmp.itemAId)}&courseB=${encodeURIComponent(
                                  cmp.itemBId
                                )}`
                              : `/colleges?compareA=${encodeURIComponent(cmp.itemAId)}&compareB=${encodeURIComponent(
                                  cmp.itemBId
                                )}`
                          }
                          className="font-semibold text-[#3B6FB6] hover:underline dark:text-[#93C5FD]"
                        >
                          Open Report
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDeleteComparison(cmp.id)}
                          aria-label={`Delete comparison ${cmp.itemATitle} vs ${cmp.itemBTitle}`}
                          className="text-[#64748B] hover:text-[#92400E]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 5. RECOMMENDATIONS */}
          {showSection('recommendations') && (
            <section className="space-y-6">
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
                <div className="flex items-center justify-between pb-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#4F46E5]" />
                    <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
                      Recommended Next Courses & Skills
                    </h2>
                  </div>
                  <Link
                    to="/recommendations"
                    className="text-xs font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
                  >
                    Open AI Recommendations →
                  </Link>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  {dashboard.recommendedCourses.topMatches.slice(0, 3).map((rec) => (
                    <div
                      key={rec.course.id}
                      className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#3B6FB6] dark:text-[#93C5FD]">{rec.course.level}</span>
                          <span className="font-mono font-bold text-[#4F46E5] tabular-nums dark:text-indigo-300">
                            {rec.matchScore}% match
                          </span>
                        </div>
                        <h3 className="mt-1 text-sm font-bold text-[#1E293B] dark:text-white">{rec.course.name}</h3>
                        <p className="mt-1 text-[#475569] dark:text-slate-300">{rec.whyRecommended}</p>
                      </div>
                      <div className="mt-3 flex items-center gap-3 border-t border-[#E2E8F0] pt-2.5 dark:border-[#1E293B]">
                        {onOpenCourseDetails && (
                          <button
                            type="button"
                            onClick={() => onOpenCourseDetails(rec.course)}
                            className="font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
                          >
                            View Details
                          </button>
                        )}
                        <Link
                          to={`/compare-courses?courseA=${encodeURIComponent(rec.course.id)}`}
                          className="font-semibold text-[#4F46E5] hover:underline dark:text-indigo-300"
                        >
                          Compare
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-[#2E5696]" />
                      <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
                        Upcoming Entrance Exam Windows
                      </h2>
                    </div>
                    <Link to="/exams" className="text-xs font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]">
                      Exam Calendar →
                    </Link>
                  </div>
                  <div className="space-y-2.5">
                    {dashboard.upcomingExams.slice(0, 4).map((entry) => (
                      <div
                        key={entry.item.id}
                        className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-[#1E293B] dark:text-white">
                              {entry.item.name} {entry.isSaved && '★'}
                            </p>
                            <p className="text-[11px] text-[#475569] dark:text-slate-400">
                              {entry.item.applicationWindow}
                            </p>
                          </div>
                          <a
                            href={entry.item.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
                          >
                            <span>Portal</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border border-[#C7D2FE] bg-[#F8FAFF] p-6 lg:col-span-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-[#4F46E5]" />
                    <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
                      Suggested Next Steps
                    </h2>
                  </div>
                  <div className="space-y-2.5">
                    {dashboard.personalizedSuggestions.map((sug) => (
                      <Link
                        key={sug.id}
                        to={sug.actionPath}
                        className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs hover:border-[#4F46E5] dark:border-[#1E293B] dark:bg-[#0B1120]"
                      >
                        <div>
                          <p className="font-bold text-[#1E293B] dark:text-white">{sug.title}</p>
                          <p className="mt-0.5 text-[#475569] dark:text-slate-400">{sug.description}</p>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#4F46E5] dark:text-indigo-300">
                          <span>{sug.actionLabel}</span>
                          <ArrowRight className="h-3 w-3" />
                        </span>
                      </Link>
                    ))}
                    <Link
                      to="/scholarships"
                      className="flex items-center justify-between rounded-lg border border-[#C9DAF0] bg-white p-3 text-xs hover:border-[#3B6FB6] dark:border-[#1E293B] dark:bg-[#0B1120]"
                    >
                      <span className="inline-flex items-center gap-2 font-bold text-[#2E5696] dark:text-[#93C5FD]">
                        <Award className="h-4 w-4" />
                        Check Scholarship & Tuition Waivers ({SCHOLARSHIPS_CATALOG.length} schemes)
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#2E5696]" />
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
