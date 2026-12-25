import 'dotenv/config';
import {
  AppMetaModel,
  AppointmentSlotModel,
  CareerModel,
  CollegeModel,
  connectMongoIfConfigured,
  ConversationModel,
  CounsellorRequestModel,
  ExamModel,
  RoadmapModel,
  ScholarshipModel,
  UserModel,
} from './models/mongooseModels';
import { readStore } from './store';

export async function migrateJsonStoreToMongo(): Promise<{
  users: number;
  guests: number;
  careers: number;
  colleges: number;
  scholarships: number;
  exams: number;
  roadmaps: number;
  requests: number;
  conversations: number;
  slots: number;
}> {
  const connected = await connectMongoIfConfigured();
  if (!connected) {
    throw new Error('MONGODB_URI must be configured in environment variables before migrating to MongoDB.');
  }

  const store = readStore();

  for (const user of store.users) {
    await UserModel.findOneAndUpdate(
      { userId: user.id },
      { ...user, userId: user.id, createdAtIso: user.createdAt },
      { upsert: true, new: true }
    );
  }

  const guestList = Object.values(store.guestProfiles);
  for (const guest of guestList) {
    await UserModel.findOneAndUpdate(
      { userId: guest.id },
      { ...guest, userId: guest.id, passwordHash: 'guest-session', createdAtIso: new Date().toISOString() },
      { upsert: true, new: true }
    );
  }

  const careerUpserts = [...store.customCareers, ...Object.values(store.careerOverrides)];
  for (const c of careerUpserts) {
    await CareerModel.findOneAndUpdate({ id: c.id }, c, { upsert: true, new: true });
  }

  const collegeUpserts = [...store.customColleges, ...Object.values(store.collegeOverrides)];
  for (const c of collegeUpserts) {
    await CollegeModel.findOneAndUpdate({ id: c.id }, c, { upsert: true, new: true });
  }

  const scholarshipUpserts = [...store.customScholarships, ...Object.values(store.scholarshipOverrides)];
  for (const s of scholarshipUpserts) {
    await ScholarshipModel.findOneAndUpdate({ id: s.id }, s, { upsert: true, new: true });
  }

  const examUpserts = [...store.customExams, ...Object.values(store.examOverrides)];
  for (const e of examUpserts) {
    await ExamModel.findOneAndUpdate({ id: e.id }, e, { upsert: true, new: true });
  }

  for (const rm of store.roadmaps) {
    await RoadmapModel.findOneAndUpdate(
      { id: rm.id },
      { ...rm, createdAtIso: rm.createdAt },
      { upsert: true, new: true }
    );
  }

  for (const req of store.counsellorRequests) {
    await CounsellorRequestModel.findOneAndUpdate(
      { id: req.id },
      { ...req, createdAtIso: req.createdAt, updatedAtIso: req.updatedAt },
      { upsert: true, new: true }
    );
  }

  const convoEntries = Object.entries(store.conversations);
  for (const [userId, messages] of convoEntries) {
    await ConversationModel.findOneAndUpdate(
      { userId },
      { userId, messages },
      { upsert: true, new: true }
    );
  }

  for (const slot of store.appointmentSlots) {
    await AppointmentSlotModel.findOneAndUpdate(
      { id: slot.id },
      { ...slot, createdAtIso: slot.createdAt },
      { upsert: true, new: true }
    );
  }

  const metaPairs: Array<[string, unknown]> = [
    ['passcodeHash:counsellor', store.counsellorPasscodeHash],
    ['passcodeHash:admin', store.adminPasscodeHash],
    ['deletedCareerIds', store.deletedCareerIds],
    ['deletedCollegeIds', store.deletedCollegeIds],
    ['deletedScholarshipIds', store.deletedScholarshipIds],
    ['deletedExamIds', store.deletedExamIds],
    ['careerViews', store.careerViews],
  ];
  for (const [key, value] of metaPairs) {
    await AppMetaModel.findOneAndUpdate({ key }, { key, value }, { upsert: true, new: true });
  }

  return {
    users: store.users.length,
    guests: guestList.length,
    careers: careerUpserts.length,
    colleges: collegeUpserts.length,
    scholarships: scholarshipUpserts.length,
    exams: examUpserts.length,
    roadmaps: store.roadmaps.length,
    requests: store.counsellorRequests.length,
    conversations: convoEntries.length,
    slots: store.appointmentSlots.length,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  migrateJsonStoreToMongo()
    .then((summary) => {
      console.log('Successfully migrated store.json to MongoDB:', summary);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Migration failed:', err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
