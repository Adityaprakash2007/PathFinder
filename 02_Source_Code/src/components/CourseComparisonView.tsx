import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  Bookmark,
  BookmarkCheck,
  Check,
  Compass,
  FileDown,
  History,
  Link2,
  MessageSquare,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { pathfinderApi } from '../api/client';
import { COURSES_CATALOG } from '../data/courses';
import {
  CategorizedCourseRecommendations,
  CourseComparisonResult,
  CourseItem,
  CourseRecommendation,
  CourseReview,
  LanguageCode,
  SavedComparison,
  StudentProfile,
} from '../types/pathfinder';
import { downloadCourseComparisonPdf } from '../utils/pdfReport';
import { MarkdownMessage } from './MarkdownMessage';

interface Props {
  studentToken: string | null;
  profile: StudentProfile | null;
  language: LanguageCode;
  onProfileUpdated: (profile: StudentProfile) => void;
  onOpenOnboarding?: () => void;
}

const POPULAR_PAIRS: Array<{ label: string; courseAId: string; courseBId: string }> = [
  { label: 'BCA vs B.Sc. Computer Science', courseAId: 'bca', courseBId: 'bsc-cs' },
  { label: 'B.Tech CSE vs IITM BS Data Science', courseAId: 'btech-cse', courseBId: 'iitm-bs-data-science' },
  { label: 'B.Com (Hons) vs BBA', courseAId: 'bcom-hons', courseBId: 'bba' },
  { label: 'MBBS vs B.Sc. Nursing / Allied', courseAId: 'mbbs', courseBId: 'bsc-nursing-allied' },
  { label: 'Polytechnic Diploma vs Govt ITI', courseAId: 'polytechnic-diploma', courseBId: 'govt-iti-nsqf' },
];

type RecCategoryTab =
  | 'topMatches'
  | 'affordable'
  | 'beginnerFriendly'
  | 'govtCollege'
  | 'emergingTech'
  | 'alternativePathway'
  | 'skillVocational';

const CATEGORY_TABS: Array<{ id: RecCategoryTab; label: string }> = [
  { id: 'topMatches', label: 'Top Profile Matches' },
  { id: 'affordable', label: 'Best Affordable Options' },
  { id: 'beginnerFriendly', label: 'Beginner-Friendly' },
  { id: 'govtCollege', label: 'Govt College Options' },
  { id: 'emergingTech', label: 'Emerging Tech' },
  { id: 'alternativePathway', label: 'Alternative Pathways' },
  { id: 'skillVocational', label: 'Skill & Vocational' },
];

function deriveProsAndCons(course: CourseItem): { advantages: string[]; disadvantages: string[] } {
  const advantages: string[] = [];
  const disadvantages: string[] = [];

  if (course.affordabilityScore >= 7) {
    advantages.push(`Strong public affordability (${course.approxFees.govtEstimate}).`);
  } else {
    disadvantages.push(`Higher tuition burden outside subsidized govt seats (${course.approxFees.privateEstimate}).`);
  }

  if (course.practicalFocusScore >= 8) {
    advantages.push(`High applied lab/project depth (${course.practicalFocusScore}/10) with ${course.skillsDeveloped.slice(0, 2).join(' & ')}.`);
  } else {
    disadvantages.push(`More theory-oriented curriculum (${course.practicalFocusScore}/10 practical score); requires extra self-projects.`);
  }

  if (course.breadthScore >= 8) {
    advantages.push(`Wide outcomes across ${course.careerOpportunities.slice(0, 2).join(', ')} and ${course.higherEducationOptions[0] || 'PG options'}.`);
  }

  if (course.beginnerSuitability === 'high') {
    advantages.push(`Beginner-friendly entry (${course.eligibility}).`);
  } else if (course.beginnerSuitability === 'challenging') {
    disadvantages.push(`Competitive admission filter (${course.entranceExams.slice(0, 2).join(' / ') || 'Merit cutoff'}).`);
  } else {
    disadvantages.push(`Moderate academic rigour requiring steady preparation (${course.entranceExams[0] || 'subject foundation'}).`);
  }

  if (course.govtVsPrivateSummary) {
    disadvantages.push(course.govtVsPrivateSummary);
  }

  return {
    advantages: advantages.slice(0, 4),
    disadvantages: disadvantages.slice(0, 4),
  };
}

export const CourseComparisonView: React.FC<Props> = ({
  studentToken,
  profile,
  language,
  onProfileUpdated,
  onOpenOnboarding,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [courses, setCourses] = useState<CourseItem[]>(COURSES_CATALOG);

  const initialA = searchParams.get('courseA') || 'bca';
  const initialB = searchParams.get('courseB') || 'bsc-cs';
  const shareParam = searchParams.get('share') || '';

  const [courseAId, setCourseAId] = useState<string>(initialA);
  const [courseBId, setCourseBId] = useState<string>(initialB === initialA ? 'btech-cse' : initialB);
  const [searchA, setSearchA] = useState('');
  const [searchB, setSearchB] = useState('');

  const [comparison, setComparison] = useState<CourseComparisonResult | null>(null);
  const [comparing, setComparing] = useState(false);
  const [compareError, setCompareError] = useState('');
  const [sharedNotice, setSharedNotice] = useState('');

  const [saveNotes, setSaveNotes] = useState('');
  const [savingComparison, setSavingComparison] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState('');
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);
  const [savedHistory, setSavedHistory] = useState<SavedComparison[]>([]);

  // Categorized Smart Recommendations & Filterable Explorer
  const [categorizedRecs, setCategorizedRecs] = useState<CategorizedCourseRecommendations | null>(null);
  const [activeRecTab, setActiveRecTab] = useState<RecCategoryTab>('topMatches');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogLevel, setCatalogLevel] = useState('all');
  const [catalogBudget, setCatalogBudget] = useState('all');

  // Reviews Panel
  const [reviewCourseId, setReviewCourseId] = useState<string>(initialA);
  const [reviews, setReviews] = useState<CourseReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewerType, setReviewerType] = useState<'Student' | 'Alumni'>('Student');
  const [reviewPros, setReviewPros] = useState('');
  const [reviewCons, setReviewCons] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState('');

  // Course Recommendation Assistant
  const [assistantQ, setAssistantQ] = useState('');
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantReply, setAssistantReply] = useState<{
    answer: string;
    recommendedCourseIds: string[];
    fallbackUsed: boolean;
  } | null>(null);
  const [assistantError, setAssistantError] = useState('');

  const savedCourseIds = profile?.savedCourseIds || [];

  useEffect(() => {
    pathfinderApi
      .listCourses()
      .then((res) => {
        if (res.courses.length > 0) setCourses(res.courses);
      })
      .catch(() => {});
  }, []);

  // Load shared report if ?share= is provided
  useEffect(() => {
    if (!shareParam) {
      setSharedNotice('');
      return;
    }
    let active = true;
    pathfinderApi
      .getSharedComparison(shareParam)
      .then((res) => {
        if (!active) return;
        const shared = res.comparison;
        if (shared.type === 'course') {
          const snap = shared.snapshot as CourseComparisonResult;
          setComparison(snap);
          setCourseAId(snap.courseA.id);
          setCourseBId(snap.courseB.id);
          setSharedNotice(
            `Viewing shared read-only Course Comparison Report (${snap.courseA.name} vs ${snap.courseB.name}) created ${new Date(
              shared.createdAt
            ).toLocaleDateString('en-IN')}.`
          );
        }
      })
      .catch(() => {
        if (active) setCompareError('Shared comparison report was not found or expired.');
      });
    return () => {
      active = false;
    };
  }, [shareParam]);

  // Sync URL courseA / courseB params on navigation
  useEffect(() => {
    const qA = searchParams.get('courseA');
    const qB = searchParams.get('courseB');
    if (qA && courses.some((c) => c.id === qA)) setCourseAId(qA);
    if (qB && courses.some((c) => c.id === qB) && qB !== qA) setCourseBId(qB);
  }, [searchParams, courses]);

  // Run side-by-side comparison whenever Course A, Course B, or student profile updates
  useEffect(() => {
    if (shareParam) return;
    if (!courseAId || !courseBId) return;
    if (courseAId === courseBId) {
      setCompareError('Please choose two different courses to compare.');
      return;
    }
    let active = true;
    setComparing(true);
    setCompareError('');
    pathfinderApi
      .compareCourses(courseAId, courseBId, studentToken, profile || undefined)
      .then((res) => {
        if (active) setComparison(res.comparison);
      })
      .catch((err) => {
        if (active) setCompareError(err instanceof Error ? err.message : 'Unable to compare courses.');
      })
      .finally(() => {
        if (active) setComparing(false);
      });
    return () => {
      active = false;
    };
  }, [courseAId, courseBId, studentToken, profile?.grade, profile?.stream, profile?.budgetTier, profile?.riasecResult, shareParam]);

  // Load categorized course recommendations
  useEffect(() => {
    let active = true;
    pathfinderApi
      .getCourseRecommendations(studentToken, {
        grade: profile?.grade,
        stream: profile?.stream,
        budgetTier: profile?.budgetTier,
      })
      .then((res) => {
        if (active) setCategorizedRecs(res.recommendations);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [studentToken, profile?.grade, profile?.stream, profile?.budgetTier, profile?.riasecResult, profile?.shortlistedCareerIds]);

  // Load saved comparison history
  useEffect(() => {
    if (!studentToken) {
      setSavedHistory([]);
      return;
    }
    pathfinderApi
      .listComparisons(studentToken)
      .then((res) => setSavedHistory(res.comparisons.filter((c) => c.type === 'course')))
      .catch(() => {});
  }, [studentToken]);

  // Keep review panel course synced cleanly
  useEffect(() => {
    if (reviewCourseId !== courseAId && reviewCourseId !== courseBId) {
      setReviewCourseId(courseAId);
    }
  }, [courseAId, courseBId, reviewCourseId]);

  useEffect(() => {
    if (!reviewCourseId) return;
    let active = true;
    setLoadingReviews(true);
    pathfinderApi
      .listCourseReviews(reviewCourseId)
      .then((res) => {
        if (active) setReviews(res.reviews);
      })
      .catch(() => {
        if (active) setReviews([]);
      })
      .finally(() => {
        if (active) setLoadingReviews(false);
      });
    return () => {
      active = false;
    };
  }, [reviewCourseId]);

  const filteredOptionsA = useMemo(() => {
    const q = searchA.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.degreeOrQualification.toLowerCase().includes(q) ||
        c.streamTags.join(' ').toLowerCase().includes(q) ||
        c.id === courseAId
    );
  }, [courses, searchA, courseAId]);

  const filteredOptionsB = useMemo(() => {
    const q = searchB.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.degreeOrQualification.toLowerCase().includes(q) ||
        c.streamTags.join(' ').toLowerCase().includes(q) ||
        c.id === courseBId
    );
  }, [courses, searchB, courseBId]);

  const handlePickPair = (nextA: string, nextB: string) => {
    setSharedNotice('');
    setSaveFeedback('');
    setCourseAId(nextA);
    setCourseBId(nextB);
    setSearchParams({ courseA: nextA, courseB: nextB });
  };

  const handleSwap = () => {
    handlePickPair(courseBId, courseAId);
  };

  const handleToggleWishlist = async (courseId: string) => {
    if (!studentToken) {
      onOpenOnboarding?.();
      return;
    }
    try {
      const res = await pathfinderApi.toggleSavedCourse(studentToken, courseId);
      if (res.profile) onProfileUpdated(res.profile);
    } catch {}
  };

  const handleSaveComparison = async (): Promise<SavedComparison | null> => {
    if (!studentToken) {
      onOpenOnboarding?.();
      return null;
    }
    setSavingComparison(true);
    setSaveFeedback('');
    try {
      const res = await pathfinderApi.saveComparison(studentToken, {
        type: 'course',
        itemAId: courseAId,
        itemBId: courseBId,
        notes: saveNotes.trim() || undefined,
      });
      setSavedHistory((prev) => [res.comparison, ...prev]);
      setSaveNotes('');
      setSaveFeedback('Saved to your Comparison History & Student Dashboard.');
      return res.comparison;
    } catch (err) {
      setSaveFeedback(err instanceof Error ? err.message : 'Unable to save comparison.');
      return null;
    } finally {
      setSavingComparison(false);
    }
  };

  const handleCopyShareLink = async (existingShareId?: string) => {
    let targetShareId = existingShareId;
    if (!targetShareId) {
      const match = savedHistory.find(
        (h) =>
          (h.itemAId === courseAId && h.itemBId === courseBId) ||
          (h.itemAId === courseBId && h.itemBId === courseAId)
      );
      if (match) {
        targetShareId = match.shareId;
      } else {
        const created = await handleSaveComparison();
        targetShareId = created?.shareId;
      }
    }
    if (!targetShareId) return;
    const url = `${window.location.origin}/compare-courses?share=${encodeURIComponent(targetShareId)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedShareId(targetShareId);
      setSaveFeedback('Shareable read-only comparison link copied (no personal PII included).');
      setTimeout(() => setCopiedShareId(null), 3000);
    } catch {
      setSaveFeedback(`Share link ready: ${url}`);
    }
  };

  const handleDeleteSaved = async (id: string) => {
    if (!studentToken) return;
    try {
      await pathfinderApi.deleteComparison(studentToken, id);
      setSavedHistory((prev) => prev.filter((item) => item.id !== id));
    } catch {}
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentToken) {
      onOpenOnboarding?.();
      return;
    }
    setSubmittingReview(true);
    setReviewNotice('');
    try {
      const res = await pathfinderApi.submitCourseReview(studentToken, reviewCourseId, {
        reviewerType,
        rating: reviewRating,
        pros: reviewPros.trim(),
        cons: reviewCons.trim(),
        comment: reviewComment.trim(),
      });
      setReviews((prev) => [res.review, ...prev]);
      setReviewPros('');
      setReviewCons('');
      setReviewComment('');
      setReviewNotice('Review added with unverified peer label.');
    } catch (err) {
      setReviewNotice(err instanceof Error ? err.message : 'Could not post review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleAskAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assistantQ.trim()) return;
    if (!studentToken) {
      onOpenOnboarding?.();
      return;
    }
    setAssistantLoading(true);
    setAssistantError('');
    try {
      const res = await pathfinderApi.askCourseAssistant(studentToken, {
        question: assistantQ.trim(),
        courseAId,
        courseBId,
        language,
      });
      setAssistantReply(res);
    } catch (err) {
      setAssistantError(err instanceof Error ? err.message : 'Unable to reach course advisor right now.');
    } finally {
      setAssistantLoading(false);
    }
  };

  const activeRecommendations: CourseRecommendation[] = useMemo(() => {
    if (!categorizedRecs) return [];
    const base =
      activeRecTab === 'topMatches'
        ? categorizedRecs.topMatches
        : categorizedRecs.categories[activeRecTab] || [];

    const q = catalogSearch.trim().toLowerCase();
    return base.filter((rec) => {
      const c = rec.course;
      if (catalogLevel !== 'all' && c.level !== catalogLevel) return false;
      if (catalogBudget !== 'all' && c.approxFees.budgetFit !== catalogBudget) return false;
      if (q) {
        const hay = [
          c.name,
          c.degreeOrQualification,
          c.summary,
          ...c.syllabusSubjects,
          ...c.careerOpportunities,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [categorizedRecs, activeRecTab, catalogLevel, catalogBudget, catalogSearch]);

  const filteredCatalogBrowse = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q && catalogLevel === 'all' && catalogBudget === 'all') return [];
    return courses.filter((c) => {
      if (catalogLevel !== 'all' && c.level !== catalogLevel) return false;
      if (catalogBudget !== 'all' && c.approxFees.budgetFit !== catalogBudget) return false;
      if (q) {
        const hay = [
          c.name,
          c.degreeOrQualification,
          c.summary,
          ...c.syllabusSubjects,
          ...c.skillsDeveloped,
          ...c.careerOpportunities,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [courses, catalogSearch, catalogLevel, catalogBudget]);

  const uniqueLevels = useMemo(() => Array.from(new Set(courses.map((c) => c.level))), [courses]);

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Hero & Dual Selector */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 md:p-7">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E2EBF6] pb-5 lg:flex-row lg:items-center">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4F46E5]">
              Course Comparison Engine · {courses.length} Indian Pathways
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1E293B] md:text-3xl">
              Compare Two Courses Side by Side
            </h1>
            <p className="mt-1.5 text-sm text-[#475569]">
              Compare curriculum, duration, entrance exams, approximate government vs private fees, practical depth, and
              higher-education scope tailored to your stream, interests, RIASEC profile, and budget.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {comparison && (
              <>
                <button
                  type="button"
                  onClick={() => downloadCourseComparisonPdf(comparison, profile, language)}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#26457A] bg-[#26457A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2E5696]"
                >
                  <FileDown className="h-3.5 w-3.5 text-[#C9DAF0]" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyShareLink(shareParam || undefined)}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] px-3.5 py-2 text-xs font-semibold text-[#4338CA] hover:bg-[#E0E7FF]"
                >
                  {copiedShareId ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                  <span>{copiedShareId ? 'Link Copied' : 'Share Report'}</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => handlePickPair('bca', 'bsc-cs')}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#334155] hover:border-[#3B6FB6]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Compare Another Pair</span>
            </button>
          </div>
        </div>

        {sharedNotice && (
          <div className="mt-4 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] px-4 py-2.5 text-xs font-medium text-[#3730A3]">
            {sharedNotice}
          </div>
        )}

        {/* Quick Popular Comparison Presets */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#475569]">Popular comparisons:</span>
          {POPULAR_PAIRS.map((preset) => {
            const active =
              (courseAId === preset.courseAId && courseBId === preset.courseBId) ||
              (courseAId === preset.courseBId && courseBId === preset.courseAId);
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => handlePickPair(preset.courseAId, preset.courseBId)}
                className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#4338CA]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:border-[#3B6FB6] hover:bg-white'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Searchable Course A & B Selectors */}
        <div className="mt-5 grid grid-cols-1 items-end gap-4 lg:grid-cols-11">
          <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="select-course-a" className="text-xs font-bold uppercase tracking-wider text-[#2E5696]">
                Course A
              </label>
              <button
                type="button"
                onClick={() => handleToggleWishlist(courseAId)}
                className={`inline-flex items-center gap-1 text-xs font-semibold ${
                  savedCourseIds.includes(courseAId) ? 'text-[#4F46E5]' : 'text-[#475569] hover:text-[#2E5696]'
                }`}
              >
                {savedCourseIds.includes(courseAId) ? (
                  <BookmarkCheck className="h-3.5 w-3.5" />
                ) : (
                  <Bookmark className="h-3.5 w-3.5" />
                )}
                <span>{savedCourseIds.includes(courseAId) ? 'Saved Course' : 'Save Course'}</span>
              </button>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
              <input
                type="text"
                value={searchA}
                onChange={(e) => setSearchA(e.target.value)}
                placeholder="Filter Course A (e.g., BCA, Nursing, AI)..."
                className="w-full rounded-lg border border-[#CBD5E1] bg-white py-1.5 pl-8 pr-3 text-xs text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:outline-none"
              />
            </div>
            <select
              id="select-course-a"
              value={courseAId}
              onChange={(e) => handlePickPair(e.target.value, courseBId)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-semibold text-[#1E293B] focus:border-[#3B6FB6] focus:outline-none"
            >
              {filteredOptionsA.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.duration})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-center lg:col-span-1">
            <button
              type="button"
              onClick={handleSwap}
              title="Swap courses"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] px-3 py-2 text-xs font-semibold text-[#2E5696] hover:bg-[#E2EBF6]"
            >
              <ArrowLeftRight className="h-4 w-4" />
              <span className="lg:hidden">Swap Courses</span>
            </button>
          </div>

          <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="select-course-b" className="text-xs font-bold uppercase tracking-wider text-[#4F46E5]">
                Course B
              </label>
              <button
                type="button"
                onClick={() => handleToggleWishlist(courseBId)}
                className={`inline-flex items-center gap-1 text-xs font-semibold ${
                  savedCourseIds.includes(courseBId) ? 'text-[#4F46E5]' : 'text-[#475569] hover:text-[#2E5696]'
                }`}
              >
                {savedCourseIds.includes(courseBId) ? (
                  <BookmarkCheck className="h-3.5 w-3.5" />
                ) : (
                  <Bookmark className="h-3.5 w-3.5" />
                )}
                <span>{savedCourseIds.includes(courseBId) ? 'Saved Course' : 'Save Course'}</span>
              </button>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
              <input
                type="text"
                value={searchB}
                onChange={(e) => setSearchB(e.target.value)}
                placeholder="Filter Course B (e.g., B.Sc., B.Tech, BBA)..."
                className="w-full rounded-lg border border-[#CBD5E1] bg-white py-1.5 pl-8 pr-3 text-xs text-[#1E293B] placeholder:text-[#64748B] focus:border-[#4F46E5] focus:outline-none"
              />
            </div>
            <select
              id="select-course-b"
              value={courseBId}
              onChange={(e) => handlePickPair(courseAId, e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-semibold text-[#1E293B] focus:border-[#4F46E5] focus:outline-none"
            >
              {filteredOptionsB.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.duration})
                </option>
              ))}
            </select>
          </div>
        </div>

        {compareError && (
          <div className="mt-4 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs font-medium text-[#92400E]">
            {compareError}
          </div>
        )}
      </section>

      {comparing && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 text-sm text-[#475569]">
          Building personalized 14-parameter course comparison...
        </div>
      )}

      {/* Comparison Results: Personalized Summary + Visual Indicators + 14-Parameter Matrix */}
      {comparison && !comparing && (
        <>
          {/* Personalized Recommendation + Fit Visual Indicators */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-4 rounded-xl border border-[#C7D2FE] bg-[#F8FAFF] p-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#4F46E5]">
                  Personalized Profile-Aware Recommendation
                </span>
                <span className="font-mono text-xs text-[#475569]">
                  {profile
                    ? `${profile.grade} · ${profile.stream} · Budget: ${profile.budgetTier}`
                    : 'Sign in or start session for custom profile weights'}
                </span>
              </div>
              <h2 className="text-lg font-bold text-[#1E293B]">
                {comparison.personalizedRecommendation.headline}
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-[#2E5696]">{comparison.courseA.name}</span>
                    <span className="font-mono text-lg font-bold text-[#2E5696] tabular-nums">
                      {comparison.personalizedRecommendation.courseAFitScore}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E2EBF6]">
                    <div
                      className="h-full rounded-full bg-[#3B6FB6]"
                      style={{ width: `${comparison.personalizedRecommendation.courseAFitScore}%` }}
                    />
                  </div>
                  <ul className="mt-3 space-y-1 text-xs text-[#334155]">
                    {comparison.personalizedRecommendation.courseAFitReasons.map((r, i) => (
                      <li key={i}>• {r}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-[#4F46E5]">{comparison.courseB.name}</span>
                    <span className="font-mono text-lg font-bold text-[#4F46E5] tabular-nums">
                      {comparison.personalizedRecommendation.courseBFitScore}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#EEF2FF]">
                    <div
                      className="h-full rounded-full bg-[#4F46E5]"
                      style={{ width: `${comparison.personalizedRecommendation.courseBFitScore}%` }}
                    />
                  </div>
                  <ul className="mt-3 space-y-1 text-xs text-[#334155]">
                    {comparison.personalizedRecommendation.courseBFitReasons.map((r, i) => (
                      <li key={i}>• {r}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <p className="rounded-lg border border-[#E2E8F0] bg-white p-3.5 text-xs leading-relaxed text-[#334155]">
                <strong className="text-[#1E293B]">Balanced Decision Guide: </strong>
                {comparison.personalizedRecommendation.balancedGuidance}
              </p>
              <p className="text-[11px] text-[#475569]">
                {comparison.personalizedRecommendation.verificationNote}
              </p>
            </div>

            {/* 5-Point Objective + Profile Summary */}
            <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
              <h2 className="text-base font-bold text-[#1E293B]">5-Point Comparison Summary</h2>
              <dl className="space-y-3 text-xs leading-relaxed">
                <div className="border-b border-[#E2EBF6] pb-2.5">
                  <dt className="font-semibold text-[#2E5696]">1. Which course is more affordable?</dt>
                  <dd className="mt-0.5 text-[#334155]">{comparison.summary.moreAffordable}</dd>
                </div>
                <div className="border-b border-[#E2EBF6] pb-2.5">
                  <dt className="font-semibold text-[#2E5696]">2. Which has broader career opportunities?</dt>
                  <dd className="mt-0.5 text-[#334155]">{comparison.summary.broaderCareers}</dd>
                </div>
                <div className="border-b border-[#E2EBF6] pb-2.5">
                  <dt className="font-semibold text-[#2E5696]">3. Which is more suitable for a beginner?</dt>
                  <dd className="mt-0.5 text-[#334155]">{comparison.summary.beginnerSuitable}</dd>
                </div>
                <div className="border-b border-[#E2EBF6] pb-2.5">
                  <dt className="font-semibold text-[#2E5696]">4. Which has better practical learning?</dt>
                  <dd className="mt-0.5 text-[#334155]">{comparison.summary.betterPracticalLearning}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#4F46E5]">5. Profile & Academic Match</dt>
                  <dd className="mt-0.5 text-[#334155]">{comparison.summary.profileMatchExplanation}</dd>
                </div>
              </dl>

              {/* Save to History */}
              <div className="space-y-2 border-t border-[#E2EBF6] pt-3">
                <input
                  type="text"
                  value={saveNotes}
                  onChange={(e) => setSaveNotes(e.target.value)}
                  placeholder="Optional personal note (e.g., Check DU CUET cutoff)"
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  disabled={savingComparison}
                  onClick={handleSaveComparison}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#3B6FB6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2E5696] disabled:opacity-60"
                >
                  <BookmarkCheck className="h-3.5 w-3.5" />
                  <span>{savingComparison ? 'Saving...' : 'Save Comparison to My Dashboard'}</span>
                </button>
                {saveFeedback && <p className="text-xs font-medium text-[#2E5696]">{saveFeedback}</p>}
              </div>
            </div>
          </section>

          {/* Visual Comparison Chart + Curriculum Indicators */}
          <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#2E5696] dark:text-[#93C5FD]">
                  Visual Comparison Chart (Normalized 0–100 Scale)
                </h3>
                <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
                  Side-by-side comparison across affordability, practical exposure, career breadth, beginner ease, and profile fit.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 text-[#2E5696] dark:text-[#93C5FD]">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#3B6FB6]" />
                  {comparison.courseA.name}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#4F46E5] dark:text-indigo-300">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#4F46E5]" />
                  {comparison.courseB.name}
                </span>
              </div>
            </div>

            {(() => {
              const easeScore = (s: CourseItem['beginnerSuitability']) => (s === 'high' ? 90 : s === 'moderate' ? 65 : 40);
              const chartRows = [
                {
                  label: 'Affordability',
                  a: comparison.courseA.affordabilityScore * 10,
                  b: comparison.courseB.affordabilityScore * 10,
                },
                {
                  label: 'Practical Learning',
                  a: comparison.courseA.practicalFocusScore * 10,
                  b: comparison.courseB.practicalFocusScore * 10,
                },
                {
                  label: 'Career Breadth',
                  a: comparison.courseA.breadthScore * 10,
                  b: comparison.courseB.breadthScore * 10,
                },
                {
                  label: 'Beginner Ease',
                  a: easeScore(comparison.courseA.beginnerSuitability),
                  b: easeScore(comparison.courseB.beginnerSuitability),
                },
                {
                  label: 'Profile Fit',
                  a: comparison.personalizedRecommendation.courseAFitScore,
                  b: comparison.personalizedRecommendation.courseBFitScore,
                },
              ];

              return (
                <div className="mt-5 grid gap-6 lg:grid-cols-12">
                  {/* Inline SVG Grouped Bar Chart */}
                  <div className="rounded-xl border border-[#E5EAF2] bg-[#F8FAFC] p-4 lg:col-span-7 dark:border-[#1E293B] dark:bg-[#0B1120]">
                    <svg
                      viewBox="0 0 560 220"
                      role="img"
                      aria-label="Course A vs Course B visual comparison bar chart"
                      className="h-auto w-full"
                    >
                      {[0, 25, 50, 75, 100].map((tick) => {
                        const y = 175 - (tick / 100) * 145;
                        return (
                          <g key={tick}>
                            <line x1="40" y1={y} x2="545" y2={y} stroke="#CBD5E1" strokeDasharray="3 3" strokeOpacity="0.45" />
                            <text x="32" y={y + 4} textAnchor="end" fontSize="10" fill="#64748B">
                              {tick}
                            </text>
                          </g>
                        );
                      })}
                      {chartRows.map((row, idx) => {
                        const groupX = 60 + idx * 96;
                        const hA = (row.a / 100) * 145;
                        const hB = (row.b / 100) * 145;
                        return (
                          <g key={row.label}>
                            <rect x={groupX} y={175 - hA} width="26" height={hA} rx="4" fill="#3B6FB6" />
                            <text x={groupX + 13} y={170 - hA} textAnchor="middle" fontSize="10" fontWeight="700" fill="#3B6FB6">
                              {row.a}
                            </text>
                            <rect x={groupX + 32} y={175 - hB} width="26" height={hB} rx="4" fill="#4F46E5" />
                            <text x={groupX + 45} y={170 - hB} textAnchor="middle" fontSize="10" fontWeight="700" fill="#4F46E5">
                              {row.b}
                            </text>
                            <text x={groupX + 29} y="198" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#475569">
                              {row.label}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {/* Advantages & Disadvantages Cards */}
                  <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
                    {[
                      {
                        course: comparison.courseA,
                        accent: 'text-[#2E5696] dark:text-[#93C5FD]',
                        ...deriveProsAndCons(comparison.courseA),
                      },
                      {
                        course: comparison.courseB,
                        accent: 'text-[#4F46E5] dark:text-indigo-300',
                        ...deriveProsAndCons(comparison.courseB),
                      },
                    ].map((entry) => (
                      <div
                        key={entry.course.id}
                        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]"
                      >
                        <p className={`font-bold ${entry.accent}`}>{entry.course.name}</p>
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          <div>
                            <p className="font-semibold text-[#1E293B] dark:text-white">Advantages</p>
                            <ul className="mt-1 space-y-1 text-[11px] text-[#334155] dark:text-slate-300">
                              {entry.advantages.map((adv) => (
                                <li key={adv}>+ {adv}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <p className="font-semibold text-[#92400E] dark:text-amber-300">Disadvantages / Trade-offs</p>
                            <ul className="mt-1 space-y-1 text-[11px] text-[#475569] dark:text-slate-400">
                              {entry.disadvantages.map((dis) => (
                                <li key={dis}>− {dis}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </section>

          {/* 14-Parameter Side-by-Side Comparison Matrix */}
          <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#1E293B]">14-Parameter Course Comparison Matrix</h2>
                <p className="text-xs text-[#475569]">
                  Approximate fees and institutional references should always be verified on official admission portals.
                </p>
              </div>
              <span className="font-mono text-xs text-[#475569]">
                Checked {comparison.courseA.lastVerified} · {comparison.courseB.lastVerified}
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F4F7FB] text-xs">
                    <th className="w-56 px-4 py-3 font-semibold uppercase tracking-wider text-[#475569]">
                      Comparison Parameter
                    </th>
                    <th className="px-4 py-3 font-bold text-[#2E5696]">{comparison.courseA.name}</th>
                    <th className="px-4 py-3 font-bold text-[#4F46E5]">{comparison.courseB.name}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2EBF6]">
                  {comparison.dimensions.map((dim, idx) => (
                    <tr key={dim.key} className={idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}>
                      <td className="px-4 py-3.5 align-top text-xs font-semibold text-[#1E293B]">
                        {dim.label}
                        {dim.isApproximate && (
                          <span className="block pt-0.5 text-[10px] font-medium text-[#92400E]">
                            Approximate — Verify on official portal
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs leading-relaxed text-[#334155]">
                        {dim.courseAValue}
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs leading-relaxed text-[#334155]">
                        {dim.courseBValue}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Course Recommendation Assistant & Course Reviews */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Course Recommendation Assistant */}
        <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-6">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[#4F46E5]" />
            <h2 className="text-base font-bold text-[#1E293B]">Course Recommendation Assistant</h2>
          </div>
          <p className="text-xs text-[#475569]">
            Ask specific questions about choosing between courses (e.g., “Should I take BCA without Math or prepare for
            IITM BS?” or “Best low-cost degrees after Class 12 Commerce”).
          </p>
          <form onSubmit={handleAskAssistant} className="flex gap-2">
            <input
              type="text"
              value={assistantQ}
              onChange={(e) => setAssistantQ(e.target.value)}
              placeholder="Ask about eligibility, fees, or comparing these two courses..."
              className="flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#1E293B] placeholder:text-[#64748B] focus:border-[#4F46E5] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={assistantLoading}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA] disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{assistantLoading ? 'Thinking...' : 'Ask'}</span>
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {[
              'Which is better if I have Commerce without Maths?',
              'How do I keep total fees under ₹50,000/year?',
              'Compare job prospects vs higher studies for this pair',
            ].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => setAssistantQ(prompt)}
                className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] text-[#334155] hover:border-[#4F46E5]"
              >
                {prompt}
              </button>
            ))}
          </div>

          {assistantError && (
            <p className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
              {assistantError}
            </p>
          )}

          {assistantReply && (
            <div className="space-y-3 rounded-lg border border-[#C7D2FE] bg-[#F8FAFF] p-4">
              <MarkdownMessage text={assistantReply.answer} />
              {assistantReply.recommendedCourseIds.length >= 2 && (
                <button
                  type="button"
                  onClick={() =>
                    handlePickPair(
                      assistantReply.recommendedCourseIds[0],
                      assistantReply.recommendedCourseIds[1]
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#4F46E5] bg-white px-3 py-1.5 text-xs font-semibold text-[#4F46E5] hover:bg-[#EEF2FF]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Compare Top 2 Recommended Courses</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Course Reviews & Ratings (Transparent Source Labeling) */}
        <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#1E293B]">Course Reviews & Curriculum Notes</h2>
              <p className="text-xs text-[#475569]">
                Curated summaries and peer reviews are separated with clear source transparency.
              </p>
            </div>
            <select
              aria-label="Select course for reviews"
              value={reviewCourseId}
              onChange={(e) => setReviewCourseId(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#1E293B]"
            >
              <option value={courseAId}>Course A: {comparison?.courseA.name || courseAId}</option>
              <option value={courseBId}>Course B: {comparison?.courseB.name || courseBId}</option>
            </select>
          </div>

          {loadingReviews ? (
            <p className="text-xs text-[#475569]">Loading reviews...</p>
          ) : reviews.length === 0 ? (
            <p className="text-xs text-[#475569]">No notes yet for this course. Share an honest student experience below.</p>
          ) : (
            <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
              {reviews.map((rev) => (
                <div key={rev.id} className="rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-[#1E293B]">
                      {rev.authorDisplay}
                      <span className="font-normal text-[#475569]"> · {rev.reviewerType}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono font-bold text-[#2E5696] tabular-nums">
                      <Star className="h-3.5 w-3.5 fill-[#4F46E5] text-[#4F46E5]" />
                      {rev.rating}/5
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-[#4F46E5]">{rev.sourceLabel}</p>
                  <p className="mt-1.5 text-[#334155]">{rev.comment}</p>
                  {(rev.pros || rev.cons) && (
                    <div className="mt-1.5 space-y-0.5 text-[11px] text-[#475569]">
                      {rev.pros && <p><strong className="text-[#1E293B]">Strengths:</strong> {rev.pros}</p>}
                      {rev.cons && <p><strong className="text-[#1E293B]">Watch-outs:</strong> {rev.cons}</p>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmitReview} className="space-y-2.5 border-t border-[#E2EBF6] pt-3">
            <p className="text-xs font-semibold text-[#1E293B]">Add Your Honest Experience</p>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={reviewerType}
                onChange={(e) => setReviewerType(e.target.value as 'Student' | 'Alumni')}
                className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#1E293B]"
              >
                <option value="Student">Current Student</option>
                <option value="Alumni">Graduate / Alumni</option>
              </select>
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#1E293B]"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} / 5 Rating
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={reviewPros}
                onChange={(e) => setReviewPros(e.target.value)}
                placeholder="Key strength (optional)"
                className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#1E293B]"
              />
              <input
                type="text"
                value={reviewCons}
                onChange={(e) => setReviewCons(e.target.value)}
                placeholder="Limitation / difficulty (optional)"
                className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#1E293B]"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share curriculum workload, lab quality, or prep tips..."
                className="flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#1E293B]"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="shrink-0 rounded-lg bg-[#3B6FB6] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2E5696] disabled:opacity-60"
              >
                {submittingReview ? 'Posting...' : 'Post Review'}
              </button>
            </div>
            {reviewNotice && <p className="text-[11px] font-medium text-[#2E5696]">{reviewNotice}</p>}
          </form>
        </div>
      </section>

      {/* Saved Comparison History */}
      {savedHistory.length > 0 && (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex items-center justify-between pb-4">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#2E5696]" />
              <h2 className="text-base font-bold text-[#1E293B]">Saved Course Comparison History</h2>
            </div>
            <span className="font-mono text-xs text-[#475569] tabular-nums">{savedHistory.length} saved</span>
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {savedHistory.map((item) => (
              <div key={item.id} className="flex flex-col justify-between rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-4 text-xs">
                <div>
                  <p className="font-bold text-[#1E293B]">
                    {item.itemATitle} vs {item.itemBTitle}
                  </p>
                  <p className="mt-1 text-[#475569]">{item.summaryHeadline}</p>
                  {item.notes && <p className="mt-1 italic text-[#2E5696]">Note: {item.notes}</p>}
                  <p className="mt-1.5 font-mono text-[11px] text-[#64748B]">
                    Saved {new Date(item.createdAt).toLocaleDateString('en-IN')}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E2EBF6] pt-2.5">
                  <button
                    type="button"
                    onClick={() => handlePickPair(item.itemAId, item.itemBId)}
                    className="font-semibold text-[#3B6FB6] hover:underline"
                  >
                    Open Comparison
                  </button>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleCopyShareLink(item.shareId)}
                      className="font-semibold text-[#4F46E5] hover:underline"
                    >
                      Share Link
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaved(item.id)}
                      aria-label={`Delete comparison ${item.itemATitle} vs ${item.itemBTitle}`}
                      className="text-[#64748B] hover:text-[#92400E]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Smart Categorized Course Recommendations & Advanced Search */}
      <section className="space-y-5 rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6]">
              Smart Course Discovery
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-[#1E293B]">
              Personalized Course Recommendations by Category
            </h2>
            <p className="mt-1 text-xs text-[#475569]">
              Explore courses grouped by affordability, beginner-friendliness, public colleges, emerging tech,
              alternative degree tracks, and vocational skills.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Search all courses..."
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs text-[#1E293B]"
              />
            </div>
            <select
              aria-label="Filter by course level"
              value={catalogLevel}
              onChange={(e) => setCatalogLevel(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#1E293B]"
            >
              <option value="all">All Levels</option>
              {uniqueLevels.map((lv) => (
                <option key={lv} value={lv}>
                  {lv}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by course budget"
              value={catalogBudget}
              onChange={(e) => setCatalogBudget(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#1E293B]"
            >
              <option value="all">Any Budget Fit</option>
              <option value="low">Low-Cost Public / Open</option>
              <option value="moderate">Moderate Cost</option>
              <option value="flexible">Flexible / Private</option>
            </select>
          </div>
        </div>

        {/* Interactive Category Tabs */}
        <div className="flex flex-wrap gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] p-1">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveRecTab(tab.id)}
              className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                activeRecTab === tab.id
                  ? 'bg-[#3B6FB6] text-white shadow-sm'
                  : 'text-[#475569] hover:text-[#1E293B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Courses Grid */}
        {filteredCatalogBrowse.length > 0 && (catalogSearch.trim() !== '' || catalogLevel !== 'all' || catalogBudget !== 'all') ? (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-[#475569]">
              Filtered Catalog Results ({filteredCatalogBrowse.length} courses)
            </p>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredCatalogBrowse.map((c) => {
                const isSaved = savedCourseIds.includes(c.id);
                return (
                  <div key={c.id} className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#475569]">
                        <span className="font-semibold text-[#2E5696]">{c.level}</span>
                        <span className="font-mono tabular-nums">{c.duration}</span>
                      </div>
                      <h3 className="mt-1 text-sm font-bold text-[#1E293B]">{c.name}</h3>
                      <p className="mt-1.5 text-xs text-[#334155]">{c.summary}</p>
                      <p className="mt-2 font-mono text-[11px] font-semibold text-[#2E5696] tabular-nums">
                        Govt: {c.approxFees.govtEstimate}
                      </p>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2EBF6] pt-2.5 text-xs">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handlePickPair(c.id, courseBId === c.id ? courseAId : courseBId)}
                          className="font-semibold text-[#3B6FB6] hover:underline"
                        >
                          Compare as A
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePickPair(courseAId === c.id ? courseBId : courseAId, c.id)}
                          className="font-semibold text-[#4F46E5] hover:underline"
                        >
                          Compare as B
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleWishlist(c.id)}
                        className="inline-flex items-center gap-1 font-semibold text-[#475569] hover:text-[#4F46E5]"
                      >
                        {isSaved ? <BookmarkCheck className="h-3.5 w-3.5 text-[#4F46E5]" /> : <Bookmark className="h-3.5 w-3.5" />}
                        <span>{isSaved ? 'Saved' : 'Save'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : activeRecommendations.length === 0 ? (
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center text-xs text-[#475569]">
            <Compass className="mx-auto mb-2 h-6 w-6 text-[#64748B]" />
            No courses matched those filters in this category. Try clearing your search filter.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {activeRecommendations.map((rec) => {
              const c = rec.course;
              const isSaved = savedCourseIds.includes(c.id);
              return (
                <div key={c.id} className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#2E5696]">
                        {c.level} · {c.duration}
                      </span>
                      <span className="font-mono font-bold text-[#4F46E5] tabular-nums">{rec.matchScore}% match</span>
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-[#1E293B]">{c.name}</h3>
                    <p className="mt-1 text-xs text-[#334155]">{rec.whyRecommended}</p>
                    <p className="mt-2 font-mono text-[11px] font-semibold text-[#2E5696] tabular-nums">
                      Govt: {c.approxFees.govtEstimate}
                    </p>
                    {rec.matchedCareers.length > 0 && (
                      <p className="mt-1 text-[11px] text-[#475569]">
                        Careers: {rec.matchedCareers.join(', ')}
                      </p>
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2EBF6] pt-2.5 text-xs">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handlePickPair(c.id, courseBId === c.id ? courseAId : courseBId)}
                        className="font-semibold text-[#3B6FB6] hover:underline"
                      >
                        Load as A
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePickPair(courseAId === c.id ? courseBId : courseAId, c.id)}
                        className="font-semibold text-[#4F46E5] hover:underline"
                      >
                        Load as B
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleWishlist(c.id)}
                      className="inline-flex items-center gap-1 font-semibold text-[#475569] hover:text-[#4F46E5]"
                    >
                      {isSaved ? <BookmarkCheck className="h-3.5 w-3.5 text-[#4F46E5]" /> : <Bookmark className="h-3.5 w-3.5" />}
                      <span>{isSaved ? 'Saved' : 'Save'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
