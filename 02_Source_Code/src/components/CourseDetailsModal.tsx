import React, { useEffect } from 'react';
import {
  Award,
  Bookmark,
  BookmarkCheck,
  Briefcase,
  Building2,
  Clock,
  ExternalLink,
  GitCompare,
  GraduationCap,
  Layers,
  Star,
  X,
} from 'lucide-react';
import { CourseItem } from '../types/pathfinder';

interface Props {
  course: CourseItem | null;
  isSaved: boolean;
  onClose: () => void;
  onToggleSave: (courseId: string) => void;
  onCompare: (courseId: string) => void;
}

export function formatDifficultyLabel(suitability: CourseItem['beginnerSuitability']): string {
  if (suitability === 'high') return 'Beginner Friendly';
  if (suitability === 'moderate') return 'Moderate';
  return 'Competitive';
}

export const CourseDetailsModal: React.FC<Props> = ({
  course,
  isSaved,
  onClose,
  onToggleSave,
  onCompare,
}) => {
  useEffect(() => {
    if (!course) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [course, onClose]);

  if (!course) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl dark:border-[#1E293B] dark:bg-[#0F172A] dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#1E293B]">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6] dark:text-[#93C5FD]">
              {course.level} · {formatDifficultyLabel(course.beginnerSuitability)}
            </p>
            <h2 id="course-modal-title" className="text-xl font-bold text-[#1E293B] dark:text-white">
              {course.name}
            </h2>
            <p className="text-xs text-[#475569] dark:text-slate-400">{course.degreeOrQualification}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close course details"
            className="rounded-lg border border-[#E2E8F0] p-2 text-[#475569] hover:bg-[#F8FAFC] dark:border-[#334155] dark:text-slate-300 dark:hover:bg-[#1E293B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5 text-sm">
          <p className="leading-relaxed text-[#334155] dark:text-slate-300">{course.summary}</p>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#1E293B] dark:bg-[#111A2E]">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2E5696] dark:text-[#93C5FD]">
                <Clock className="h-3.5 w-3.5" />
                <span>Duration</span>
              </div>
              <p className="mt-1 text-xs font-medium text-[#1E293B] dark:text-slate-200">{course.duration}</p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#1E293B] dark:bg-[#111A2E]">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2E5696] dark:text-[#93C5FD]">
                <Building2 className="h-3.5 w-3.5" />
                <span>Govt Fees (Approx.)</span>
              </div>
              <p className="mt-1 text-xs font-medium text-[#1E293B] dark:text-slate-200">
                {course.approxFees.govtEstimate}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#1E293B] dark:bg-[#111A2E]">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2E5696] dark:text-[#93C5FD]">
                <Star className="h-3.5 w-3.5" />
                <span>Curated Score</span>
              </div>
              <p className="mt-1 text-xs font-medium text-[#1E293B] tabular-nums dark:text-slate-200">
                {course.curatedRatingSummary
                  ? `${course.curatedRatingSummary.averageRating.toFixed(1)} / 5 (${course.curatedRatingSummary.reviewCount} reviews)`
                  : `Practical ${course.practicalFocusScore}/10`}
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-[#E2E8F0] p-4 dark:border-[#1E293B] dark:bg-[#111A2E]/60">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#26457A] dark:text-[#93C5FD]">
                <GraduationCap className="h-3.5 w-3.5" />
                <span>Eligibility & Entrance Exams</span>
              </h3>
              <p className="text-xs text-[#334155] dark:text-slate-300">
                <strong>Eligibility:</strong> {course.eligibility}
              </p>
              <p className="text-xs text-[#334155] dark:text-slate-300">
                <strong>Exams:</strong> {course.entranceExams.join(', ')}
              </p>
              <p className="text-xs text-[#334155] dark:text-slate-300">
                <strong>Institutions:</strong> {course.institutions.join(', ')}
              </p>
            </div>

            <div className="space-y-2 rounded-xl border border-[#E2E8F0] p-4 dark:border-[#1E293B] dark:bg-[#111A2E]/60">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#26457A] dark:text-[#93C5FD]">
                <Layers className="h-3.5 w-3.5" />
                <span>Tuition & Govt vs Private Note</span>
              </h3>
              <p className="text-xs text-[#334155] dark:text-slate-300">
                <strong>Private Estimate:</strong> {course.approxFees.privateEstimate}
              </p>
              <p className="text-xs text-[#334155] dark:text-slate-300">{course.govtVsPrivateSummary}</p>
              <p className="text-[11px] italic text-[#64748B] dark:text-slate-400">
                {course.approxFees.feeVerifiedNote}
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E293B] dark:text-slate-200">
                Core Syllabus Subjects
              </h3>
              <ul className="mt-2 space-y-1 text-xs text-[#475569] dark:text-slate-300">
                {course.syllabusSubjects.map((sub) => (
                  <li key={sub}>• {sub}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E293B] dark:text-slate-200">
                Skills & Certifications
              </h3>
              <p className="mt-2 text-xs text-[#475569] dark:text-slate-300">
                <strong>Skills:</strong> {course.skillsDeveloped.join(' · ')}
              </p>
              <p className="mt-1.5 text-xs text-[#475569] dark:text-slate-300">
                <strong>Certifications:</strong> {course.availableCertifications.join(' · ')}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#C9DAF0] bg-[#F4F7FB] p-4 dark:border-[#1E293B] dark:bg-[#111A2E]">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#26457A] dark:text-[#93C5FD]">
              <Briefcase className="h-3.5 w-3.5" />
              <span>Practical Learning, Careers & Higher Education</span>
            </div>
            <p className="mt-1.5 text-xs text-[#334155] dark:text-slate-300">{course.internshipAndPractical}</p>
            <p className="mt-2 text-xs text-[#334155] dark:text-slate-300">
              <strong>Career Roles:</strong> {course.careerOpportunities.join(', ')}
            </p>
            <p className="mt-1 text-xs text-[#334155] dark:text-slate-300">
              <strong>Higher Studies:</strong> {course.higherEducationOptions.join(', ')}
            </p>
          </div>

          {course.sourceUrls.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569] dark:text-slate-400">
              <span className="inline-flex items-center gap-1 font-semibold">
                <Award className="h-3.5 w-3.5 text-[#3B6FB6]" />
                Official Portals ({course.lastVerified}):
              </span>
              {course.sourceUrls.map((url) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#2E5696] hover:underline dark:text-[#93C5FD]"
                >
                  <span>{url.replace(/^https?:\/\//, '').split('/')[0]}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4 dark:border-[#1E293B]">
          <button
            type="button"
            onClick={() => onToggleSave(course.id)}
            className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition ${
              isSaved
                ? 'border-[#2E5696] bg-[#EEF2FF] text-[#2E5696] dark:border-[#3B6FB6] dark:bg-[#1E293B] dark:text-[#93C5FD]'
                : 'border-[#CBD5E1] bg-white text-[#1E293B] hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#1E293B] dark:text-slate-200'
            }`}
          >
            {isSaved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
            <span>{isSaved ? 'Saved to Wishlist' : 'Add to Wishlist'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-xs font-medium text-[#475569] hover:bg-[#F8FAFC] dark:border-[#334155] dark:text-slate-300 dark:hover:bg-[#1E293B]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onCompare(course.id);
                onClose();
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#3B6FB6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2E5696]"
            >
              <GitCompare className="h-4 w-4" />
              <span>Compare This Course</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
