import React, { useEffect, useMemo, useState } from 'react';
import {
  Accessibility,
  Bell,
  Compass,
  Globe,
  HeartHandshake,
  Menu,
  MessageSquare,
  Moon,
  Search,
  Shield,
  SlidersHorizontal,
  Sun,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { pathfinderApi } from './api/client';
import { AccountRecoveryView } from './components/AccountRecoveryView';
import { AdminConsoleView } from './components/AdminConsoleView';
import { BlueprintView } from './components/BlueprintView';
import { CareersExplorerView } from './components/CareersExplorerView';
import { CollegesView } from './components/CollegesView';
import { CounsellorPortalView } from './components/CounsellorPortalView';
import { CourseComparisonView } from './components/CourseComparisonView';
import { CourseDetailsModal } from './components/CourseDetailsModal';
import { ExamsView } from './components/ExamsView';
import { ExploreCoursesView } from './components/ExploreCoursesView';
import { GlobalFooter } from './components/GlobalFooter';
import { GuidancePagesView } from './components/GuidancePagesView';
import { HomeView } from './components/HomeView';
import { LoginPortalView } from './components/LoginPortalView';
import { PrivacyPolicyView } from './components/PrivacyPolicyView';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { QuizView } from './components/QuizView';
import { RecommendationsView } from './components/RecommendationsView';
import { ResourcesView } from './components/ResourcesView';
import { RoadmapView } from './components/RoadmapView';
import { ScholarshipsView } from './components/ScholarshipsView';
import { SkillGapView } from './components/SkillGapView';
import { StudentDashboardView } from './components/StudentDashboardView';
import { StudentOnboardingPanel } from './components/StudentOnboardingPanel';
import { CAREERS_CATALOG } from './data/careers';
import { EXAMS_CATALOG } from './data/exams';
import { UI_TRANSLATIONS } from './i18n/translations';
import {
  CareerItem,
  CareerRecommendation,
  ChatMessage,
  CounsellorRequest,
  CourseItem,
  LanguageCode,
  RiasecResult,
  SavedRoadmap,
  StudentProfile,
} from './types/pathfinder';

const DEFAULT_PROFILE: Partial<StudentProfile> = {
  name: 'Student Explorer',
  grade: 'Class 11',
  stream: 'Undecided',
  subjects: ['Mathematics', 'English'],
  interests: ['technology', 'design'],
  budgetTier: 'low',
  constraints: 'Looking for affordable public degrees or scholarships',
  comfortMode: false,
  consentAccepted: true,
};

const STUDENT_TOKEN_STORAGE_KEY = 'pf_student_token';
const COUNSELLOR_TOKEN_STORAGE_KEY = 'pf_counsellor_token';
const THEME_STORAGE_KEY = 'pf_theme_mode';

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [careers, setCareers] = useState<CareerItem[]>(CAREERS_CATALOG);
  const [studentToken, setStudentToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(STUDENT_TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const [language, setLanguage] = useState<LanguageCode>('en');
  const [accessibilityMode, setAccessibilityMode] = useState(false);
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [counsellorToken, setCounsellorToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(COUNSELLOR_TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [recommendations, setRecommendations] = useState<CareerRecommendation[]>([]);
  const [savedRoadmaps, setSavedRoadmaps] = useState<SavedRoadmap[]>([]);
  const [myRequests, setMyRequests] = useState<CounsellorRequest[]>([]);
  const [roadmapTargetCareer, setRoadmapTargetCareer] = useState<CareerItem | null>(null);
  const [skillTargetCareerId, setSkillTargetCareerId] = useState<string | undefined>(undefined);
  const [counsellorCareerContext, setCounsellorCareerContext] = useState<string | undefined>(undefined);

  // Global Header UI Controls
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');
  const [modalCourse, setModalCourse] = useState<CourseItem | null>(null);

  const t = UI_TRANSLATIONS[language];

  useEffect(() => {
    document.documentElement.classList.toggle('dark', themeMode === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    } catch {}
  }, [themeMode]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setNotifOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    pathfinderApi
      .listCareers()
      .then((res) => {
        if (res.careers.length > 0) setCareers(res.careers);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!studentToken) return;
    if (!profile) {
      pathfinderApi
        .getMe(studentToken)
        .then((res) => {
          setProfile(res.profile);
          if (res.profile.preferredLanguage) setLanguage(res.profile.preferredLanguage);
          if (res.profile.accessibilityMode !== undefined) setAccessibilityMode(Boolean(res.profile.accessibilityMode));
          if (res.profile.themeMode) setThemeMode(res.profile.themeMode);
        })
        .catch(() => {
          try {
            sessionStorage.removeItem(STUDENT_TOKEN_STORAGE_KEY);
          } catch {}
          setStudentToken(null);
          setProfile(null);
        });
    }
    pathfinderApi
      .listRoadmaps(studentToken)
      .then((res) => setSavedRoadmaps(res.roadmaps))
      .catch(() => {});
    pathfinderApi
      .listMyRequests(studentToken)
      .then((res) => setMyRequests(res.requests))
      .catch(() => {});
    pathfinderApi
      .getChatHistory(studentToken)
      .then((res) => setChatMessages(res.messages))
      .catch(() => {});
  }, [studentToken, profile]);

  useEffect(() => {
    if (!counsellorToken) return;
    pathfinderApi.counsellorMe(counsellorToken).catch(() => {
      try {
        sessionStorage.removeItem(COUNSELLOR_TOKEN_STORAGE_KEY);
      } catch {}
      setCounsellorToken(null);
    });
  }, [counsellorToken]);

  const handleCounsellorLogin = (token: string) => {
    try {
      sessionStorage.setItem(COUNSELLOR_TOKEN_STORAGE_KEY, token);
    } catch {}
    setCounsellorToken(token);
  };

  const handleCounsellorLogout = () => {
    try {
      sessionStorage.removeItem(COUNSELLOR_TOKEN_STORAGE_KEY);
    } catch {}
    setCounsellorToken(null);
  };

  const handleAuthenticated = (token: string, nextProfile: StudentProfile) => {
    try {
      sessionStorage.setItem(STUDENT_TOKEN_STORAGE_KEY, token);
    } catch {}
    setStudentToken(token);
    setProfile({
      ...nextProfile,
      preferredLanguage: nextProfile.preferredLanguage || language,
      accessibilityMode: nextProfile.accessibilityMode ?? accessibilityMode,
      themeMode: nextProfile.themeMode || themeMode,
    });
    if (nextProfile.themeMode) setThemeMode(nextProfile.themeMode);
    setShowOnboarding(false);
  };

  const toggleThemeMode = () => {
    const nextVal: 'light' | 'dark' = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(nextVal);
    if (profile) {
      setProfile({ ...profile, themeMode: nextVal });
    }
    if (studentToken) {
      pathfinderApi.updatePreferences(studentToken, { themeMode: nextVal }).catch(() => {});
    }
  };

  const toggleComfortMode = () => {
    if (!profile) return;
    const nextVal = !profile.comfortMode;
    setProfile({ ...profile, comfortMode: nextVal });
    if (studentToken) {
      pathfinderApi.updatePreferences(studentToken, { comfortMode: nextVal }).catch(() => {});
    }
  };

  const toggleAccessibilityMode = () => {
    const nextVal = !accessibilityMode;
    setAccessibilityMode(nextVal);
    if (profile) {
      setProfile({ ...profile, accessibilityMode: nextVal });
    }
    if (studentToken) {
      pathfinderApi.updatePreferences(studentToken, { accessibilityMode: nextVal }).catch(() => {});
    }
  };

  const handleLanguageChange = (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    if (profile) {
      setProfile({ ...profile, preferredLanguage: nextLang });
    }
    if (studentToken) {
      pathfinderApi.updatePreferences(studentToken, { preferredLanguage: nextLang }).catch(() => {});
    }
  };

  const handleRiasecSaved = (result: RiasecResult, updatedProfile?: StudentProfile) => {
    if (updatedProfile) {
      setProfile(updatedProfile);
    } else if (profile) {
      setProfile({ ...profile, riasecResult: result });
    }
  };

  const handleStudentDataDeleted = () => {
    try {
      sessionStorage.removeItem(STUDENT_TOKEN_STORAGE_KEY);
    } catch {}
    setStudentToken(null);
    setProfile(null);
    setSavedRoadmaps([]);
    setMyRequests([]);
    setChatMessages([]);
    setRecommendations([]);
  };

  const handleOpenCourseDetails = (course: CourseItem) => {
    setModalCourse(course);
    if (studentToken) {
      pathfinderApi
        .trackRecentView(studentToken, 'course', course.id)
        .then((res) => {
          if (res.profile) setProfile(res.profile);
        })
        .catch(() => {});
    }
  };

  const handleToggleSaveCourse = async (courseId: string) => {
    if (!studentToken) {
      setShowOnboarding(true);
      return;
    }
    try {
      const res = await pathfinderApi.toggleSavedCourse(studentToken, courseId);
      if (res.profile) setProfile(res.profile);
    } catch {}
  };

  const handleOpenRoadmapForCareer = (career: CareerItem) => {
    setRoadmapTargetCareer(career);
    navigate(`/roadmap?career=${encodeURIComponent(career.id)}`);
  };

  const handleCheckSkills = (careerId: string) => {
    setSkillTargetCareerId(careerId);
    navigate(`/skills?career=${encodeURIComponent(careerId)}`);
  };

  const handleOpenCounsellorWithContext = (careerTitle?: string) => {
    setCounsellorCareerContext(careerTitle);
    navigate('/counsellor');
  };

  const handleHeaderSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = headerSearch.trim();
    if (!q) {
      navigate('/courses');
      return;
    }
    navigate(`/courses?q=${encodeURIComponent(q)}`);
    setHeaderSearch('');
  };

  // Real notifications derived from student profile, saved roadmaps, exams, and counsellor updates
  const notifications = useMemo(() => {
    const items: Array<{ id: string; title: string; detail: string; to: string }> = [];
    const prefs = profile?.notificationPreferences || {
      examDeadlines: true,
      roadmapReminders: true,
      counsellorUpdates: true,
    };

    if (prefs.counsellorUpdates) {
      const openActions = myRequests.flatMap((r) => (r.actionItems || []).filter((a) => !a.completed));
      if (openActions.length > 0) {
        items.push({
          id: 'notif-counsellor',
          title: `${openActions.length} Counsellor Action Item${openActions.length > 1 ? 's' : ''}`,
          detail: openActions[0].text,
          to: '/roadmap',
        });
      }
    }

    if (profile && !profile.riasecResult) {
      items.push({
        id: 'notif-quiz',
        title: 'Take the 30-Question RIASEC Quiz',
        detail: 'Unlock personalized course & career alignment scores.',
        to: '/quiz',
      });
    }

    if (prefs.roadmapReminders && profile && savedRoadmaps.length === 0) {
      items.push({
        id: 'notif-roadmap',
        title: 'Build Your Career Roadmap',
        detail: 'Save a Beginner-to-Advanced milestone plan.',
        to: '/roadmap',
      });
    }

    if (prefs.examDeadlines) {
      const topExam = EXAMS_CATALOG[0];
      if (topExam) {
        items.push({
          id: 'notif-exam',
          title: `Exam Window: ${topExam.name}`,
          detail: topExam.applicationWindow,
          to: '/exams',
        });
      }
    }

    if (items.length === 0) {
      items.push({
        id: 'notif-explore',
        title: 'Explore & Compare Degrees',
        detail: 'Check side-by-side tuition & practical ratings for 2026.',
        to: '/compare-courses',
      });
    }

    return items;
  }, [profile, myRequests, savedRoadmaps]);

  // 8 Primary Global Navigation Items
  const primaryNavItems = [
    { to: '/', label: t.navHome, end: true },
    { to: '/courses', label: t.navExploreCourses, end: false },
    { to: '/compare-courses', label: t.navCompareCourses, end: false },
    { to: '/roadmap', label: t.navRoadmap, end: false },
    { to: '/recommendations', label: t.navAiRecommendations, end: false },
    { to: '/skills', label: t.navSkillAnalyzer, end: false },
    { to: '/dashboard', label: t.navDashboard, end: false },
    { to: '/profile', label: t.navProfileSettings, end: false },
  ];

  // Secondary Directories & Support Strip (Preserving every existing page cleanly)
  const planningLinks = [
    { to: '/quiz', label: t.navQuiz },
    { to: '/careers', label: `${t.navCareers} (${careers.length})` },
    { to: '/colleges', label: 'Colleges' },
    { to: '/scholarships', label: 'Scholarships' },
    { to: '/exams', label: 'Exams' },
    { to: '/counsellor', label: t.navCounsellor },
    { to: '/guidance', label: 'Streams & Myths' },
    { to: '/resources', label: 'Govt Portals' },
    { to: '/blueprint', label: 'Docs & Research' },
    { to: '/privacy', label: 'Privacy & Consent' },
  ];

  return (
    <div
      className={`min-h-screen transition-colors ${
        accessibilityMode
          ? 'accessibility-mode bg-white dark:bg-[#0B1120]'
          : profile?.comfortMode
            ? 'bg-[#F8FAFC] dark:bg-[#0B1120]'
            : 'bg-white dark:bg-[#0B1120]'
      } text-[#1E293B] dark:text-slate-100`}
    >
      {/* Top Bar: PathFinder Branding + 8 Navigation Items + Search, Notifications & Profile Controls */}
      <header className="sticky top-0 z-30 border-b border-[#1E3A6D] bg-[#26457A]/95 text-white backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Logo & Brand */}
          <NavLink to="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3B6FB6] text-white">
              <Compass className="h-4 w-4" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-base font-bold tracking-tight text-white">
                Path<span className="text-[#C9DAF0]">Finder</span>
              </span>
              <span className="hidden text-[10px] font-medium text-[#C9DAF0] xl:block">
                Discover Your Path. Build Your Future.
              </span>
            </span>
          </NavLink>

          {/* Desktop 8-Item Navigation */}
          <nav aria-label="Main navigation" className="hidden items-center gap-4 overflow-x-auto lg:flex">
            {primaryNavItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `shrink-0 whitespace-nowrap border-b-2 py-5 text-xs font-semibold transition-colors xl:text-[13px] ${
                    isActive || (item.to === '/roadmap' && location.pathname === '/roadmaps')
                      ? 'border-white text-white'
                      : 'border-transparent text-[#DCE7F7] hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Controls: Search + Notifications + Profile + Mobile Toggle */}
          <div className="flex shrink-0 items-center gap-2">
            <form onSubmit={handleHeaderSearchSubmit} className="relative hidden xl:block">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#C9DAF0]" />
              <input
                type="text"
                value={headerSearch}
                onChange={(e) => setHeaderSearch(e.target.value)}
                placeholder="Search courses..."
                aria-label="Quick search courses"
                className="w-36 rounded-lg border border-[#3B6FB6] bg-[#1E3A6D] py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-[#C9DAF0] focus:w-48 focus:border-white focus:outline-none transition-all"
              />
            </form>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                aria-expanded={notifOpen}
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#3B6FB6] bg-[#2E5696] text-white hover:bg-[#3B6FB6]"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#4F46E5] font-mono text-[10px] font-bold text-white tabular-nums">
                    {notifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-80 rounded-xl border border-[#E2E8F0] bg-white p-3 text-[#1E293B] shadow-xl dark:border-[#334155] dark:bg-[#0F172A] dark:text-slate-100">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2 dark:border-[#1E293B]">
                    <span className="text-xs font-bold">Notifications & Reminders</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/profile');
                      }}
                      className="text-[11px] font-semibold text-[#3B6FB6] hover:underline"
                    >
                      Settings
                    </button>
                  </div>
                  <div className="mt-2 space-y-2">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate(n.to);
                        }}
                        className="block w-full rounded-lg border border-[#F1F5F9] bg-[#F8FAFC] p-2.5 text-left text-xs hover:border-[#3B6FB6] dark:border-[#1E293B] dark:bg-[#111A2E]"
                      >
                        <p className="font-semibold text-[#1E293B] dark:text-white">{n.title}</p>
                        <p className="mt-0.5 text-[11px] text-[#475569] dark:text-slate-400">{n.detail}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile / Student Login Quick Button */}
            <button
              type="button"
              onClick={() => (profile ? navigate('/profile') : navigate('/login?role=student'))}
              aria-label={profile ? 'Student profile and settings' : 'Student login'}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#3B6FB6] bg-[#2E5696] px-2.5 text-xs font-semibold text-white hover:bg-[#3B6FB6]"
            >
              <User className="h-3.5 w-3.5 text-[#C9DAF0]" />
              <span className="hidden sm:inline">{profile ? profile.name.split(' ')[0] : 'Student Login'}</span>
            </button>

            {/* Theme Quick Toggle */}
            <button
              type="button"
              onClick={toggleThemeMode}
              aria-label={themeMode === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#3B6FB6] bg-[#2E5696] text-white hover:bg-[#3B6FB6]"
            >
              {themeMode === 'dark' ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Mobile Collapsible Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#3B6FB6] bg-[#2E5696] text-white hover:bg-[#3B6FB6] lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Collapsible Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#1E3A6D] bg-[#1E3A6D] px-4 py-4 lg:hidden">
            <form onSubmit={handleHeaderSearchSubmit} className="mb-3 flex gap-2">
              <input
                type="text"
                value={headerSearch}
                onChange={(e) => setHeaderSearch(e.target.value)}
                placeholder="Search courses, careers..."
                className="flex-1 rounded-lg border border-[#3B6FB6] bg-[#26457A] px-3 py-2 text-xs text-white placeholder:text-[#C9DAF0]"
              />
              <button
                type="submit"
                className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#26457A]"
              >
                Search
              </button>
            </form>
            <nav aria-label="Mobile navigation" className="grid grid-cols-2 gap-1.5">
              {primaryNavItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2 text-xs font-semibold ${
                      isActive ? 'bg-white text-[#26457A]' : 'text-[#DCE7F7] hover:bg-[#2E5696]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <NavLink
                to="/login?role=student"
                className="rounded-lg border border-[#3B6FB6] bg-[#26457A] px-3 py-2 text-xs font-semibold text-white"
              >
                Student Login
              </NavLink>
              <NavLink
                to="/login?role=counsellor"
                className="rounded-lg border border-[#3B6FB6] bg-[#26457A] px-3 py-2 text-xs font-semibold text-white"
              >
                Counsellor Login
              </NavLink>
            </nav>
          </div>
        )}
      </header>

      {/* Secondary Utility Toolbar & Directories Strip */}
      <div className="border-b border-[#E2E8F0] bg-white dark:border-[#1E293B] dark:bg-[#0F172A]">
        <div className="border-b border-[#1F3864] bg-[#2E5696] text-[#E2EBF6]">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#C9DAF0]">
              {profile ? (
                <>
                  <span className="font-semibold text-white">{profile.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{profile.grade}</span>
                  <span aria-hidden="true">·</span>
                  <span>{profile.stream}</span>
                  <span aria-hidden="true">·</span>
                  <span>Budget: {profile.budgetTier}</span>
                  {profile.riasecResult && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-semibold text-white">
                        RIASEC: {profile.riasecResult.topThree.join('')}
                      </span>
                    </>
                  )}
                </>
              ) : (
                <span>{t.brandTagline} · Confusion → Exploration → Informed Choice → Actionable Roadmap</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-[#3B6FB6] bg-[#26457A] px-2 py-1 text-xs">
                <Globe className="h-3.5 w-3.5 text-[#C9DAF0]" />
                <select
                  aria-label="Select language"
                  value={language}
                  onChange={(e) => handleLanguageChange(e.target.value as LanguageCode)}
                  className="bg-transparent text-xs font-medium text-white focus:outline-none"
                >
                  <option value="en" className="bg-[#26457A] text-white">English</option>
                  <option value="hi" className="bg-[#26457A] text-white">हिन्दी (Hindi)</option>
                  <option value="ta" className="bg-[#26457A] text-white">தமிழ் (Tamil)</option>
                </select>
              </div>

              <button
                type="button"
                onClick={toggleAccessibilityMode}
                aria-pressed={accessibilityMode}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  accessibilityMode
                    ? 'border-white bg-white text-[#2E5696]'
                    : 'border-[#3B6FB6] bg-[#26457A] text-white hover:bg-[#3B6FB6]'
                }`}
              >
                <Accessibility className="h-3.5 w-3.5" />
                <span>{accessibilityMode ? t.accessibleOn : t.accessibleOff}</span>
              </button>

              {profile && (
                <button
                  type="button"
                  onClick={toggleComfortMode}
                  aria-pressed={profile.comfortMode}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    profile.comfortMode
                      ? 'border-white bg-white text-[#2E5696]'
                      : 'border-[#3B6FB6] bg-[#26457A] text-white hover:bg-[#3B6FB6]'
                  }`}
                >
                  <HeartHandshake className="h-3.5 w-3.5" />
                  <span>{profile.comfortMode ? t.comfortOn : t.comfortOff}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowOnboarding((v) => !v)}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#3B6FB6] bg-[#26457A] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#3B6FB6]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#C9DAF0]" />
                <span>{profile ? 'Session' : 'Quick Start'}</span>
              </button>

              <NavLink
                to={counsellorToken ? '/counsellor?tab=desk' : '/login?role=counsellor'}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#3B6FB6] bg-[#26457A] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#3B6FB6]"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#C9DAF0]" />
                <span>{counsellorToken ? 'Counsellor Desk' : 'Counsellor Login'}</span>
              </NavLink>

              <NavLink
                to="/admin"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#3B6FB6] bg-[#26457A] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#3B6FB6]"
              >
                <Shield className="h-3.5 w-3.5 text-[#C9DAF0]" />
                <span>Admin</span>
              </NavLink>
            </div>
          </div>
        </div>

        {/* Clean Planning & Directory Sub-Navigation Strip */}
        <div className="bg-[#F4F7FB] dark:bg-[#111A2E]">
          <nav
            aria-label="Planning tools and directories"
            className="mx-auto flex max-w-7xl items-center gap-3 overflow-x-auto px-4 py-2 sm:px-6"
          >
            {planningLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[#3B6FB6] text-white'
                      : 'text-[#475569] hover:bg-white hover:text-[#1E293B] dark:text-slate-300 dark:hover:bg-[#1E293B] dark:hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </div>

      {/* Main Content Viewport */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {showOnboarding && (
          <div className="mb-8">
            <StudentOnboardingPanel
              initialProfile={profile || DEFAULT_PROFILE}
              onAuthenticated={handleAuthenticated}
              onCancel={() => setShowOnboarding(false)}
            />
          </div>
        )}

        <Routes>
          <Route
            path="/"
            element={
              <HomeView
                careers={careers}
                profile={profile}
                onOpenCourseDetails={handleOpenCourseDetails}
                onOpenCareerRoadmap={handleOpenRoadmapForCareer}
                onOpenOnboarding={() => setShowOnboarding(true)}
              />
            }
          />

          <Route
            path="/courses"
            element={
              <ExploreCoursesView
                profile={profile}
                onOpenCourseDetails={handleOpenCourseDetails}
                onToggleSaveCourse={handleToggleSaveCourse}
              />
            }
          />

          <Route
            path="/compare-courses"
            element={
              <CourseComparisonView
                studentToken={studentToken}
                profile={profile}
                language={language}
                onProfileUpdated={setProfile}
                onOpenOnboarding={() => setShowOnboarding(true)}
              />
            }
          />

          <Route
            path="/roadmap"
            element={
              <RoadmapView
                token={studentToken}
                profile={profile}
                careers={careers}
                language={language}
                initialCareer={roadmapTargetCareer}
                savedRoadmaps={savedRoadmaps}
                recommendations={recommendations}
                myRequests={myRequests}
                onRequestUpdated={(req) =>
                  setMyRequests((prev) => prev.map((r) => (r.id === req.id ? req : r)))
                }
                onRoadmapSaved={(rm) => setSavedRoadmaps((prev) => [rm, ...prev])}
                onRoadmapUpdated={(rm) =>
                  setSavedRoadmaps((prev) => prev.map((x) => (x.id === rm.id ? rm : x)))
                }
                onOpenOnboarding={() => setShowOnboarding(true)}
                onOpenCourseDetails={handleOpenCourseDetails}
              />
            }
          />

          <Route
            path="/roadmaps"
            element={
              <RoadmapView
                token={studentToken}
                profile={profile}
                careers={careers}
                language={language}
                initialCareer={roadmapTargetCareer}
                savedRoadmaps={savedRoadmaps}
                recommendations={recommendations}
                myRequests={myRequests}
                onRequestUpdated={(req) =>
                  setMyRequests((prev) => prev.map((r) => (r.id === req.id ? req : r)))
                }
                onRoadmapSaved={(rm) => setSavedRoadmaps((prev) => [rm, ...prev])}
                onRoadmapUpdated={(rm) =>
                  setSavedRoadmaps((prev) => prev.map((x) => (x.id === rm.id ? rm : x)))
                }
                onOpenOnboarding={() => setShowOnboarding(true)}
                onOpenCourseDetails={handleOpenCourseDetails}
              />
            }
          />

          <Route
            path="/recommendations"
            element={
              <RecommendationsView
                token={studentToken}
                profile={profile}
                careers={careers}
                language={language}
                messages={chatMessages}
                recommendations={recommendations}
                savedRoadmaps={savedRoadmaps}
                onAuthenticated={handleAuthenticated}
                onOpenProfilePanel={() => setShowOnboarding(true)}
                onRecommendationsChange={setRecommendations}
                onMessagesChange={setChatMessages}
                onSelectCareer={handleOpenRoadmapForCareer}
                onRequestCounsellor={handleOpenCounsellorWithContext}
                onOpenCourseDetails={handleOpenCourseDetails}
              />
            }
          />

          <Route
            path="/skills"
            element={
              <SkillGapView
                careers={careers}
                language={language}
                initialCareerId={skillTargetCareerId}
                studentToken={studentToken}
                profile={profile}
                onProfileUpdated={setProfile}
                onOpenCourseDetails={handleOpenCourseDetails}
              />
            }
          />

          <Route
            path="/dashboard"
            element={
              <StudentDashboardView
                studentToken={studentToken}
                profile={profile}
                language={language}
                recommendations={recommendations}
                onOpenOnboarding={() => setShowOnboarding(true)}
                onProfileUpdated={setProfile}
                onOpenCourseDetails={handleOpenCourseDetails}
              />
            }
          />

          <Route
            path="/profile"
            element={
              <ProfileSettingsView
                studentToken={studentToken}
                profile={profile}
                language={language}
                accessibilityMode={accessibilityMode}
                themeMode={themeMode}
                onAuthenticated={handleAuthenticated}
                onProfileUpdated={setProfile}
                onLanguageChange={handleLanguageChange}
                onToggleAccessibilityMode={toggleAccessibilityMode}
                onToggleThemeMode={toggleThemeMode}
                onDataDeleted={handleStudentDataDeleted}
              />
            }
          />

          <Route
            path="/quiz"
            element={
              <QuizView
                token={studentToken}
                profile={profile}
                careers={careers}
                language={language}
                onRiasecSaved={handleRiasecSaved}
                onExploreCareer={handleOpenRoadmapForCareer}
              />
            }
          />

          <Route
            path="/careers"
            element={
              <CareersExplorerView
                careers={careers}
                language={language}
                studentToken={studentToken}
                profile={profile}
                onProfileUpdated={setProfile}
                onBuildRoadmap={handleOpenRoadmapForCareer}
                onRequestCounsellor={handleOpenCounsellorWithContext}
                onCheckSkills={handleCheckSkills}
                onCompareCourses={(courseA, courseB) =>
                  navigate(`/compare-courses?courseA=${encodeURIComponent(courseA)}&courseB=${encodeURIComponent(courseB)}`)
                }
              />
            }
          />

          <Route
            path="/colleges"
            element={
              <CollegesView
                language={language}
                studentToken={studentToken}
                profile={profile}
                onProfileUpdated={setProfile}
                onOpenOnboarding={() => setShowOnboarding(true)}
              />
            }
          />
          <Route path="/scholarships" element={<ScholarshipsView language={language} studentToken={studentToken} profile={profile} />} />
          <Route
            path="/exams"
            element={
              <ExamsView
                careers={careers}
                language={language}
                studentToken={studentToken}
                profile={profile}
                onProfileUpdated={setProfile}
              />
            }
          />
          <Route path="/guidance" element={<GuidancePagesView language={language} />} />
          <Route path="/resources" element={<ResourcesView language={language} />} />

          <Route
            path="/login"
            element={
              <LoginPortalView
                initialProfile={profile || DEFAULT_PROFILE}
                studentToken={studentToken}
                profile={profile}
                onStudentAuthenticated={handleAuthenticated}
                onStudentLogout={handleStudentDataDeleted}
                counsellorToken={counsellorToken}
                onCounsellorLogin={handleCounsellorLogin}
                onCounsellorLogout={handleCounsellorLogout}
              />
            }
          />

          <Route
            path="/counsellor"
            element={
              <CounsellorPortalView
                studentToken={studentToken}
                profile={profile}
                onProfileUpdated={setProfile}
                counsellorToken={counsellorToken}
                onCounsellorLogin={handleCounsellorLogin}
                onCounsellorLogout={handleCounsellorLogout}
                onStudentDataDeleted={handleStudentDataDeleted}
                recentChatMessages={chatMessages}
                prefilledCareerTitle={counsellorCareerContext}
                myRequests={myRequests}
                onRequestCreated={(req) => setMyRequests((prev) => [req, ...prev])}
                onRequestUpdated={(req) =>
                  setMyRequests((prev) => prev.map((r) => (r.id === req.id ? req : r)))
                }
              />
            }
          />

          <Route
            path="/admin"
            element={
              <AdminConsoleView
                adminToken={adminToken}
                onAdminLogin={(tok) => setAdminToken(tok)}
                onAdminLogout={() => setAdminToken(null)}
                onCareersUpdated={(nextCareers) => setCareers(nextCareers)}
              />
            }
          />

          <Route path="/blueprint" element={<BlueprintView adminToken={adminToken} />} />
          <Route
            path="/verify-email"
            element={
              <AccountRecoveryView
                mode="verify-email"
                onVerifiedRefresh={() => {
                  if (studentToken) {
                    pathfinderApi.getMe(studentToken).then((res) => setProfile(res.profile)).catch(() => {});
                  }
                }}
              />
            }
          />
          <Route path="/reset-password" element={<AccountRecoveryView mode="reset-password" />} />
          <Route
            path="/parent-consent"
            element={
              <AccountRecoveryView
                mode="parent-consent"
                onVerifiedRefresh={() => {
                  if (studentToken) {
                    pathfinderApi.getMe(studentToken).then((res) => setProfile(res.profile)).catch(() => {});
                  }
                }}
              />
            }
          />
          <Route
            path="/privacy"
            element={
              <PrivacyPolicyView
                language={language}
                studentToken={studentToken}
                profile={profile}
                onDataDeleted={handleStudentDataDeleted}
              />
            }
          />
        </Routes>
      </main>

      <GlobalFooter />

      <CourseDetailsModal
        course={modalCourse}
        isSaved={Boolean(modalCourse && profile?.savedCourseIds?.includes(modalCourse.id))}
        onClose={() => setModalCourse(null)}
        onToggleSave={handleToggleSaveCourse}
        onCompare={(courseId) => navigate(`/compare-courses?courseA=${encodeURIComponent(courseId)}`)}
      />

      {location.pathname !== '/recommendations' && (
        <button
          type="button"
          onClick={() => navigate('/recommendations')}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-lg border border-[#26457A] bg-[#2E5696] px-4 py-2.5 text-xs font-semibold text-white shadow-lg hover:bg-[#3B6FB6]"
        >
          <MessageSquare className="h-4 w-4 text-[#C9DAF0]" />
          <span>AI Career Chat</span>
        </button>
      )}
    </div>
  );
}
