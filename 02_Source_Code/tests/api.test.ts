import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import request from 'supertest';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pathfinder-api-test-'));
const tmpStorePath = path.join(tmpDir, 'store.json');
process.env.PATHFINDER_STORE_PATH = tmpStorePath;
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-supertest-suite-only';
process.env.COUNSELLOR_PASSCODE = 'test-counsellor-99';
process.env.ADMIN_PASSCODE = 'test-admin-99';

let app: import('express').Express;
let studentToken = '';
let secondStudentToken = '';
let counsellorToken = '';
let createdRoadmapId = '';
let createdRequestId = '';
let createdSlotId = '';
let createdActionItemId = '';

before(async () => {
  const mod = await import('../server');
  app = await mod.createApp({ disableStaticZipAndVite: true });
});

after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('GET /api/health returns 200 and auth modes', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.counsellorAuthMode, 'env');
  assert.equal(res.body.adminAuthMode, 'env');
});

test('Auth & DPDP under-18 consent validation, registration, login, and /api/auth/me restore', async () => {
  // Missing parent consent for minor -> 400
  const rejected = await request(app).post('/api/auth/student/register').send({
    name: 'Aarav Test',
    email: 'aarav.test@example.com',
    password: 'password123',
    consentAccepted: true,
    isUnder18: true,
    parentConsentAccepted: false,
  });
  assert.equal(rejected.status, 400);
  assert.match(rejected.body.error, /parent or guardian consent/i);

  // Missing parent email for minor -> 400
  const rejectedNoEmail = await request(app).post('/api/auth/student/register').send({
    name: 'Aarav Test',
    email: 'aarav.test@example.com',
    password: 'password123',
    consentAccepted: true,
    isUnder18: true,
    parentConsentAccepted: true,
  });
  assert.equal(rejectedNoEmail.status, 400);
  assert.match(rejectedNoEmail.body.error, /parent or guardian email/i);

  // Parent email same as student email -> 400
  const rejectedSameEmail = await request(app).post('/api/auth/student/register').send({
    name: 'Aarav Test',
    email: 'aarav.test@example.com',
    parentEmail: 'aarav.test@example.com',
    password: 'password123',
    consentAccepted: true,
    isUnder18: true,
    parentConsentAccepted: true,
  });
  assert.equal(rejectedSameEmail.status, 400);
  assert.match(rejectedSameEmail.body.error, /different from your student email/i);

  // Valid registration -> 201
  const reg = await request(app).post('/api/auth/student/register').send({
    name: 'Aarav Test',
    email: 'aarav.test@example.com',
    parentEmail: 'parent.aarav@example.com',
    password: 'password123',
    grade: 'Class 11',
    stream: 'Science (PCM)',
    state: 'Maharashtra',
    budgetTier: 'low',
    consentAccepted: true,
    isUnder18: true,
    parentConsentAccepted: true,
  });
  assert.equal(reg.status, 201);
  assert.ok(reg.body.token);
  assert.equal(reg.body.profile.name, 'Aarav Test');
  assert.equal(reg.body.profile.parentEmail, 'parent.aarav@example.com');
  assert.equal(reg.body.profile.parentConsentConfirmed, false);
  studentToken = reg.body.token;

  // Login -> 200
  const login = await request(app).post('/api/auth/student/login').send({
    email: 'aarav.test@example.com',
    password: 'password123',
  });
  assert.equal(login.status, 200);
  assert.ok(login.body.token);

  // Restore via /api/auth/me -> 200
  const me = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(me.status, 200);
  assert.equal(me.body.profile.email, 'aarav.test@example.com');

  // Register second student for cross-user isolation tests
  const reg2 = await request(app).post('/api/auth/student/register').send({
    name: 'Diya Test',
    email: 'diya.test@example.com',
    password: 'password123',
    consentAccepted: true,
    isUnder18: false,
  });
  assert.equal(reg2.status, 201);
  secondStudentToken = reg2.body.token;
});

test('RBAC rejects unauthenticated and unauthorized role requests', async () => {
  const noAuth = await request(app).get('/api/roadmaps');
  assert.equal(noAuth.status, 401);

  const badAuth = await request(app)
    .get('/api/auth/me')
    .set('Authorization', 'Bearer invalid.jwt.token');
  assert.equal(badAuth.status, 401);

  const studentToCounsellor = await request(app)
    .get('/api/counsellor/requests')
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(studentToCounsellor.status, 403);

  const studentToAdmin = await request(app)
    .get('/api/admin/overview')
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(studentToAdmin.status, 403);
});

test('Zod validation rejects malformed payloads with HTTP 400', async () => {
  // Invalid registration email/password
  const badReg = await request(app).post('/api/auth/student/register').send({
    name: 'Bad User',
    email: 'not-an-email',
    password: '123',
    consentAccepted: true,
    isUnder18: false,
  });
  assert.equal(badReg.status, 400);

  // Empty chat message
  const badChat = await request(app)
    .post('/api/chat')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ message: '   ' });
  assert.equal(badChat.status, 400);

  // Too-short counsellor support note
  const badReq = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ studentNote: 'help' });
  assert.equal(badReq.status, 400);

  // Invalid roadmap request
  const badRoadmap = await request(app)
    .post('/api/roadmaps')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ careerId: '' });
  assert.equal(badRoadmap.status, 400);

  // Admin career validation rejection
  const adminLogin = await request(app).post('/api/auth/admin/login').send({
    passcode: 'test-admin-99',
  });
  assert.equal(adminLogin.status, 200);
  const badCareer = await request(app)
    .post('/api/admin/careers')
    .set('Authorization', `Bearer ${adminLogin.body.token}`)
    .send({ title: 'A' });
  assert.equal(badCareer.status, 400);
});

test('POST /api/careers/:id/view checks catalog membership and increments count', async () => {
  const listRes = await request(app).get('/api/careers');
  assert.equal(listRes.status, 200);
  const validCareerId = listRes.body.careers[0].id as string;

  const missing = await request(app).post('/api/careers/non-existent-career-id/view');
  assert.equal(missing.status, 404);

  const valid = await request(app).post(`/api/careers/${validCareerId}/view`);
  assert.equal(valid.status, 200);
  assert.equal(valid.body.id, validCareerId);
  assert.ok(valid.body.views >= 1);
});

test('Roadmap CRUD and cross-student ownership isolation', async () => {
  const careersRes = await request(app).get('/api/careers');
  assert.equal(careersRes.status, 200);
  const validCareerId = careersRes.body.careers[0].id as string;

  const createRes = await request(app)
    .post('/api/roadmaps')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      careerId: validCareerId,
      includeAlternative: true,
      customNote: 'Check IITM BS dates',
    });
  assert.equal(createRes.status, 201);
  createdRoadmapId = createRes.body.roadmap.id;
  assert.equal(createRes.body.roadmap.careerId, validCareerId);

  const listRes = await request(app)
    .get('/api/roadmaps')
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(listRes.status, 200);
  assert.ok(listRes.body.roadmaps.some((r: { id: string }) => r.id === createdRoadmapId));

  // Owner updates progress -> 200
  const ownerPatch = await request(app)
    .patch(`/api/roadmaps/${createdRoadmapId}/progress`)
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ completedSteps: [0] });
  assert.equal(ownerPatch.status, 200);
  assert.deepEqual(ownerPatch.body.roadmap.completedSteps, [0]);

  // Different student updates same roadmap -> 403
  const intruderPatch = await request(app)
    .patch(`/api/roadmaps/${createdRoadmapId}/progress`)
    .set('Authorization', `Bearer ${secondStudentToken}`)
    .send({ completedSteps: [0, 1] });
  assert.equal(intruderPatch.status, 403);
});

test('Chat safeguarding helplines, persistence, and clear history', async () => {
  const chatRes = await request(app)
    .post('/api/chat')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      message: 'I failed my mock test and feel hopeless like I want to end my life.',
      language: 'en',
      offlineFallback: true,
    });
  assert.equal(chatRes.status, 200);
  assert.equal(chatRes.body.priority, 'URGENT');
  assert.equal(chatRes.body.flaggedForHuman, true);
  assert.match(chatRes.body.reply, /14416/);
  assert.match(chatRes.body.reply, /1098/);

  const historyRes = await request(app)
    .get('/api/chat/history')
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(historyRes.status, 200);
  assert.equal(historyRes.body.messages.length, 2);

  const clearRes = await request(app)
    .delete('/api/chat/history')
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(clearRes.status, 200);
  assert.equal(clearRes.body.cleared, true);

  const afterClear = await request(app)
    .get('/api/chat/history')
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(afterClear.status, 200);
  assert.equal(afterClear.body.messages.length, 0);

  // Follow-up turn carrying a long (>1500 char) structured Markdown assistant reply in history succeeds
  const longAssistantReply = '## Roadmap Overview\n\n' + '- **Step:** Explore options\n'.repeat(80);
  assert.ok(longAssistantReply.length > 1500);
  const followUpRes = await request(app)
    .post('/api/chat')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      message: 'give me a roadmap for what should i do after completing my 12',
      language: 'en',
      offlineFallback: true,
      history: [
        { sender: 'student', text: 'Compare AI vs Software Engineering' },
        { sender: 'assistant', text: longAssistantReply },
      ],
    });
  assert.equal(followUpRes.status, 200);
  assert.ok(followUpRes.body.reply.length > 0);
});

test('POST /api/chat/stream returns SSE done payload, handles URGENT safeguarding, and persists turns', async () => {
  await request(app)
    .delete('/api/chat/history')
    .set('Authorization', `Bearer ${studentToken}`);

  const parseSseEvents = (raw: string) =>
    raw
      .split(/\r?\n\r?\n/)
      .filter(Boolean)
      .flatMap((block) =>
        block
          .split(/\r?\n/)
          .filter((line) => line.startsWith('data:'))
          .map((line) => JSON.parse(line.slice(5).trim()))
      );

  const urgentStream = await request(app)
    .post('/api/chat/stream')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      message: 'I feel hopeless and want to hurt myself',
      language: 'en',
      offlineFallback: false,
    });
  assert.equal(urgentStream.status, 200);
  assert.match(String(urgentStream.headers['content-type'] || ''), /text\/event-stream/i);
  const urgentEvents = parseSseEvents(urgentStream.text);
  const urgentDone = urgentEvents.find((e) => e.type === 'done');
  assert.ok(urgentDone);
  assert.equal(urgentDone.priority, 'URGENT');
  assert.equal(urgentDone.flaggedForHuman, true);
  assert.match(urgentDone.reply, /14416/);

  const offlineStream = await request(app)
    .post('/api/chat/stream')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      message: 'What careers fit math and computers?',
      language: 'en',
      offlineFallback: true,
    });
  assert.equal(offlineStream.status, 200);
  const offlineEvents = parseSseEvents(offlineStream.text);
  const offlineDone = offlineEvents.find((e) => e.type === 'done');
  assert.ok(offlineDone);
  assert.equal(offlineDone.fallbackUsed, true);
  assert.ok(offlineDone.reply.length > 20);

  const historyRes = await request(app)
    .get('/api/chat/history')
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(historyRes.status, 200);
  assert.equal(historyRes.body.messages.length, 4);
});

test('Under-18 parent consent emails confirmation link, blocks requests and bookings with helplines until confirmed', async () => {
  const { resetMailTransportCache, setMailTransportOverrideForTests } = await import('../server/mail');
  const { hashOneTimeToken } = await import('../server/security');

  const prevHost = process.env.SMTP_HOST;
  process.env.SMTP_HOST = 'smtp.test.local';
  const sentEmails: Array<{ to: string; subject: string; text: string }> = [];
  setMailTransportOverrideForTests({
    async sendMail(opts: any) {
      sentEmails.push({ to: String(opts.to), subject: String(opts.subject), text: String(opts.text) });
      return { messageId: `consent-test-${sentEmails.length}` } as never;
    },
  });

  try {
    // Log in as counsellor to publish an appointment slot for booking guard check
    const cLogin = await request(app).post('/api/auth/counsellor/login').send({
      passcode: 'test-counsellor-99',
    });
    assert.equal(cLogin.status, 200);
    counsellorToken = cLogin.body.token;

    const guardSlotRes = await request(app)
      .post('/api/counsellor/appointments')
      .set('Authorization', `Bearer ${counsellorToken}`)
      .send({
        counsellorName: 'Safety Check Counsellor',
        dateLabel: 'Next Friday',
        timeLabel: '2:00 PM IST',
        mode: 'Audio / Video Call',
      });
    assert.equal(guardSlotRes.status, 201);
    const guardSlotId = guardSlotRes.body.slot.id as string;

    // 1. Unconfirmed under-18 student is blocked from counsellor requests & bookings, with helplines in response
    const blockedReq = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        selectedCareerTitle: 'Applied AI & Data Science',
        studentNote: 'Need help deciding between PCM and Commerce.',
        isAnonymous: true,
      });
    assert.equal(blockedReq.status, 403);
    assert.equal(blockedReq.body.code, 'PARENT_CONSENT_REQUIRED');
    assert.match(String(blockedReq.body.helplines?.teleManas || ''), /14416/);
    assert.equal(blockedReq.body.helplines?.childline, '1098');

    const blockedBook = await request(app)
      .post(`/api/appointments/${guardSlotId}/book`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ studentNote: 'Need career counselling', isAnonymous: true });
    assert.equal(blockedBook.status, 403);
    assert.equal(blockedBook.body.code, 'PARENT_CONSENT_REQUIRED');
    assert.match(String(blockedBook.body.helplines?.teleManas || ''), /14416/);
    assert.equal(blockedBook.body.helplines?.childline, '1098');

    // 2. Resend parent consent confirmation link -> hashes token in store and emails parent
    const resendRes = await request(app)
      .post('/api/auth/student/resend-parent-consent')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({});
    assert.equal(resendRes.status, 200);
    assert.equal(resendRes.body.parentEmail, 'parent.aarav@example.com');

    const parentMail = sentEmails.find((m) => m.to === 'parent.aarav@example.com');
    assert.ok(parentMail);
    assert.match(parentMail.text, /14416/);
    assert.match(parentMail.text, /1098/);
    const match = parentMail.text.match(/parent-consent\?token=([a-f0-9]+)/i);
    assert.ok(match?.[1]);
    const rawConsentToken = match[1];

    const rawStoreJson = fs.readFileSync(tmpStorePath, 'utf8');
    assert.equal(rawStoreJson.includes(rawConsentToken), false);
    assert.equal(rawStoreJson.includes(hashOneTimeToken(rawConsentToken)), true);

    // 3. Confirm parent consent once -> updates profile, rejects token replay
    const confirmRes = await request(app)
      .post('/api/auth/student/confirm-parent-consent')
      .send({ token: rawConsentToken });
    assert.equal(confirmRes.status, 200);
    assert.equal(confirmRes.body.confirmed, true);

    const meAfterConfirm = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(meAfterConfirm.status, 200);
    assert.equal(meAfterConfirm.body.profile.parentConsentConfirmed, true);

    const replayRes = await request(app)
      .post('/api/auth/student/confirm-parent-consent')
      .send({ token: rawConsentToken });
    assert.equal(replayRes.status, 400);
  } finally {
    setMailTransportOverrideForTests(null);
    resetMailTransportCache();
    if (prevHost === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = prevHost;
  }
});

test('Counsellor case workflow, appointments, and action items CRUD', async () => {
  const loginRes = await request(app).post('/api/auth/counsellor/login').send({
    passcode: 'test-counsellor-99',
  });
  assert.equal(loginRes.status, 200);
  counsellorToken = loginRes.body.token;

  // Student submits request
  const reqRes = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      selectedCareerTitle: 'Applied AI & Data Science',
      studentNote: 'Need advice on choosing PCM vs Commerce with Maths after Class 10.',
      isAnonymous: true,
    });
  assert.equal(reqRes.status, 201);
  createdRequestId = reqRes.body.request.id;

  // Counsellor lists requests and updates status
  const listRes = await request(app)
    .get('/api/counsellor/requests')
    .set('Authorization', `Bearer ${counsellorToken}`);
  assert.equal(listRes.status, 200);
  assert.ok(listRes.body.requests.some((r: { id: string }) => r.id === createdRequestId));

  const patchStatus = await request(app)
    .patch(`/api/counsellor/requests/${createdRequestId}`)
    .set('Authorization', `Bearer ${counsellorToken}`)
    .send({ status: 'Follow-up Scheduled' });
  assert.equal(patchStatus.status, 200);
  assert.equal(patchStatus.body.request.status, 'Follow-up Scheduled');

  // Counsellor assigns action item
  const addAction = await request(app)
    .post(`/api/counsellor/requests/${createdRequestId}/action-items`)
    .set('Authorization', `Bearer ${counsellorToken}`)
    .send({ text: 'Complete Class 11 Math eligibility check and shortlist 2 degrees' });
  assert.equal(addAction.status, 201);
  createdActionItemId = addAction.body.request.actionItems[0].id;

  // Owner student toggles action item -> 200; other student -> 403
  const ownerToggle = await request(app)
    .patch(`/api/requests/${createdRequestId}/action-items/${createdActionItemId}`)
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ completed: true });
  assert.equal(ownerToggle.status, 200);
  assert.equal(ownerToggle.body.request.actionItems[0].completed, true);

  const intruderToggle = await request(app)
    .patch(`/api/requests/${createdRequestId}/action-items/${createdActionItemId}`)
    .set('Authorization', `Bearer ${secondStudentToken}`)
    .send({ completed: false });
  assert.equal(intruderToggle.status, 403);

  // Counsellor publishes slot -> student books slot
  const slotRes = await request(app)
    .post('/api/counsellor/appointments')
    .set('Authorization', `Bearer ${counsellorToken}`)
    .send({
      counsellorName: 'Ms. Rao',
      dateLabel: 'Next Monday',
      timeLabel: '4:00 PM IST',
      mode: 'Audio / Video Call',
    });
  assert.equal(slotRes.status, 201);
  createdSlotId = slotRes.body.slot.id;

  const bookRes = await request(app)
    .post(`/api/appointments/${createdSlotId}/book`)
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ studentNote: 'Want to review stream options', isAnonymous: true });
  assert.equal(bookRes.status, 200);
  assert.equal(bookRes.body.slot.status, 'Booked');
});

test('Course & College Comparison Engine, saved history, anonymized share links, and course reviews', async () => {
  // List courses & categorized recommendations
  const listCourses = await request(app).get('/api/courses?categoryTag=affordable');
  assert.equal(listCourses.status, 200);
  assert.ok(listCourses.body.courses.length >= 2);

  const recsRes = await request(app)
    .get('/api/courses/recommendations')
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(recsRes.status, 200);
  assert.ok(recsRes.body.recommendations.topMatches.length >= 3);
  assert.ok(recsRes.body.recommendations.categories.affordable.length >= 1);

  // Reject comparing the same course with itself
  const sameCourse = await request(app)
    .post('/api/courses/compare')
    .send({ courseAId: 'bca', courseBId: 'bca' });
  assert.equal(sameCourse.status, 400);

  // Personalized Course Comparison (14 parameters + 5-point summary)
  const cmpCourse = await request(app)
    .post('/api/courses/compare')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ courseAId: 'bca', courseBId: 'bsc-cs' });
  assert.equal(cmpCourse.status, 200);
  assert.equal(cmpCourse.body.comparison.dimensions.length, 14);
  assert.ok(cmpCourse.body.comparison.summary.moreAffordable.length > 10);
  assert.ok(cmpCourse.body.comparison.personalizedRecommendation.balancedGuidance.length > 20);

  // Course Recommendation Assistant (offline fallback mode)
  const assistRes = await request(app)
    .post('/api/courses/assistant')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      question: 'Should I choose BCA or B.Sc Computer Science if I want coding?',
      courseAId: 'bca',
      courseBId: 'bsc-cs',
      offlineFallback: true,
    });
  assert.equal(assistRes.status, 200);
  assert.ok(assistRes.body.answer.length > 20);

  // Course Reviews: read initial + post verified peer opinion
  const revGet = await request(app).get('/api/courses/bca/reviews');
  assert.equal(revGet.status, 200);
  assert.ok(revGet.body.reviews.length >= 1);

  const revPost = await request(app)
    .post('/api/courses/bca/reviews')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      reviewerType: 'Student',
      rating: 5,
      pros: 'Hands-on coding labs',
      cons: 'Needs self-practice on DSA',
      comment: 'Great beginner-friendly entry into software development.',
    });
  assert.equal(revPost.status, 201);
  assert.match(revPost.body.review.sourceLabel, /Unverified Peer Opinion/i);

  // Personalized College Comparison
  const collegesRes = await request(app).get('/api/colleges');
  assert.equal(collegesRes.status, 200);
  const colA = collegesRes.body.colleges[0].id as string;
  const colB = collegesRes.body.colleges[1].id as string;
  const cmpCollege = await request(app)
    .post('/api/colleges/compare')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ collegeAId: colA, collegeBId: colB });
  assert.equal(cmpCollege.status, 200);
  assert.ok(cmpCollege.body.comparison.dimensions.length >= 8);

  // Save comparisons, verify anonymized share link, and enforce cross-student ownership on delete
  const saveCourseCmp = await request(app)
    .post('/api/comparisons')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ type: 'course', itemAId: 'bca', itemBId: 'bsc-cs', notes: 'Shortlisted for Class 12' });
  assert.equal(saveCourseCmp.status, 201);
  const cmpId = saveCourseCmp.body.comparison.id as string;
  const shareId = saveCourseCmp.body.comparison.shareId as string;

  const saveCollegeCmp = await request(app)
    .post('/api/comparisons')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ type: 'college', itemAId: colA, itemBId: colB });
  assert.equal(saveCollegeCmp.status, 201);

  const sharedRes = await request(app).get(`/api/comparisons/shared/${shareId}`);
  assert.equal(sharedRes.status, 200);
  assert.equal(sharedRes.body.comparison.shareId, shareId);
  assert.equal('studentId' in sharedRes.body.comparison, false);

  const intruderDelete = await request(app)
    .delete(`/api/comparisons/${cmpId}`)
    .set('Authorization', `Bearer ${secondStudentToken}`);
  assert.equal(intruderDelete.status, 403);

  const listCmp = await request(app)
    .get('/api/comparisons')
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(listCmp.status, 200);
  assert.equal(listCmp.body.comparisons.length, 2);

  // Wishlist saves, recent view tracking, skill progress, and dashboard aggregation
  const saveCourseWish = await request(app)
    .patch('/api/profile/saved-courses')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ courseId: 'bca' });
  assert.equal(saveCourseWish.status, 200);
  assert.ok(saveCourseWish.body.profile.savedCourseIds.includes('bca'));

  const saveCollegeWish = await request(app)
    .patch('/api/profile/saved-colleges')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ collegeId: colA });
  assert.equal(saveCollegeWish.status, 200);
  assert.ok(saveCollegeWish.body.profile.savedCollegeIds.includes(colA));

  const careersList = await request(app).get('/api/careers');
  const firstCareer = careersList.body.careers[0];
  const recentRes = await request(app)
    .post('/api/profile/recent-view')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ kind: 'career', itemId: firstCareer.id });
  assert.equal(recentRes.status, 200);
  assert.ok(recentRes.body.profile.recentlyViewedCareers.includes(firstCareer.id));

  const recentCourseRes = await request(app)
    .post('/api/profile/recent-view')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ kind: 'course', itemId: 'bca' });
  assert.equal(recentCourseRes.status, 200);
  assert.ok(recentCourseRes.body.profile.recentlyViewedCourses.includes('bca'));

  const prefRes = await request(app)
    .patch('/api/profile/preferences')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      name: 'Aarav Updated',
      themeMode: 'dark',
      notificationPreferences: {
        examDeadlines: true,
        roadmapReminders: false,
        counsellorUpdates: true,
      },
      customSkills: ['Python', 'Public Speaking'],
    });
  assert.equal(prefRes.status, 200);
  assert.equal(prefRes.body.profile.name, 'Aarav Updated');
  assert.equal(prefRes.body.profile.themeMode, 'dark');
  assert.equal(prefRes.body.profile.notificationPreferences.roadmapReminders, false);
  assert.deepEqual(prefRes.body.profile.customSkills, ['Python', 'Public Speaking']);

  const skillRes = await request(app)
    .patch('/api/profile/skill-progress')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ careerId: firstCareer.id, completedSkills: firstCareer.coreSkills.slice(0, 2) });
  assert.equal(skillRes.status, 200);
  assert.equal(skillRes.body.profile.skillProgress[firstCareer.id].length, 2);

  const dashRes = await request(app)
    .get('/api/dashboard')
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(dashRes.status, 200);
  assert.ok(dashRes.body.dashboard.savedCourses.some((c: { id: string }) => c.id === 'bca'));
  assert.ok(dashRes.body.dashboard.savedColleges.some((c: { id: string }) => c.id === colA));
  assert.ok(dashRes.body.dashboard.recentlyExploredCareers.some((c: { id: string }) => c.id === firstCareer.id));
  assert.ok(dashRes.body.dashboard.recentlyViewedCourses.some((c: { id: string }) => c.id === 'bca'));
  assert.equal(typeof dashRes.body.dashboard.profileCompletionPercent, 'number');
  assert.ok(dashRes.body.dashboard.profileCompletionPercent > 0);
  assert.ok(Array.isArray(dashRes.body.dashboard.recommendedCareers));
  assert.ok(dashRes.body.dashboard.recommendedCareers.length >= 1);
  assert.equal(dashRes.body.dashboard.courseComparisons.length, 1);
  assert.equal(dashRes.body.dashboard.collegeComparisons.length, 1);
  assert.ok(dashRes.body.dashboard.overallSkillReadiness.averagePercent > 0);
  assert.ok(dashRes.body.dashboard.upcomingExams.length >= 1);

  const ownerDelete = await request(app)
    .delete(`/api/comparisons/${cmpId}`)
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(ownerDelete.status, 200);
});

test('POST /api/auth/student/change-password validates current password, rejects guests, and updates password securely', async () => {
  const guestRes = await request(app).post('/api/auth/guest').send({
    consentAccepted: true,
    isUnder18: false,
    name: 'Guest Explorer',
  });
  assert.equal(guestRes.status, 200);
  const guestToken = guestRes.body.token as string;

  const guestChange = await request(app)
    .post('/api/auth/student/change-password')
    .set('Authorization', `Bearer ${guestToken}`)
    .send({ currentPassword: 'password123', newPassword: 'newpassword123' });
  assert.equal(guestChange.status, 400);

  const wrongCurrent = await request(app)
    .post('/api/auth/student/change-password')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ currentPassword: 'wrong-password', newPassword: 'newpassword123' });
  assert.equal(wrongCurrent.status, 401);

  const validChange = await request(app)
    .post('/api/auth/student/change-password')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ currentPassword: 'password123', newPassword: 'newpassword123' });
  assert.equal(validChange.status, 200);
  assert.equal(validChange.body.updated, true);

  const oldLogin = await request(app).post('/api/auth/student/login').send({
    email: 'aarav.test@example.com',
    password: 'password123',
  });
  assert.equal(oldLogin.status, 401);

  const newLogin = await request(app).post('/api/auth/student/login').send({
    email: 'aarav.test@example.com',
    password: 'newpassword123',
  });
  assert.equal(newLogin.status, 200);
  assert.ok(newLogin.body.token);
  assert.equal('passwordHash' in newLogin.body.profile, false);
});

test('Email verification & forgot/reset password use hashed, single-use, expiring tokens without email enumeration', async () => {
  const { resetMailTransportCache, setMailTransportOverrideForTests } = await import('../server/mail');
  const { hashOneTimeToken } = await import('../server/security');
  const { mutateStore, readStore } = await import('../server/store');

  const prevHost = process.env.SMTP_HOST;
  process.env.SMTP_HOST = 'smtp.test.local';
  const sentEmails: Array<{ to: string; subject: string; text: string }> = [];
  setMailTransportOverrideForTests({
    async sendMail(opts: any) {
      sentEmails.push({ to: String(opts.to), subject: String(opts.subject), text: String(opts.text) });
      return { messageId: `test-${sentEmails.length}` } as never;
    },
  });

  try {
    // 1. Register new account -> emailVerified: false and verification email sent
    const reg = await request(app).post('/api/auth/student/register').send({
      name: 'Meera Recovery',
      email: 'meera.recovery@example.com',
      password: 'initialPassword1',
      consentAccepted: true,
      isUnder18: false,
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.profile.emailVerified, false);
    const meeraToken = reg.body.token as string;
    const meeraId = reg.body.profile.id as string;

    const verifyMail = sentEmails.find((m) => m.to === 'meera.recovery@example.com' && /verify/i.test(m.subject));
    assert.ok(verifyMail);
    const verifyMatch = verifyMail.text.match(/verify-email\?token=([a-f0-9]+)/i);
    assert.ok(verifyMatch?.[1]);
    const rawVerifyToken = verifyMatch[1];

    // Confirm raw token is NOT stored in plain text in store.json (only SHA-256 hash is stored)
    const rawStoreJson = fs.readFileSync(tmpStorePath, 'utf8');
    assert.equal(rawStoreJson.includes(rawVerifyToken), false);
    assert.equal(rawStoreJson.includes(hashOneTimeToken(rawVerifyToken)), true);

    // 2. Verify email succeeds once and rejects replay (single-use)
    const verifyRes = await request(app)
      .post('/api/auth/student/verify-email')
      .send({ token: rawVerifyToken });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.verified, true);

    const meAfterVerify = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${meeraToken}`);
    assert.equal(meAfterVerify.status, 200);
    assert.equal(meAfterVerify.body.profile.emailVerified, true);

    const verifyReplay = await request(app)
      .post('/api/auth/student/verify-email')
      .send({ token: rawVerifyToken });
    assert.equal(verifyReplay.status, 400);

    // 3. Forgot password never reveals whether an email is registered
    const unknownForgot = await request(app)
      .post('/api/auth/student/forgot-password')
      .send({ email: 'nobody.unknown@example.com' });
    const knownForgot = await request(app)
      .post('/api/auth/student/forgot-password')
      .send({ email: 'meera.recovery@example.com' });
    assert.equal(unknownForgot.status, 200);
    assert.equal(knownForgot.status, 200);
    assert.deepEqual(unknownForgot.body, knownForgot.body);

    const resetMail = sentEmails.find((m) => m.to === 'meera.recovery@example.com' && /reset/i.test(m.subject));
    assert.ok(resetMail);
    const resetMatch = resetMail.text.match(/reset-password\?token=([a-f0-9]+)/i);
    assert.ok(resetMatch?.[1]);
    const rawResetToken = resetMatch[1];
    assert.equal(fs.readFileSync(tmpStorePath, 'utf8').includes(rawResetToken), false);

    // 4. Reset password succeeds once, rejects replay, and updates login credentials
    const resetRes = await request(app)
      .post('/api/auth/student/reset-password')
      .send({ token: rawResetToken, newPassword: 'resetPassword99' });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.body.updated, true);

    const resetReplay = await request(app)
      .post('/api/auth/student/reset-password')
      .send({ token: rawResetToken, newPassword: 'anotherPassword' });
    assert.equal(resetReplay.status, 400);

    const oldPwLogin = await request(app).post('/api/auth/student/login').send({
      email: 'meera.recovery@example.com',
      password: 'initialPassword1',
    });
    assert.equal(oldPwLogin.status, 401);

    const newPwLogin = await request(app).post('/api/auth/student/login').send({
      email: 'meera.recovery@example.com',
      password: 'resetPassword99',
    });
    assert.equal(newPwLogin.status, 200);
    assert.ok(newPwLogin.body.token);

    // 5. Expired reset token is rejected
    await request(app)
      .post('/api/auth/student/forgot-password')
      .send({ email: 'meera.recovery@example.com' });
    const secondResetMail = sentEmails
      .filter((m) => m.to === 'meera.recovery@example.com' && /reset/i.test(m.subject))
      .pop();
    const expiredRawToken = secondResetMail?.text.match(/reset-password\?token=([a-f0-9]+)/i)?.[1] || '';
    assert.ok(expiredRawToken);
    await mutateStore((store) => {
      const targetHash = hashOneTimeToken(expiredRawToken);
      const tok = store.authTokens.find((t) => t.tokenHash === targetHash);
      if (tok) tok.expiresAtMs = Date.now() - 60_000;
    });
    const expiredRes = await request(app)
      .post('/api/auth/student/reset-password')
      .send({ token: expiredRawToken, newPassword: 'shouldNotWork1' });
    assert.equal(expiredRes.status, 400);

    // 6. Existing legacy accounts (even without emailVerified set) can still log in
    await mutateStore((store) => {
      const u = store.users.find((usr) => usr.id === meeraId);
      if (u) delete u.emailVerified;
    });
    assert.equal(readStore().users.find((u) => u.id === meeraId)?.emailVerified, undefined);
    const legacyLogin = await request(app).post('/api/auth/student/login').send({
      email: 'meera.recovery@example.com',
      password: 'resetPassword99',
    });
    assert.equal(legacyLogin.status, 200);
    assert.ok(legacyLogin.body.token);

    // 7. Recovery endpoint rate-limiting rejects excessive requests with HTTP 429
    const { createApp } = await import('../server');
    const limitedApp = await createApp({ disableStaticZipAndVite: true });
    let sawRateLimit = false;
    for (let i = 0; i < 15; i += 1) {
      const r = await request(limitedApp)
        .post('/api/auth/student/forgot-password')
        .send({ email: 'nobody@example.com' });
      if (r.status === 429) {
        sawRateLimit = true;
        break;
      }
      assert.equal(r.status, 200);
    }
    assert.equal(sawRateLimit, true);
  } finally {
    setMailTransportOverrideForTests(null);
    resetMailTransportCache();
    if (prevHost === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = prevHost;
  }
});

test('Opt-in email reminders for saved exams and appointments respect preferences, prevent duplicates, and omit private chat content', async () => {
  const { resetMailTransportCache, setMailTransportOverrideForTests } = await import('../server/mail');
  const prevHost = process.env.SMTP_HOST;
  process.env.SMTP_HOST = 'smtp.test.local';

  const sentEmails: Array<{ to: string; subject: string; text: string; html?: string }> = [];
  setMailTransportOverrideForTests({
    async sendMail(opts: any) {
      sentEmails.push({
        to: String(opts.to),
        subject: String(opts.subject),
        text: String(opts.text),
        html: opts.html ? String(opts.html) : undefined,
      });
      return { messageId: `rem-test-${sentEmails.length}` } as never;
    },
  });

  try {
    // 1. Register adult student for reminder testing (defaults to emailRemindersOptIn: false)
    const reg = await request(app).post('/api/auth/student/register').send({
      name: 'Kabir Reminder',
      email: 'kabir.reminder@example.com',
      password: 'password123',
      consentAccepted: true,
      isUnder18: false,
    });
    assert.equal(reg.status, 201);
    const kabirToken = reg.body.token as string;
    assert.equal(reg.body.profile.notificationPreferences?.emailRemindersOptIn, false);

    // Record private AI chat content & book an appointment with a private note
    await request(app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${kabirToken}`)
      .send({
        message: 'PRIVATE_CHAT_SECRET_XYZ I am worried about my exam preparation.',
        offlineFallback: true,
      });

    const examsRes = await request(app).get('/api/exams');
    assert.equal(examsRes.status, 200);
    const firstExam = examsRes.body.exams[0];

    const cLogin = await request(app).post('/api/auth/counsellor/login').send({
      passcode: 'test-counsellor-99',
    });
    assert.equal(cLogin.status, 200);
    const slotRes = await request(app)
      .post('/api/counsellor/appointments')
      .set('Authorization', `Bearer ${cLogin.body.token}`)
      .send({
        counsellorName: 'Dr. Nair',
        dateLabel: 'Next Wednesday',
        timeLabel: '11:00 AM IST',
        mode: 'In-Person (School)',
      });
    assert.equal(slotRes.status, 201);
    const slotId = slotRes.body.slot.id as string;

    const bookRes = await request(app)
      .post(`/api/appointments/${slotId}/book`)
      .set('Authorization', `Bearer ${kabirToken}`)
      .send({ studentNote: 'PRIVATE_APPT_NOTE_ABC confidential topic', isAnonymous: false });
    assert.equal(bookRes.status, 200);

    // Save exam BEFORE opting in -> no reminder email sent
    const beforeOptInCount = sentEmails.filter((e) => e.to === 'kabir.reminder@example.com').length;
    const saveExamRes = await request(app)
      .patch('/api/profile/saved-exams')
      .set('Authorization', `Bearer ${kabirToken}`)
      .send({ examId: firstExam.id });
    assert.equal(saveExamRes.status, 200);
    assert.equal(
      sentEmails.filter((e) => e.to === 'kabir.reminder@example.com').length,
      beforeOptInCount
    );

    const blockedDispatch = await request(app)
      .post('/api/reminders/send')
      .set('Authorization', `Bearer ${kabirToken}`)
      .send({});
    assert.equal(blockedDispatch.status, 400);

    // 2. Opt in to email reminders with examDeadlines = false -> sends appointment email ONLY, skips exam email
    const optInNoExams = await request(app)
      .patch('/api/profile/preferences')
      .set('Authorization', `Bearer ${kabirToken}`)
      .send({
        notificationPreferences: {
          examDeadlines: false,
          roadmapReminders: true,
          counsellorUpdates: true,
          emailRemindersOptIn: true,
        },
      });
    assert.equal(optInNoExams.status, 200);

    const afterApptOnly = sentEmails.filter((e) => e.to === 'kabir.reminder@example.com' && /Appointment/i.test(e.subject));
    const examMailsBeforeEnable = sentEmails.filter((e) => e.to === 'kabir.reminder@example.com' && /Exam/i.test(e.subject));
    assert.equal(afterApptOnly.length, 1);
    assert.equal(examMailsBeforeEnable.length, 0);
    assert.match(afterApptOnly[0].text, /Dr\. Nair/);
    assert.match(afterApptOnly[0].text, /Next Wednesday/);
    // Ensure private chat and private appointment notes NEVER appear in email
    assert.equal(afterApptOnly[0].text.includes('PRIVATE_CHAT_SECRET_XYZ'), false);
    assert.equal(afterApptOnly[0].text.includes('PRIVATE_APPT_NOTE_ABC'), false);
    assert.equal((afterApptOnly[0].html || '').includes('PRIVATE_APPT_NOTE_ABC'), false);

    // 3. Re-enable examDeadlines -> sends saved exam reminder once, appointment is NOT duplicated
    await request(app)
      .patch('/api/profile/preferences')
      .set('Authorization', `Bearer ${kabirToken}`)
      .send({
        notificationPreferences: {
          examDeadlines: true,
          roadmapReminders: true,
          counsellorUpdates: true,
          emailRemindersOptIn: true,
        },
      });

    const examMailsAfterEnable = sentEmails.filter((e) => e.to === 'kabir.reminder@example.com' && /Exam/i.test(e.subject));
    const apptMailsAfterSecondPref = sentEmails.filter((e) => e.to === 'kabir.reminder@example.com' && /Appointment/i.test(e.subject));
    assert.equal(examMailsAfterEnable.length, 1);
    assert.equal(apptMailsAfterSecondPref.length, 1);
    assert.ok(examMailsAfterEnable[0].text.includes(firstExam.name));
    assert.equal(examMailsAfterEnable[0].text.includes('PRIVATE_CHAT_SECRET_XYZ'), false);

    // 4. Explicit /api/reminders/send retry sends 0 duplicates
    const retrySend = await request(app)
      .post('/api/reminders/send')
      .set('Authorization', `Bearer ${kabirToken}`)
      .send({ scope: 'all' });
    assert.equal(retrySend.status, 200);
    assert.equal(retrySend.body.examsSent, 0);
    assert.equal(retrySend.body.appointmentsSent, 0);
    assert.ok(retrySend.body.skippedAlreadySent >= 2);

    const statusRes = await request(app)
      .get('/api/reminders/status')
      .set('Authorization', `Bearer ${kabirToken}`);
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.optedIn, true);
    assert.equal(statusRes.body.deliveriesCount, 2);
  } finally {
    setMailTransportOverrideForTests(null);
    resetMailTransportCache();
    if (prevHost === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = prevHost;
  }
});

test('Admin-managed individual counsellor accounts replace shared passcode with a safe transition', async () => {
  // 1. Non-admin (student) cannot manage counsellor accounts
  const studentBlocked = await request(app)
    .get('/api/admin/counsellors')
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(studentBlocked.status, 403);

  // 2. Before individual accounts exist, legacy transition is active
  const preStatus = await request(app).get('/api/auth/counsellor/status');
  assert.equal(preStatus.status, 200);
  assert.equal(preStatus.body.accountsCount, 0);
  assert.equal(preStatus.body.legacyTransitionActive, true);

  // Admin signs in
  const adminLogin = await request(app).post('/api/auth/admin/login').send({
    passcode: 'test-admin-99',
  });
  assert.equal(adminLogin.status, 200);
  const adminTok = adminLogin.body.token as string;

  // 3. Reject weak password and create two individual counsellor accounts
  const weakPw = await request(app)
    .post('/api/admin/counsellors')
    .set('Authorization', `Bearer ${adminTok}`)
    .send({
      name: 'Short Pass',
      email: 'short@school.edu',
      password: '123',
    });
  assert.equal(weakPw.status, 400);

  const c1Create = await request(app)
    .post('/api/admin/counsellors')
    .set('Authorization', `Bearer ${adminTok}`)
    .send({
      name: 'Ms. Ananya Iyer',
      email: 'ananya.iyer@school.edu',
      password: 'CounsellorPass1!',
      sendWelcomeEmail: false,
    });
  assert.equal(c1Create.status, 201);
  assert.equal(c1Create.body.counsellor.email, 'ananya.iyer@school.edu');
  assert.equal('passwordHash' in c1Create.body.counsellor, false);
  assert.equal(c1Create.body.transition.mode, 'accounts');
  assert.equal(c1Create.body.transition.legacyTransitionActive, false);

  const dupCreate = await request(app)
    .post('/api/admin/counsellors')
    .set('Authorization', `Bearer ${adminTok}`)
    .send({
      name: 'Duplicate Email',
      email: 'ANANYA.IYER@school.edu',
      password: 'CounsellorPass2!',
    });
  assert.equal(dupCreate.status, 409);

  const c2Create = await request(app)
    .post('/api/admin/counsellors')
    .set('Authorization', `Bearer ${adminTok}`)
    .send({
      name: 'Mr. Vikram Mehta',
      email: 'vikram.mehta@school.edu',
      password: 'CounsellorPass2!',
      sendWelcomeEmail: false,
    });
  assert.equal(c2Create.status, 201);
  const c2Id = c2Create.body.counsellor.id as string;

  const listRes = await request(app)
    .get('/api/admin/counsellors')
    .set('Authorization', `Bearer ${adminTok}`);
  assert.equal(listRes.status, 200);
  assert.equal(listRes.body.counsellors.length, 2);
  for (const acc of listRes.body.counsellors) {
    assert.equal('passwordHash' in acc, false);
  }

  // 4. Shared passcode login, setup, and old shared-passcode session are now retired
  const legacyLoginBlocked = await request(app).post('/api/auth/counsellor/login').send({
    passcode: 'test-counsellor-99',
  });
  assert.equal(legacyLoginBlocked.status, 403);

  const legacySetupBlocked = await request(app).post('/api/auth/counsellor/setup').send({
    passcode: 'another-passcode',
  });
  assert.equal(legacySetupBlocked.status, 403);

  const oldSharedSessionBlocked = await request(app)
    .get('/api/counsellor/requests')
    .set('Authorization', `Bearer ${counsellorToken}`);
  assert.equal(oldSharedSessionBlocked.status, 401);

  // 5. Individual counsellor logs in, reads queue, and rotates own password
  const c1Login = await request(app).post('/api/auth/counsellor/login').send({
    email: 'ananya.iyer@school.edu',
    password: 'CounsellorPass1!',
  });
  assert.equal(c1Login.status, 200);
  assert.equal(c1Login.body.counsellor.name, 'Ms. Ananya Iyer');
  const c1Token = c1Login.body.token as string;

  const c1Me = await request(app)
    .get('/api/auth/counsellor/me')
    .set('Authorization', `Bearer ${c1Token}`);
  assert.equal(c1Me.status, 200);
  assert.equal(c1Me.body.email, 'ananya.iyer@school.edu');
  assert.equal(c1Me.body.isLegacySession, false);

  const c1Queue = await request(app)
    .get('/api/counsellor/requests')
    .set('Authorization', `Bearer ${c1Token}`);
  assert.equal(c1Queue.status, 200);

  const pwUpdate = await request(app)
    .post('/api/auth/counsellor/change-password')
    .set('Authorization', `Bearer ${c1Token}`)
    .send({
      currentPassword: 'CounsellorPass1!',
      newPassword: 'RotatedPass123!',
    });
  assert.equal(pwUpdate.status, 200);

  const c1OldPwFail = await request(app).post('/api/auth/counsellor/login').send({
    email: 'ananya.iyer@school.edu',
    password: 'CounsellorPass1!',
  });
  assert.equal(c1OldPwFail.status, 401);

  const c1NewPwOk = await request(app).post('/api/auth/counsellor/login').send({
    email: 'ananya.iyer@school.edu',
    password: 'RotatedPass123!',
  });
  assert.equal(c1NewPwOk.status, 200);

  // 6. Deactivating a counsellor blocks new logins AND revokes access for their existing token
  const c2Login = await request(app).post('/api/auth/counsellor/login').send({
    email: 'vikram.mehta@school.edu',
    password: 'CounsellorPass2!',
  });
  assert.equal(c2Login.status, 200);
  const c2Token = c2Login.body.token as string;

  const disableC2 = await request(app)
    .patch(`/api/admin/counsellors/${c2Id}`)
    .set('Authorization', `Bearer ${adminTok}`)
    .send({ active: false });
  assert.equal(disableC2.status, 200);
  assert.equal(disableC2.body.counsellor.active, false);

  const c2TokenBlocked = await request(app)
    .get('/api/counsellor/requests')
    .set('Authorization', `Bearer ${c2Token}`);
  assert.equal(c2TokenBlocked.status, 401);

  const c2LoginBlocked = await request(app).post('/api/auth/counsellor/login').send({
    email: 'vikram.mehta@school.edu',
    password: 'CounsellorPass2!',
  });
  assert.equal(c2LoginBlocked.status, 403);

  // 7. Admin deletes second counsellor
  const deleteC2 = await request(app)
    .delete(`/api/admin/counsellors/${c2Id}`)
    .set('Authorization', `Bearer ${adminTok}`);
  assert.equal(deleteC2.status, 200);
  assert.equal(deleteC2.body.transition.accountsCount, 1);
});

test('Admin-only audit log records admin and counsellor changes without leaking private content', async () => {
  // 1. Individual counsellor logs in using rotated password from previous test
  const cLogin = await request(app).post('/api/auth/counsellor/login').send({
    email: 'ananya.iyer@school.edu',
    password: 'RotatedPass123!',
  });
  assert.equal(cLogin.status, 200);
  const cToken = cLogin.body.token as string;

  // Admin logs in
  const adminLogin = await request(app).post('/api/auth/admin/login').send({
    passcode: 'test-admin-99',
  });
  assert.equal(adminLogin.status, 200);
  const adminTok = adminLogin.body.token as string;

  // 2. Students and counsellors are blocked from reading the audit log
  const studentDenied = await request(app)
    .get('/api/admin/audit-logs')
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(studentDenied.status, 403);

  const counsellorDenied = await request(app)
    .get('/api/admin/audit-logs')
    .set('Authorization', `Bearer ${cToken}`);
  assert.equal(counsellorDenied.status, 403);

  // 3. Invalid filter parameter returns 400
  const badFilter = await request(app)
    .get('/api/admin/audit-logs?actorRole=student')
    .set('Authorization', `Bearer ${adminTok}`);
  assert.equal(badFilter.status, 400);

  // 4. Counsellor performs actions (appointment slot + case reply with sensitive body)
  const slotRes = await request(app)
    .post('/api/counsellor/appointments')
    .set('Authorization', `Bearer ${cToken}`)
    .send({
      counsellorName: 'Ms. Ananya Iyer',
      dateLabel: 'Next Friday',
      timeLabel: '03:30 PM IST',
      mode: 'Audio / Video Call',
    });
  assert.equal(slotRes.status, 201);

  const queueRes = await request(app)
    .get('/api/counsellor/requests')
    .set('Authorization', `Bearer ${cToken}`);
  assert.equal(queueRes.status, 200);
  assert.ok(queueRes.body.requests.length > 0);
  const caseId = queueRes.body.requests[0].id as string;

  const replyRes = await request(app)
    .post(`/api/counsellor/requests/${caseId}/reply`)
    .set('Authorization', `Bearer ${cToken}`)
    .send({
      text: 'SENSITIVE_REPLY_BODY_DO_NOT_AUDIT Please speak with your mentor.',
    });
  assert.equal(replyRes.status, 200);

  // 5. Admin creates and deletes a career item
  const createCareer = await request(app)
    .post('/api/admin/careers')
    .set('Authorization', `Bearer ${adminTok}`)
    .send({
      title: 'Audit Test Career Track',
      category: 'Emerging',
      stream: 'Science (PCM)',
      summary: 'Temporary career entry to verify admin audit trail.',
      eligibility: 'Class 12 PCM',
      requiredDegree: 'B.Sc / B.Tech',
      duration: '3 to 4 years',
      entranceExams: ['CUET-UG'],
      publicCost: 'Approx. ₹25,000/yr',
      privateCost: 'Approx. ₹1.2L/yr',
      budgetFit: 'low',
      scholarships: ['NSP Scholarship'],
      coreSkills: ['Problem Solving'],
      alternativeTitle: 'Open University Track',
      alternativeWhen: 'If budget is tight',
      alternativeCost: 'Approx. ₹10,000/yr',
    });
  assert.equal(createCareer.status, 201);
  const createdCareerId = createCareer.body.career.id as string;

  const deleteCareer = await request(app)
    .delete(`/api/admin/careers/${createdCareerId}`)
    .set('Authorization', `Bearer ${adminTok}`);
  assert.equal(deleteCareer.status, 200);

  // 6. Admin reads audit log and verifies who/what/when + privacy
  const allAudit = await request(app)
    .get('/api/admin/audit-logs?limit=50')
    .set('Authorization', `Bearer ${adminTok}`);
  assert.equal(allAudit.status, 200);
  assert.ok(allAudit.body.total >= 4);
  const logs = allAudit.body.logs as Array<{
    actorRole: string;
    actorName: string;
    actorEmail?: string;
    action: string;
    targetType: string;
    targetId?: string;
    summary: string;
    createdAt: string;
    metadata?: Record<string, unknown>;
  }>;

  const serializedLogs = JSON.stringify(logs);
  assert.equal(serializedLogs.includes('SENSITIVE_REPLY_BODY_DO_NOT_AUDIT'), false);

  const replyLog = logs.find(
    (l) => l.action === 'case.reply' && l.targetId === caseId
  );
  assert.ok(replyLog);
  assert.equal(replyLog.actorRole, 'counsellor');
  assert.equal(replyLog.actorName, 'Ms. Ananya Iyer');
  assert.equal(replyLog.actorEmail, 'ananya.iyer@school.edu');
  assert.equal(replyLog.targetType, 'counsellor_case');
  assert.ok(Date.parse(replyLog.createdAt) > 0);

  const careerDeleteLog = logs.find(
    (l) => l.action === 'career.delete' && l.targetId === createdCareerId
  );
  assert.ok(careerDeleteLog);
  assert.equal(careerDeleteLog.actorRole, 'admin');
  assert.equal(careerDeleteLog.targetType, 'career');

  // 7. Filtering by actorRole and search query works
  const counsellorOnly = await request(app)
    .get('/api/admin/audit-logs?actorRole=counsellor')
    .set('Authorization', `Bearer ${adminTok}`);
  assert.equal(counsellorOnly.status, 200);
  assert.ok(counsellorOnly.body.logs.length >= 2);
  for (const item of counsellorOnly.body.logs) {
    assert.equal(item.actorRole, 'counsellor');
  }

  const adminCareerSearch = await request(app)
    .get('/api/admin/audit-logs?actorRole=admin&q=Audit%20Test%20Career%20Track')
    .set('Authorization', `Bearer ${adminTok}`);
  assert.equal(adminCareerSearch.status, 200);
  assert.ok(adminCareerSearch.body.logs.length >= 1);
  for (const item of adminCareerSearch.body.logs) {
    assert.equal(item.actorRole, 'admin');
  }

  // 8. Admin overview includes auditEvents count
  const overviewRes = await request(app)
    .get('/api/admin/overview')
    .set('Authorization', `Bearer ${adminTok}`);
  assert.equal(overviewRes.status, 200);
  assert.ok(typeof overviewRes.body.stats.auditEvents === 'number' && overviewRes.body.stats.auditEvents >= 4);
});





