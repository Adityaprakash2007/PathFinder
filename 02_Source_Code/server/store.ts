import fs from 'fs';
import path from 'path';
import { CAREERS_CATALOG } from '../src/data/careers';
import { COLLEGES_CATALOG } from '../src/data/colleges';
import { COURSES_CATALOG, INITIAL_COURSE_REVIEWS } from '../src/data/courses';
import { EXAMS_CATALOG } from '../src/data/exams';
import { SCHOLARSHIPS_CATALOG } from '../src/data/scholarships';
import {
  AppointmentSlot,
  AuditLogEntry,
  BudgetTier,
  CareerItem,
  ChatMessage,
  CollegeItem,
  CounsellorRequest,
  CourseItem,
  CourseReview,
  ExamItem,
  SavedComparison,
  SavedRoadmap,
  ScholarshipItem,
  StudentProfile,
} from '../src/types/pathfinder';

export interface StoredUserRecord extends StudentProfile {
  passwordHash: string;
  createdAt: string;
}

export type AuthTokenPurpose = 'verify_email' | 'reset_password' | 'parent_consent';

export interface AuthTokenRecord {
  id: string;
  userId: string;
  email: string;
  purpose: AuthTokenPurpose;
  tokenHash: string;
  expiresAt: string;
  expiresAtMs: number;
  usedAt?: string | null;
  createdAt: string;
}

export type ReminderKind = 'exam_date' | 'appointment';

export interface ReminderDeliveryRecord {
  id: string;
  dedupKey: string;
  userId: string;
  kind: ReminderKind;
  targetId: string;
  sentAt: string;
}

export interface StoredCounsellorAccount {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  active: boolean;
  createdByAdminId: string;
  createdAt: string;
  lastLoginAt?: string;
}

export interface StoreData {
  counsellorPasscodeHash: string | null;
  legacyCounsellorRetired: boolean;
  counsellorAccounts: StoredCounsellorAccount[];
  adminPasscodeHash: string | null;
  users: StoredUserRecord[];
  guestProfiles: Record<string, StudentProfile>;
  customCareers: CareerItem[];
  careerOverrides: Record<string, CareerItem>;
  deletedCareerIds: string[];
  customColleges: CollegeItem[];
  collegeOverrides: Record<string, CollegeItem>;
  deletedCollegeIds: string[];
  customScholarships: ScholarshipItem[];
  scholarshipOverrides: Record<string, ScholarshipItem>;
  deletedScholarshipIds: string[];
  customExams: ExamItem[];
  examOverrides: Record<string, ExamItem>;
  deletedExamIds: string[];
  roadmaps: SavedRoadmap[];
  savedComparisons: SavedComparison[];
  courseReviews: CourseReview[];
  counsellorRequests: CounsellorRequest[];
  careerViews: Record<string, number>;
  conversations: Record<string, ChatMessage[]>;
  appointmentSlots: AppointmentSlot[];
  authTokens: AuthTokenRecord[];
  reminderDeliveries: ReminderDeliveryRecord[];
  auditLogs: AuditLogEntry[];
}

function getStorePath(): string {
  const custom = process.env.PATHFINDER_STORE_PATH?.trim();
  if (custom) return path.resolve(custom);
  return path.resolve(process.cwd(), 'data', 'store.json');
}

function writeAtomicJson(targetPath: string, data: StoreData): void {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  try {
    fs.renameSync(tmpPath, targetPath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {}
    throw err;
  }
}

let writeQueue: Promise<unknown> = Promise.resolve();

export function enqueueStoreWrite<T>(task: () => Promise<T> | T): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => {});
  return next;
}

export function createInitialStore(): StoreData {
  const now = new Date().toISOString();
  const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
  const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();

  return {
    counsellorPasscodeHash: null,
    legacyCounsellorRetired: false,
    counsellorAccounts: [],
    adminPasscodeHash: null,
    users: [],
    guestProfiles: {},
    customCareers: [],
    careerOverrides: {},
    deletedCareerIds: [],
    customColleges: [],
    collegeOverrides: {},
    deletedCollegeIds: [],
    customScholarships: [],
    scholarshipOverrides: {},
    deletedScholarshipIds: [],
    customExams: [],
    examOverrides: {},
    deletedExamIds: [],
    roadmaps: [],
    savedComparisons: [],
    courseReviews: [...INITIAL_COURSE_REVIEWS],
    careerViews: {
      'ai-data-science': 18,
      'bioinformatics-comp-bio': 14,
      'ux-product-design': 12,
      'chartered-fintech-finance': 9,
      'renewable-energy-eng': 8,
    },
    conversations: {},
    authTokens: [],
    reminderDeliveries: [],
    auditLogs: [],
    appointmentSlots: [
      {
        id: 'slot-demo-1',
        counsellorName: 'Ms. Ananya Iyer (School Career Counsellor)',
        dateLabel: 'This Thursday',
        timeLabel: '3:30 PM – 4:00 PM IST',
        mode: 'In-Person (School)',
        status: 'Available',
        createdAt: now,
      },
      {
        id: 'slot-demo-2',
        counsellorName: 'Ms. Ananya Iyer (School Career Counsellor)',
        dateLabel: 'This Friday',
        timeLabel: '4:15 PM – 4:45 PM IST',
        mode: 'Audio / Video Call',
        status: 'Available',
        createdAt: now,
      },
    ],
    counsellorRequests: [
      {
        id: 'req-demo-101',
        studentId: 'demo-student-1',
        studentDisplay: 'Anonymous Student (SFG-4821)',
        isAnonymous: true,
        safeguardRef: 'SFG-4821',
        selectedCareerTitle: 'Bioinformatics & Computational Biology',
        studentNote:
          'I enjoy Biology and Python, and my parents want me to try private MBBS, which we cannot afford easily. I feel pressured and would appreciate help explaining alternative options.',
        aiSummary:
          'Class 11 PCB student interested in Biology + Computing. Experiencing family pressure toward high-cost MBBS and seeking guidance on affordable public B.Sc./Bioinformatics pathways and scholarships.',
        priority: 'ELEVATED',
        priorityReason: 'Detected family pressure and financial constraint needing supportive human follow-up.',
        status: 'Open',
        createdAt: threeDaysAgo,
        updatedAt: now,
        messages: [
          {
            id: 'msg-demo-1',
            sender: 'student',
            text: 'Could you share how I can compare public B.Sc. Biotechnology/Bioinformatics seats and INSPIRE scholarships with my family?',
            timestamp: threeDaysAgo,
          },
        ],
      },
      {
        id: 'req-demo-102',
        studentId: 'demo-student-2',
        studentDisplay: 'Riya Sharma (Class 10)',
        isAnonymous: false,
        safeguardRef: 'SFG-7194',
        selectedCareerTitle: 'UX & Digital Product Design',
        studentNote:
          'I want to pick Humanities or Commerce with Psychology in Class 11, but I am unsure if I will still be eligible for UCEED or NID design entrances.',
        aiSummary:
          'Class 10 student planning Class 11 stream selection. Seeking confirmation on stream-agnostic eligibility for B.Des (UCEED/NID DAT) and portfolio preparation steps.',
        priority: 'STANDARD',
        priorityReason: 'Standard stream selection and entrance eligibility planning request.',
        status: 'In Review',
        createdAt: eightDaysAgo,
        updatedAt: now,
        messages: [
          {
            id: 'msg-demo-2',
            sender: 'student',
            text: 'Does picking Humanities in Class 11 block me from B.Des programs at IITs or NID?',
            timestamp: eightDaysAgo,
          },
          {
            id: 'msg-demo-3',
            sender: 'counsellor',
            text: 'Great question! Both NID DAT and several UCEED-participating institutes accept Class 12 students from Arts/Humanities, Commerce, and Science. Let us review your subject options together.',
            timestamp: now,
          },
        ],
      },
    ],
  };
}

export function readStore(): StoreData {
  const storePath = getStorePath();
  const dir = path.dirname(storePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(storePath)) {
    const initial = createInitialStore();
    writeAtomicJson(storePath, initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(storePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    const defaults = createInitialStore();
    return {
      counsellorPasscodeHash: parsed.counsellorPasscodeHash ?? null,
      legacyCounsellorRetired: Boolean(parsed.legacyCounsellorRetired),
      counsellorAccounts: Array.isArray(parsed.counsellorAccounts) ? parsed.counsellorAccounts : [],
      adminPasscodeHash: parsed.adminPasscodeHash ?? null,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      guestProfiles: parsed.guestProfiles && typeof parsed.guestProfiles === 'object' ? parsed.guestProfiles : {},
      customCareers: Array.isArray(parsed.customCareers) ? parsed.customCareers : [],
      careerOverrides:
        parsed.careerOverrides && typeof parsed.careerOverrides === 'object' ? parsed.careerOverrides : {},
      deletedCareerIds: Array.isArray(parsed.deletedCareerIds) ? parsed.deletedCareerIds : [],
      customColleges: Array.isArray(parsed.customColleges) ? parsed.customColleges : [],
      collegeOverrides:
        parsed.collegeOverrides && typeof parsed.collegeOverrides === 'object' ? parsed.collegeOverrides : {},
      deletedCollegeIds: Array.isArray(parsed.deletedCollegeIds) ? parsed.deletedCollegeIds : [],
      customScholarships: Array.isArray(parsed.customScholarships) ? parsed.customScholarships : [],
      scholarshipOverrides:
        parsed.scholarshipOverrides && typeof parsed.scholarshipOverrides === 'object'
          ? parsed.scholarshipOverrides
          : {},
      deletedScholarshipIds: Array.isArray(parsed.deletedScholarshipIds) ? parsed.deletedScholarshipIds : [],
      customExams: Array.isArray(parsed.customExams) ? parsed.customExams : [],
      examOverrides: parsed.examOverrides && typeof parsed.examOverrides === 'object' ? parsed.examOverrides : {},
      deletedExamIds: Array.isArray(parsed.deletedExamIds) ? parsed.deletedExamIds : [],
      roadmaps: Array.isArray(parsed.roadmaps)
        ? parsed.roadmaps.map((r) => ({ ...r, completedSteps: Array.isArray(r.completedSteps) ? r.completedSteps : [] }))
        : [],
      savedComparisons: Array.isArray(parsed.savedComparisons) ? parsed.savedComparisons : [],
      courseReviews: Array.isArray(parsed.courseReviews) && parsed.courseReviews.length > 0
        ? parsed.courseReviews
        : defaults.courseReviews,
      counsellorRequests: Array.isArray(parsed.counsellorRequests) ? parsed.counsellorRequests : defaults.counsellorRequests,
      careerViews: parsed.careerViews && typeof parsed.careerViews === 'object' ? parsed.careerViews : defaults.careerViews,
      conversations:
        parsed.conversations && typeof parsed.conversations === 'object' ? parsed.conversations : {},
      appointmentSlots: Array.isArray(parsed.appointmentSlots)
        ? parsed.appointmentSlots
        : defaults.appointmentSlots,
      authTokens: Array.isArray(parsed.authTokens) ? parsed.authTokens : [],
      reminderDeliveries: Array.isArray(parsed.reminderDeliveries) ? parsed.reminderDeliveries : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    };
  } catch {
    const fallback = createInitialStore();
    writeAtomicJson(storePath, fallback);
    return fallback;
  }
}

export function writeStore(data: StoreData): void {
  writeAtomicJson(getStorePath(), data);
}

export function mutateStore<T>(mutator: (store: StoreData) => Promise<T> | T): Promise<T> {
  return enqueueStoreWrite(async () => {
    const store = readStore();
    const result = await mutator(store);
    writeAtomicJson(getStorePath(), store);
    return result;
  });
}

export function getEffectiveCareers(store = readStore()): CareerItem[] {
  const deleted = new Set(store.deletedCareerIds);
  const combined = [...store.customCareers, ...CAREERS_CATALOG];
  const seen = new Set<string>();
  const result: CareerItem[] = [];
  for (const item of combined) {
    if (seen.has(item.id) || deleted.has(item.id)) continue;
    seen.add(item.id);
    result.push(store.careerOverrides[item.id] ?? item);
  }
  return result;
}

export function getEffectiveColleges(store = readStore()): CollegeItem[] {
  const deleted = new Set(store.deletedCollegeIds);
  const combined = [...store.customColleges, ...COLLEGES_CATALOG];
  const seen = new Set<string>();
  const result: CollegeItem[] = [];
  for (const item of combined) {
    if (seen.has(item.id) || deleted.has(item.id)) continue;
    seen.add(item.id);
    result.push(store.collegeOverrides[item.id] ?? item);
  }
  return result;
}

export function getEffectiveScholarships(store = readStore()): ScholarshipItem[] {
  const deleted = new Set(store.deletedScholarshipIds);
  const combined = [...store.customScholarships, ...SCHOLARSHIPS_CATALOG];
  const seen = new Set<string>();
  const result: ScholarshipItem[] = [];
  for (const item of combined) {
    if (seen.has(item.id) || deleted.has(item.id)) continue;
    seen.add(item.id);
    result.push(store.scholarshipOverrides[item.id] ?? item);
  }
  return result;
}

export function getEffectiveExams(store = readStore()): ExamItem[] {
  const deleted = new Set(store.deletedExamIds);
  const combined = [...store.customExams, ...EXAMS_CATALOG];
  const seen = new Set<string>();
  const result: ExamItem[] = [];
  for (const item of combined) {
    if (seen.has(item.id) || deleted.has(item.id)) continue;
    seen.add(item.id);
    result.push(store.examOverrides[item.id] ?? item);
  }
  return result;
}

export function getEffectiveCourses(): CourseItem[] {
  return [...COURSES_CATALOG];
}

export function sanitizeBudgetTier(value: unknown): BudgetTier {
  if (value === 'low' || value === 'moderate' || value === 'flexible') return value;
  return 'moderate';
}
