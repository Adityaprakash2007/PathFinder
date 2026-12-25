import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    emailVerified: { type: Boolean, default: false },
    emailVerifiedAt: { type: String },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['student', 'counsellor', 'admin', 'guest'], default: 'student' },
    grade: { type: String, default: 'Class 11' },
    stream: { type: String, default: 'Undecided' },
    state: { type: String, default: 'All India' },
    subjects: [{ type: String }],
    interests: [{ type: String }],
    hobbies: [{ type: String }],
    budgetTier: { type: String, enum: ['low', 'moderate', 'flexible'], default: 'moderate' },
    constraints: { type: String, default: '' },
    consentAccepted: { type: Boolean, required: true },
    isUnder18: { type: Boolean, default: true },
    parentConsentAccepted: { type: Boolean, default: false },
    parentEmail: { type: String, lowercase: true, trim: true },
    parentConsentConfirmed: { type: Boolean, default: false },
    parentConsentConfirmedAt: { type: String },
    comfortMode: { type: Boolean, default: false },
    accessibilityMode: { type: Boolean, default: false },
    preferredLanguage: { type: String, enum: ['en', 'hi', 'ta'], default: 'en' },
    themeMode: { type: String, enum: ['light', 'dark'], default: 'light' },
    notificationPreferences: {
      examDeadlines: { type: Boolean, default: true },
      roadmapReminders: { type: Boolean, default: true },
      counsellorUpdates: { type: Boolean, default: true },
      emailRemindersOptIn: { type: Boolean, default: false },
    },
    customSkills: [{ type: String }],
    shortlistedCareerIds: [{ type: String }],
    savedExamIds: [{ type: String }],
    savedCourseIds: [{ type: String }],
    savedCollegeIds: [{ type: String }],
    recentlyViewedCareers: [{ type: String }],
    recentlyViewedCourses: [{ type: String }],
    recentlyViewedColleges: [{ type: String }],
    skillProgress: { type: Schema.Types.Mixed, default: {} },
    riasecResult: {
      topThree: [{ type: String }],
      scores: { type: Schema.Types.Mixed },
      completedAt: { type: String },
    },
    createdAtIso: { type: String },
  },
  { timestamps: true }
);

const CareerSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    category: { type: String, required: true },
    stream: { type: String, required: true },
    summary: { type: String, required: true },
    dayInTheLife: { type: String, default: '' },
    whyStudentsLoveIt: { type: String, required: true },
    eligibility: { type: String, required: true },
    recommendedSubjects: [{ type: String }],
    interestTags: [{ type: String }],
    riasecCodes: [{ type: String }],
    requiredDegree: { type: String, required: true },
    duration: { type: String, required: true },
    entranceExams: [{ type: String }],
    costRange: {
      publicOption: String,
      privateOption: String,
      budgetFit: { type: String, enum: ['low', 'moderate', 'flexible'] },
    },
    scholarships: [{ type: String }],
    coreSkills: [{ type: String }],
    certifications: [{ type: String }],
    freeLearningSources: [
      {
        title: String,
        provider: String,
        url: String,
      },
    ],
    industries: [{ type: String }],
    jobRoles: [{ type: String }],
    outlookNote: { type: String },
    sourceUrls: [{ type: String }],
    lastVerified: { type: String },
    roadmapSteps: [
      {
        phase: String,
        title: String,
        timeline: String,
        actions: [String],
      },
    ],
    alternativePathways: [
      {
        title: String,
        whenToChoose: String,
        duration: String,
        estimatedCost: String,
        steps: [String],
      },
    ],
  },
  { timestamps: true }
);

const CollegeSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    state: { type: String, required: true },
    type: { type: String, enum: ['govt', 'private'], required: true },
    courses: [{ type: String }],
    acceptedExams: [{ type: String }],
    feeLevel: { type: String, enum: ['low', 'medium', 'high'], required: true },
    feeRange: { type: String, required: true },
    nirfRank: { type: String, default: 'Check NIRF portal' },
    sourceUrl: { type: String, required: true },
    lastVerified: { type: String, required: true },
  },
  { timestamps: true }
);

const ScholarshipSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    provider: { type: String, required: true },
    eligibility: {
      category: String,
      incomeLimit: String,
      state: String,
      classLevel: String,
    },
    amount: { type: String, required: true },
    officialUrl: { type: String, required: true },
    lastVerified: { type: String, required: true },
  },
  { timestamps: true }
);

const ExamSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    conductingBody: { type: String, required: true },
    eligibility: { type: String, required: true },
    officialUrl: { type: String, required: true },
    applicationWindow: { type: String, required: true },
    relatedCareers: [{ type: String }],
    lastVerified: { type: String, required: true },
  },
  { timestamps: true }
);

const ConversationSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    comfortMode: { type: Boolean, default: false },
    selectedCareerContext: { type: String },
    messages: [
      {
        id: { type: String },
        sender: { type: String, enum: ['student', 'assistant'], required: true },
        text: { type: String, required: true },
        suggestedCareers: [{ type: String }],
        flaggedForHuman: { type: Boolean, default: false },
        flagReason: { type: String },
        fallbackUsed: { type: Boolean, default: false },
        timestamp: { type: String },
      },
    ],
  },
  { timestamps: true }
);

const CounsellorRequestSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    studentId: { type: String, required: true, index: true },
    studentDisplay: { type: String, required: true },
    safeguardRef: { type: String, required: true },
    isAnonymous: { type: Boolean, default: false },
    selectedCareerTitle: { type: String },
    studentNote: { type: String, required: true },
    aiSummary: { type: String, required: true },
    priority: { type: String, enum: ['URGENT', 'ELEVATED', 'STANDARD'], default: 'STANDARD' },
    priorityReason: { type: String },
    status: {
      type: String,
      enum: ['Open', 'In Review', 'Follow-up Scheduled', 'Resolved'],
      default: 'Open',
    },
    createdAtIso: { type: String },
    updatedAtIso: { type: String },
    messages: [
      {
        id: String,
        sender: { type: String, enum: ['student', 'counsellor'], required: true },
        text: { type: String, required: true },
        timestamp: String,
      },
    ],
    actionItems: [
      {
        id: String,
        text: String,
        completed: { type: Boolean, default: false },
        createdAt: String,
      },
    ],
    appointmentSlotId: { type: String },
  },
  { timestamps: true }
);

const RoadmapSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    studentId: { type: String, required: true, index: true },
    careerId: { type: String, required: true },
    careerTitle: { type: String, required: true },
    includeAlternative: { type: Boolean, default: false },
    customNote: { type: String, default: '' },
    steps: [
      {
        phase: String,
        title: String,
        timeline: String,
        actions: [String],
        qualification: String,
        recommendedCourses: [String],
        skillsToDevelop: [String],
        projectsToComplete: [String],
        certifications: [String],
        examPrep: [String],
        affordableAlternative: String,
      },
    ],
    completedSteps: [{ type: Number }],
    createdAtIso: { type: String },
  },
  { timestamps: true }
);

const AppointmentSlotSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    counsellorName: { type: String, required: true },
    dateLabel: { type: String, required: true },
    timeLabel: { type: String, required: true },
    mode: { type: String, enum: ['In-Person (School)', 'Audio / Video Call'], required: true },
    status: { type: String, enum: ['Available', 'Booked'], default: 'Available' },
    bookedByStudentId: { type: String },
    bookedByDisplay: { type: String },
    studentNote: { type: String },
    createdAtIso: { type: String },
  },
  { timestamps: true }
);

const SavedComparisonSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    studentId: { type: String, required: true, index: true },
    shareId: { type: String, required: true, unique: true, index: true },
    type: { type: String, enum: ['course', 'college'], required: true },
    itemAId: { type: String, required: true },
    itemBId: { type: String, required: true },
    itemATitle: { type: String, required: true },
    itemBTitle: { type: String, required: true },
    summaryHeadline: { type: String, default: '' },
    notes: { type: String, default: '' },
    snapshot: { type: Schema.Types.Mixed, required: true },
    createdAtIso: { type: String },
  },
  { timestamps: true }
);

const CourseReviewSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    courseId: { type: String, required: true, index: true },
    authorDisplay: { type: String, required: true },
    reviewerType: {
      type: String,
      enum: ['Student', 'Alumni', 'Curated Curriculum Note'],
      required: true,
    },
    sourceLabel: { type: String, required: true },
    verifiedSource: { type: Boolean, default: false },
    rating: { type: Number, min: 1, max: 5, required: true },
    pros: { type: String, default: '' },
    cons: { type: String, default: '' },
    comment: { type: String, required: true },
    createdAtIso: { type: String },
  },
  { timestamps: true }
);

const AppMetaSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

const AuthTokenSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    purpose: {
      type: String,
      enum: ['verify_email', 'reset_password', 'parent_consent'],
      required: true,
      index: true,
    },
    tokenHash: { type: String, required: true, unique: true, index: true },
    expiresAt: { type: String, required: true },
    expiresAtMs: { type: Number, required: true, index: true },
    usedAt: { type: String, default: null },
    createdAtIso: { type: String },
  },
  { timestamps: true }
);

const ReminderDeliverySchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    dedupKey: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    kind: { type: String, enum: ['exam_date', 'appointment'], required: true },
    targetId: { type: String, required: true },
    sentAt: { type: String, required: true },
  },
  { timestamps: true }
);

const CounsellorAccountSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    active: { type: Boolean, default: true },
    createdByAdminId: { type: String, required: true },
    createdAtIso: { type: String },
    lastLoginAt: { type: String },
  },
  { timestamps: true }
);

const AuditLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    actorId: { type: String, required: true, index: true },
    actorRole: { type: String, enum: ['admin', 'counsellor'], required: true, index: true },
    actorName: { type: String, required: true },
    actorEmail: { type: String },
    action: { type: String, required: true, index: true },
    targetType: { type: String, required: true, index: true },
    targetId: { type: String },
    summary: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed },
    createdAtIso: { type: String, required: true, index: true },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const CareerModel = mongoose.models.Career || mongoose.model('Career', CareerSchema);
export const CollegeModel = mongoose.models.College || mongoose.model('College', CollegeSchema);
export const ScholarshipModel =
  mongoose.models.Scholarship || mongoose.model('Scholarship', ScholarshipSchema);
export const ExamModel = mongoose.models.Exam || mongoose.model('Exam', ExamSchema);
export const ConversationModel =
  mongoose.models.Conversation || mongoose.model('Conversation', ConversationSchema);
export const CounsellorRequestModel =
  mongoose.models.CounsellorRequest ||
  mongoose.model('CounsellorRequest', CounsellorRequestSchema);
export const RoadmapModel = mongoose.models.Roadmap || mongoose.model('Roadmap', RoadmapSchema);
export const AppointmentSlotModel =
  mongoose.models.AppointmentSlot || mongoose.model('AppointmentSlot', AppointmentSlotSchema);
export const SavedComparisonModel =
  mongoose.models.SavedComparison || mongoose.model('SavedComparison', SavedComparisonSchema);
export const CourseReviewModel =
  mongoose.models.CourseReview || mongoose.model('CourseReview', CourseReviewSchema);
export const AppMetaModel = mongoose.models.AppMeta || mongoose.model('AppMeta', AppMetaSchema);
export const AuthTokenModel =
  mongoose.models.AuthToken || mongoose.model('AuthToken', AuthTokenSchema);
export const ReminderDeliveryModel =
  mongoose.models.ReminderDelivery || mongoose.model('ReminderDelivery', ReminderDeliverySchema);
export const CounsellorAccountModel =
  mongoose.models.CounsellorAccount ||
  mongoose.model('CounsellorAccount', CounsellorAccountSchema);
export const AuditLogModel =
  mongoose.models.AuditLog || mongoose.model('AuditLog', AuditLogSchema);

let mongoConnected = false;

export async function connectMongoIfConfigured(): Promise<boolean> {
  const rawUri = process.env.MONGODB_URI?.trim();
  if (!rawUri) return false;
  const uri = rawUri.replace(/^['"]|['"]$/g, '').trim();
  if (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://')) {
    return false;
  }
  if (mongoConnected || mongoose.connection.readyState === 1) {
    mongoConnected = true;
    return true;
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  mongoConnected = true;
  console.log('PathFinder connected to MongoDB via Mongoose.');
  return true;
}

export function isMongoActive(): boolean {
  return mongoConnected && mongoose.connection.readyState === 1;
}
