import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Compass,
  GitCompare,
  GraduationCap,
  Layers,
  Sparkles,
} from 'lucide-react';
import { pathfinderApi } from '../api/client';
import { COLLEGES_CATALOG } from '../data/colleges';
import {
  CareerItem,
  CareerRecommendation,
  CategorizedCourseRecommendations,
  ChatMessage,
  CollegeItem,
  CourseItem,
  LanguageCode,
  SavedRoadmap,
  StudentProfile,
} from '../types/pathfinder';
import { DiscoverView } from './DiscoverView';

interface Props {
  token: string | null;
  profile: StudentProfile | null;
  careers: CareerItem[];
  language: LanguageCode;
  messages: ChatMessage[];
  recommendations: CareerRecommendation[];
  savedRoadmaps: SavedRoadmap[];
  onAuthenticated: (token: string, profile: StudentProfile) => void;
  onOpenProfilePanel: () => void;
  onRecommendationsChange: (recs: CareerRecommendation[]) => void;
  onMessagesChange: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  onSelectCareer: (career: CareerItem) => void;
  onRequestCounsellor: (careerTitle?: string) => void;
  onOpenCourseDetails: (course: CourseItem) => void;
}

export const RecommendationsView: React.FC<Props> = ({
  token,
  profile,
  careers,
  language,
  messages,
  recommendations,
  savedRoadmaps,
  onAuthenticated,
  onOpenProfilePanel,
  onRecommendationsChange,
  onMessagesChange,
  onSelectCareer,
  onRequestCounsellor,
  onOpenCourseDetails,
}) => {
  const [courseRecs, setCourseRecs] = useState<CategorizedCourseRecommendations | null>(null);
  const [matchedColleges, setMatchedColleges] = useState<
    Array<{ item: CollegeItem; matchScore: number; matchReason: string }>
  >([]);

  useEffect(() => {
    let active = true;
    pathfinderApi
      .getCourseRecommendations(token, {
        grade: profile?.grade,
        stream: profile?.stream,
        budgetTier: profile?.budgetTier,
      })
      .then((res) => {
        if (active) setCourseRecs(res.recommendations);
      })
      .catch(() => {});

    if (token) {
      pathfinderApi
        .getSmartMatches(token)
        .then((res) => {
          if (active) setMatchedColleges(res.colleges.slice(0, 4));
        })
        .catch(() => {});
    } else {
      const publicDefaults = COLLEGES_CATALOG.filter((c) => c.type === 'govt')
        .slice(0, 4)
        .map((item) => ({
          item,
          matchScore: 82,
          matchReason: `Affordable public university option in ${item.state}`,
        }));
      setMatchedColleges(publicDefaults);
    }

    return () => {
      active = false;
    };
  }, [token, profile?.grade, profile?.stream, profile?.budgetTier, profile?.riasecResult]);

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Grounded Personalized Header */}
      <section className="rounded-xl border border-[#C7D2FE] bg-[#F8FAFF] p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4F46E5] dark:text-indigo-300">
              Explainable AI Recommendations & Career Assistant
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[#1E293B] dark:text-white">
              Your Personalized Recommendations
            </h1>
            <p className="mt-1 text-sm text-[#475569] dark:text-slate-300">
              Grounded in your {profile ? `${profile.grade}, ${profile.stream}, and ${profile.budgetTier} budget` : 'exploration profile'}{' '}
              — combining rule-based eligibility matching, affordable public alternatives, and streaming AI guidance.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenProfilePanel}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:border-[#3B6FB6] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-200"
            >
              {profile ? 'Refine Profile & Interests' : 'Set My Profile'}
            </button>
            <Link
              to="/quiz"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA]"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>{profile?.riasecResult ? 'Retake RIASEC Quiz' : 'Take RIASEC Quiz'}</span>
            </Link>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>Accuracy & Verification Notice:</strong> Recommendations use PathFinder’s curated catalog and never
            guarantee admissions or placements. Confirm updated cutoffs, tuition fees, and exam dates on official
            university or NTA portals.
          </span>
        </div>
      </section>

      {/* Recommended Courses + Affordable Learning Options */}
      {courseRecs && (
        <section className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7 dark:border-[#1E293B] dark:bg-[#111A2E]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#3B6FB6]" />
                <h2 className="text-base font-bold text-[#1E293B] dark:text-white">Recommended Courses for You</h2>
              </div>
              <Link to="/courses" className="text-xs font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]">
                Explore All →
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {courseRecs.topMatches.slice(0, 4).map((rec) => (
                <div
                  key={rec.course.id}
                  className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#3B6FB6] dark:text-[#93C5FD]">{rec.course.level}</span>
                      <span className="font-mono font-bold text-[#4F46E5] tabular-nums dark:text-indigo-300">
                        {rec.matchScore}% fit
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-[#1E293B] dark:text-white">{rec.course.name}</h3>
                    <p className="mt-1 text-[#475569] dark:text-slate-300">{rec.whyRecommended}</p>
                    <p className="mt-1.5 text-[11px] font-medium text-[#2E5696] dark:text-[#93C5FD]">
                      Govt Approx: {rec.course.approxFees.govtEstimate}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center gap-3 border-t border-[#E2E8F0] pt-2.5 dark:border-[#1E293B]">
                    <button
                      type="button"
                      onClick={() => onOpenCourseDetails(rec.course)}
                      className="font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
                    >
                      View Details
                    </button>
                    <Link
                      to={`/compare-courses?courseA=${encodeURIComponent(rec.course.id)}`}
                      className="inline-flex items-center gap-1 font-semibold text-[#4F46E5] hover:underline dark:text-indigo-300"
                    >
                      <GitCompare className="h-3 w-3" />
                      <span>Compare</span>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Affordable Alternatives & Recommended Colleges */}
          <div className="space-y-4 lg:col-span-5">
            <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-[#4F46E5]" />
                <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
                  Affordable & Alternative Learning Options
                </h2>
              </div>
              <div className="space-y-2.5">
                {courseRecs.categories.affordable.slice(0, 3).map((rec) => (
                  <div
                    key={rec.course.id}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1E293B] dark:text-white">{rec.course.name}</span>
                      <button
                        type="button"
                        onClick={() => onOpenCourseDetails(rec.course)}
                        className="shrink-0 font-semibold text-[#3B6FB6] hover:underline"
                      >
                        Details
                      </button>
                    </div>
                    <p className="mt-1 text-[#475569] dark:text-slate-300">{rec.course.approxFees.govtEstimate}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[#2E5696]" />
                  <h2 className="text-base font-bold text-[#1E293B] dark:text-white">Recommended Colleges</h2>
                </div>
                <Link
                  to="/colleges"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E5696] hover:underline dark:text-[#93C5FD]"
                >
                  <span>Directory</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="space-y-2">
                {matchedColleges.map(({ item, matchScore, matchReason }) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1E293B] dark:text-white">{item.name}</span>
                      <span className="font-mono font-semibold text-[#2E5696] tabular-nums dark:text-[#93C5FD]">
                        {matchScore}%
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#475569] dark:text-slate-400">
                      {item.state} · {item.type.toUpperCase()} · {item.feeRange}
                    </p>
                    <p className="mt-1 text-[11px] text-[#334155] dark:text-slate-300">{matchReason}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Existing Streaming AI Career Chat & Career Recommendation Engine */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2E5696] dark:text-[#93C5FD]">
          <Sparkles className="h-4 w-4" />
          <span>Interactive AI Career Assistant & Ranked Career Fits</span>
        </div>
        <DiscoverView
          token={token}
          profile={profile}
          careers={careers}
          language={language}
          messages={messages}
          recommendations={recommendations}
          savedRoadmaps={savedRoadmaps}
          onAuthenticated={onAuthenticated}
          onOpenProfilePanel={onOpenProfilePanel}
          onRecommendationsChange={onRecommendationsChange}
          onMessagesChange={onMessagesChange}
          onSelectCareer={onSelectCareer}
          onRequestCounsellor={onRequestCounsellor}
        />
      </div>
    </div>
  );
};
