export type UserRole = 'student' | 'counsellor' | 'admin' | 'guest';

export type BudgetTier = 'low' | 'moderate' | 'flexible';

export type RiasecCode = 'R' | 'I' | 'A' | 'S' | 'E' | 'C';

export type LanguageCode = 'en' | 'hi' | 'ta';

export interface RiasecResult {
  topThree: [RiasecCode, RiasecCode, RiasecCode];
  scores: Record<RiasecCode, number>;
  completedAt: string;
}

export interface NotificationPreferences {
  examDeadlines: boolean;
  roadmapReminders: boolean;
  counsellorUpdates: boolean;
  emailRemindersOptIn?: boolean;
}

export interface StudentProfile {
  id: string;
  name: string;
  email?: string;
  emailVerified?: boolean;
  emailVerifiedAt?: string;
  role: UserRole;
  grade: string;
  stream: string;
  state?: string;
  subjects: string[];
  interests: string[];
  hobbies: string[];
  budgetTier: BudgetTier;
  constraints: string;
  consentAccepted: boolean;
  isUnder18?: boolean;
  parentConsentAccepted?: boolean;
  parentEmail?: string;
  parentConsentConfirmed?: boolean;
  parentConsentConfirmedAt?: string;
  comfortMode: boolean;
  accessibilityMode?: boolean;
  preferredLanguage?: LanguageCode;
  themeMode?: 'light' | 'dark';
  notificationPreferences?: NotificationPreferences;
  customSkills?: string[];
  riasecResult?: RiasecResult;
  shortlistedCareerIds?: string[];
  savedExamIds?: string[];
  savedCourseIds?: string[];
  savedCollegeIds?: string[];
  recentlyViewedCareers?: string[];
  recentlyViewedCourses?: string[];
  recentlyViewedColleges?: string[];
  skillProgress?: Record<string, string[]>;
}

export interface AlternativePathway {
  title: string;
  whenToChoose: string;
  duration: string;
  estimatedCost: string;
  steps: string[];
}

export interface RoadmapStep {
  phase: string;
  title: string;
  timeline: string;
  actions: string[];
  qualification?: string;
  recommendedCourses?: string[];
  skillsToDevelop?: string[];
  projectsToComplete?: string[];
  certifications?: string[];
  examPrep?: string[];
  affordableAlternative?: string;
}

export interface LearningSource {
  title: string;
  provider: string;
  url: string;
}

export interface CareerItem {
  id: string;
  title: string;
  category:
    | 'Traditional'
    | 'Emerging'
    | 'Creative & Design'
    | 'Healthcare & Impact'
    | 'Commerce & Policy'
    | 'Vocational & Skilled Trades';
  stream: string;
  summary: string;
  dayInTheLife: string;
  whyStudentsLoveIt: string;
  eligibility: string;
  recommendedSubjects: string[];
  interestTags: string[];
  riasecCodes: RiasecCode[];
  requiredDegree: string;
  duration: string;
  entranceExams: string[];
  costRange: {
    publicOption: string;
    privateOption: string;
    budgetFit: BudgetTier;
  };
  scholarships: string[];
  coreSkills: string[];
  certifications: string[];
  freeLearningSources: LearningSource[];
  industries: string[];
  jobRoles: string[];
  outlookNote: string;
  sourceUrls: string[];
  lastVerified: string;
  roadmapSteps: RoadmapStep[];
  alternativePathways: AlternativePathway[];
}

export interface CareerRecommendation {
  career: CareerItem;
  matchScore: number;
  whyItFits: string;
  practicalNote: string;
  suggestedAlternative: string;
  fallbackUsed?: boolean;
}

export type CourseCategoryBucket =
  | 'affordable'
  | 'beginner-friendly'
  | 'govt-college'
  | 'emerging-tech'
  | 'alternative-pathway'
  | 'skill-vocational';

export interface CourseReview {
  id: string;
  courseId: string;
  authorDisplay: string;
  reviewerType: 'Student' | 'Alumni' | 'Curated Curriculum Note';
  sourceLabel: string;
  verifiedSource: boolean;
  rating: number;
  pros: string;
  cons: string;
  comment: string;
  createdAt: string;
}

export interface CourseItem {
  id: string;
  name: string;
  degreeOrQualification: string;
  level:
    | 'Undergraduate Degree'
    | 'Integrated Dual Degree'
    | 'Online / Hybrid Degree'
    | 'Professional Track'
    | 'Diploma / Polytechnic'
    | 'Vocational / Skill Certificate';
  streamTags: string[];
  institutions: string[];
  collegeIds: string[];
  duration: string;
  eligibility: string;
  entranceExams: string[];
  approxFees: {
    govtEstimate: string;
    privateEstimate: string;
    budgetFit: BudgetTier;
    feeVerifiedNote: string;
  };
  govtVsPrivateSummary: string;
  syllabusSubjects: string[];
  skillsDeveloped: string[];
  internshipAndPractical: string;
  availableCertifications: string[];
  careerOpportunities: string[];
  relatedCareerIds: string[];
  higherEducationOptions: string[];
  riasecCodes: RiasecCode[];
  interestTags: string[];
  categoryTags: CourseCategoryBucket[];
  beginnerSuitability: 'high' | 'moderate' | 'challenging';
  practicalFocusScore: number; // 1-10 curated curriculum indicator
  affordabilityScore: number; // 1-10 approximate public-option affordability indicator
  breadthScore: number; // 1-10 career/higher-ed breadth indicator
  summary: string;
  sourceUrls: string[];
  lastVerified: string;
  curatedRatingSummary?: {
    averageRating: number;
    reviewCount: number;
    sourceNote: string;
  };
}

export interface CourseRecommendation {
  course: CourseItem;
  matchScore: number;
  whyRecommended: string;
  categoryHighlights: CourseCategoryBucket[];
  matchedCareers: string[];
}

export interface CategorizedCourseRecommendations {
  topMatches: CourseRecommendation[];
  categories: {
    affordable: CourseRecommendation[];
    beginnerFriendly: CourseRecommendation[];
    govtCollege: CourseRecommendation[];
    emergingTech: CourseRecommendation[];
    alternativePathway: CourseRecommendation[];
    skillVocational: CourseRecommendation[];
  };
}

export interface CourseComparisonDimension {
  key: string;
  label: string;
  courseAValue: string;
  courseBValue: string;
  isApproximate?: boolean;
}

export interface CourseComparisonSummary {
  moreAffordable: string;
  broaderCareers: string;
  beginnerSuitable: string;
  betterPracticalLearning: string;
  profileMatchExplanation: string;
}

export interface CourseComparisonResult {
  courseA: CourseItem;
  courseB: CourseItem;
  dimensions: CourseComparisonDimension[];
  summary: CourseComparisonSummary;
  personalizedRecommendation: {
    headline: string;
    courseAFitScore: number;
    courseBFitScore: number;
    courseAFitReasons: string[];
    courseBFitReasons: string[];
    balancedGuidance: string;
    verificationNote: string;
  };
}

export interface CollegeComparisonDimension {
  key: string;
  label: string;
  collegeAValue: string;
  collegeBValue: string;
  isApproximate?: boolean;
}

export interface CollegeComparisonResult {
  collegeA: CollegeItem;
  collegeB: CollegeItem;
  dimensions: CollegeComparisonDimension[];
  personalizedRecommendation: {
    headline: string;
    collegeAFitScore: number;
    collegeBFitScore: number;
    collegeAFitReasons: string[];
    collegeBFitReasons: string[];
    balancedGuidance: string;
    verificationNote: string;
  };
  scholarshipsForA: string[];
  scholarshipsForB: string[];
}

export interface SavedComparison {
  id: string;
  studentId: string;
  shareId: string;
  type: 'course' | 'college';
  itemAId: string;
  itemBId: string;
  itemATitle: string;
  itemBTitle: string;
  summaryHeadline: string;
  notes?: string;
  snapshot: CourseComparisonResult | CollegeComparisonResult;
  createdAt: string;
}

export interface CollegeItem {
  id: string;
  name: string;
  state: string;
  type: 'govt' | 'private';
  courses: string[];
  acceptedExams: string[];
  feeLevel: 'low' | 'medium' | 'high';
  feeRange: string;
  nirfRank: string;
  sourceUrl: string;
  lastVerified: string;
}

export interface ScholarshipItem {
  id: string;
  name: string;
  provider: string;
  eligibility: {
    category: string;
    incomeLimit: string;
    state: string;
    classLevel: string;
  };
  amount: string;
  officialUrl: string;
  lastVerified: string;
}

export interface ExamItem {
  id: string;
  name: string;
  conductingBody: string;
  eligibility: string;
  officialUrl: string;
  applicationWindow: string;
  relatedCareers: string[];
  lastVerified: string;
}

export interface ChatMessage {
  id: string;
  sender: 'student' | 'assistant';
  text: string;
  timestamp: string;
  suggestedCareers?: string[];
  flaggedForHuman?: boolean;
  flagReason?: string;
  fallbackUsed?: boolean;
}

export type PriorityLevel = 'URGENT' | 'ELEVATED' | 'STANDARD';
export type CaseStatus = 'Open' | 'In Review' | 'Follow-up Scheduled' | 'Resolved';

export interface CounsellorMessage {
  id: string;
  sender: 'student' | 'counsellor';
  text: string;
  timestamp: string;
}

export interface CounsellorActionItem {
  id: string;
  text: string;
  completed: boolean;
  createdAt: string;
}

export interface CounsellorAccountSummary {
  id: string;
  name: string;
  email: string;
  active: boolean;
  createdByAdminId: string;
  createdAt: string;
  lastLoginAt?: string;
}

export interface CounsellorAuthStatus {
  mode: 'accounts' | 'env' | 'claimed' | 'unclaimed';
  accountsCount: number;
  activeAccountsCount: number;
  legacyTransitionActive: boolean;
}

export type AuditActorRole = 'admin' | 'counsellor';

export type AuditTargetType =
  | 'counsellor_account'
  | 'counsellor_auth'
  | 'career'
  | 'college'
  | 'scholarship'
  | 'exam'
  | 'counsellor_case'
  | 'appointment_slot';

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorRole: AuditActorRole;
  actorName: string;
  actorEmail?: string;
  action: string;
  targetType: AuditTargetType;
  targetId?: string;
  summary: string;
  metadata?: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface AppointmentSlot {
  id: string;
  counsellorName: string;
  dateLabel: string;
  timeLabel: string;
  mode: 'In-Person (School)' | 'Audio / Video Call';
  status: 'Available' | 'Booked';
  bookedByStudentId?: string;
  bookedByDisplay?: string;
  studentNote?: string;
  createdAt: string;
}

export interface CounsellorRequest {
  id: string;
  studentId: string;
  studentDisplay: string;
  isAnonymous: boolean;
  safeguardRef: string;
  selectedCareerTitle?: string;
  studentNote: string;
  aiSummary: string;
  priority: PriorityLevel;
  priorityReason: string;
  status: CaseStatus;
  createdAt: string;
  updatedAt: string;
  messages: CounsellorMessage[];
  actionItems?: CounsellorActionItem[];
  appointmentSlotId?: string;
}

export interface SavedRoadmap {
  id: string;
  studentId: string;
  careerId: string;
  careerTitle: string;
  customNote: string;
  includeAlternative: boolean;
  steps: RoadmapStep[];
  completedSteps: number[];
  createdAt: string;
}

export interface StudentDashboardSummary {
  profile: StudentProfile | null;
  profileCompletionPercent: number;
  recommendedCourses: CategorizedCourseRecommendations;
  recommendedCareers: Array<{
    career: CareerItem;
    matchScore: number;
    matchReason: string;
  }>;
  recentlyExploredCareers: CareerItem[];
  recentlyViewedCourses: CourseItem[];
  savedCourses: CourseItem[];
  savedColleges: CollegeItem[];
  courseComparisons: SavedComparison[];
  collegeComparisons: SavedComparison[];
  savedRoadmaps: SavedRoadmap[];
  overallRoadmapProgress: {
    totalSteps: number;
    completedSteps: number;
    percent: number;
  };
  overallSkillReadiness: {
    trackedCareers: number;
    averagePercent: number;
    byCareer: Array<{
      careerId: string;
      careerTitle: string;
      readinessPercent: number;
      completedCount: number;
      totalCount: number;
    }>;
  };
  upcomingExams: Array<{
    item: ExamItem;
    matchScore: number;
    matchReason: string;
    isSaved: boolean;
  }>;
  personalizedSuggestions: Array<{
    id: string;
    title: string;
    description: string;
    actionLabel: string;
    actionPath: string;
  }>;
}

