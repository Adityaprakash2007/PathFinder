import {
  AppointmentSlot,
  AuditActorRole,
  AuditLogEntry,
  AuditTargetType,
  CareerItem,
  CareerRecommendation,
  CaseStatus,
  CategorizedCourseRecommendations,
  ChatMessage,
  CollegeComparisonResult,
  CollegeItem,
  CounsellorAccountSummary,
  CounsellorAuthStatus,
  CounsellorRequest,
  CourseComparisonResult,
  CourseItem,
  CourseReview,
  ExamItem,
  LanguageCode,
  PriorityLevel,
  RiasecResult,
  SavedComparison,
  SavedRoadmap,
  ScholarshipItem,
  StudentDashboardSummary,
  StudentProfile,
} from '../types/pathfinder';

async function apiFetch<T>(
  url: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const mergedHeaders: Record<string, string> = {
    ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
    ...(headers as Record<string, string>),
  };
  if (token) {
    mergedHeaders.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...rest, headers: mergedHeaders });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export interface CounsellorAnalytics {
  totalRequests: number;
  requestsPerWeek: Array<{ week: string; count: number }>;
  priorityCounts: { URGENT: number; ELEVATED: number; STANDARD: number };
  statusCounts: {
    Open: number;
    'In Review': number;
    'Follow-up Scheduled': number;
    Resolved: number;
  };
  topExploredCareers: Array<{ id: string; title: string; views: number }>;
}

export const pathfinderApi = {
  health: () =>
    apiFetch<{
      ok: boolean;
      hasGeminiKey: boolean;
      mongoActive: boolean;
      counsellorAuthMode: 'env' | 'claimed' | 'unclaimed';
      adminAuthMode: 'env' | 'claimed' | 'unclaimed';
    }>('/api/health'),

  guestEntry: (payload: Partial<StudentProfile>) =>
    apiFetch<{ token: string; profile: StudentProfile }>('/api/auth/guest', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  registerStudent: (payload: Partial<StudentProfile> & { password: string }) =>
    apiFetch<{ token: string; profile: StudentProfile }>('/api/auth/student/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginStudent: (email: string, password: string) =>
    apiFetch<{ token: string; profile: StudentProfile }>('/api/auth/student/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getMe: (token: string) =>
    apiFetch<{ profile: StudentProfile }>('/api/auth/me', {
      token,
    }),

  changePassword: (token: string, currentPassword: string, newPassword: string) =>
    apiFetch<{ updated: boolean; message: string }>('/api/auth/student/change-password', {
      method: 'POST',
      token,
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  forgotPassword: (email: string) =>
    apiFetch<{ ok: boolean; message: string }>('/api/auth/student/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (token: string, newPassword: string) =>
    apiFetch<{ updated: boolean; message: string }>('/api/auth/student/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    }),

  resendVerification: (options?: { token?: string | null; email?: string }) =>
    apiFetch<{ ok: boolean; message: string }>('/api/auth/student/resend-verification', {
      method: 'POST',
      token: options?.token || undefined,
      body: JSON.stringify(options?.email ? { email: options.email } : {}),
    }),

  verifyEmail: (token: string) =>
    apiFetch<{ verified: boolean; message: string }>('/api/auth/student/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  resendParentConsent: (token: string, parentEmail?: string) =>
    apiFetch<{ ok: boolean; confirmed: boolean; parentEmail?: string; message: string }>(
      '/api/auth/student/resend-parent-consent',
      {
        method: 'POST',
        token,
        body: JSON.stringify(parentEmail ? { parentEmail } : {}),
      }
    ),

  confirmParentConsent: (token: string) =>
    apiFetch<{ confirmed: boolean; message: string }>('/api/auth/student/confirm-parent-consent', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  submitRiasecQuiz: (token: string, answers: Record<number, number>) =>
    apiFetch<{ riasecResult: RiasecResult; profile?: StudentProfile }>('/api/profile/riasec', {
      method: 'POST',
      token,
      body: JSON.stringify({ answers }),
    }),

  updatePreferences: (token: string, payload: Partial<StudentProfile>) =>
    apiFetch<{ profile?: StudentProfile; updated?: boolean }>('/api/profile/preferences', {
      method: 'PATCH',
      token,
      body: JSON.stringify(payload),
    }),

  toggleShortlistCareer: (token: string, careerId: string) =>
    apiFetch<{ shortlistedCareerIds: string[]; profile?: StudentProfile }>('/api/profile/shortlist', {
      method: 'PATCH',
      token,
      body: JSON.stringify({ careerId }),
    }),

  toggleSavedExam: (token: string, examId: string) =>
    apiFetch<{ savedExamIds: string[]; profile?: StudentProfile }>('/api/profile/saved-exams', {
      method: 'PATCH',
      token,
      body: JSON.stringify({ examId }),
    }),

  getReminderStatus: (token: string) =>
    apiFetch<{
      optedIn: boolean;
      preferences: {
        examDeadlines: boolean;
        roadmapReminders: boolean;
        counsellorUpdates: boolean;
        emailRemindersOptIn?: boolean;
      };
      deliveriesCount: number;
      recentDeliveries: Array<{ id: string; kind: 'exam_date' | 'appointment'; targetId: string; sentAt: string }>;
    }>('/api/reminders/status', { token }),

  sendMyReminders: (token: string, scope: 'all' | 'exams' | 'appointments' = 'all') =>
    apiFetch<{
      ok: boolean;
      optedIn: boolean;
      examsSent: number;
      appointmentsSent: number;
      skippedAlreadySent: number;
      skippedByPreferences: number;
    }>('/api/reminders/send', {
      method: 'POST',
      token,
      body: JSON.stringify({ scope }),
    }),

  toggleSavedCourse: (token: string, courseId: string) =>
    apiFetch<{ savedCourseIds: string[]; profile?: StudentProfile }>('/api/profile/saved-courses', {
      method: 'PATCH',
      token,
      body: JSON.stringify({ courseId }),
    }),

  toggleSavedCollege: (token: string, collegeId: string) =>
    apiFetch<{ savedCollegeIds: string[]; profile?: StudentProfile }>('/api/profile/saved-colleges', {
      method: 'PATCH',
      token,
      body: JSON.stringify({ collegeId }),
    }),

  trackRecentView: (token: string, kind: 'career' | 'course' | 'college', itemId: string) =>
    apiFetch<{ profile?: StudentProfile }>('/api/profile/recent-view', {
      method: 'POST',
      token,
      body: JSON.stringify({ kind, itemId }),
    }),

  saveSkillProgress: (token: string, careerId: string, completedSkills: string[]) =>
    apiFetch<{ skillProgress: Record<string, string[]>; profile?: StudentProfile }>(
      '/api/profile/skill-progress',
      {
        method: 'PATCH',
        token,
        body: JSON.stringify({ careerId, completedSkills }),
      }
    ),

  deleteMyData: (token: string) =>
    apiFetch<{ deleted: boolean; message: string }>('/api/profile', {
      method: 'DELETE',
      token,
    }),

  counsellorStatus: () =>
    apiFetch<CounsellorAuthStatus>('/api/auth/counsellor/status'),

  counsellorSetup: (passcode: string) =>
    apiFetch<{ token: string; mode: 'claimed'; legacyTransition?: boolean }>('/api/auth/counsellor/setup', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  counsellorLogin: (credentials: { email: string; password: string } | { passcode: string }) =>
    apiFetch<{
      token: string;
      counsellor?: { id: string; name: string; email: string };
      legacyTransition?: boolean;
    }>('/api/auth/counsellor/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    }),

  counsellorMe: (token: string) =>
    apiFetch<{ id: string; name: string; email: string | null; isLegacySession: boolean }>(
      '/api/auth/counsellor/me',
      { token }
    ),

  counsellorChangePassword: (token: string, currentPassword: string, newPassword: string) =>
    apiFetch<{ updated: boolean; message: string }>('/api/auth/counsellor/change-password', {
      method: 'POST',
      token,
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  listCareers: (params?: { category?: string; budget?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.budget) qs.set('budget', params.budget);
    if (params?.q) qs.set('q', params.q);
    return apiFetch<{ careers: CareerItem[] }>(`/api/careers?${qs.toString()}`);
  },

  trackCareerView: (id: string) =>
    apiFetch<{ id: string; views: number }>(`/api/careers/${encodeURIComponent(id)}/view`, {
      method: 'POST',
    }),

  listColleges: (params?: { exam?: string; state?: string; feeLevel?: string; type?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.exam) qs.set('exam', params.exam);
    if (params?.state) qs.set('state', params.state);
    if (params?.feeLevel) qs.set('feeLevel', params.feeLevel);
    if (params?.type) qs.set('type', params.type);
    if (params?.q) qs.set('q', params.q);
    return apiFetch<{ colleges: CollegeItem[] }>(`/api/colleges?${qs.toString()}`);
  },

  listScholarships: (params?: { category?: string; state?: string; classLevel?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.state) qs.set('state', params.state);
    if (params?.classLevel) qs.set('classLevel', params.classLevel);
    if (params?.q) qs.set('q', params.q);
    return apiFetch<{ scholarships: ScholarshipItem[] }>(`/api/scholarships?${qs.toString()}`);
  },

  listExams: (params?: { careerId?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.careerId) qs.set('careerId', params.careerId);
    if (params?.q) qs.set('q', params.q);
    return apiFetch<{ exams: ExamItem[] }>(`/api/exams?${qs.toString()}`);
  },

  getSmartMatches: (token: string) =>
    apiFetch<{
      colleges: Array<{ item: CollegeItem; matchScore: number; matchReason: string }>;
      scholarships: Array<{ item: ScholarshipItem; matchScore: number; matchReason: string }>;
      exams: Array<{ item: ExamItem; matchScore: number; matchReason: string }>;
    }>('/api/smart-matches', { token }),

  listCourses: (params?: {
    level?: string;
    categoryTag?: string;
    budget?: string;
    stream?: string;
    careerId?: string;
    q?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.level) qs.set('level', params.level);
    if (params?.categoryTag) qs.set('categoryTag', params.categoryTag);
    if (params?.budget) qs.set('budget', params.budget);
    if (params?.stream) qs.set('stream', params.stream);
    if (params?.careerId) qs.set('careerId', params.careerId);
    if (params?.q) qs.set('q', params.q);
    return apiFetch<{ courses: CourseItem[] }>(`/api/courses?${qs.toString()}`);
  },

  getCourseRecommendations: (token?: string | null, query?: { grade?: string; stream?: string; budgetTier?: string }) => {
    const qs = new URLSearchParams();
    if (query?.grade) qs.set('grade', query.grade);
    if (query?.stream) qs.set('stream', query.stream);
    if (query?.budgetTier) qs.set('budgetTier', query.budgetTier);
    return apiFetch<{ recommendations: CategorizedCourseRecommendations }>(
      `/api/courses/recommendations?${qs.toString()}`,
      { token }
    );
  },

  compareCourses: (
    courseAId: string,
    courseBId: string,
    token?: string | null,
    profile?: Partial<StudentProfile>
  ) =>
    apiFetch<{ comparison: CourseComparisonResult }>('/api/courses/compare', {
      method: 'POST',
      token,
      body: JSON.stringify({ courseAId, courseBId, ...(token ? {} : { profile }) }),
    }),

  askCourseAssistant: (
    token: string,
    payload: {
      question: string;
      courseAId?: string;
      courseBId?: string;
      language?: LanguageCode;
      offlineFallback?: boolean;
    }
  ) =>
    apiFetch<{ answer: string; recommendedCourseIds: string[]; fallbackUsed: boolean }>(
      '/api/courses/assistant',
      {
        method: 'POST',
        token,
        body: JSON.stringify(payload),
      }
    ),

  listCourseReviews: (courseId: string) =>
    apiFetch<{ reviews: CourseReview[] }>(`/api/courses/${encodeURIComponent(courseId)}/reviews`),

  submitCourseReview: (
    token: string,
    courseId: string,
    payload: {
      reviewerType: 'Student' | 'Alumni';
      rating: number;
      pros?: string;
      cons?: string;
      comment: string;
    }
  ) =>
    apiFetch<{ review: CourseReview }>(`/api/courses/${encodeURIComponent(courseId)}/reviews`, {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  compareColleges: (
    collegeAId: string,
    collegeBId: string,
    token?: string | null,
    profile?: Partial<StudentProfile>
  ) =>
    apiFetch<{ comparison: CollegeComparisonResult }>('/api/colleges/compare', {
      method: 'POST',
      token,
      body: JSON.stringify({ collegeAId, collegeBId, ...(token ? {} : { profile }) }),
    }),

  listComparisons: (token: string) =>
    apiFetch<{ comparisons: SavedComparison[] }>('/api/comparisons', { token }),

  getSharedComparison: (shareId: string) =>
    apiFetch<{ comparison: Omit<SavedComparison, 'studentId'> }>(
      `/api/comparisons/shared/${encodeURIComponent(shareId)}`
    ),

  saveComparison: (
    token: string,
    payload: { type: 'course' | 'college'; itemAId: string; itemBId: string; notes?: string }
  ) =>
    apiFetch<{ comparison: SavedComparison }>('/api/comparisons', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  deleteComparison: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; id: string }>(`/api/comparisons/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    }),

  getDashboard: (token: string) =>
    apiFetch<{ dashboard: StudentDashboardSummary }>('/api/dashboard', { token }),

  getChatHistory: (token: string) =>
    apiFetch<{ messages: ChatMessage[] }>('/api/chat/history', { token }),

  clearChatHistory: (token: string) =>
    apiFetch<{ cleared: boolean }>('/api/chat/history', {
      method: 'DELETE',
      token,
    }),

  getRecommendations: (token: string, profile: Partial<StudentProfile> & { offlineFallback?: boolean }) =>
    apiFetch<{ recommendations: CareerRecommendation[]; fallbackUsed?: boolean }>('/api/recommendations', {
      method: 'POST',
      token,
      body: JSON.stringify(profile),
    }),

  sendChatMessage: (
    token: string,
    payload: {
      message: string;
      history: Array<{ sender: 'student' | 'assistant'; text: string }>;
      comfortMode: boolean;
      language?: LanguageCode;
      offlineFallback?: boolean;
      profile: Partial<StudentProfile>;
    }
  ) =>
    apiFetch<{
      reply: string;
      suggestedCareerIds: string[];
      followUpQuestions: string[];
      flaggedForHuman: boolean;
      flagReason?: string;
      priority?: PriorityLevel;
      fallbackUsed?: boolean;
    }>('/api/chat', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  sendChatMessageStream: async (
    token: string,
    payload: {
      message: string;
      history: Array<{ sender: 'student' | 'assistant'; text: string }>;
      comfortMode: boolean;
      language?: LanguageCode;
      offlineFallback?: boolean;
      profile: Partial<StudentProfile>;
    },
    callbacks: {
      onChunk: (chunkText: string) => void;
    }
  ): Promise<{
    reply: string;
    suggestedCareerIds: string[];
    followUpQuestions: string[];
    flaggedForHuman: boolean;
    flagReason?: string;
    priority?: PriorityLevel;
    fallbackUsed?: boolean;
  }> => {
    const res = await fetch('/api/chat/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error((errData as { error?: string }).error || `Request failed (${res.status})`);
    }

    if (!res.body) {
      return pathfinderApi.sendChatMessage(token, payload);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let donePayload: {
      reply: string;
      suggestedCareerIds: string[];
      followUpQuestions: string[];
      flaggedForHuman: boolean;
      flagReason?: string;
      priority?: PriorityLevel;
      fallbackUsed?: boolean;
    } | null = null;

    const processEventBlock = (evt: string) => {
      for (const line of evt.split(/\r?\n/)) {
        if (!line.startsWith('data:')) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;
        try {
          const parsed = JSON.parse(jsonStr);
          if (parsed.type === 'chunk' && typeof parsed.text === 'string') {
            callbacks.onChunk(parsed.text);
          } else if (parsed.type === 'done') {
            donePayload = parsed;
          }
        } catch {
          // ignore partial SSE JSON frames
        }
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const events = buffer.split(/\r?\n\r?\n/);
      buffer = events.pop() || '';
      for (const evt of events) {
        processEventBlock(evt);
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      processEventBlock(buffer);
    }

    if (donePayload) {
      return donePayload;
    }
    throw new Error('Chat stream closed unexpectedly. Please try again.');
  },

  listRoadmaps: (token: string) =>
    apiFetch<{ roadmaps: SavedRoadmap[] }>('/api/roadmaps', {
      token,
    }),

  saveRoadmap: (
    token: string,
    payload: { careerId: string; includeAlternative: boolean; customNote: string }
  ) =>
    apiFetch<{ roadmap: SavedRoadmap }>('/api/roadmaps', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  updateRoadmapProgress: (token: string, roadmapId: string, completedSteps: number[]) =>
    apiFetch<{ roadmap: SavedRoadmap }>(`/api/roadmaps/${roadmapId}/progress`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({ completedSteps }),
    }),

  listMyRequests: (token: string) =>
    apiFetch<{ requests: CounsellorRequest[] }>('/api/requests/mine', {
      token,
    }),

  createRequest: (
    token: string,
    payload: {
      selectedCareerTitle?: string;
      studentNote: string;
      isAnonymous: boolean;
      recentMessages: Array<{ sender: string; text: string }>;
    }
  ) =>
    apiFetch<{ request: CounsellorRequest }>('/api/requests', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  replyToMyRequest: (token: string, requestId: string, text: string) =>
    apiFetch<{ request: CounsellorRequest }>(`/api/requests/${requestId}/reply`, {
      method: 'POST',
      token,
      body: JSON.stringify({ text }),
    }),

  listCounsellorRequests: (token: string) =>
    apiFetch<{ requests: CounsellorRequest[] }>('/api/counsellor/requests', {
      token,
    }),

  getCounsellorAnalytics: (token: string) =>
    apiFetch<CounsellorAnalytics>('/api/counsellor/analytics', { token }),

  updateCounsellorRequest: (
    token: string,
    requestId: string,
    payload: { status?: CaseStatus; priority?: PriorityLevel; aiSummary?: string }
  ) =>
    apiFetch<{ request: CounsellorRequest }>(`/api/counsellor/requests/${requestId}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify(payload),
    }),

  replyAsCounsellor: (token: string, requestId: string, text: string) =>
    apiFetch<{ request: CounsellorRequest }>(`/api/counsellor/requests/${requestId}/reply`, {
      method: 'POST',
      token,
      body: JSON.stringify({ text }),
    }),

  addCounsellorActionItem: (token: string, requestId: string, text: string) =>
    apiFetch<{ request: CounsellorRequest }>(`/api/counsellor/requests/${requestId}/action-items`, {
      method: 'POST',
      token,
      body: JSON.stringify({ text }),
    }),

  toggleStudentActionItem: (token: string, requestId: string, itemId: string, completed: boolean) =>
    apiFetch<{ request: CounsellorRequest }>(`/api/requests/${requestId}/action-items/${itemId}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({ completed }),
    }),

  listAppointments: (token: string) =>
    apiFetch<{ slots: AppointmentSlot[] }>('/api/appointments', { token }),

  bookAppointmentSlot: (
    token: string,
    slotId: string,
    payload: { studentNote?: string; isAnonymous?: boolean }
  ) =>
    apiFetch<{ slot: AppointmentSlot }>(`/api/appointments/${slotId}/book`, {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  listCounsellorAppointments: (token: string) =>
    apiFetch<{ slots: AppointmentSlot[] }>('/api/counsellor/appointments', { token }),

  createAppointmentSlot: (
    token: string,
    payload: {
      counsellorName: string;
      dateLabel: string;
      timeLabel: string;
      mode: 'In-Person (School)' | 'Audio / Video Call';
    }
  ) =>
    apiFetch<{ slot: AppointmentSlot }>('/api/counsellor/appointments', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  getBlueprintDocs: () =>
    apiFetch<{ sections: Array<{ id: string; title: string; file: string; content: string }> }>(
      '/api/blueprint'
    ),

  adminStatus: () =>
    apiFetch<{ mode: 'env' | 'claimed' | 'unclaimed' }>('/api/auth/admin/status'),

  adminSetup: (passcode: string) =>
    apiFetch<{ token: string; mode: 'claimed' }>('/api/auth/admin/setup', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  adminLogin: (passcode: string) =>
    apiFetch<{ token: string }>('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  adminOverview: (token: string) =>
    apiFetch<{
      stats: {
        totalCareers: number;
        customCareers: number;
        totalColleges: number;
        totalScholarships: number;
        totalExams: number;
        registeredStudents: number;
        savedRoadmaps: number;
        counsellorCases: number;
        urgentCases: number;
        elevatedCases: number;
        activeCounsellors?: number;
        auditEvents?: number;
      };
      users: Array<{ id: string; name: string; email?: string; grade: string; stream: string }>;
      counsellorAccounts?: CounsellorAccountSummary[];
      counsellorTransition?: CounsellorAuthStatus;
      customCareers: CareerItem[];
      careers: CareerItem[];
      colleges: CollegeItem[];
      scholarships: ScholarshipItem[];
      exams: ExamItem[];
    }>('/api/admin/overview', { token }),

  adminListAuditLogs: (
    token: string,
    params?: {
      actorRole?: AuditActorRole;
      targetType?: AuditTargetType;
      q?: string;
      limit?: number;
    }
  ) => {
    const qs = new URLSearchParams();
    if (params?.actorRole) qs.set('actorRole', params.actorRole);
    if (params?.targetType) qs.set('targetType', params.targetType);
    if (params?.q?.trim()) qs.set('q', params.q.trim());
    if (params?.limit) qs.set('limit', String(params.limit));
    const query = qs.toString();
    return apiFetch<{ logs: AuditLogEntry[]; total: number }>(
      `/api/admin/audit-logs${query ? `?${query}` : ''}`,
      { token }
    );
  },

  adminListCounsellors: (token: string) =>
    apiFetch<{ counsellors: CounsellorAccountSummary[]; transition: CounsellorAuthStatus }>(
      '/api/admin/counsellors',
      { token }
    ),

  adminCreateCounsellor: (
    token: string,
    payload: { name: string; email: string; password: string; sendWelcomeEmail?: boolean }
  ) =>
    apiFetch<{ counsellor: CounsellorAccountSummary; transition: CounsellorAuthStatus }>(
      '/api/admin/counsellors',
      {
        method: 'POST',
        token,
        body: JSON.stringify(payload),
      }
    ),

  adminUpdateCounsellor: (
    token: string,
    id: string,
    payload: { name?: string; email?: string; active?: boolean; password?: string }
  ) =>
    apiFetch<{ counsellor: CounsellorAccountSummary }>(`/api/admin/counsellors/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify(payload),
    }),

  adminDeleteCounsellor: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; id: string; transition: CounsellorAuthStatus }>(
      `/api/admin/counsellors/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        token,
      }
    ),

  adminRetireLegacyCounsellor: (token: string) =>
    apiFetch<{ retired: boolean; transition: CounsellorAuthStatus }>(
      '/api/admin/counsellors/retire-legacy',
      {
        method: 'POST',
        token,
      }
    ),

  adminCreateCareer: (token: string, payload: Record<string, unknown>) =>
    apiFetch<{ career: CareerItem }>('/api/admin/careers', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  adminUpdateCareer: (token: string, id: string, payload: Record<string, unknown>) =>
    apiFetch<{ career: CareerItem }>(`/api/admin/careers/${id}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify(payload),
    }),

  adminDeleteCareer: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; id: string }>(`/api/admin/careers/${id}`, {
      method: 'DELETE',
      token,
    }),

  adminCreateCollege: (token: string, payload: Record<string, unknown>) =>
    apiFetch<{ college: CollegeItem }>('/api/admin/colleges', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  adminUpdateCollege: (token: string, id: string, payload: Record<string, unknown>) =>
    apiFetch<{ college: CollegeItem }>(`/api/admin/colleges/${id}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify(payload),
    }),

  adminDeleteCollege: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; id: string }>(`/api/admin/colleges/${id}`, {
      method: 'DELETE',
      token,
    }),

  adminCreateScholarship: (token: string, payload: Record<string, unknown>) =>
    apiFetch<{ scholarship: ScholarshipItem }>('/api/admin/scholarships', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  adminUpdateScholarship: (token: string, id: string, payload: Record<string, unknown>) =>
    apiFetch<{ scholarship: ScholarshipItem }>(`/api/admin/scholarships/${id}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify(payload),
    }),

  adminDeleteScholarship: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; id: string }>(`/api/admin/scholarships/${id}`, {
      method: 'DELETE',
      token,
    }),

  adminCreateExam: (token: string, payload: Record<string, unknown>) =>
    apiFetch<{ exam: ExamItem }>('/api/admin/exams', {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }),

  adminUpdateExam: (token: string, id: string, payload: Record<string, unknown>) =>
    apiFetch<{ exam: ExamItem }>(`/api/admin/exams/${id}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify(payload),
    }),

  adminDeleteExam: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; id: string }>(`/api/admin/exams/${id}`, {
      method: 'DELETE',
      token,
    }),
};
