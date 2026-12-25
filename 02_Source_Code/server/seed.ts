import 'dotenv/config';
import { CAREERS_CATALOG } from '../src/data/careers';
import { COLLEGES_CATALOG } from '../src/data/colleges';
import { EXAMS_CATALOG } from '../src/data/exams';
import { SCHOLARSHIPS_CATALOG } from '../src/data/scholarships';
import {
  CareerModel,
  CollegeModel,
  connectMongoIfConfigured,
  CounsellorRequestModel,
  ExamModel,
  ScholarshipModel,
} from './models/mongooseModels';
import { createInitialStore, readStore, writeStore } from './store';

async function runSeed() {
  console.log('Starting PathFinder database seed...');

  // 1. Always ensure local atomic JSON fallback store has initial demo cases & view metrics
  const existingStore = readStore();
  if (existingStore.counsellorRequests.length === 0) {
    existingStore.counsellorRequests = createInitialStore().counsellorRequests;
  }
  if (Object.keys(existingStore.careerViews).length === 0) {
    existingStore.careerViews = createInitialStore().careerViews;
  }
  writeStore(existingStore);
  console.log(
    `Local store ready (${CAREERS_CATALOG.length} careers, ${COLLEGES_CATALOG.length} colleges, ${SCHOLARSHIPS_CATALOG.length} scholarships, ${EXAMS_CATALOG.length} exams).`
  );

  // 2. If MONGODB_URI is configured, also upsert catalogs into MongoDB
  const connected = await connectMongoIfConfigured().catch((err) => {
    console.warn('MongoDB unavailable during seed; local store remains active:', err instanceof Error ? err.message : err);
    return false;
  });

  if (connected) {
    for (const career of CAREERS_CATALOG) {
      await CareerModel.findOneAndUpdate({ id: career.id }, career, { upsert: true, new: true });
    }
    for (const college of COLLEGES_CATALOG) {
      await CollegeModel.findOneAndUpdate({ id: college.id }, college, { upsert: true, new: true });
    }
    for (const scholarship of SCHOLARSHIPS_CATALOG) {
      await ScholarshipModel.findOneAndUpdate({ id: scholarship.id }, scholarship, {
        upsert: true,
        new: true,
      });
    }
    for (const exam of EXAMS_CATALOG) {
      await ExamModel.findOneAndUpdate({ id: exam.id }, exam, { upsert: true, new: true });
    }
    const existingRequests = await CounsellorRequestModel.countDocuments();
    if (existingRequests === 0) {
      await CounsellorRequestModel.insertMany(createInitialStore().counsellorRequests);
    }
    console.log('MongoDB seed upsert completed successfully.');
    process.exit(0);
  } else {
    console.log('MONGODB_URI not set — seeded local JSON store cleanly.');
    process.exit(0);
  }
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
