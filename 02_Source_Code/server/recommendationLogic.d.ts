import {
  CareerItem,
  CategorizedCourseRecommendations,
  CollegeComparisonResult,
  CollegeItem,
  CourseComparisonResult,
  CourseItem,
  CourseRecommendation,
  ExamItem,
  PriorityLevel,
  RiasecCode,
  RiasecResult,
  ScholarshipItem,
  StudentProfile,
} from '../src/types/pathfinder';

export function scoreCareerMatch(
  career: CareerItem,
  subjects?: string[],
  interests?: string[],
  budgetTier?: string,
  riasecTopThree?: RiasecCode[]
): number;

export function rankCareersRuleBased(
  catalog: CareerItem[],
  profile?: {
    subjects?: string[];
    interests?: string[];
    budgetTier?: string;
    riasecTopThree?: RiasecCode[];
    riasecResult?: RiasecResult;
  }
): Array<{ career: CareerItem; score: number }>;

export function scoreRiasecQuiz(
  answersInput: Record<string | number, number> | Array<{ code: RiasecCode; score: number }>,
  questionCatalog?: Array<{ id: number; code: RiasecCode }>
): RiasecResult;

export function calculateSkillGap(
  career: CareerItem,
  tickedSkills?: string[]
): {
  totalSkills: number;
  completedSkills: string[];
  missingSkills: string[];
  readinessPercent: number;
  freeLearningSources: CareerItem['freeLearningSources'];
};

export function filterColleges(
  catalog: CollegeItem[],
  filters?: { exam?: string; state?: string; feeLevel?: string; type?: string; q?: string }
): CollegeItem[];

export function filterScholarships(
  catalog: ScholarshipItem[],
  filters?: { category?: string; state?: string; classLevel?: string; q?: string }
): ScholarshipItem[];

export function filterExams(
  catalog: ExamItem[],
  filters?: { careerId?: string; q?: string }
): ExamItem[];

export function classifySafeguardingSignals(text?: string): {
  priority: PriorityLevel;
  flaggedForHuman: boolean;
  reason: string;
};

export function rankCollegesForStudent(
  colleges: CollegeItem[],
  profile?: Partial<StudentProfile>,
  careersCatalog?: CareerItem[]
): Array<{ item: CollegeItem; matchScore: number; matchReason: string }>;

export function rankScholarshipsForStudent(
  scholarships: ScholarshipItem[],
  profile?: Partial<StudentProfile>
): Array<{ item: ScholarshipItem; matchScore: number; matchReason: string }>;

export function rankExamsForStudent(
  exams: ExamItem[],
  profile?: Partial<StudentProfile>,
  careersCatalog?: CareerItem[]
): Array<{ item: ExamItem; matchScore: number; matchReason: string }>;

export function filterCourses(
  catalog: CourseItem[],
  filters?: { level?: string; categoryTag?: string; budget?: string; stream?: string; careerId?: string; q?: string }
): CourseItem[];

export function scoreCourseForStudent(
  course: CourseItem,
  profile?: Partial<StudentProfile>,
  careersCatalog?: CareerItem[]
): CourseRecommendation;

export function rankCoursesForStudent(
  courses: CourseItem[],
  profile?: Partial<StudentProfile>,
  careersCatalog?: CareerItem[]
): CourseRecommendation[];

export function getCategorizedCourseRecommendations(
  courses: CourseItem[],
  profile?: Partial<StudentProfile>,
  careersCatalog?: CareerItem[]
): CategorizedCourseRecommendations;

export function compareCoursesPersonalized(
  courseA: CourseItem,
  courseB: CourseItem,
  profile?: Partial<StudentProfile>,
  careersCatalog?: CareerItem[]
): CourseComparisonResult;

export function compareCollegesPersonalized(
  collegeA: CollegeItem,
  collegeB: CollegeItem,
  profile?: Partial<StudentProfile>,
  careersCatalog?: CareerItem[],
  scholarshipsCatalog?: ScholarshipItem[]
): CollegeComparisonResult;

