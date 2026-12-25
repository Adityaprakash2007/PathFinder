import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Award,
  BookmarkCheck,
  Briefcase,
  Building2,
  CheckCircle2,
  CheckSquare,
  FileDown,
  GraduationCap,
  Layers,
  Route,
  Search,
  Square,
} from 'lucide-react';
import { pathfinderApi } from '../api/client';
import { COLLEGES_CATALOG } from '../data/colleges';
import { COURSES_CATALOG } from '../data/courses';
import { SCHOLARSHIPS_CATALOG } from '../data/scholarships';
import { UI_TRANSLATIONS } from '../i18n/translations';
import {
  CareerItem,
  CareerRecommendation,
  CounsellorRequest,
  CourseItem,
  LanguageCode,
  SavedRoadmap,
  StudentProfile,
} from '../types/pathfinder';
import { downloadStudentCareerPdf } from '../utils/pdfReport';

interface Props {
  token: string | null;
  profile: StudentProfile | null;
  careers: CareerItem[];
  language?: LanguageCode;
  initialCareer?: CareerItem | null;
  savedRoadmaps: SavedRoadmap[];
  recommendations: CareerRecommendation[];
  myRequests?: CounsellorRequest[];
  onRequestUpdated?: (req: CounsellorRequest) => void;
  onRoadmapSaved: (roadmap: SavedRoadmap) => void;
  onRoadmapUpdated: (roadmap: SavedRoadmap) => void;
  onOpenOnboarding?: () => void;
  onOpenCourseDetails?: (course: CourseItem) => void;
}

const CATEGORIES = [
  'All',
  'Traditional',
  'Emerging',
  'Creative & Design',
  'Healthcare & Impact',
  'Commerce & Policy',
  'Vocational & Skilled Trades',
] as const;

function getCompletionLabel(doneCount: number, totalCount: number): string {
  if (totalCount === 0 || doneCount === 0) return 'Started';
  if (doneCount >= totalCount) return 'Pathway Ready';
  if (doneCount >= Math.ceil(totalCount / 2)) return 'Halfway';
  return 'In Progress';
}

function getStageBadge(index: number, total: number): string {
  if (index === 0) return 'Beginner Stage';
  if (total >= 3 && index >= total - 1) return 'Advanced Stage';
  if (index === 1) return 'Intermediate Stage';
  return 'Advanced Stage';
}

export const RoadmapView: React.FC<Props> = ({
  token,
  profile,
  careers,
  language = 'en',
  initialCareer,
  savedRoadmaps,
  recommendations,
  myRequests = [],
  onRequestUpdated,
  onRoadmapSaved,
  onRoadmapUpdated,
  onOpenOnboarding,
  onOpenCourseDetails,
}) => {
  const t = UI_TRANSLATIONS[language];
  const [searchParams, setSearchParams] = useSearchParams();
  const careerParam = searchParams.get('career');
  const categoryParam = searchParams.get('category');

  const [categoryFilter, setCategoryFilter] = useState<string>(categoryParam || 'All');
  const [careerSearch, setCareerSearch] = useState('');
  const [selectedCareerId, setSelectedCareerId] = useState<string>(
    (careerParam && careers.some((c) => c.id === careerParam) ? careerParam : '') ||
      initialCareer?.id ||
      careers[0]?.id ||
      ''
  );
  const [includeAlternative, setIncludeAlternative] = useState(true);
  const [customNote, setCustomNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (careerParam && careers.some((c) => c.id === careerParam)) {
      setSelectedCareerId(careerParam);
    } else if (initialCareer?.id) {
      setSelectedCareerId(initialCareer.id);
    }
  }, [careerParam, initialCareer, careers]);

  const filteredCareers = useMemo(() => {
    const q = careerSearch.trim().toLowerCase();
    return careers.filter((c) => {
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (q) {
        const hay = `${c.title} ${c.stream} ${c.summary} ${c.coreSkills.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [careers, categoryFilter, careerSearch]);

  const activeCareer = careers.find((c) => c.id === selectedCareerId) || filteredCareers[0] || careers[0];

  const linkedCourses = useMemo(() => {
    if (!activeCareer) return [];
    const direct = COURSES_CATALOG.filter((c) => c.relatedCareerIds.includes(activeCareer.id));
    if (direct.length >= 2) return direct.slice(0, 4);
    const riasecSet = new Set(activeCareer.riasecCodes || []);
    const extras = COURSES_CATALOG.filter(
      (c) => !direct.some((d) => d.id === c.id) && c.riasecCodes.some((r) => riasecSet.has(r))
    );
    return [...direct, ...extras].slice(0, 4);
  }, [activeCareer]);

  const linkedColleges = useMemo(() => {
    if (!activeCareer) return [];
    const collegeIdSet = new Set(linkedCourses.flatMap((c) => c.collegeIds));
    const examTerms = activeCareer.entranceExams.map((e) => e.toLowerCase().split('(')[0].trim());
    return COLLEGES_CATALOG.filter(
      (col) =>
        collegeIdSet.has(col.id) ||
        col.acceptedExams.some((ae) => examTerms.some((term) => term && ae.toLowerCase().includes(term)))
    ).slice(0, 4);
  }, [activeCareer, linkedCourses]);

  const handleSelectCareer = (id: string) => {
    setSelectedCareerId(id);
    setSearchParams({ career: id });
  };

  const handleSave = async () => {
    if (!activeCareer) return;
    if (!token) {
      onOpenOnboarding?.();
      setError('Start a quick guest or student session above to save roadmaps and track milestones.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const res = await pathfinderApi.saveRoadmap(token, {
        careerId: activeCareer.id,
        includeAlternative,
        customNote,
      });
      onRoadmapSaved(res.roadmap);
      setMessage(`Saved roadmap for ${activeCareer.title}. Check milestones on the right to track your progress.`);
      setCustomNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save roadmap.');
    } finally {
      setSaving(false);
    }
  };

  const toggleMilestone = async (rm: SavedRoadmap, stepIndex: number) => {
    if (!token) {
      onOpenOnboarding?.();
      return;
    }
    const current = rm.completedSteps || [];
    const exists = current.includes(stepIndex);
    const next = exists ? current.filter((i) => i !== stepIndex) : [...current, stepIndex];
    try {
      const res = await pathfinderApi.updateRoadmapProgress(token, rm.id, next);
      onRoadmapUpdated(res.roadmap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save milestone progress.');
    }
  };

  const toggleCounsellorAction = async (requestId: string, itemId: string, completed: boolean) => {
    if (!token) return;
    try {
      const res = await pathfinderApi.toggleStudentActionItem(token, requestId, itemId, completed);
      if (onRequestUpdated) onRequestUpdated(res.request);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update counsellor action item.');
    }
  };

  const counsellorActions = myRequests.flatMap((reqItem) =>
    (reqItem.actionItems || []).map((item) => ({
      requestId: reqItem.id,
      ref: reqItem.safeguardRef,
      careerTitle: reqItem.selectedCareerTitle,
      item,
    }))
  );

  if (!activeCareer) return null;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Career Category Filter & Selector Bar */}
      <section className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6] dark:text-[#93C5FD]">
              Beginner → Intermediate → Advanced Progression
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[#1E293B] dark:text-white">Career Roadmap Explorer</h1>
            <p className="mt-1 text-sm text-[#475569] dark:text-slate-300">
              Select any career domain to view required education, core skills, entrance exams, recommended courses,
              and a structured milestone plan.
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
            <input
              type="text"
              value={careerSearch}
              onChange={(e) => setCareerSearch(e.target.value)}
              placeholder="Search career or skill..."
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                categoryFilter === cat
                  ? 'border-[#2E5696] bg-[#2E5696] text-white'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#3B6FB6] hover:text-[#1E293B] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Quick Career Cards Strip */}
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {filteredCareers.map((c) => {
            const selected = c.id === activeCareer.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => handleSelectCareer(c.id)}
                className={`w-56 shrink-0 rounded-xl border p-3 text-left transition ${
                  selected
                    ? 'border-[#3B6FB6] bg-[#EEF2FF] dark:border-[#60A5FA] dark:bg-[#1E293B]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#C9DAF0] dark:border-[#1E293B] dark:bg-[#0B1120]'
                }`}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#3B6FB6] dark:text-[#93C5FD]">
                  {c.category}
                </p>
                <p className="mt-0.5 truncate text-xs font-bold text-[#1E293B] dark:text-white">{c.title}</p>
                <p className="mt-1 truncate text-[11px] text-[#64748B] dark:text-slate-400">{c.stream}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Career Overview Grid */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
        <div className="flex flex-col justify-between gap-3 border-b border-[#E2EBF6] pb-4 md:flex-row md:items-center dark:border-[#1E293B]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4F46E5] dark:text-indigo-300">
              {activeCareer.category} · {activeCareer.stream}
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#1E293B] dark:text-white">{activeCareer.title}</h2>
            <p className="mt-1 max-w-3xl text-sm text-[#475569] dark:text-slate-300">{activeCareer.summary}</p>
          </div>
          <Link
            to={`/skills?career=${encodeURIComponent(activeCareer.id)}`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:border-[#3B6FB6] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-200"
          >
            <span>Analyze Skill Readiness →</span>
          </Link>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]">
            <p className="flex items-center gap-1.5 font-bold text-[#2E5696] dark:text-[#93C5FD]">
              <GraduationCap className="h-3.5 w-3.5" />
              <span>Required Education</span>
            </p>
            <p className="mt-1.5 font-semibold text-[#1E293B] dark:text-white">{activeCareer.requiredDegree}</p>
            <p className="mt-1 text-[#475569] dark:text-slate-400">Duration: {activeCareer.duration}</p>
            <p className="mt-1 text-[#475569] dark:text-slate-400">Eligibility: {activeCareer.eligibility}</p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]">
            <p className="flex items-center gap-1.5 font-bold text-[#2E5696] dark:text-[#93C5FD]">
              <Layers className="h-3.5 w-3.5" />
              <span>Required Skills & Certs</span>
            </p>
            <p className="mt-1.5 text-[#334155] dark:text-slate-300">
              <strong>Core Skills:</strong> {activeCareer.coreSkills.slice(0, 5).join(', ')}
            </p>
            <p className="mt-1.5 text-[#475569] dark:text-slate-400">
              <strong>Certifications:</strong> {activeCareer.certifications.slice(0, 2).join(', ')}
            </p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]">
            <p className="flex items-center gap-1.5 font-bold text-[#2E5696] dark:text-[#93C5FD]">
              <Building2 className="h-3.5 w-3.5" />
              <span>Exams & Relevant Colleges</span>
            </p>
            <p className="mt-1.5 text-[#334155] dark:text-slate-300">
              <strong>Entrance Exams:</strong> {activeCareer.entranceExams.slice(0, 3).join(', ')}
            </p>
            <p className="mt-1.5 text-[#475569] dark:text-slate-400">
              <strong>Colleges:</strong>{' '}
              {linkedColleges.length > 0
                ? linkedColleges.map((col) => col.name).slice(0, 2).join(', ')
                : 'Explore College Directory'}
            </p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]">
            <p className="flex items-center gap-1.5 font-bold text-[#2E5696] dark:text-[#93C5FD]">
              <Briefcase className="h-3.5 w-3.5" />
              <span>Career Progression</span>
            </p>
            <p className="mt-1.5 text-[#334155] dark:text-slate-300">
              <strong>Roles:</strong> {activeCareer.jobRoles.slice(0, 3).join(' → ')}
            </p>
            <p className="mt-1.5 text-[#475569] dark:text-slate-400">
              <strong>Sectors:</strong> {activeCareer.industries.slice(0, 3).join(', ')}
            </p>
          </div>
        </div>

        {/* Linked Recommended Courses Strip */}
        {linkedCourses.length > 0 && (
          <div className="mt-4 border-t border-[#E2EBF6] pt-4 dark:border-[#1E293B]">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1E293B] dark:text-white">
              Recommended Courses for {activeCareer.title}
            </p>
            <div className="mt-2.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {linkedCourses.map((course) => (
                <div
                  key={course.id}
                  className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]"
                >
                  <div>
                    <p className="font-semibold text-[#1E293B] dark:text-white">{course.name}</p>
                    <p className="mt-0.5 text-[11px] text-[#475569] dark:text-slate-400">
                      {course.duration} · {course.approxFees.govtEstimate}
                    </p>
                  </div>
                  <div className="mt-2.5 flex items-center gap-3">
                    {onOpenCourseDetails && (
                      <button
                        type="button"
                        onClick={() => onOpenCourseDetails(course)}
                        className="font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
                      >
                        Details
                      </button>
                    )}
                    <Link
                      to={`/compare-courses?courseA=${encodeURIComponent(course.id)}`}
                      className="font-semibold text-[#4F46E5] hover:underline dark:text-indigo-300"
                    >
                      Compare
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Interactive Roadmap Builder */}
        <div className="space-y-6 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7 dark:border-[#1E293B] dark:bg-[#111A2E]">
          <div className="flex flex-col justify-between gap-4 border-b border-[#E2EBF6] pb-5 md:flex-row md:items-center dark:border-[#1E293B]">
            <div>
              <h2 className="text-xl font-semibold text-[#1E293B] dark:text-white">
                Beginner → Intermediate → Advanced Roadmap
              </h2>
              <p className="mt-1 text-sm text-[#475569] dark:text-slate-300">
                Actionable stage-by-stage school & college milestones, scholarships, and backup routes.
              </p>
            </div>
            <select
              aria-label="Choose career for roadmap"
              value={activeCareer.id}
              onChange={(e) => handleSelectCareer(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
            >
              {careers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-4">
            {activeCareer.roadmapSteps.map((step, index) => {
              const stageLabel = getStageBadge(index, activeCareer.roadmapSteps.length);
              const qualification =
                step.qualification ||
                (index === 0
                  ? activeCareer.eligibility
                  : index === 1
                    ? activeCareer.requiredDegree
                    : `Entry-level readiness (${activeCareer.jobRoles[0] || activeCareer.title})`);
              const stageCourses =
                step.recommendedCourses ||
                (index === 0
                  ? activeCareer.recommendedSubjects.slice(0, 3)
                  : linkedCourses.length > 0
                    ? linkedCourses.map((c) => c.name)
                    : [activeCareer.requiredDegree]);
              const stageSkills =
                step.skillsToDevelop ||
                (activeCareer.coreSkills.slice(index * 2, index * 2 + 3).length > 0
                  ? activeCareer.coreSkills.slice(index * 2, index * 2 + 3)
                  : activeCareer.coreSkills.slice(0, 3));
              const stageProjects =
                step.projectsToComplete ||
                (index === 0
                  ? [`Build 1 introductory portfolio artifact in ${activeCareer.recommendedSubjects[0] || activeCareer.stream}`]
                  : [`Complete 2 practical projects using ${activeCareer.coreSkills.slice(0, 2).join(' & ')}`]);
              const stageCerts = step.certifications || activeCareer.certifications.slice(0, 2);
              const stageExams =
                step.examPrep ||
                (index <= 1 ? activeCareer.entranceExams.slice(0, 3) : ['Portfolio / Internship Assessments']);
              const affordableAlt =
                step.affordableAlternative ||
                (activeCareer.alternativePathways[0]
                  ? `${activeCareer.alternativePathways[0].title} (${activeCareer.alternativePathways[0].estimatedCost})`
                  : activeCareer.costRange.publicOption);

              return (
                <div
                  key={`${step.phase}-${index}`}
                  className="rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-4 dark:border-[#1E293B] dark:bg-[#0B1120]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6] dark:text-[#93C5FD]">
                      {stageLabel} · 0{index + 1}. {step.phase}
                    </span>
                    <span className="font-mono text-xs text-[#475569] tabular-nums dark:text-slate-400">
                      {step.timeline}
                    </span>
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-[#1E293B] dark:text-white">{step.title}</h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-[#334155] dark:text-slate-300">
                    {step.actions.map((act) => (
                      <li key={act} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2E5696] dark:text-[#93C5FD]" />
                        <span>{act}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-3 grid gap-2.5 border-t border-[#E2E8F0] pt-3 text-xs text-[#334155] sm:grid-cols-2 dark:border-[#1E293B] dark:text-slate-300">
                    <div>
                      <strong className="text-[#1E293B] dark:text-white">Qualification Target:</strong> {qualification}
                    </div>
                    <div>
                      <strong className="text-[#1E293B] dark:text-white">Recommended Courses / Subjects:</strong>{' '}
                      {stageCourses.join(', ')}
                    </div>
                    <div>
                      <strong className="text-[#1E293B] dark:text-white">Skills to Develop:</strong>{' '}
                      {stageSkills.join(', ')}
                    </div>
                    <div>
                      <strong className="text-[#1E293B] dark:text-white">Projects & Practical Work:</strong>{' '}
                      {stageProjects.join('; ')}
                    </div>
                    <div>
                      <strong className="text-[#1E293B] dark:text-white">Exam Prep & Certifications:</strong>{' '}
                      {[...stageExams, ...stageCerts].join(' · ')}
                    </div>
                    <div>
                      <strong className="text-[#1E293B] dark:text-white">Affordable Alternative:</strong> {affordableAlt}
                    </div>
                  </div>
                </div>
              );
            })}

            {linkedCourses.length >= 2 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] px-4 py-3 text-xs text-[#4338CA] dark:border-[#334155] dark:bg-[#1E293B] dark:text-indigo-200">
                <span>
                  <strong>Unsure which degree fits best?</strong> Compare {linkedCourses[0].name} and{' '}
                  {linkedCourses[1].name} across fees, syllabus, and practical learning.
                </span>
                <Link
                  to={`/compare-courses?courseA=${encodeURIComponent(linkedCourses[0].id)}&courseB=${encodeURIComponent(
                    linkedCourses[1].id
                  )}`}
                  className="font-semibold text-[#4F46E5] hover:underline dark:text-indigo-300"
                >
                  Compare Degree Courses →
                </Link>
              </div>
            )}

            {includeAlternative && activeCareer.alternativePathways[0] && (
              <div className="rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-4 dark:border-[#1E293B] dark:bg-[#0B1120]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#2E5696] dark:text-[#93C5FD]">
                    Alternative / Budget-Friendly Route
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#2E5696] tabular-nums dark:text-[#93C5FD]">
                    {activeCareer.alternativePathways[0].duration} ·{' '}
                    {activeCareer.alternativePathways[0].estimatedCost}
                    <span className="ml-2 inline-block rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 font-sans text-[10px] font-semibold text-[#92400E]">
                      {t.verifyOnOfficialSite}
                    </span>
                  </span>
                </div>
                <h3 className="mt-1 text-base font-semibold text-[#26457A] dark:text-white">
                  {activeCareer.alternativePathways[0].title}
                </h3>
                <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                  {activeCareer.alternativePathways[0].whenToChoose}
                </p>
                <ul className="mt-2.5 space-y-1 text-sm text-[#2E5696] dark:text-slate-300">
                  {activeCareer.alternativePathways[0].steps.map((s, idx) => (
                    <li key={idx}>
                      {idx + 1}. {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] px-4 py-3 text-xs text-[#2E5696] dark:border-[#1E293B] dark:bg-[#0B1120] dark:text-[#93C5FD]">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 shrink-0 text-[#2E5696] dark:text-[#93C5FD]" />
              <span>
                <strong className="text-[#26457A] dark:text-white">Tuition aid check:</strong> Compare NSP, AICTE
                Pragati/Saksham, and INSPIRE scholarships before choosing colleges.
              </span>
            </div>
            <Link to="/scholarships" className="font-semibold text-[#3B6FB6] hover:underline dark:text-[#93C5FD]">
              Browse Scholarships →
            </Link>
          </div>

          <div className="space-y-4 border-t border-[#E2EBF6] pt-4 dark:border-[#1E293B]">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#334155] dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeAlternative}
                onChange={(e) => setIncludeAlternative(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] accent-[#3B6FB6]"
              />
              <span>Include Alternative / Budget-Friendly Pathway in my saved roadmap</span>
            </label>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-400">
                Personal Goal or Reminder Note (Optional)
              </label>
              <input
                type="text"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="e.g., Check CUET-UG dates and apply for NSP scholarship in October"
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
              />
            </div>

            {message && (
              <div className="rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-3 text-xs text-[#2E5696] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#93C5FD]">
                {message}
              </div>
            )}
            {error && (
              <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  downloadStudentCareerPdf({
                    profile,
                    recommendations,
                    roadmaps: savedRoadmaps,
                    scholarships: SCHOLARSHIPS_CATALOG,
                    language,
                  })
                }
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#2E5696] bg-[#26457A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2E5696]"
              >
                <FileDown className="h-4 w-4 text-[#C9DAF0]" />
                <span>Download Career Report (PDF)</span>
              </button>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#3B6FB6] px-4 py-2 text-sm font-medium text-white hover:bg-[#2E5696] disabled:opacity-60"
              >
                <BookmarkCheck className="h-4 w-4" />
                <span>
                  {saving ? 'Saving Roadmap...' : token ? 'Save Roadmap to My Plan' : 'Sign In / Guest to Save'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Counsellor Action Items + Saved Roadmaps & Progress Checkboxes */}
        <div className="space-y-4 lg:col-span-5">
          {counsellorActions.length > 0 && (
            <div className="space-y-3 rounded-xl border border-[#C9DAF0] bg-[#F4F7FB] p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#26457A] dark:text-[#93C5FD]">
                  Counsellor Action Items
                </h3>
                <span className="font-mono text-xs text-[#2E5696] tabular-nums dark:text-[#93C5FD]">
                  {counsellorActions.filter((a) => a.item.completed).length}/{counsellorActions.length} done
                </span>
              </div>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Personalized next steps shared by your school counsellor. Check them off as you complete them.
              </p>
              <div className="space-y-2">
                {counsellorActions.map(({ requestId, ref, careerTitle, item }) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleCounsellorAction(requestId, item.id, !item.completed)}
                    className={`flex w-full items-start gap-2.5 rounded-lg border px-3 py-2 text-left text-xs transition ${
                      item.completed
                        ? 'border-[#C9DAF0] bg-white/80 text-[#2E5696] dark:border-[#334155] dark:bg-[#0B1120] dark:text-[#93C5FD]'
                        : 'border-[#E2E8F0] bg-white text-[#1E293B] hover:border-[#3B6FB6] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-200'
                    }`}
                  >
                    {item.completed ? (
                      <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#2E5696]" />
                    ) : (
                      <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" />
                    )}
                    <div>
                      <p className={item.completed ? 'line-through' : 'font-medium'}>{item.text}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#475569] dark:text-slate-400">
                        Ref {ref}
                        {careerTitle ? ` · ${careerTitle}` : ''}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#1E293B] dark:text-white">Saved Roadmaps & Milestones</h3>
              <span className="font-mono text-xs text-[#475569] tabular-nums dark:text-slate-400">
                {savedRoadmaps.length} saved
              </span>
            </div>
            {savedRoadmaps.length === 0 ? (
              <div className="space-y-2 py-6 text-center">
                <Route className="mx-auto h-7 w-7 text-[#64748B]" />
                <p className="text-sm text-[#475569] dark:text-slate-400">
                  No saved roadmaps yet. Save a pathway on the left to tick off completed steps and track readiness
                  milestones.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {savedRoadmaps.map((rm) => {
                  const completedCount = rm.completedSteps?.length || 0;
                  const totalCount = rm.steps.length;
                  const pct = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);
                  const badge = getCompletionLabel(completedCount, totalCount);

                  return (
                    <div
                      key={rm.id}
                      className="space-y-3 rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-4 dark:border-[#1E293B] dark:bg-[#0B1120]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-sm font-semibold text-[#1E293B] dark:text-white">
                            {rm.careerTitle}
                          </span>
                          <p className="mt-0.5 text-[11px] font-semibold text-[#3B6FB6] dark:text-[#93C5FD]">
                            Milestone Status: {badge}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-[#2E5696] tabular-nums dark:text-[#93C5FD]">
                          {completedCount}/{totalCount} ({pct}%)
                        </span>
                      </div>

                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2EBF6] dark:bg-[#1E293B]">
                        <div className="h-full rounded-full bg-[#3B6FB6] transition-all" style={{ width: `${pct}%` }} />
                      </div>

                      {rm.customNote && (
                        <p className="text-xs italic text-[#475569] dark:text-slate-400">Note: {rm.customNote}</p>
                      )}

                      <div className="space-y-1.5 border-t border-[#E2EBF6] pt-2.5 dark:border-[#1E293B]">
                        {rm.steps.map((st, idx) => {
                          const done = (rm.completedSteps || []).includes(idx);
                          return (
                            <button
                              key={`${rm.id}-${idx}`}
                              type="button"
                              onClick={() => toggleMilestone(rm, idx)}
                              className={`flex w-full items-start gap-2 rounded-md border px-2 py-1.5 text-left text-xs transition ${
                                done
                                  ? 'border-[#C9DAF0] bg-[#F4F7FB] text-[#2E5696] dark:border-[#3B6FB6] dark:bg-[#1E293B] dark:text-[#93C5FD]'
                                  : 'border-[#E2E8F0] bg-white text-[#1E293B] hover:border-[#3B6FB6] dark:border-[#334155] dark:bg-[#111A2E] dark:text-slate-200'
                              }`}
                            >
                              {done ? (
                                <CheckSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2E5696]" />
                              ) : (
                                <Square className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#64748B]" />
                              )}
                              <span className={done ? 'line-through' : ''}>
                                <strong>{st.phase}:</strong> {st.title}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <p className="text-[11px] text-[#475569] tabular-nums dark:text-slate-400">
                        Saved {new Date(rm.createdAt).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
