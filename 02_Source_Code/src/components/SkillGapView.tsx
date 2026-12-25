import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckSquare,
  ExternalLink,
  GitCompare,
  GraduationCap,
  Layers,
  Plus,
  Route,
  Square,
  X,
} from 'lucide-react';
import { pathfinderApi } from '../api/client';
import { COURSES_CATALOG } from '../data/courses';
import { UI_TRANSLATIONS } from '../i18n/translations';
import { CareerItem, CourseItem, LanguageCode, StudentProfile } from '../types/pathfinder';

interface Props {
  careers: CareerItem[];
  language: LanguageCode;
  initialCareerId?: string;
  studentToken?: string | null;
  profile?: StudentProfile | null;
  onProfileUpdated?: (profile: StudentProfile) => void;
  onOpenCourseDetails?: (course: CourseItem) => void;
}

export const SkillGapView: React.FC<Props> = ({
  careers,
  language,
  initialCareerId,
  studentToken,
  profile,
  onProfileUpdated,
  onOpenCourseDetails,
}) => {
  const t = UI_TRANSLATIONS[language];
  const [searchParams] = useSearchParams();
  const careerParam = searchParams.get('career');

  const [selectedCareerId, setSelectedCareerId] = useState<string>(
    (careerParam && careers.some((c) => c.id === careerParam) ? careerParam : '') ||
      initialCareerId ||
      careers[0]?.id ||
      'ai-data-science'
  );
  const [tickedSkillsMap, setTickedSkillsMap] = useState<Record<string, string[]>>(
    profile?.skillProgress || {}
  );
  const [customSkills, setCustomSkills] = useState<string[]>(profile?.customSkills || []);
  const [customInput, setCustomInput] = useState('');

  useEffect(() => {
    if (careerParam && careers.some((c) => c.id === careerParam)) {
      setSelectedCareerId(careerParam);
    } else if (initialCareerId) {
      setSelectedCareerId(initialCareerId);
    }
  }, [careerParam, initialCareerId, careers]);

  useEffect(() => {
    if (profile?.skillProgress) {
      setTickedSkillsMap(profile.skillProgress);
    }
    if (profile?.customSkills) {
      setCustomSkills(profile.customSkills);
    }
  }, [profile?.skillProgress, profile?.customSkills]);

  const selectedCareer = useMemo(
    () => careers.find((c) => c.id === selectedCareerId) || careers[0],
    [careers, selectedCareerId]
  );

  const tickedSkills = selectedCareer ? tickedSkillsMap[selectedCareer.id] || [] : [];

  const analysis = useMemo(() => {
    if (!selectedCareer) {
      return { total: 0, completed: [] as string[], missing: [] as string[], readiness: 0, customMatched: [] as string[] };
    }
    const core = selectedCareer.coreSkills || [];
    const tickedSet = new Set(tickedSkills);
    const customLower = customSkills.map((s) => s.toLowerCase());
    const completed = core.filter(
      (s) =>
        tickedSet.has(s) ||
        customLower.some((cs) => s.toLowerCase().includes(cs) || cs.includes(s.toLowerCase()))
    );
    const missing = core.filter((s) => !completed.includes(s));
    const customMatched = customSkills.filter((cs) =>
      core.some((s) => s.toLowerCase().includes(cs.toLowerCase()) || cs.toLowerCase().includes(s.toLowerCase()))
    );
    const readiness = core.length === 0 ? 0 : Math.round((completed.length / core.length) * 100);
    return { total: core.length, completed, missing, readiness, customMatched };
  }, [selectedCareer, tickedSkills, customSkills]);

  const recommendedCourses = useMemo(() => {
    if (!selectedCareer) return [];
    const direct = COURSES_CATALOG.filter((c) => c.relatedCareerIds.includes(selectedCareer.id));
    if (direct.length >= 2) return direct.slice(0, 4);
    const missingWords = analysis.missing
      .join(' ')
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 3);
    const extra = COURSES_CATALOG.filter((c) => {
      if (direct.some((d) => d.id === c.id)) return false;
      const hay = `${c.name} ${c.skillsDeveloped.join(' ')} ${c.syllabusSubjects.join(' ')}`.toLowerCase();
      return missingWords.some((w) => hay.includes(w));
    });
    return [...direct, ...extra].slice(0, 4);
  }, [selectedCareer, analysis.missing]);

  const toggleSkill = (skill: string) => {
    if (!selectedCareer) return;
    const current = tickedSkillsMap[selectedCareer.id] || [];
    const exists = current.includes(skill);
    const nextSkills = exists ? current.filter((s) => s !== skill) : [...current, skill];
    const nextMap = {
      ...tickedSkillsMap,
      [selectedCareer.id]: nextSkills,
    };
    setTickedSkillsMap(nextMap);
    if (profile && onProfileUpdated) {
      onProfileUpdated({ ...profile, skillProgress: nextMap });
    }
    if (studentToken) {
      pathfinderApi
        .saveSkillProgress(studentToken, selectedCareer.id, nextSkills)
        .then((res) => {
          if (res.profile && onProfileUpdated) {
            onProfileUpdated(res.profile);
          }
        })
        .catch(() => {});
    }
  };

  const handleAddCustomSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customInput.trim();
    if (!cleaned) return;
    if (customSkills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setCustomInput('');
      return;
    }
    const nextCustom = [...customSkills, cleaned].slice(0, 30);
    setCustomSkills(nextCustom);
    setCustomInput('');
    if (profile && onProfileUpdated) {
      onProfileUpdated({ ...profile, customSkills: nextCustom });
    }
    if (studentToken) {
      pathfinderApi
        .updatePreferences(studentToken, { customSkills: nextCustom })
        .then((res) => {
          if (res.profile && onProfileUpdated) onProfileUpdated(res.profile);
        })
        .catch(() => {});
    }
  };

  const handleRemoveCustomSkill = (skill: string) => {
    const nextCustom = customSkills.filter((s) => s !== skill);
    setCustomSkills(nextCustom);
    if (profile && onProfileUpdated) {
      onProfileUpdated({ ...profile, customSkills: nextCustom });
    }
    if (studentToken) {
      pathfinderApi
        .updatePreferences(studentToken, { customSkills: nextCustom })
        .then((res) => {
          if (res.profile && onProfileUpdated) onProfileUpdated(res.profile);
        })
        .catch(() => {});
    }
  };

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (analysis.readiness / 100) * circumference;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6] dark:text-[#93C5FD]">
          Skill Readiness & Personalized Development Plan
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[#1E293B] dark:text-white">{t.skillsTitle}</h1>
        <p className="mt-1.5 text-sm text-[#475569] dark:text-slate-300">
          Select a target career, add skills you already know, benchmark against required skills, and discover
          courses plus zero-fee NPTEL/SWAYAM modules to close any gap.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="skill-career-select" className="block text-xs font-semibold text-[#1E293B] dark:text-white">
              Target Career ({careers.length} pathways)
            </label>
            <select
              id="skill-career-select"
              value={selectedCareer?.id || ''}
              onChange={(e) => setSelectedCareerId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-sm font-medium text-[#1E293B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
            >
              {careers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.category} · {c.stream})
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={handleAddCustomSkill}>
            <label htmlFor="custom-skill-input" className="block text-xs font-semibold text-[#1E293B] dark:text-white">
              Add Your Existing Skills (Auto-Matches Target Career)
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="custom-skill-input"
                type="text"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="e.g., Python, Excel, Figma, Public Speaking..."
                className="flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#2E5696] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#26457A]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Skill</span>
              </button>
            </div>
          </form>
        </div>

        {customSkills.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E2EBF6] pt-3 dark:border-[#1E293B]">
            <span className="text-xs font-semibold text-[#475569] dark:text-slate-400">Your Added Skills:</span>
            {customSkills.map((sk) => (
              <span
                key={sk}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] px-2.5 py-1 text-xs font-medium text-[#2E5696] dark:border-[#334155] dark:bg-[#0B1120] dark:text-[#93C5FD]"
              >
                <span>{sk}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveCustomSkill(sk)}
                  aria-label={`Remove skill ${sk}`}
                  className="text-[#64748B] hover:text-[#1E293B] dark:hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {selectedCareer && (
        <>
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Required Skills Checklist */}
            <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7 dark:border-[#1E293B] dark:bg-[#111A2E]">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
                  1. Required Skills Checklist ({selectedCareer.title})
                </h2>
                <span className="font-mono text-xs font-semibold text-[#475569] tabular-nums dark:text-slate-400">
                  {analysis.completed.length}/{analysis.total} covered
                </span>
              </div>

              <div className="space-y-2">
                {selectedCareer.coreSkills.map((skill) => {
                  const checked = analysis.completed.includes(skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => toggleSkill(skill)}
                      className={`flex w-full items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left text-sm transition ${
                        checked
                          ? 'border-[#C9DAF0] bg-[#F4F7FB] font-semibold text-[#2E5696] dark:border-[#3B6FB6] dark:bg-[#1E293B] dark:text-[#93C5FD]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#1E293B] hover:border-[#3B6FB6] hover:bg-white dark:border-[#1E293B] dark:bg-[#0B1120] dark:text-slate-200'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-[#2E5696] dark:text-[#93C5FD]" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-[#64748B]" />
                      )}
                      <span>{skill}</span>
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-[#E2EBF6] pt-4 text-xs text-[#475569] dark:border-[#1E293B] dark:text-slate-400">
                <strong className="text-[#1E293B] dark:text-white">Target Certifications:</strong>{' '}
                {selectedCareer.certifications?.join(' · ') || 'Foundation coursework'}
              </div>
            </div>

            {/* Visual Readiness SVG Gauge + Missing Skills */}
            <div className="space-y-5 lg:col-span-5">
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#475569] dark:text-slate-400">
                  Skill Readiness Visualization
                </p>

                <div className="mt-4 flex items-center gap-5">
                  <svg width="108" height="108" viewBox="0 0 108 108" role="img" aria-label={`Skill readiness ${analysis.readiness}%`}>
                    <circle cx="54" cy="54" r={radius} fill="none" stroke="#E2EBF6" strokeWidth="10" />
                    <circle
                      cx="54"
                      cy="54"
                      r={radius}
                      fill="none"
                      stroke="#3B6FB6"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      transform="rotate(-90 54 54)"
                    />
                    <text
                      x="54"
                      y="59"
                      textAnchor="middle"
                      fontSize="20"
                      fontWeight="700"
                      fill="#2E5696"
                      className="font-mono"
                    >
                      {analysis.readiness}%
                    </text>
                  </svg>

                  <div className="space-y-1.5 text-xs">
                    <p className="font-bold text-[#1E293B] dark:text-white">{selectedCareer.title}</p>
                    <p className="text-[#334155] tabular-nums dark:text-slate-300">
                      Covered Skills: <strong>{analysis.completed.length}</strong>
                    </p>
                    <p className="text-[#475569] tabular-nums dark:text-slate-400">
                      Skills to Build: <strong>{analysis.missing.length}</strong>
                    </p>
                  </div>
                </div>

                {/* Progress Comparison Bar */}
                <div className="mt-4 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#475569] tabular-nums dark:text-slate-400">
                    <span>Ready ({analysis.completed.length})</span>
                    <span>Gap ({analysis.missing.length})</span>
                  </div>
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#E2EBF6] dark:bg-[#1E293B]">
                    <div className="h-full bg-[#3B6FB6] transition-all" style={{ width: `${analysis.readiness}%` }} />
                    <div
                      className="h-full bg-[#CBD5E1] dark:bg-[#334155]"
                      style={{ width: `${100 - analysis.readiness}%` }}
                    />
                  </div>
                </div>

                <div className="mt-5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E293B] dark:text-white">
                    Missing Skills to Focus On ({analysis.missing.length})
                  </h3>
                  {analysis.missing.length === 0 ? (
                    <p className="mt-2 text-xs font-semibold text-[#2E5696] dark:text-[#93C5FD]">
                      Strong foundation! Every starter skill is covered—focus on real projects, internships, and entrance
                      tests next.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-xs text-[#334155] dark:text-slate-300">
                      {analysis.missing.map((m) => (
                        <li key={m} className="flex items-start gap-2">
                          <span className="font-semibold text-[#3B6FB6]" aria-hidden="true">
                            →
                          </span>
                          <span>{m}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
                <div className="flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-[#3B6FB6]" />
                  <h3 className="text-sm font-bold text-[#1E293B] dark:text-white">Free Open Learning Sources</h3>
                </div>
                <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                  Verified Indian open portals (SWAYAM, NPTEL, official curricula) to learn missing skills at zero fee:
                </p>
                <div className="mt-3 space-y-2.5">
                  {selectedCareer.freeLearningSources?.map((src) => (
                    <a
                      key={src.title}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs hover:border-[#3B6FB6] hover:bg-white dark:border-[#1E293B] dark:bg-[#0B1120] dark:hover:bg-[#1E293B]"
                    >
                      <div>
                        <p className="font-semibold text-[#1E293B] dark:text-white">{src.title}</p>
                        <p className="text-[11px] text-[#475569] dark:text-slate-400">{src.provider}</p>
                      </div>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#3B6FB6]" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Recommended Courses & Skill Development Roadmap */}
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[#4F46E5]" />
                  <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
                    Recommended Courses to Bridge Skill Gaps
                  </h2>
                </div>
                <Link to="/courses" className="text-xs font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]">
                  Explore Catalog →
                </Link>
              </div>
              <div className="space-y-2.5">
                {recommendedCourses.map((course) => (
                  <div
                    key={course.id}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs sm:flex-row sm:items-center dark:border-[#1E293B] dark:bg-[#0B1120]"
                  >
                    <div>
                      <p className="font-bold text-[#1E293B] dark:text-white">{course.name}</p>
                      <p className="mt-0.5 text-[11px] text-[#475569] dark:text-slate-400">
                        Builds: {course.skillsDeveloped.slice(0, 3).join(', ')}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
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
                        className="inline-flex items-center gap-1 font-semibold text-[#4F46E5] hover:underline dark:text-indigo-300"
                      >
                        <GitCompare className="h-3 w-3" />
                        <span>Compare</span>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Route className="h-4 w-4 text-[#2E5696]" />
                  <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
                    Skill Development Roadmap
                  </h2>
                </div>
                <Link
                  to={`/roadmap?career=${encodeURIComponent(selectedCareer.id)}`}
                  className="text-xs font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
                >
                  Full Career Roadmap →
                </Link>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#1E293B] dark:bg-[#0B1120]">
                  <p className="font-bold text-[#2E5696] dark:text-[#93C5FD]">Phase 1 · Beginner Foundation</p>
                  <p className="mt-1 text-[#334155] dark:text-slate-300">
                    Start with{' '}
                    {analysis.missing.slice(0, 2).join(' & ') || selectedCareer.coreSkills[0] || 'core concepts'} via
                    SWAYAM/NPTEL free modules and NCERT/subject basics.
                  </p>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#1E293B] dark:bg-[#0B1120]">
                  <p className="font-bold text-[#2E5696] dark:text-[#93C5FD]">Phase 2 · Applied Mini-Projects</p>
                  <p className="mt-1 text-[#334155] dark:text-slate-300">
                    Practice{' '}
                    {analysis.missing.slice(2, 4).join(' & ') || selectedCareer.coreSkills.slice(0, 2).join(' & ')}{' '}
                    through 2 hands-on case studies, lab assignments, or open datasets.
                  </p>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#1E293B] dark:bg-[#0B1120]">
                  <p className="font-bold text-[#4F46E5] dark:text-indigo-300">Phase 3 · Certification & Readiness</p>
                  <p className="mt-1 text-[#334155] dark:text-slate-300">
                    Complete {selectedCareer.certifications[0] || 'an industry-aligned certificate'} and prepare for{' '}
                    {selectedCareer.entranceExams.slice(0, 2).join(' / ')}.
                  </p>
                </div>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
};
