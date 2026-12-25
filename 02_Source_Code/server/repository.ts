import { CAREERS_CATALOG } from '../src/data/careers';
import { COLLEGES_CATALOG } from '../src/data/colleges';
import { INITIAL_COURSE_REVIEWS } from '../src/data/courses';
import { EXAMS_CATALOG } from '../src/data/exams';
import { SCHOLARSHIPS_CATALOG } from '../src/data/scholarships';
import {
  AppointmentSlot,
  AuditActorRole,
  AuditLogEntry,
  AuditTargetType,
  CareerItem,
  CaseStatus,
  ChatMessage,
  CollegeItem,
  CounsellorActionItem,
  CounsellorMessage,
  CounsellorRequest,
  CourseItem,
  CourseReview,
  ExamItem,
  SavedComparison,
  SavedRoadmap,
  ScholarshipItem,
  StudentProfile,
} from '../src/types/pathfinder';
import {
  AppMetaModel,
  AppointmentSlotModel,
  AuditLogModel,
  AuthTokenModel,
  CareerModel,
  CollegeModel,
  ConversationModel,
  CounsellorAccountModel,
  CounsellorRequestModel,
  CourseReviewModel,
  ExamModel,
  isMongoActive,
  ReminderDeliveryModel,
  RoadmapModel,
  SavedComparisonModel,
  ScholarshipModel,
  UserModel,
} from './models/mongooseModels';
import {
  AuthTokenPurpose,
  AuthTokenRecord,
  createInitialStore,
  getEffectiveCareers,
  getEffectiveColleges,
  getEffectiveCourses,
  getEffectiveExams,
  getEffectiveScholarships,
  mutateStore,
  readStore,
  ReminderDeliveryRecord,
  StoredCounsellorAccount,
  StoredUserRecord,
} from './store';

export interface StoreRepository {
  getPasscodeHash(role: 'counsellor' | 'admin'): Promise<string | null>;
  setPasscodeHash(role: 'counsellor' | 'admin', hash: string): Promise<void>;
  clearPasscodeHash(role: 'counsellor' | 'admin'): Promise<void>;
  isLegacyCounsellorRetired(): Promise<boolean>;
  setLegacyCounsellorRetired(retired: boolean): Promise<void>;

  listCounsellorAccounts(): Promise<StoredCounsellorAccount[]>;
  findCounsellorByEmail(email: string): Promise<StoredCounsellorAccount | null>;
  findCounsellorById(id: string): Promise<StoredCounsellorAccount | null>;
  createCounsellorAccount(account: StoredCounsellorAccount): Promise<void>;
  updateCounsellorAccount(
    id: string,
    patch: Partial<Pick<StoredCounsellorAccount, 'name' | 'email' | 'passwordHash' | 'active' | 'lastLoginAt'>>
  ): Promise<StoredCounsellorAccount | null>;
  deleteCounsellorAccount(id: string): Promise<boolean>;

  findUserByEmail(email: string): Promise<StoredUserRecord | null>;
  findUserById(id: string): Promise<StoredUserRecord | null>;
  listUsers(): Promise<StoredUserRecord[]>;
  createUser(user: StoredUserRecord): Promise<void>;
  getStudentProfile(id: string): Promise<StudentProfile | null>;
  upsertGuestProfile(profile: StudentProfile): Promise<void>;
  updateStudentProfile(id: string, patch: Partial<StudentProfile>): Promise<StudentProfile | null>;
  updateUserPassword(id: string, newPasswordHash: string): Promise<boolean>;
  markEmailVerified(userId: string, verifiedAtIso: string): Promise<boolean>;
  markParentConsentConfirmed(userId: string, parentEmail: string, confirmedAtIso: string): Promise<boolean>;
  createAuthToken(record: AuthTokenRecord): Promise<void>;
  consumeAuthToken(tokenHash: string, purpose: AuthTokenPurpose): Promise<AuthTokenRecord | null>;
  tryClaimReminderDelivery(record: ReminderDeliveryRecord): Promise<boolean>;
  releaseReminderDeliveryClaim(dedupKey: string): Promise<void>;
  listReminderDeliveriesByStudent(userId: string): Promise<ReminderDeliveryRecord[]>;
  deleteStudentData(studentId: string): Promise<void>;

  getEffectiveCareers(): Promise<CareerItem[]>;
  getCustomCareers(): Promise<CareerItem[]>;
  createCustomCareer(career: CareerItem): Promise<void>;
  saveCareerUpdate(id: string, updated: CareerItem): Promise<void>;
  deleteCareer(id: string): Promise<void>;

  getEffectiveColleges(): Promise<CollegeItem[]>;
  createCustomCollege(college: CollegeItem): Promise<void>;
  saveCollegeUpdate(id: string, updated: CollegeItem): Promise<void>;
  deleteCollege(id: string): Promise<void>;

  getEffectiveScholarships(): Promise<ScholarshipItem[]>;
  createCustomScholarship(item: ScholarshipItem): Promise<void>;
  saveScholarshipUpdate(id: string, updated: ScholarshipItem): Promise<void>;
  deleteScholarship(id: string): Promise<void>;

  getEffectiveExams(): Promise<ExamItem[]>;
  createCustomExam(item: ExamItem): Promise<void>;
  saveExamUpdate(id: string, updated: ExamItem): Promise<void>;
  deleteExam(id: string): Promise<void>;

  incrementCareerView(careerId: string): Promise<number>;
  getCareerViews(): Promise<Record<string, number>>;

  listRoadmapsByStudent(studentId: string): Promise<SavedRoadmap[]>;
  countRoadmaps(): Promise<number>;
  findRoadmapById(id: string): Promise<SavedRoadmap | null>;
  createRoadmap(roadmap: SavedRoadmap): Promise<void>;
  updateRoadmapCompletedSteps(id: string, completedSteps: number[]): Promise<SavedRoadmap | null>;

  listCounsellorRequestsByStudent(studentId: string): Promise<CounsellorRequest[]>;
  listAllCounsellorRequests(): Promise<CounsellorRequest[]>;
  findCounsellorRequestById(id: string): Promise<CounsellorRequest | null>;
  createCounsellorRequest(request: CounsellorRequest): Promise<void>;
  updateCounsellorRequest(
    id: string,
    patch: {
      status?: CaseStatus;
      priority?: CounsellorRequest['priority'];
      aiSummary?: string;
      actionItems?: CounsellorActionItem[];
      appointmentSlotId?: string;
    }
  ): Promise<CounsellorRequest | null>;
  appendCounsellorMessage(
    id: string,
    message: CounsellorMessage,
    nextStatus?: CaseStatus
  ): Promise<CounsellorRequest | null>;

  getChatHistory(studentId: string): Promise<ChatMessage[]>;
  appendChatMessages(
    studentId: string,
    messages: ChatMessage[],
    comfortMode?: boolean
  ): Promise<ChatMessage[]>;
  clearChatHistory(studentId: string): Promise<void>;

  listAppointmentSlots(): Promise<AppointmentSlot[]>;
  createAppointmentSlot(slot: AppointmentSlot): Promise<void>;
  bookAppointmentSlot(
    slotId: string,
    studentId: string,
    studentDisplay: string,
    studentNote?: string
  ): Promise<AppointmentSlot | null>;

  getEffectiveCourses(): Promise<CourseItem[]>;
  listComparisonsByStudent(studentId: string): Promise<SavedComparison[]>;
  findComparisonById(id: string): Promise<SavedComparison | null>;
  findComparisonByShareId(shareId: string): Promise<SavedComparison | null>;
  createComparison(comparison: SavedComparison): Promise<void>;
  deleteComparison(id: string): Promise<void>;

  listCourseReviews(courseId: string): Promise<CourseReview[]>;
  createCourseReview(review: CourseReview): Promise<void>;

  appendAuditLog(entry: AuditLogEntry): Promise<void>;
  listAuditLogs(filters?: {
    actorRole?: AuditActorRole;
    targetType?: AuditTargetType;
    q?: string;
    limit?: number;
  }): Promise<{ logs: AuditLogEntry[]; total: number }>;
}

function stripPasswordHash(user: StoredUserRecord): StudentProfile {
  const { passwordHash: _ignored, createdAt: _createdAt, ...profile } = user;
  return profile;
}

export class JsonStoreRepository implements StoreRepository {
  async getPasscodeHash(role: 'counsellor' | 'admin'): Promise<string | null> {
    const store = readStore();
    return role === 'counsellor' ? store.counsellorPasscodeHash : store.adminPasscodeHash;
  }

  async setPasscodeHash(role: 'counsellor' | 'admin', hash: string): Promise<void> {
    await mutateStore((store) => {
      if (role === 'counsellor') store.counsellorPasscodeHash = hash;
      else store.adminPasscodeHash = hash;
    });
  }

  async clearPasscodeHash(role: 'counsellor' | 'admin'): Promise<void> {
    await mutateStore((store) => {
      if (role === 'counsellor') store.counsellorPasscodeHash = null;
      else store.adminPasscodeHash = null;
    });
  }

  async isLegacyCounsellorRetired(): Promise<boolean> {
    return Boolean(readStore().legacyCounsellorRetired);
  }

  async setLegacyCounsellorRetired(retired: boolean): Promise<void> {
    await mutateStore((store) => {
      store.legacyCounsellorRetired = retired;
    });
  }

  async listCounsellorAccounts(): Promise<StoredCounsellorAccount[]> {
    return readStore().counsellorAccounts;
  }

  async findCounsellorByEmail(email: string): Promise<StoredCounsellorAccount | null> {
    const lower = email.trim().toLowerCase();
    return readStore().counsellorAccounts.find((c) => c.email.toLowerCase() === lower) ?? null;
  }

  async findCounsellorById(id: string): Promise<StoredCounsellorAccount | null> {
    return readStore().counsellorAccounts.find((c) => c.id === id) ?? null;
  }

  async createCounsellorAccount(account: StoredCounsellorAccount): Promise<void> {
    await mutateStore((store) => {
      store.counsellorAccounts.unshift({
        ...account,
        email: account.email.trim().toLowerCase(),
      });
    });
  }

  async updateCounsellorAccount(
    id: string,
    patch: Partial<Pick<StoredCounsellorAccount, 'name' | 'email' | 'passwordHash' | 'active' | 'lastLoginAt'>>
  ): Promise<StoredCounsellorAccount | null> {
    return mutateStore((store) => {
      const idx = store.counsellorAccounts.findIndex((c) => c.id === id);
      if (idx === -1) return null;
      const normalizedPatch = {
        ...patch,
        ...(patch.email ? { email: patch.email.trim().toLowerCase() } : {}),
      };
      store.counsellorAccounts[idx] = { ...store.counsellorAccounts[idx], ...normalizedPatch };
      return store.counsellorAccounts[idx];
    });
  }

  async deleteCounsellorAccount(id: string): Promise<boolean> {
    return mutateStore((store) => {
      const before = store.counsellorAccounts.length;
      store.counsellorAccounts = store.counsellorAccounts.filter((c) => c.id !== id);
      return store.counsellorAccounts.length < before;
    });
  }

  async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const lower = email.toLowerCase();
    return readStore().users.find((u) => u.email?.toLowerCase() === lower) ?? null;
  }

  async findUserById(id: string): Promise<StoredUserRecord | null> {
    return readStore().users.find((u) => u.id === id) ?? null;
  }

  async listUsers(): Promise<StoredUserRecord[]> {
    return readStore().users;
  }

  async createUser(user: StoredUserRecord): Promise<void> {
    await mutateStore((store) => {
      store.users.push(user);
    });
  }

  async getStudentProfile(id: string): Promise<StudentProfile | null> {
    const store = readStore();
    const user = store.users.find((u) => u.id === id);
    if (user) return stripPasswordHash(user);
    return store.guestProfiles[id] ?? null;
  }

  async upsertGuestProfile(profile: StudentProfile): Promise<void> {
    await mutateStore((store) => {
      store.guestProfiles[profile.id] = profile;
    });
  }

  async updateStudentProfile(id: string, patch: Partial<StudentProfile>): Promise<StudentProfile | null> {
    return mutateStore((store) => {
      const idx = store.users.findIndex((u) => u.id === id);
      if (idx !== -1) {
        store.users[idx] = { ...store.users[idx], ...patch };
        return stripPasswordHash(store.users[idx]);
      }
      if (store.guestProfiles[id]) {
        store.guestProfiles[id] = { ...store.guestProfiles[id], ...patch };
        return store.guestProfiles[id];
      }
      return null;
    });
  }

  async updateUserPassword(id: string, newPasswordHash: string): Promise<boolean> {
    return mutateStore((store) => {
      const idx = store.users.findIndex((u) => u.id === id);
      if (idx === -1) return false;
      store.users[idx] = { ...store.users[idx], passwordHash: newPasswordHash };
      return true;
    });
  }

  async markEmailVerified(userId: string, verifiedAtIso: string): Promise<boolean> {
    return mutateStore((store) => {
      const idx = store.users.findIndex((u) => u.id === userId);
      if (idx === -1) return false;
      store.users[idx] = {
        ...store.users[idx],
        emailVerified: true,
        emailVerifiedAt: verifiedAtIso,
      };
      return true;
    });
  }

  async markParentConsentConfirmed(
    userId: string,
    parentEmail: string,
    confirmedAtIso: string
  ): Promise<boolean> {
    return mutateStore((store) => {
      const idx = store.users.findIndex((u) => u.id === userId);
      if (idx === -1) return false;
      store.users[idx] = {
        ...store.users[idx],
        parentEmail: parentEmail.toLowerCase(),
        parentConsentAccepted: true,
        parentConsentConfirmed: true,
        parentConsentConfirmedAt: confirmedAtIso,
      };
      return true;
    });
  }

  async createAuthToken(record: AuthTokenRecord): Promise<void> {
    await mutateStore((store) => {
      const nowIso = new Date().toISOString();
      const nowMs = Date.now();
      store.authTokens = store.authTokens
        .filter((t) => t.expiresAtMs > nowMs && (!t.usedAt || nowMs - Date.parse(t.usedAt) < 24 * 60 * 60 * 1000))
        .map((t) =>
          t.userId === record.userId && t.purpose === record.purpose && !t.usedAt
            ? { ...t, usedAt: nowIso }
            : t
        );
      store.authTokens.unshift(record);
    });
  }

  async consumeAuthToken(tokenHash: string, purpose: AuthTokenPurpose): Promise<AuthTokenRecord | null> {
    return mutateStore((store) => {
      const nowMs = Date.now();
      const idx = store.authTokens.findIndex(
        (t) =>
          t.tokenHash === tokenHash &&
          t.purpose === purpose &&
          !t.usedAt &&
          t.expiresAtMs > nowMs
      );
      if (idx === -1) return null;
      const usedAt = new Date().toISOString();
      store.authTokens[idx] = { ...store.authTokens[idx], usedAt };
      return store.authTokens[idx];
    });
  }

  async tryClaimReminderDelivery(record: ReminderDeliveryRecord): Promise<boolean> {
    return mutateStore((store) => {
      if (store.reminderDeliveries.some((d) => d.dedupKey === record.dedupKey)) {
        return false;
      }
      store.reminderDeliveries.unshift(record);
      return true;
    });
  }

  async releaseReminderDeliveryClaim(dedupKey: string): Promise<void> {
    await mutateStore((store) => {
      store.reminderDeliveries = store.reminderDeliveries.filter((d) => d.dedupKey !== dedupKey);
    });
  }

  async listReminderDeliveriesByStudent(userId: string): Promise<ReminderDeliveryRecord[]> {
    return readStore().reminderDeliveries.filter((d) => d.userId === userId);
  }

  async deleteStudentData(studentId: string): Promise<void> {
    await mutateStore((store) => {
      store.users = store.users.filter((u) => u.id !== studentId);
      delete store.guestProfiles[studentId];
      store.authTokens = store.authTokens.filter((t) => t.userId !== studentId);
      store.reminderDeliveries = store.reminderDeliveries.filter((d) => d.userId !== studentId);
      store.roadmaps = store.roadmaps.filter((r) => r.studentId !== studentId);
      store.savedComparisons = store.savedComparisons.filter((c) => c.studentId !== studentId);
      store.counsellorRequests = store.counsellorRequests.filter((r) => r.studentId !== studentId);
      delete store.conversations[studentId];
      store.appointmentSlots = store.appointmentSlots.map((slot) =>
        slot.bookedByStudentId === studentId
          ? { ...slot, status: 'Available', bookedByStudentId: undefined, bookedByDisplay: undefined, studentNote: undefined }
          : slot
      );
    });
  }

  async getEffectiveCareers(): Promise<CareerItem[]> {
    return getEffectiveCareers(readStore());
  }

  async getCustomCareers(): Promise<CareerItem[]> {
    return readStore().customCareers;
  }

  async createCustomCareer(career: CareerItem): Promise<void> {
    await mutateStore((store) => {
      store.customCareers.unshift(career);
    });
  }

  async saveCareerUpdate(id: string, updated: CareerItem): Promise<void> {
    await mutateStore((store) => {
      const idx = store.customCareers.findIndex((c) => c.id === id);
      if (idx !== -1) store.customCareers[idx] = updated;
      else store.careerOverrides[id] = updated;
    });
  }

  async deleteCareer(id: string): Promise<void> {
    await mutateStore((store) => {
      store.customCareers = store.customCareers.filter((c) => c.id !== id);
      delete store.careerOverrides[id];
      if (!store.deletedCareerIds.includes(id)) store.deletedCareerIds.push(id);
    });
  }

  async getEffectiveColleges(): Promise<CollegeItem[]> {
    return getEffectiveColleges(readStore());
  }

  async createCustomCollege(college: CollegeItem): Promise<void> {
    await mutateStore((store) => {
      store.customColleges.unshift(college);
    });
  }

  async saveCollegeUpdate(id: string, updated: CollegeItem): Promise<void> {
    await mutateStore((store) => {
      const idx = store.customColleges.findIndex((c) => c.id === id);
      if (idx !== -1) store.customColleges[idx] = updated;
      else store.collegeOverrides[id] = updated;
    });
  }

  async deleteCollege(id: string): Promise<void> {
    await mutateStore((store) => {
      store.customColleges = store.customColleges.filter((c) => c.id !== id);
      delete store.collegeOverrides[id];
      if (!store.deletedCollegeIds.includes(id)) store.deletedCollegeIds.push(id);
    });
  }

  async getEffectiveScholarships(): Promise<ScholarshipItem[]> {
    return getEffectiveScholarships(readStore());
  }

  async createCustomScholarship(item: ScholarshipItem): Promise<void> {
    await mutateStore((store) => {
      store.customScholarships.unshift(item);
    });
  }

  async saveScholarshipUpdate(id: string, updated: ScholarshipItem): Promise<void> {
    await mutateStore((store) => {
      const idx = store.customScholarships.findIndex((s) => s.id === id);
      if (idx !== -1) store.customScholarships[idx] = updated;
      else store.scholarshipOverrides[id] = updated;
    });
  }

  async deleteScholarship(id: string): Promise<void> {
    await mutateStore((store) => {
      store.customScholarships = store.customScholarships.filter((s) => s.id !== id);
      delete store.scholarshipOverrides[id];
      if (!store.deletedScholarshipIds.includes(id)) store.deletedScholarshipIds.push(id);
    });
  }

  async getEffectiveExams(): Promise<ExamItem[]> {
    return getEffectiveExams(readStore());
  }

  async createCustomExam(item: ExamItem): Promise<void> {
    await mutateStore((store) => {
      store.customExams.unshift(item);
    });
  }

  async saveExamUpdate(id: string, updated: ExamItem): Promise<void> {
    await mutateStore((store) => {
      const idx = store.customExams.findIndex((e) => e.id === id);
      if (idx !== -1) store.customExams[idx] = updated;
      else store.examOverrides[id] = updated;
    });
  }

  async deleteExam(id: string): Promise<void> {
    await mutateStore((store) => {
      store.customExams = store.customExams.filter((e) => e.id !== id);
      delete store.examOverrides[id];
      if (!store.deletedExamIds.includes(id)) store.deletedExamIds.push(id);
    });
  }

  async incrementCareerView(careerId: string): Promise<number> {
    return mutateStore((store) => {
      store.careerViews[careerId] = (store.careerViews[careerId] || 0) + 1;
      return store.careerViews[careerId];
    });
  }

  async getCareerViews(): Promise<Record<string, number>> {
    return readStore().careerViews;
  }

  async listRoadmapsByStudent(studentId: string): Promise<SavedRoadmap[]> {
    return readStore().roadmaps.filter((r) => r.studentId === studentId);
  }

  async countRoadmaps(): Promise<number> {
    return readStore().roadmaps.length;
  }

  async findRoadmapById(id: string): Promise<SavedRoadmap | null> {
    return readStore().roadmaps.find((r) => r.id === id) ?? null;
  }

  async createRoadmap(roadmap: SavedRoadmap): Promise<void> {
    await mutateStore((store) => {
      store.roadmaps.unshift(roadmap);
      store.careerViews[roadmap.careerId] = (store.careerViews[roadmap.careerId] || 0) + 1;
    });
  }

  async updateRoadmapCompletedSteps(id: string, completedSteps: number[]): Promise<SavedRoadmap | null> {
    return mutateStore((store) => {
      const rm = store.roadmaps.find((r) => r.id === id);
      if (!rm) return null;
      const maxIdx = Math.max(0, rm.steps.length - 1);
      rm.completedSteps = Array.from(new Set(completedSteps.filter((idx) => idx <= maxIdx))).sort((a, b) => a - b);
      return rm;
    });
  }

  async listCounsellorRequestsByStudent(studentId: string): Promise<CounsellorRequest[]> {
    return readStore().counsellorRequests.filter((r) => r.studentId === studentId);
  }

  async listAllCounsellorRequests(): Promise<CounsellorRequest[]> {
    return readStore().counsellorRequests;
  }

  async findCounsellorRequestById(id: string): Promise<CounsellorRequest | null> {
    return readStore().counsellorRequests.find((r) => r.id === id) ?? null;
  }

  async createCounsellorRequest(request: CounsellorRequest): Promise<void> {
    await mutateStore((store) => {
      store.counsellorRequests.unshift(request);
    });
  }

  async updateCounsellorRequest(
    id: string,
    patch: {
      status?: CaseStatus;
      priority?: CounsellorRequest['priority'];
      aiSummary?: string;
      actionItems?: CounsellorActionItem[];
      appointmentSlotId?: string;
    }
  ): Promise<CounsellorRequest | null> {
    return mutateStore((store) => {
      const record = store.counsellorRequests.find((r) => r.id === id);
      if (!record) return null;
      if (patch.status) record.status = patch.status;
      if (patch.priority) record.priority = patch.priority;
      if (patch.aiSummary) record.aiSummary = patch.aiSummary;
      if (patch.actionItems !== undefined) record.actionItems = patch.actionItems;
      if (patch.appointmentSlotId !== undefined) record.appointmentSlotId = patch.appointmentSlotId;
      record.updatedAt = new Date().toISOString();
      return record;
    });
  }

  async appendCounsellorMessage(
    id: string,
    message: CounsellorMessage,
    nextStatus?: CaseStatus
  ): Promise<CounsellorRequest | null> {
    return mutateStore((store) => {
      const record = store.counsellorRequests.find((r) => r.id === id);
      if (!record) return null;
      record.messages.push(message);
      if (nextStatus) record.status = nextStatus;
      record.updatedAt = new Date().toISOString();
      return record;
    });
  }

  async getChatHistory(studentId: string): Promise<ChatMessage[]> {
    return readStore().conversations[studentId] ?? [];
  }

  async appendChatMessages(studentId: string, messages: ChatMessage[]): Promise<ChatMessage[]> {
    return mutateStore((store) => {
      const existing = store.conversations[studentId] ?? [];
      const updated = [...existing, ...messages].slice(-60);
      store.conversations[studentId] = updated;
      return updated;
    });
  }

  async clearChatHistory(studentId: string): Promise<void> {
    await mutateStore((store) => {
      delete store.conversations[studentId];
    });
  }

  async listAppointmentSlots(): Promise<AppointmentSlot[]> {
    return readStore().appointmentSlots;
  }

  async createAppointmentSlot(slot: AppointmentSlot): Promise<void> {
    await mutateStore((store) => {
      store.appointmentSlots.unshift(slot);
    });
  }

  async bookAppointmentSlot(
    slotId: string,
    studentId: string,
    studentDisplay: string,
    studentNote?: string
  ): Promise<AppointmentSlot | null> {
    return mutateStore((store) => {
      const slot = store.appointmentSlots.find((s) => s.id === slotId);
      if (!slot || slot.status === 'Booked') return null;
      slot.status = 'Booked';
      slot.bookedByStudentId = studentId;
      slot.bookedByDisplay = studentDisplay;
      slot.studentNote = studentNote;
      return slot;
    });
  }

  async getEffectiveCourses(): Promise<CourseItem[]> {
    return getEffectiveCourses();
  }

  async listComparisonsByStudent(studentId: string): Promise<SavedComparison[]> {
    return readStore().savedComparisons.filter((c) => c.studentId === studentId);
  }

  async findComparisonById(id: string): Promise<SavedComparison | null> {
    return readStore().savedComparisons.find((c) => c.id === id) ?? null;
  }

  async findComparisonByShareId(shareId: string): Promise<SavedComparison | null> {
    return readStore().savedComparisons.find((c) => c.shareId === shareId) ?? null;
  }

  async createComparison(comparison: SavedComparison): Promise<void> {
    await mutateStore((store) => {
      store.savedComparisons.unshift(comparison);
    });
  }

  async deleteComparison(id: string): Promise<void> {
    await mutateStore((store) => {
      store.savedComparisons = store.savedComparisons.filter((c) => c.id !== id);
    });
  }

  async listCourseReviews(courseId: string): Promise<CourseReview[]> {
    return readStore().courseReviews.filter((r) => r.courseId === courseId);
  }

  async createCourseReview(review: CourseReview): Promise<void> {
    await mutateStore((store) => {
      store.courseReviews.unshift(review);
    });
  }

  async appendAuditLog(entry: AuditLogEntry): Promise<void> {
    await mutateStore((store) => {
      store.auditLogs.unshift(entry);
      if (store.auditLogs.length > 1000) {
        store.auditLogs = store.auditLogs.slice(0, 1000);
      }
    });
  }

  async listAuditLogs(filters?: {
    actorRole?: AuditActorRole;
    targetType?: AuditTargetType;
    q?: string;
    limit?: number;
  }): Promise<{ logs: AuditLogEntry[]; total: number }> {
    let entries = [...readStore().auditLogs];
    if (filters?.actorRole) {
      entries = entries.filter((e) => e.actorRole === filters.actorRole);
    }
    if (filters?.targetType) {
      entries = entries.filter((e) => e.targetType === filters.targetType);
    }
    if (filters?.q) {
      const needle = filters.q.trim().toLowerCase();
      entries = entries.filter((e) =>
        [e.actorName, e.actorEmail || '', e.action, e.targetType, e.targetId || '', e.summary]
          .join(' ')
          .toLowerCase()
          .includes(needle)
      );
    }
    const total = entries.length;
    const limit = filters?.limit && filters.limit > 0 ? Math.min(filters.limit, 200) : 100;
    return { logs: entries.slice(0, limit), total };
  }
}

function docToStoredUser(doc: any): StoredUserRecord {
  return {
    id: doc.userId,
    name: doc.name,
    email: doc.email,
    emailVerified: Boolean(doc.emailVerified),
    emailVerifiedAt: doc.emailVerifiedAt,
    passwordHash: doc.passwordHash || '',
    role: doc.role,
    grade: doc.grade,
    stream: doc.stream,
    state: doc.state,
    subjects: doc.subjects || [],
    interests: doc.interests || [],
    hobbies: doc.hobbies || [],
    budgetTier: doc.budgetTier || 'moderate',
    constraints: doc.constraints || '',
    consentAccepted: Boolean(doc.consentAccepted),
    isUnder18: doc.isUnder18 ?? true,
    parentConsentAccepted: Boolean(doc.parentConsentAccepted),
    parentEmail: doc.parentEmail,
    parentConsentConfirmed: Boolean(doc.parentConsentConfirmed),
    parentConsentConfirmedAt: doc.parentConsentConfirmedAt,
    comfortMode: Boolean(doc.comfortMode),
    accessibilityMode: Boolean(doc.accessibilityMode),
    preferredLanguage: doc.preferredLanguage || 'en',
    themeMode: doc.themeMode === 'dark' ? 'dark' : 'light',
    notificationPreferences: doc.notificationPreferences
      ? {
          examDeadlines: doc.notificationPreferences.examDeadlines ?? true,
          roadmapReminders: doc.notificationPreferences.roadmapReminders ?? true,
          counsellorUpdates: doc.notificationPreferences.counsellorUpdates ?? true,
          emailRemindersOptIn: Boolean(doc.notificationPreferences.emailRemindersOptIn),
        }
      : { examDeadlines: true, roadmapReminders: true, counsellorUpdates: true, emailRemindersOptIn: false },
    customSkills: doc.customSkills || [],
    shortlistedCareerIds: doc.shortlistedCareerIds || [],
    savedExamIds: doc.savedExamIds || [],
    savedCourseIds: doc.savedCourseIds || [],
    savedCollegeIds: doc.savedCollegeIds || [],
    recentlyViewedCareers: doc.recentlyViewedCareers || [],
    recentlyViewedCourses: doc.recentlyViewedCourses || [],
    recentlyViewedColleges: doc.recentlyViewedColleges || [],
    skillProgress: doc.skillProgress && typeof doc.skillProgress === 'object' ? doc.skillProgress : {},
    riasecResult: doc.riasecResult?.topThree?.length ? doc.riasecResult : undefined,
    createdAt: doc.createdAtIso || (doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString()),
  };
}

function docToCounsellorRequest(doc: any): CounsellorRequest {
  return {
    id: doc.id,
    studentId: doc.studentId,
    studentDisplay: doc.studentDisplay,
    isAnonymous: Boolean(doc.isAnonymous),
    safeguardRef: doc.safeguardRef,
    selectedCareerTitle: doc.selectedCareerTitle,
    studentNote: doc.studentNote,
    aiSummary: doc.aiSummary,
    priority: doc.priority,
    priorityReason: doc.priorityReason || '',
    status: doc.status,
    createdAt: doc.createdAtIso || (doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString()),
    updatedAt: doc.updatedAtIso || (doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString()),
    messages: (doc.messages || []).map((m: any) => ({
      id: m.id,
      sender: m.sender,
      text: m.text,
      timestamp: m.timestamp,
    })),
    actionItems: (doc.actionItems || []).map((a: any) => ({
      id: a.id,
      text: a.text,
      completed: Boolean(a.completed),
      createdAt: a.createdAt,
    })),
    appointmentSlotId: doc.appointmentSlotId,
  };
}

function docToRoadmap(doc: any): SavedRoadmap {
  return {
    id: doc.id,
    studentId: doc.studentId,
    careerId: doc.careerId,
    careerTitle: doc.careerTitle,
    customNote: doc.customNote || '',
    includeAlternative: Boolean(doc.includeAlternative),
    steps: doc.steps || [],
    completedSteps: Array.isArray(doc.completedSteps) ? doc.completedSteps : [],
    createdAt: doc.createdAtIso || (doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString()),
  };
}

async function getMetaValue<T>(key: string, fallback: T): Promise<T> {
  const row = (await AppMetaModel.findOne({ key }).lean()) as { value?: T } | null;
  return row && row.value !== undefined ? row.value : fallback;
}

async function setMetaValue(key: string, value: unknown): Promise<void> {
  await AppMetaModel.findOneAndUpdate({ key }, { key, value }, { upsert: true, new: true });
}

export class MongoStoreRepository implements StoreRepository {
  async getPasscodeHash(role: 'counsellor' | 'admin'): Promise<string | null> {
    return getMetaValue<string | null>(`passcodeHash:${role}`, null);
  }

  async setPasscodeHash(role: 'counsellor' | 'admin', hash: string): Promise<void> {
    await setMetaValue(`passcodeHash:${role}`, hash);
  }

  async clearPasscodeHash(role: 'counsellor' | 'admin'): Promise<void> {
    await AppMetaModel.deleteOne({ key: `passcodeHash:${role}` });
  }

  async isLegacyCounsellorRetired(): Promise<boolean> {
    return getMetaValue<boolean>('legacyCounsellorRetired', false);
  }

  async setLegacyCounsellorRetired(retired: boolean): Promise<void> {
    await setMetaValue('legacyCounsellorRetired', retired);
  }

  async listCounsellorAccounts(): Promise<StoredCounsellorAccount[]> {
    const docs = (await CounsellorAccountModel.find().sort({ createdAt: -1 }).lean()) as any[];
    return docs.map((d) => ({
      id: d.id,
      name: d.name,
      email: d.email,
      passwordHash: d.passwordHash,
      active: Boolean(d.active),
      createdByAdminId: d.createdByAdminId,
      createdAt: d.createdAtIso || (d.createdAt ? new Date(d.createdAt).toISOString() : new Date().toISOString()),
      lastLoginAt: d.lastLoginAt,
    }));
  }

  async findCounsellorByEmail(email: string): Promise<StoredCounsellorAccount | null> {
    const d = (await CounsellorAccountModel.findOne({ email: email.trim().toLowerCase() }).lean()) as any;
    if (!d) return null;
    return {
      id: d.id,
      name: d.name,
      email: d.email,
      passwordHash: d.passwordHash,
      active: Boolean(d.active),
      createdByAdminId: d.createdByAdminId,
      createdAt: d.createdAtIso || (d.createdAt ? new Date(d.createdAt).toISOString() : new Date().toISOString()),
      lastLoginAt: d.lastLoginAt,
    };
  }

  async findCounsellorById(id: string): Promise<StoredCounsellorAccount | null> {
    const d = (await CounsellorAccountModel.findOne({ id }).lean()) as any;
    if (!d) return null;
    return {
      id: d.id,
      name: d.name,
      email: d.email,
      passwordHash: d.passwordHash,
      active: Boolean(d.active),
      createdByAdminId: d.createdByAdminId,
      createdAt: d.createdAtIso || (d.createdAt ? new Date(d.createdAt).toISOString() : new Date().toISOString()),
      lastLoginAt: d.lastLoginAt,
    };
  }

  async createCounsellorAccount(account: StoredCounsellorAccount): Promise<void> {
    await CounsellorAccountModel.create({
      id: account.id,
      name: account.name,
      email: account.email.trim().toLowerCase(),
      passwordHash: account.passwordHash,
      active: account.active,
      createdByAdminId: account.createdByAdminId,
      createdAtIso: account.createdAt,
      lastLoginAt: account.lastLoginAt,
    });
  }

  async updateCounsellorAccount(
    id: string,
    patch: Partial<Pick<StoredCounsellorAccount, 'name' | 'email' | 'passwordHash' | 'active' | 'lastLoginAt'>>
  ): Promise<StoredCounsellorAccount | null> {
    const normalizedPatch = {
      ...patch,
      ...(patch.email ? { email: patch.email.trim().toLowerCase() } : {}),
    };
    const d = (await CounsellorAccountModel.findOneAndUpdate(
      { id },
      { $set: normalizedPatch },
      { new: true }
    ).lean()) as any;
    if (!d) return null;
    return {
      id: d.id,
      name: d.name,
      email: d.email,
      passwordHash: d.passwordHash,
      active: Boolean(d.active),
      createdByAdminId: d.createdByAdminId,
      createdAt: d.createdAtIso || (d.createdAt ? new Date(d.createdAt).toISOString() : new Date().toISOString()),
      lastLoginAt: d.lastLoginAt,
    };
  }

  async deleteCounsellorAccount(id: string): Promise<boolean> {
    const res = await CounsellorAccountModel.deleteOne({ id });
    return (res.deletedCount ?? 0) > 0;
  }

  async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const doc = await UserModel.findOne({ email: email.toLowerCase() }).lean();
    return doc ? docToStoredUser(doc) : null;
  }

  async findUserById(id: string): Promise<StoredUserRecord | null> {
    const doc = await UserModel.findOne({ userId: id }).lean();
    return doc ? docToStoredUser(doc) : null;
  }

  async listUsers(): Promise<StoredUserRecord[]> {
    const docs = await UserModel.find({ role: 'student' }).lean();
    return docs.map(docToStoredUser);
  }

  async createUser(user: StoredUserRecord): Promise<void> {
    await UserModel.create({
      ...user,
      userId: user.id,
      createdAtIso: user.createdAt,
    });
  }

  async getStudentProfile(id: string): Promise<StudentProfile | null> {
    const doc = await UserModel.findOne({ userId: id }).lean();
    return doc ? stripPasswordHash(docToStoredUser(doc)) : null;
  }

  async upsertGuestProfile(profile: StudentProfile): Promise<void> {
    await UserModel.findOneAndUpdate(
      { userId: profile.id },
      { ...profile, userId: profile.id, passwordHash: 'guest-session', createdAtIso: new Date().toISOString() },
      { upsert: true, new: true }
    );
  }

  async updateStudentProfile(id: string, patch: Partial<StudentProfile>): Promise<StudentProfile | null> {
    const doc = await UserModel.findOneAndUpdate({ userId: id }, { $set: patch }, { new: true }).lean();
    return doc ? stripPasswordHash(docToStoredUser(doc)) : null;
  }

  async updateUserPassword(id: string, newPasswordHash: string): Promise<boolean> {
    const res = await UserModel.updateOne(
      { userId: id, role: { $ne: 'guest' } },
      { $set: { passwordHash: newPasswordHash } }
    );
    return (res.matchedCount ?? 0) > 0;
  }

  async markEmailVerified(userId: string, verifiedAtIso: string): Promise<boolean> {
    const res = await UserModel.updateOne(
      { userId, role: { $ne: 'guest' } },
      { $set: { emailVerified: true, emailVerifiedAt: verifiedAtIso } }
    );
    return (res.matchedCount ?? 0) > 0;
  }

  async markParentConsentConfirmed(
    userId: string,
    parentEmail: string,
    confirmedAtIso: string
  ): Promise<boolean> {
    const res = await UserModel.updateOne(
      { userId, role: { $ne: 'guest' } },
      {
        $set: {
          parentEmail: parentEmail.toLowerCase(),
          parentConsentAccepted: true,
          parentConsentConfirmed: true,
          parentConsentConfirmedAt: confirmedAtIso,
        },
      }
    );
    return (res.matchedCount ?? 0) > 0;
  }

  async createAuthToken(record: AuthTokenRecord): Promise<void> {
    const nowIso = new Date().toISOString();
    await AuthTokenModel.updateMany(
      { userId: record.userId, purpose: record.purpose, usedAt: null },
      { $set: { usedAt: nowIso } }
    );
    await AuthTokenModel.create({
      ...record,
      usedAt: record.usedAt ?? null,
      createdAtIso: record.createdAt,
    });
  }

  async consumeAuthToken(tokenHash: string, purpose: AuthTokenPurpose): Promise<AuthTokenRecord | null> {
    const nowMs = Date.now();
    const usedAt = new Date().toISOString();
    const doc = (await AuthTokenModel.findOneAndUpdate(
      {
        tokenHash,
        purpose,
        usedAt: null,
        expiresAtMs: { $gt: nowMs },
      },
      { $set: { usedAt } },
      { new: true }
    ).lean()) as any;
    if (!doc) return null;
    return {
      id: doc.id,
      userId: doc.userId,
      email: doc.email,
      purpose: doc.purpose,
      tokenHash: doc.tokenHash,
      expiresAt: doc.expiresAt,
      expiresAtMs: doc.expiresAtMs,
      usedAt: doc.usedAt,
      createdAt: doc.createdAtIso || usedAt,
    };
  }

  async tryClaimReminderDelivery(record: ReminderDeliveryRecord): Promise<boolean> {
    try {
      await ReminderDeliveryModel.create(record);
      return true;
    } catch (err: any) {
      if (err?.code === 11000) return false;
      throw err;
    }
  }

  async releaseReminderDeliveryClaim(dedupKey: string): Promise<void> {
    await ReminderDeliveryModel.deleteOne({ dedupKey });
  }

  async listReminderDeliveriesByStudent(userId: string): Promise<ReminderDeliveryRecord[]> {
    const docs = (await ReminderDeliveryModel.find({ userId }).sort({ createdAt: -1 }).lean()) as any[];
    return docs.map((d) => ({
      id: d.id,
      dedupKey: d.dedupKey,
      userId: d.userId,
      kind: d.kind,
      targetId: d.targetId,
      sentAt: d.sentAt,
    }));
  }

  async deleteStudentData(studentId: string): Promise<void> {
    await Promise.all([
      UserModel.deleteOne({ userId: studentId }),
      AuthTokenModel.deleteMany({ userId: studentId }),
      ReminderDeliveryModel.deleteMany({ userId: studentId }),
      RoadmapModel.deleteMany({ studentId }),
      SavedComparisonModel.deleteMany({ studentId }),
      CounsellorRequestModel.deleteMany({ studentId }),
      ConversationModel.deleteOne({ userId: studentId }),
      AppointmentSlotModel.updateMany(
        { bookedByStudentId: studentId },
        {
          $set: { status: 'Available' },
          $unset: { bookedByStudentId: 1, bookedByDisplay: 1, studentNote: 1 },
        }
      ),
    ]);
  }

  async getEffectiveCareers(): Promise<CareerItem[]> {
    const [dbRows, deletedIds] = await Promise.all([
      CareerModel.find().lean(),
      getMetaValue<string[]>('deletedCareerIds', []),
    ]);
    const deleted = new Set(deletedIds);
    const dbMap = new Map((dbRows as any[]).map((r) => [r.id as string, r as CareerItem]));
    const result: CareerItem[] = [];
    for (const r of dbRows as any[]) {
      if (!CAREERS_CATALOG.some((c) => c.id === r.id) && !deleted.has(r.id)) {
        result.push(r as CareerItem);
      }
    }
    for (const item of CAREERS_CATALOG) {
      if (deleted.has(item.id)) continue;
      result.push(dbMap.get(item.id) ?? item);
    }
    return result;
  }

  async getCustomCareers(): Promise<CareerItem[]> {
    const baseIds = new Set(CAREERS_CATALOG.map((c) => c.id));
    const dbRows = (await CareerModel.find().lean()) as any[];
    return dbRows.filter((r) => !baseIds.has(r.id)) as CareerItem[];
  }

  async createCustomCareer(career: CareerItem): Promise<void> {
    await CareerModel.findOneAndUpdate({ id: career.id }, career, { upsert: true, new: true });
  }

  async saveCareerUpdate(id: string, updated: CareerItem): Promise<void> {
    await CareerModel.findOneAndUpdate({ id }, updated, { upsert: true, new: true });
  }

  async deleteCareer(id: string): Promise<void> {
    await CareerModel.deleteOne({ id });
    const deleted = await getMetaValue<string[]>('deletedCareerIds', []);
    if (!deleted.includes(id)) {
      await setMetaValue('deletedCareerIds', [...deleted, id]);
    }
  }

  async getEffectiveColleges(): Promise<CollegeItem[]> {
    const [dbRows, deletedIds] = await Promise.all([
      CollegeModel.find().lean(),
      getMetaValue<string[]>('deletedCollegeIds', []),
    ]);
    const deleted = new Set(deletedIds);
    const dbMap = new Map((dbRows as any[]).map((r) => [r.id as string, r as CollegeItem]));
    const result: CollegeItem[] = [];
    for (const r of dbRows as any[]) {
      if (!COLLEGES_CATALOG.some((c) => c.id === r.id) && !deleted.has(r.id)) {
        result.push(r as CollegeItem);
      }
    }
    for (const item of COLLEGES_CATALOG) {
      if (deleted.has(item.id)) continue;
      result.push(dbMap.get(item.id) ?? item);
    }
    return result;
  }

  async createCustomCollege(college: CollegeItem): Promise<void> {
    await CollegeModel.findOneAndUpdate({ id: college.id }, college, { upsert: true, new: true });
  }

  async saveCollegeUpdate(id: string, updated: CollegeItem): Promise<void> {
    await CollegeModel.findOneAndUpdate({ id }, updated, { upsert: true, new: true });
  }

  async deleteCollege(id: string): Promise<void> {
    await CollegeModel.deleteOne({ id });
    const deleted = await getMetaValue<string[]>('deletedCollegeIds', []);
    if (!deleted.includes(id)) {
      await setMetaValue('deletedCollegeIds', [...deleted, id]);
    }
  }

  async getEffectiveScholarships(): Promise<ScholarshipItem[]> {
    const [dbRows, deletedIds] = await Promise.all([
      ScholarshipModel.find().lean(),
      getMetaValue<string[]>('deletedScholarshipIds', []),
    ]);
    const deleted = new Set(deletedIds);
    const dbMap = new Map((dbRows as any[]).map((r) => [r.id as string, r as ScholarshipItem]));
    const result: ScholarshipItem[] = [];
    for (const r of dbRows as any[]) {
      if (!SCHOLARSHIPS_CATALOG.some((s) => s.id === r.id) && !deleted.has(r.id)) {
        result.push(r as ScholarshipItem);
      }
    }
    for (const item of SCHOLARSHIPS_CATALOG) {
      if (deleted.has(item.id)) continue;
      result.push(dbMap.get(item.id) ?? item);
    }
    return result;
  }

  async createCustomScholarship(item: ScholarshipItem): Promise<void> {
    await ScholarshipModel.findOneAndUpdate({ id: item.id }, item, { upsert: true, new: true });
  }

  async saveScholarshipUpdate(id: string, updated: ScholarshipItem): Promise<void> {
    await ScholarshipModel.findOneAndUpdate({ id }, updated, { upsert: true, new: true });
  }

  async deleteScholarship(id: string): Promise<void> {
    await ScholarshipModel.deleteOne({ id });
    const deleted = await getMetaValue<string[]>('deletedScholarshipIds', []);
    if (!deleted.includes(id)) {
      await setMetaValue('deletedScholarshipIds', [...deleted, id]);
    }
  }

  async getEffectiveExams(): Promise<ExamItem[]> {
    const [dbRows, deletedIds] = await Promise.all([
      ExamModel.find().lean(),
      getMetaValue<string[]>('deletedExamIds', []),
    ]);
    const deleted = new Set(deletedIds);
    const dbMap = new Map((dbRows as any[]).map((r) => [r.id as string, r as ExamItem]));
    const result: ExamItem[] = [];
    for (const r of dbRows as any[]) {
      if (!EXAMS_CATALOG.some((e) => e.id === r.id) && !deleted.has(r.id)) {
        result.push(r as ExamItem);
      }
    }
    for (const item of EXAMS_CATALOG) {
      if (deleted.has(item.id)) continue;
      result.push(dbMap.get(item.id) ?? item);
    }
    return result;
  }

  async createCustomExam(item: ExamItem): Promise<void> {
    await ExamModel.findOneAndUpdate({ id: item.id }, item, { upsert: true, new: true });
  }

  async saveExamUpdate(id: string, updated: ExamItem): Promise<void> {
    await ExamModel.findOneAndUpdate({ id }, updated, { upsert: true, new: true });
  }

  async deleteExam(id: string): Promise<void> {
    await ExamModel.deleteOne({ id });
    const deleted = await getMetaValue<string[]>('deletedExamIds', []);
    if (!deleted.includes(id)) {
      await setMetaValue('deletedExamIds', [...deleted, id]);
    }
  }

  async incrementCareerView(careerId: string): Promise<number> {
    const views = await getMetaValue<Record<string, number>>('careerViews', {
      ...createInitialStore().careerViews,
    });
    views[careerId] = (views[careerId] || 0) + 1;
    await setMetaValue('careerViews', views);
    return views[careerId];
  }

  async getCareerViews(): Promise<Record<string, number>> {
    return getMetaValue<Record<string, number>>('careerViews', createInitialStore().careerViews);
  }

  async listRoadmapsByStudent(studentId: string): Promise<SavedRoadmap[]> {
    const docs = await RoadmapModel.find({ studentId }).sort({ createdAt: -1 }).lean();
    return docs.map(docToRoadmap);
  }

  async countRoadmaps(): Promise<number> {
    return RoadmapModel.countDocuments();
  }

  async findRoadmapById(id: string): Promise<SavedRoadmap | null> {
    const doc = await RoadmapModel.findOne({ id }).lean();
    return doc ? docToRoadmap(doc) : null;
  }

  async createRoadmap(roadmap: SavedRoadmap): Promise<void> {
    await RoadmapModel.create({ ...roadmap, createdAtIso: roadmap.createdAt });
    await this.incrementCareerView(roadmap.careerId);
  }

  async updateRoadmapCompletedSteps(id: string, completedSteps: number[]): Promise<SavedRoadmap | null> {
    const existing = await RoadmapModel.findOne({ id });
    if (!existing) return null;
    const maxIdx = Math.max(0, (existing.steps?.length || 1) - 1);
    existing.completedSteps = Array.from(new Set(completedSteps.filter((idx) => idx <= maxIdx))).sort(
      (a, b) => a - b
    );
    await existing.save();
    return docToRoadmap(existing.toObject());
  }

  async listCounsellorRequestsByStudent(studentId: string): Promise<CounsellorRequest[]> {
    const docs = await CounsellorRequestModel.find({ studentId }).sort({ createdAt: -1 }).lean();
    return docs.map(docToCounsellorRequest);
  }

  async listAllCounsellorRequests(): Promise<CounsellorRequest[]> {
    const docs = await CounsellorRequestModel.find().sort({ createdAt: -1 }).lean();
    return docs.map(docToCounsellorRequest);
  }

  async findCounsellorRequestById(id: string): Promise<CounsellorRequest | null> {
    const doc = await CounsellorRequestModel.findOne({ id }).lean();
    return doc ? docToCounsellorRequest(doc) : null;
  }

  async createCounsellorRequest(request: CounsellorRequest): Promise<void> {
    await CounsellorRequestModel.create({
      ...request,
      createdAtIso: request.createdAt,
      updatedAtIso: request.updatedAt,
    });
  }

  async updateCounsellorRequest(
    id: string,
    patch: {
      status?: CaseStatus;
      priority?: CounsellorRequest['priority'];
      aiSummary?: string;
      actionItems?: CounsellorActionItem[];
      appointmentSlotId?: string;
    }
  ): Promise<CounsellorRequest | null> {
    const doc = await CounsellorRequestModel.findOneAndUpdate(
      { id },
      { $set: { ...patch, updatedAtIso: new Date().toISOString() } },
      { new: true }
    ).lean();
    return doc ? docToCounsellorRequest(doc) : null;
  }

  async appendCounsellorMessage(
    id: string,
    message: CounsellorMessage,
    nextStatus?: CaseStatus
  ): Promise<CounsellorRequest | null> {
    const update: Record<string, unknown> = {
      $push: { messages: message },
      $set: {
        updatedAtIso: new Date().toISOString(),
        ...(nextStatus ? { status: nextStatus } : {}),
      },
    };
    const doc = await CounsellorRequestModel.findOneAndUpdate({ id }, update, { new: true }).lean();
    return doc ? docToCounsellorRequest(doc) : null;
  }

  async getChatHistory(studentId: string): Promise<ChatMessage[]> {
    const doc = (await ConversationModel.findOne({ userId: studentId }).lean()) as any;
    if (!doc?.messages) return [];
    return doc.messages.map((m: any) => ({
      id: m.id || String(m._id),
      sender: m.sender,
      text: m.text,
      suggestedCareers: m.suggestedCareers,
      flaggedForHuman: Boolean(m.flaggedForHuman),
      flagReason: m.flagReason,
      fallbackUsed: Boolean(m.fallbackUsed),
      timestamp: typeof m.timestamp === 'string' ? m.timestamp : new Date(m.timestamp || Date.now()).toISOString(),
    }));
  }

  async appendChatMessages(
    studentId: string,
    messages: ChatMessage[],
    comfortMode = false
  ): Promise<ChatMessage[]> {
    const existing = await this.getChatHistory(studentId);
    const updated = [...existing, ...messages].slice(-60);
    await ConversationModel.findOneAndUpdate(
      { userId: studentId },
      { userId: studentId, comfortMode, messages: updated },
      { upsert: true, new: true }
    );
    return updated;
  }

  async clearChatHistory(studentId: string): Promise<void> {
    await ConversationModel.deleteOne({ userId: studentId });
  }

  async listAppointmentSlots(): Promise<AppointmentSlot[]> {
    const docs = (await AppointmentSlotModel.find().sort({ createdAt: -1 }).lean()) as any[];
    return docs.map((d) => ({
      id: d.id,
      counsellorName: d.counsellorName,
      dateLabel: d.dateLabel,
      timeLabel: d.timeLabel,
      mode: d.mode,
      status: d.status,
      bookedByStudentId: d.bookedByStudentId,
      bookedByDisplay: d.bookedByDisplay,
      studentNote: d.studentNote,
      createdAt: d.createdAtIso || new Date().toISOString(),
    }));
  }

  async createAppointmentSlot(slot: AppointmentSlot): Promise<void> {
    await AppointmentSlotModel.create({ ...slot, createdAtIso: slot.createdAt });
  }

  async bookAppointmentSlot(
    slotId: string,
    studentId: string,
    studentDisplay: string,
    studentNote?: string
  ): Promise<AppointmentSlot | null> {
    const doc = (await AppointmentSlotModel.findOneAndUpdate(
      { id: slotId, status: 'Available' },
      {
        $set: {
          status: 'Booked',
          bookedByStudentId: studentId,
          bookedByDisplay: studentDisplay,
          studentNote,
        },
      },
      { new: true }
    ).lean()) as any;
    if (!doc) return null;
    return {
      id: doc.id,
      counsellorName: doc.counsellorName,
      dateLabel: doc.dateLabel,
      timeLabel: doc.timeLabel,
      mode: doc.mode,
      status: doc.status,
      bookedByStudentId: doc.bookedByStudentId,
      bookedByDisplay: doc.bookedByDisplay,
      studentNote: doc.studentNote,
      createdAt: doc.createdAtIso || new Date().toISOString(),
    };
  }

  async getEffectiveCourses(): Promise<CourseItem[]> {
    return getEffectiveCourses();
  }

  async listComparisonsByStudent(studentId: string): Promise<SavedComparison[]> {
    const docs = (await SavedComparisonModel.find({ studentId }).sort({ createdAt: -1 }).lean()) as any[];
    return docs.map((d) => ({
      id: d.id,
      studentId: d.studentId,
      shareId: d.shareId,
      type: d.type,
      itemAId: d.itemAId,
      itemBId: d.itemBId,
      itemATitle: d.itemATitle,
      itemBTitle: d.itemBTitle,
      summaryHeadline: d.summaryHeadline || '',
      notes: d.notes || '',
      snapshot: d.snapshot,
      createdAt: d.createdAtIso || new Date().toISOString(),
    }));
  }

  async findComparisonById(id: string): Promise<SavedComparison | null> {
    const d = (await SavedComparisonModel.findOne({ id }).lean()) as any;
    if (!d) return null;
    return {
      id: d.id,
      studentId: d.studentId,
      shareId: d.shareId,
      type: d.type,
      itemAId: d.itemAId,
      itemBId: d.itemBId,
      itemATitle: d.itemATitle,
      itemBTitle: d.itemBTitle,
      summaryHeadline: d.summaryHeadline || '',
      notes: d.notes || '',
      snapshot: d.snapshot,
      createdAt: d.createdAtIso || new Date().toISOString(),
    };
  }

  async findComparisonByShareId(shareId: string): Promise<SavedComparison | null> {
    const d = (await SavedComparisonModel.findOne({ shareId }).lean()) as any;
    if (!d) return null;
    return {
      id: d.id,
      studentId: d.studentId,
      shareId: d.shareId,
      type: d.type,
      itemAId: d.itemAId,
      itemBId: d.itemBId,
      itemATitle: d.itemATitle,
      itemBTitle: d.itemBTitle,
      summaryHeadline: d.summaryHeadline || '',
      notes: d.notes || '',
      snapshot: d.snapshot,
      createdAt: d.createdAtIso || new Date().toISOString(),
    };
  }

  async createComparison(comparison: SavedComparison): Promise<void> {
    await SavedComparisonModel.create({ ...comparison, createdAtIso: comparison.createdAt });
  }

  async deleteComparison(id: string): Promise<void> {
    await SavedComparisonModel.deleteOne({ id });
  }

  async listCourseReviews(courseId: string): Promise<CourseReview[]> {
    const dbRows = (await CourseReviewModel.find({ courseId }).sort({ createdAt: -1 }).lean()) as any[];
    const seeded = INITIAL_COURSE_REVIEWS.filter((r) => r.courseId === courseId);
    const mappedDb: CourseReview[] = dbRows.map((d) => ({
      id: d.id,
      courseId: d.courseId,
      authorDisplay: d.authorDisplay,
      reviewerType: d.reviewerType,
      sourceLabel: d.sourceLabel,
      verifiedSource: Boolean(d.verifiedSource),
      rating: d.rating,
      pros: d.pros || '',
      cons: d.cons || '',
      comment: d.comment,
      createdAt: d.createdAtIso || new Date().toISOString(),
    }));
    return [...mappedDb, ...seeded];
  }

  async createCourseReview(review: CourseReview): Promise<void> {
    await CourseReviewModel.create({ ...review, createdAtIso: review.createdAt });
  }

  async appendAuditLog(entry: AuditLogEntry): Promise<void> {
    await AuditLogModel.create({
      id: entry.id,
      actorId: entry.actorId,
      actorRole: entry.actorRole,
      actorName: entry.actorName,
      actorEmail: entry.actorEmail,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      summary: entry.summary,
      metadata: entry.metadata,
      createdAtIso: entry.createdAt,
    });
  }

  async listAuditLogs(filters?: {
    actorRole?: AuditActorRole;
    targetType?: AuditTargetType;
    q?: string;
    limit?: number;
  }): Promise<{ logs: AuditLogEntry[]; total: number }> {
    const query: Record<string, unknown> = {};
    if (filters?.actorRole) query.actorRole = filters.actorRole;
    if (filters?.targetType) query.targetType = filters.targetType;
    if (filters?.q) {
      const escaped = filters.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const rx = new RegExp(escaped, 'i');
      query.$or = [
        { actorName: rx },
        { actorEmail: rx },
        { action: rx },
        { targetId: rx },
        { summary: rx },
      ];
    }
    const limit = filters?.limit && filters.limit > 0 ? Math.min(filters.limit, 200) : 100;
    const [total, docs] = await Promise.all([
      AuditLogModel.countDocuments(query),
      AuditLogModel.find(query).sort({ createdAtIso: -1 }).limit(limit).lean(),
    ]);
    return {
      total,
      logs: (docs as any[]).map((d) => ({
        id: d.id,
        actorId: d.actorId,
        actorRole: d.actorRole,
        actorName: d.actorName,
        actorEmail: d.actorEmail,
        action: d.action,
        targetType: d.targetType,
        targetId: d.targetId,
        summary: d.summary,
        metadata: d.metadata,
        createdAt: d.createdAtIso || (d.createdAt ? new Date(d.createdAt).toISOString() : new Date().toISOString()),
      })),
    };
  }
}

const jsonRepo = new JsonStoreRepository();
const mongoRepo = new MongoStoreRepository();

export function getStoreRepository(): StoreRepository {
  return isMongoActive() ? mongoRepo : jsonRepo;
}
