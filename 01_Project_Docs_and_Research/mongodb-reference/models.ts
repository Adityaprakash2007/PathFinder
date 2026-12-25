/**
 * PathFinder — MongoDB / Mongoose Reference Models (PRD Sections 10 & 11)
 *
 * Drop-in schema definitions for deploying PathFinder with MongoDB Atlas
 * or a local MongoDB instance in academic/production environments.
 */

/*
import mongoose, { Schema, Document } from 'mongoose';

const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['student', 'counsellor', 'admin'], default: 'student' },
    grade: { type: String, default: 'Class 11' },
    stream: { type: String, default: 'Undecided' },
    subjects: [{ type: String }],
    interests: [{ type: String }],
    hobbies: [{ type: String }],
    budgetTier: { type: String, enum: ['low', 'moderate', 'flexible'], default: 'moderate' },
    constraints: { type: String, default: '' },
    consentAccepted: { type: Boolean, required: true },
    comfortMode: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const CareerSchema = new Schema(
  {
    careerId: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    category: { type: String, required: true },
    stream: { type: String, required: true },
    summary: { type: String, required: true },
    eligibility: { type: String, required: true },
    recommendedSubjects: [{ type: String }],
    interestTags: [{ type: String }],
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
    industries: [{ type: String }],
    jobRoles: [{ type: String }],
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

const ConversationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    comfortMode: { type: Boolean, default: false },
    selectedCareerContext: { type: String },
    messages: [
      {
        sender: { type: String, enum: ['student', 'assistant'], required: true },
        text: { type: String, required: true },
        flaggedForHuman: { type: Boolean, default: false },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

const CounsellorRequestSchema = new Schema(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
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
    messages: [
      {
        sender: { type: String, enum: ['student', 'counsellor'], required: true },
        text: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

const RoadmapSchema = new Schema(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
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
      },
    ],
  },
  { timestamps: true }
);

export const UserModel = mongoose.model('User', UserSchema);
export const CareerModel = mongoose.model('Career', CareerSchema);
export const ConversationModel = mongoose.model('Conversation', ConversationSchema);
export const CounsellorRequestModel = mongoose.model('CounsellorRequest', CounsellorRequestSchema);
export const RoadmapModel = mongoose.model('Roadmap', RoadmapSchema);
*/

export const MONGODB_REFERENCE_INFO = {
  prdSection: '10 & 11',
  collections: ['users', 'careers', 'conversations', 'counsellorrequests', 'roadmaps'],
};
