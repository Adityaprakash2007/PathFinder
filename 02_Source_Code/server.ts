import 'dotenv/config';
import cors from 'cors';
import crypto from 'crypto';
import express from 'express';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { RIASEC_QUESTIONS } from './src/data/riasecQuiz';
import { connectMongoIfConfigured, isMongoActive } from './server/models/mongooseModels';
import {
  classifySafeguardingSignals,
  compareCollegesPersonalized,
  compareCoursesPersonalized,
  filterColleges,
  filterCourses,
  filterExams,
  filterScholarships,
  getCategorizedCourseRecommendations,
  rankCareersRuleBased,
  rankCollegesForStudent,
  rankExamsForStudent,
  rankScholarshipsForStudent,
  scoreRiasecQuiz,
} from './server/recommendationLogic.mjs';
import { escapeHtml, sendEmail } from './server/mail';
import { dispatchRemindersForAllOptedInUsers, dispatchRemindersForUser } from './server/reminders';
import { getStoreRepository, StoreRepository } from './server/repository';
import {
  AuthenticatedRequest,
  generateOneTimeToken,
  hashOneTimeToken,
  hashPassword,
  requireAdmin,
  requireAuth,
  requireCounsellor,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
  verifyTimingSafeString,
} from './server/security';
import { sanitizeBudgetTier, StoredCounsellorAccount, StoredUserRecord } from './server/store';
import {
  adminCollegeSchema,
  adminCreateCareerSchema,
  adminCreateCounsellorSchema,
  adminExamSchema,
  adminScholarshipSchema,
  adminUpdateCareerSchema,
  adminUpdateCounsellorSchema,
  appointmentSlotBookSchema,
  appointmentSlotCreateSchema,
  auditLogQuerySchema,
  changePasswordSchema,
  chatRequestSchema,
  collegeCompareSchema,
  confirmParentConsentSchema,
  counsellorActionItemAddSchema,
  counsellorChangePasswordSchema,
  counsellorLoginSchema,
  counsellorRequestCreateSchema,
  counsellorRequestUpdateSchema,
  courseAssistantSchema,
  courseCompareSchema,
  courseReviewCreateSchema,
  forgotPasswordSchema,
  guestAuthSchema,
  passcodeLoginSchema,
  passcodeSchema,
  profilePreferencesSchema,
  recentViewSchema,
  recommendationRequestSchema,
  reminderDispatchSchema,
  replyMessageSchema,
  requestParentConsentSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  riasecSubmitSchema,
  roadmapCreateSchema,
  roadmapProgressSchema,
  saveComparisonSchema,
  skillProgressUpdateSchema,
  studentActionItemToggleSchema,
  studentLoginSchema,
  studentRegisterSchema,
  toggleSavedCollegeSchema,
  toggleSavedCourseSchema,
  toggleSavedExamSchema,
  toggleShortlistSchema,
  verifyEmailSchema,
} from './server/validation';
import {
  buildCourseAssistantFallback,
  buildRuleBasedChatFallback,
  buildRuleBasedRecommendationsFallback,
  buildUrgentSafeguardingChatReply,
  ensureHelplineSupportInReply,
  generateCareerChatResponse,
  generateCounsellorSummaryWithAI,
  generateCourseAssistantResponse,
  generatePersonalizedRecommendations,
  hasConfiguredGeminiKey,
  streamCareerChatResponse,
} from './server/gemini';
import {
  buildProjectZipBuffer,
  removeStaticProjectZipFromPublic,
  writeStaticProjectZipToPublic,
} from './server/zipBuilder';
import {
  AppointmentSlot,
  AuditLogEntry,
  AuditTargetType,
  CareerItem,
  ChatMessage,
  CollegeItem,
  CounsellorAccountSummary,
  CounsellorActionItem,
  CounsellorAuthStatus,
  CounsellorRequest,
  CourseReview,
  ExamItem,
  PriorityLevel,
  SavedComparison,
  SavedRoadmap,
  ScholarshipItem,
  StudentDashboardSummary,
  StudentProfile,
} from './src/types/pathfinder';

const envPort = Number(process.env.PORT);
const nginxPort = Number(process.env.NGINX_PORT);
const defaultAppPort = Number(process.env.DEFAULT_APP_PORT) || 3000;
const PORT = envPort && (!nginxPort || envPort !== nginxPort) ? envPort : defaultAppPort;
const ROOT_DIR = path.resolve(process.cwd());

function isFirstRunSetupAllowed(): boolean {
  if (process.env.NODE_ENV !== 'production') return true;
  return process.env.ALLOW_FIRST_RUN_SETUP === 'true';
}

async function getPasscodeMode(envKey: 'COUNSELLOR_PASSCODE' | 'ADMIN_PASSCODE'): Promise<'env' | 'claimed' | 'unclaimed'> {
  const envCode = process.env[envKey]?.trim();
  if (envCode) return 'env';
  if (process.env.NODE_ENV === 'production' && !isFirstRunSetupAllowed()) {
    return 'env';
  }
  const repo = getStoreRepository();
  const hash = await repo.getPasscodeHash(envKey === 'COUNSELLOR_PASSCODE' ? 'counsellor' : 'admin');
  return hash ? 'claimed' : 'unclaimed';
}

function stripCounsellorHash(account: StoredCounsellorAccount): CounsellorAccountSummary {
  const { passwordHash: _ignored, ...safe } = account;
  return safe;
}

async function getCounsellorAuthStatus(repo: StoreRepository): Promise<CounsellorAuthStatus> {
  const [accounts, legacyRetired] = await Promise.all([
    repo.listCounsellorAccounts(),
    repo.isLegacyCounsellorRetired(),
  ]);
  const accountsCount = accounts.length;
  const activeAccountsCount = accounts.filter((a) => a.active).length;
  const allowDualTransition = process.env.ALLOW_LEGACY_COUNSELLOR_PASSCODE === 'true';
  const legacyTransitionActive = !legacyRetired && (accountsCount === 0 || allowDualTransition);

  if (!legacyTransitionActive || (accountsCount > 0 && !allowDualTransition)) {
    return {
      mode: 'accounts',
      accountsCount,
      activeAccountsCount,
      legacyTransitionActive,
    };
  }

  return {
    mode: await getPasscodeMode('COUNSELLOR_PASSCODE'),
    accountsCount,
    activeAccountsCount,
    legacyTransitionActive,
  };
}

function requireActiveCounsellor(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
): void {
  requireCounsellor(req, res, () => {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (user.role === 'admin') {
      next();
      return;
    }

    const repo = getStoreRepository();
    if (user.sub === 'counsellor-primary') {
      getCounsellorAuthStatus(repo)
        .then((status) => {
          if (!status.legacyTransitionActive) {
            res.status(401).json({
              error:
                'Shared counsellor passcode session has been retired. Please sign in with your individual counsellor email and password.',
            });
            return;
          }
          next();
        })
        .catch(next);
      return;
    }

    repo
      .findCounsellorById(user.sub)
      .then((account) => {
        if (!account || !account.active) {
          res.status(401).json({
            error: 'Your counsellor account is inactive or no longer exists. Contact an administrator.',
          });
          return;
        }
        next();
      })
      .catch(next);
  });
}

async function recordAuditEvent(
  repo: StoreRepository,
  req: AuthenticatedRequest,
  event: {
    action: string;
    targetType: AuditTargetType;
    targetId?: string;
    summary: string;
    actorEmail?: string;
    metadata?: Record<string, string | number | boolean>;
  }
): Promise<void> {
  const user = req.user;
  if (!user) return;
  let actorEmail = event.actorEmail;
  if (!actorEmail && user.role === 'counsellor' && user.sub !== 'counsellor-primary') {
    const account = await repo.findCounsellorById(user.sub).catch(() => null);
    if (account?.email) actorEmail = account.email;
  }
  const entry: AuditLogEntry = {
    id: `aud-${crypto.randomUUID().slice(0, 12)}`,
    actorId: user.sub,
    actorRole: user.role === 'admin' ? 'admin' : 'counsellor',
    actorName: user.name || (user.role === 'admin' ? 'Platform Administrator' : 'School Counsellor'),
    ...(actorEmail ? { actorEmail } : {}),
    action: event.action,
    targetType: event.targetType,
    ...(event.targetId ? { targetId: event.targetId } : {}),
    summary: event.summary,
    ...(event.metadata ? { metadata: event.metadata } : {}),
    createdAt: new Date().toISOString(),
  };
  await repo.appendAuditLog(entry);
}

function getIsoWeekLabel(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 'Recent';
  const startOfWeek = new Date(d);
  startOfWeek.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return startOfWeek.toISOString().slice(0, 10);
}

function resolveAppBaseUrl(req: express.Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && configured !== 'MY_APP_URL' && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  const host = req.get('host') || `localhost:${PORT}`;
  return `${req.protocol}://${host}`;
}

async function issueAndSendEmailVerification(
  repo: StoreRepository,
  user: StoredUserRecord,
  baseUrl: string
): Promise<void> {
  if (!user.email || user.role !== 'student') return;
  const { rawToken, tokenHash } = generateOneTimeToken();
  const expiresAtMs = Date.now() + 24 * 60 * 60 * 1000;
  await repo.createAuthToken({
    id: `tok-${crypto.randomUUID().slice(0, 12)}`,
    userId: user.id,
    email: user.email.toLowerCase(),
    purpose: 'verify_email',
    tokenHash,
    expiresAt: new Date(expiresAtMs).toISOString(),
    expiresAtMs,
    usedAt: null,
    createdAt: new Date().toISOString(),
  });
  const verifyUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
  await sendEmail({
    to: user.email,
    subject: 'Verify your PathFinder email address',
    text: [
      `Hello ${user.name},`,
      '',
      'Please verify your PathFinder email address using the single-use link below (expires in 24 hours):',
      verifyUrl,
      '',
      'If you did not create a PathFinder account, you can safely ignore this email.',
    ].join('\n'),
    html: `<p>Hello ${escapeHtml(user.name)},</p><p>Please verify your PathFinder email address using the single-use link below (expires in 24 hours):</p><p><a href="${escapeHtml(verifyUrl)}">Verify Email Address</a></p><p>If you did not create a PathFinder account, you can safely ignore this email.</p>`,
  });
}

async function issueAndSendPasswordReset(
  repo: StoreRepository,
  user: StoredUserRecord,
  baseUrl: string
): Promise<void> {
  if (!user.email || user.role !== 'student') return;
  const { rawToken, tokenHash } = generateOneTimeToken();
  const expiresAtMs = Date.now() + 30 * 60 * 1000;
  await repo.createAuthToken({
    id: `tok-${crypto.randomUUID().slice(0, 12)}`,
    userId: user.id,
    email: user.email.toLowerCase(),
    purpose: 'reset_password',
    tokenHash,
    expiresAt: new Date(expiresAtMs).toISOString(),
    expiresAtMs,
    usedAt: null,
    createdAt: new Date().toISOString(),
  });
  const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
  await sendEmail({
    to: user.email,
    subject: 'Reset your PathFinder password',
    text: [
      `Hello ${user.name},`,
      '',
      'We received a request to reset your PathFinder password. Use this single-use link within 30 minutes:',
      resetUrl,
      '',
      'If you did not request a password reset, you can safely ignore this email.',
    ].join('\n'),
    html: `<p>Hello ${escapeHtml(user.name)},</p><p>We received a request to reset your PathFinder password. Use this single-use link within 30 minutes:</p><p><a href="${escapeHtml(resetUrl)}">Reset Password</a></p><p>If you did not request a password reset, you can safely ignore this email.</p>`,
  });
}

async function issueAndSendParentConsentEmail(
  repo: StoreRepository,
  user: StoredUserRecord,
  parentEmail: string,
  baseUrl: string
): Promise<void> {
  const normalizedParentEmail = parentEmail.trim().toLowerCase();
  const { rawToken, tokenHash } = generateOneTimeToken();
  const expiresAtMs = Date.now() + 7 * 24 * 60 * 60 * 1000;
  await repo.createAuthToken({
    id: `tok-${crypto.randomUUID().slice(0, 12)}`,
    userId: user.id,
    email: normalizedParentEmail,
    purpose: 'parent_consent',
    tokenHash,
    expiresAt: new Date(expiresAtMs).toISOString(),
    expiresAtMs,
    usedAt: null,
    createdAt: new Date().toISOString(),
  });
  const confirmUrl = `${baseUrl}/parent-consent?token=${encodeURIComponent(rawToken)}`;
  await sendEmail({
    to: normalizedParentEmail,
    subject: `Parent/Guardian Consent Confirmation for ${user.name} — PathFinder`,
    text: [
      'Hello Parent/Guardian,',
      '',
      `${user.name} (${user.email || 'student'}) registered on PathFinder as a student under 18.`,
      'Before they can submit human counsellor requests or book counselling appointments, please confirm your consent using this single-use link (valid for 7 days):',
      confirmUrl,
      '',
      'Urgent safety support & 24x7 Indian helplines (Tele-MANAS: 14416 / 1800-891-4416, Childline: 1098) remain always accessible on PathFinder.',
      'If you did not expect this request, you can safely ignore this email.',
    ].join('\n'),
    html: `<p>Hello Parent/Guardian,</p><p><strong>${escapeHtml(user.name)}</strong> (${escapeHtml(user.email || 'student')}) registered on PathFinder as a student under 18.</p><p>Before they can submit human counsellor requests or book counselling appointments, please confirm your consent using this single-use link (valid for 7 days):</p><p><a href="${escapeHtml(confirmUrl)}">Confirm Parent/Guardian Consent</a></p><p>Free 24x7 support helplines (Tele-MANAS: 14416 / 1800-891-4416, Childline: 1098) remain always accessible on PathFinder.</p>`,
  });
}

const PARENT_CONSENT_HELPLINES = {
  teleManas: '14416 / 1800-891-4416',
  childline: '1098',
  kiran: '1800-599-0019',
};

async function isParentConsentBlockedForUser(
  repo: StoreRepository,
  userId: string,
  role: string
): Promise<boolean> {
  if (role !== 'student') return false;
  const user = await repo.findUserById(userId);
  if (!user || user.role !== 'student') return false;
  return user.isUnder18 !== false && !user.parentConsentConfirmed;
}

export async function createApp(options: { disableStaticZipAndVite?: boolean } = {}) {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers configured cleanly for iframe preview and binary download compatibility
  app.use(
    helmet({
      frameguard: false,
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: false,
      crossOriginOpenerPolicy: false,
      xDownloadOptions: false,
    })
  );

  // Scoped CORS (reflects allowed origins only, never wildcard '*' on authenticated endpoints)
  const allowedOrigin = process.env.APP_URL?.trim();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:') ||
          (allowedOrigin && origin === allowedOrigin) ||
          origin.endsWith('.run.app')
        ) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: false,
    })
  );

  if (!options.disableStaticZipAndVite) {
    app.use(morgan('dev'));
  }
  app.use(express.json({ limit: '1mb' }));

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 160,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please wait a moment and try again.' },
  });

  const authAndAiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Rate limit reached for authentication or AI requests. Please pause briefly.' },
  });

  const viewLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many view tracking requests. Please pause briefly.' },
  });

  const recoveryLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 12,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many account recovery or verification attempts. Please try again later.' },
  });

  const reminderLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many reminder dispatch requests. Please try again later.' },
  });

  app.use('/api', apiLimiter);

  try {
    await connectMongoIfConfigured();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.log(`MongoDB unavailable (${msg}); continuing with local atomic store.`);
  }

  app.get('/api/health', async (_req, res) => {
    const repo = getStoreRepository();
    const counsellorStatus = await getCounsellorAuthStatus(repo);
    res.json({
      ok: true,
      hasGeminiKey: hasConfiguredGeminiKey(),
      mongoActive: isMongoActive(),
      counsellorAuthMode: counsellorStatus.mode,
      adminAuthMode: await getPasscodeMode('ADMIN_PASSCODE'),
    });
  });

  // --- Student & Guest Auth ---
  app.post('/api/auth/guest', authAndAiLimiter, async (req, res) => {
    const parsed = guestAuthSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid onboarding input.' });
      return;
    }

    const d = parsed.data;
    const id = `guest-${crypto.randomUUID().slice(0, 8)}`;
    const name = d.name || 'Guest Explorer';
    const isUnder18 = d.isUnder18 ?? true;
    const profile = {
      id,
      name,
      role: 'guest' as const,
      grade: d.grade || 'Class 11',
      stream: d.stream || 'Undecided',
      state: d.state || 'All India',
      subjects: d.subjects || [],
      interests: d.interests || [],
      hobbies: d.hobbies || [],
      budgetTier: sanitizeBudgetTier(d.budgetTier),
      constraints: d.constraints || '',
      consentAccepted: true,
      isUnder18,
      parentConsentAccepted: Boolean(d.parentConsentAccepted),
      comfortMode: Boolean(d.comfortMode),
      accessibilityMode: Boolean(d.accessibilityMode),
      preferredLanguage: d.preferredLanguage || 'en',
      shortlistedCareerIds: [],
      savedExamIds: [],
      savedCourseIds: [],
      savedCollegeIds: [],
      recentlyViewedCareers: [],
      recentlyViewedCourses: [],
      recentlyViewedColleges: [],
      skillProgress: {},
    };

    const repo = getStoreRepository();
    await repo.upsertGuestProfile(profile);

    const token = signAuthToken({ sub: id, role: 'guest', name });
    res.json({ token, profile });
  });

  app.post('/api/auth/student/register', authAndAiLimiter, async (req, res) => {
    const parsed = studentRegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration input.' });
      return;
    }

    const d = parsed.data;
    const email = d.email.toLowerCase();
    const repo = getStoreRepository();
    if (await repo.findUserByEmail(email)) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.' });
      return;
    }

    const id = `stu-${crypto.randomUUID().slice(0, 10)}`;
    const isUnder18 = d.isUnder18 ?? true;
    const newUser: StoredUserRecord = {
      id,
      name: d.name,
      email,
      emailVerified: false,
      passwordHash: hashPassword(d.password),
      role: 'student' as const,
      grade: d.grade || 'Class 11',
      stream: d.stream || 'Undecided',
      state: d.state || 'All India',
      subjects: d.subjects || [],
      interests: d.interests || [],
      hobbies: d.hobbies || [],
      budgetTier: sanitizeBudgetTier(d.budgetTier),
      constraints: d.constraints || '',
      consentAccepted: true,
      isUnder18,
      parentConsentAccepted: Boolean(d.parentConsentAccepted),
      parentEmail: isUnder18 && d.parentEmail ? d.parentEmail.toLowerCase() : undefined,
      parentConsentConfirmed: !isUnder18,
      comfortMode: Boolean(d.comfortMode),
      accessibilityMode: Boolean(d.accessibilityMode),
      preferredLanguage: d.preferredLanguage || 'en',
      notificationPreferences: {
        examDeadlines: true,
        roadmapReminders: true,
        counsellorUpdates: true,
        emailRemindersOptIn: false,
      },
      shortlistedCareerIds: [],
      savedExamIds: [],
      savedCourseIds: [],
      savedCollegeIds: [],
      recentlyViewedCareers: [],
      recentlyViewedCourses: [],
      recentlyViewedColleges: [],
      skillProgress: {},
      createdAt: new Date().toISOString(),
    };

    await repo.createUser(newUser);
    const baseUrl = resolveAppBaseUrl(req);
    await issueAndSendEmailVerification(repo, newUser, baseUrl).catch((err) => {
      console.warn('[mail] Verification email warning:', err instanceof Error ? err.message : String(err));
    });
    if (isUnder18 && newUser.parentEmail) {
      await issueAndSendParentConsentEmail(repo, newUser, newUser.parentEmail, baseUrl).catch((err) => {
        console.warn('[mail] Parent consent email warning:', err instanceof Error ? err.message : String(err));
      });
    }

    const token = signAuthToken({ sub: id, role: 'student', name: newUser.name });
    const { passwordHash: _ignored, ...safeProfile } = newUser;
    res.status(201).json({ token, profile: safeProfile });
  });

  app.post('/api/auth/student/login', authAndAiLimiter, async (req, res) => {
    const parsed = studentLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
      return;
    }

    const { email, password } = parsed.data;
    const repo = getStoreRepository();
    const user = await repo.findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signAuthToken({ sub: user.id, role: 'student', name: user.name });
    const { passwordHash: _ignored, ...safeProfile } = user;
    res.json({ token, profile: safeProfile });
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    const profile = await repo.getStudentProfile(req.user!.sub);
    if (!profile) {
      res.status(404).json({ error: 'Student session not found or was deleted.' });
      return;
    }
    res.json({ profile });
  });

  app.post('/api/auth/student/change-password', requireAuth, authAndAiLimiter, async (req: AuthenticatedRequest, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password payload.' });
      return;
    }

    const repo = getStoreRepository();
    const user = await repo.findUserById(req.user!.sub);
    if (!user || user.role === 'guest') {
      res.status(400).json({ error: 'Password changes apply to registered student accounts. Sign up with email to set a password.' });
      return;
    }

    if (!verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const ok = await repo.updateUserPassword(user.id, hashPassword(parsed.data.newPassword));
    if (!ok) {
      res.status(500).json({ error: 'Unable to update password right now.' });
      return;
    }
    res.json({ updated: true, message: 'Password updated successfully.' });
  });

  app.post('/api/auth/student/resend-verification', recoveryLimiter, async (req, res) => {
    const parsed = resendVerificationSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid verification request.' });
      return;
    }

    const repo = getStoreRepository();
    const authHeader = req.headers.authorization;
    const authUser =
      authHeader && authHeader.startsWith('Bearer ')
        ? verifyAuthToken(authHeader.slice('Bearer '.length).trim())
        : null;

    if (authUser && authUser.role === 'guest') {
      res.status(400).json({ error: 'Email verification applies to registered accounts.' });
      return;
    }

    let targetUser: StoredUserRecord | null = null;
    if (authUser && authUser.role === 'student') {
      targetUser = await repo.findUserById(authUser.sub);
    } else if (parsed.data.email) {
      targetUser = await repo.findUserByEmail(parsed.data.email);
    } else {
      res.status(400).json({ error: 'Email address is required.' });
      return;
    }

    if (targetUser && targetUser.role === 'student' && targetUser.email && !targetUser.emailVerified) {
      await issueAndSendEmailVerification(repo, targetUser, resolveAppBaseUrl(req)).catch((err) => {
        console.warn('[mail] Verification email warning:', err instanceof Error ? err.message : String(err));
      });
    }

    res.json({
      ok: true,
      message: 'If an unverified account matches this email, a verification link has been sent.',
    });
  });

  app.post('/api/auth/student/verify-email', recoveryLimiter, async (req, res) => {
    const parsed = verifyEmailSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid verification token.' });
      return;
    }

    const repo = getStoreRepository();
    const tokenHash = hashOneTimeToken(parsed.data.token);
    const consumed = await repo.consumeAuthToken(tokenHash, 'verify_email');
    if (!consumed) {
      res.status(400).json({ error: 'This verification link is invalid, expired, or has already been used.' });
      return;
    }

    const verified = await repo.markEmailVerified(consumed.userId, new Date().toISOString());
    if (!verified) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    res.json({ verified: true, message: 'Email address verified successfully.' });
  });

  app.post('/api/auth/student/forgot-password', recoveryLimiter, async (req, res) => {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Valid email address is required.' });
      return;
    }

    const repo = getStoreRepository();
    const user = await repo.findUserByEmail(parsed.data.email);
    if (user && user.role === 'student' && user.email) {
      await issueAndSendPasswordReset(repo, user, resolveAppBaseUrl(req)).catch((err) => {
        console.warn('[mail] Password reset email warning:', err instanceof Error ? err.message : String(err));
      });
    }

    res.json({
      ok: true,
      message: 'If an account is registered with this email, password reset instructions have been sent.',
    });
  });

  app.post('/api/auth/student/reset-password', recoveryLimiter, async (req, res) => {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
      return;
    }

    const repo = getStoreRepository();
    const tokenHash = hashOneTimeToken(parsed.data.token);
    const consumed = await repo.consumeAuthToken(tokenHash, 'reset_password');
    if (!consumed) {
      res.status(400).json({ error: 'This password reset link is invalid, expired, or has already been used.' });
      return;
    }

    const updated = await repo.updateUserPassword(consumed.userId, hashPassword(parsed.data.newPassword));
    if (!updated) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    res.json({
      updated: true,
      message: 'Password reset successfully. You can now sign in with your new password.',
    });
  });

  app.post(
    '/api/auth/student/resend-parent-consent',
    requireAuth,
    recoveryLimiter,
    async (req: AuthenticatedRequest, res) => {
      const parsed = requestParentConsentSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Valid parent email is required.' });
        return;
      }

      const repo = getStoreRepository();
      const user = await repo.findUserById(req.user!.sub);
      if (!user || user.role !== 'student') {
        res.status(400).json({ error: 'Parent confirmation applies to registered student accounts.' });
        return;
      }
      if (user.isUnder18 === false) {
        res.status(400).json({ error: 'Parent consent confirmation is only required for students under 18.' });
        return;
      }
      if (user.parentConsentConfirmed) {
        res.json({ ok: true, confirmed: true, message: 'Parent/guardian consent is already confirmed.' });
        return;
      }

      const targetParentEmail = (parsed.data.parentEmail || user.parentEmail || '').trim().toLowerCase();
      if (!targetParentEmail) {
        res.status(400).json({ error: 'Please provide your parent or guardian email address.' });
        return;
      }
      if (user.email && targetParentEmail === user.email.toLowerCase()) {
        res.status(400).json({ error: 'Parent or guardian email must be different from your student email.' });
        return;
      }

      if (parsed.data.parentEmail && targetParentEmail !== user.parentEmail) {
        await repo.updateStudentProfile(user.id, { parentEmail: targetParentEmail });
      }

      await issueAndSendParentConsentEmail(repo, user, targetParentEmail, resolveAppBaseUrl(req)).catch((err) => {
        console.warn('[mail] Parent consent email warning:', err instanceof Error ? err.message : String(err));
      });

      res.json({
        ok: true,
        confirmed: false,
        parentEmail: targetParentEmail,
        message: 'Parent/guardian consent confirmation link sent.',
      });
    }
  );

  app.post('/api/auth/student/confirm-parent-consent', recoveryLimiter, async (req, res) => {
    const parsed = confirmParentConsentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid parent confirmation token.' });
      return;
    }

    const repo = getStoreRepository();
    const tokenHash = hashOneTimeToken(parsed.data.token);
    const consumed = await repo.consumeAuthToken(tokenHash, 'parent_consent');
    if (!consumed) {
      res.status(400).json({ error: 'This parent confirmation link is invalid, expired, or has already been used.' });
      return;
    }

    const confirmed = await repo.markParentConsentConfirmed(
      consumed.userId,
      consumed.email,
      new Date().toISOString()
    );
    if (!confirmed) {
      res.status(404).json({ error: 'Student account not found.' });
      return;
    }

    res.json({
      confirmed: true,
      message: 'Parent/guardian consent confirmed. Counsellor requests and appointment bookings are now enabled.',
    });
  });

  // --- Profile RIASEC Quiz, Preferences & Delete My Data ---
  app.post('/api/profile/riasec', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = riasecSubmitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid quiz answers.' });
      return;
    }

    const result = scoreRiasecQuiz(parsed.data.answers, RIASEC_QUESTIONS) as import('./src/types/pathfinder').RiasecResult;
    const repo = getStoreRepository();
    const updated = await repo.updateStudentProfile(req.user!.sub, { riasecResult: result });
    if (updated) {
      res.json({ riasecResult: result, profile: updated });
      return;
    }
    res.json({ riasecResult: result });
  });

  app.patch('/api/profile/preferences', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = profilePreferencesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid preference payload.' });
      return;
    }

    const d = parsed.data;
    const patch: Record<string, unknown> = {};
    if (d.name !== undefined) patch.name = d.name;
    if (d.comfortMode !== undefined) patch.comfortMode = d.comfortMode;
    if (d.accessibilityMode !== undefined) patch.accessibilityMode = d.accessibilityMode;
    if (d.preferredLanguage !== undefined) patch.preferredLanguage = d.preferredLanguage;
    if (d.themeMode !== undefined) patch.themeMode = d.themeMode;
    if (d.notificationPreferences !== undefined) patch.notificationPreferences = d.notificationPreferences;
    if (d.customSkills !== undefined) patch.customSkills = d.customSkills;
    if (d.grade !== undefined) patch.grade = d.grade;
    if (d.stream !== undefined) patch.stream = d.stream;
    if (d.state !== undefined) patch.state = d.state;
    if (d.subjects !== undefined) patch.subjects = d.subjects;
    if (d.interests !== undefined) patch.interests = d.interests;
    if (d.hobbies !== undefined) patch.hobbies = d.hobbies;
    if (d.budgetTier !== undefined) patch.budgetTier = sanitizeBudgetTier(d.budgetTier);
    if (d.constraints !== undefined) patch.constraints = d.constraints;
    if (d.shortlistedCareerIds !== undefined) patch.shortlistedCareerIds = d.shortlistedCareerIds;
    if (d.savedExamIds !== undefined) patch.savedExamIds = d.savedExamIds;
    if (d.savedCourseIds !== undefined) patch.savedCourseIds = d.savedCourseIds;
    if (d.savedCollegeIds !== undefined) patch.savedCollegeIds = d.savedCollegeIds;
    if (d.skillProgress !== undefined) patch.skillProgress = d.skillProgress;

    const repo = getStoreRepository();
    const updated = await repo.updateStudentProfile(req.user!.sub, patch);
    if (updated) {
      if (d.notificationPreferences?.emailRemindersOptIn === true || (d.savedExamIds && updated.notificationPreferences?.emailRemindersOptIn)) {
        const userRecord = await repo.findUserById(req.user!.sub);
        if (userRecord) {
          await dispatchRemindersForUser(repo, userRecord, {
            baseUrl: resolveAppBaseUrl(req),
            scope: 'all',
          }).catch(() => {});
        }
      }
      res.json({ profile: updated });
      return;
    }
    res.json({ updated: true });
  });

  app.patch('/api/profile/shortlist', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = toggleShortlistSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid shortlist update.' });
      return;
    }

    const repo = getStoreRepository();
    const [profile, careers] = await Promise.all([
      repo.getStudentProfile(req.user!.sub),
      repo.getEffectiveCareers(),
    ]);
    if (!profile) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }

    const validIds = new Set(careers.map((c) => c.id));
    let nextIds = Array.isArray(profile.shortlistedCareerIds) ? [...profile.shortlistedCareerIds] : [];
    if (parsed.data.careerIds) {
      nextIds = Array.from(new Set(parsed.data.careerIds.filter((id) => validIds.has(id))));
    } else if (parsed.data.careerId) {
      if (!validIds.has(parsed.data.careerId)) {
        res.status(404).json({ error: 'Career not found in catalog.' });
        return;
      }
      if (nextIds.includes(parsed.data.careerId)) {
        nextIds = nextIds.filter((id) => id !== parsed.data.careerId);
      } else {
        nextIds.unshift(parsed.data.careerId);
      }
    }

    const updated = await repo.updateStudentProfile(req.user!.sub, { shortlistedCareerIds: nextIds });
    res.json({ shortlistedCareerIds: nextIds, profile: updated });
  });

  app.patch('/api/profile/saved-exams', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = toggleSavedExamSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid saved exams update.' });
      return;
    }

    const repo = getStoreRepository();
    const [profile, exams] = await Promise.all([
      repo.getStudentProfile(req.user!.sub),
      repo.getEffectiveExams(),
    ]);
    if (!profile) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }

    const validIds = new Set(exams.map((e) => e.id));
    let nextIds = Array.isArray(profile.savedExamIds) ? [...profile.savedExamIds] : [];
    if (parsed.data.examIds) {
      nextIds = Array.from(new Set(parsed.data.examIds.filter((id) => validIds.has(id))));
    } else if (parsed.data.examId) {
      if (!validIds.has(parsed.data.examId)) {
        res.status(404).json({ error: 'Exam not found in catalog.' });
        return;
      }
      if (nextIds.includes(parsed.data.examId)) {
        nextIds = nextIds.filter((id) => id !== parsed.data.examId);
      } else {
        nextIds.unshift(parsed.data.examId);
      }
    }

    const updated = await repo.updateStudentProfile(req.user!.sub, { savedExamIds: nextIds });
    if (updated?.notificationPreferences?.emailRemindersOptIn) {
      const userRecord = await repo.findUserById(req.user!.sub);
      if (userRecord) {
        await dispatchRemindersForUser(repo, userRecord, {
          baseUrl: resolveAppBaseUrl(req),
          scope: 'exams',
        }).catch(() => {});
      }
    }
    res.json({ savedExamIds: nextIds, profile: updated });
  });

  app.get('/api/reminders/status', requireAuth, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    const [profile, deliveries] = await Promise.all([
      repo.getStudentProfile(req.user!.sub),
      repo.listReminderDeliveriesByStudent(req.user!.sub),
    ]);
    if (!profile) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }
    res.json({
      optedIn: Boolean(profile.notificationPreferences?.emailRemindersOptIn),
      preferences: profile.notificationPreferences || {
        examDeadlines: true,
        roadmapReminders: true,
        counsellorUpdates: true,
        emailRemindersOptIn: false,
      },
      deliveriesCount: deliveries.length,
      recentDeliveries: deliveries.slice(0, 10),
    });
  });

  app.post('/api/reminders/send', requireAuth, reminderLimiter, async (req: AuthenticatedRequest, res) => {
    const parsed = reminderDispatchSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reminder request.' });
      return;
    }
    const repo = getStoreRepository();
    const user = await repo.findUserById(req.user!.sub);
    if (!user || user.role !== 'student' || !user.email) {
      res.status(400).json({ error: 'Email reminders require a registered student account with an email address.' });
      return;
    }
    if (user.notificationPreferences?.emailRemindersOptIn !== true) {
      res.status(400).json({ error: 'Please opt in to Email Reminders in Profile & Settings first.' });
      return;
    }
    const result = await dispatchRemindersForUser(repo, user, {
      baseUrl: resolveAppBaseUrl(req),
      scope: parsed.data.scope || 'all',
    });
    res.json({ ok: true, ...result });
  });

  app.patch('/api/profile/saved-courses', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = toggleSavedCourseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid saved courses update.' });
      return;
    }
    const repo = getStoreRepository();
    const [profile, courses] = await Promise.all([
      repo.getStudentProfile(req.user!.sub),
      repo.getEffectiveCourses(),
    ]);
    if (!profile) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }
    const validIds = new Set(courses.map((c) => c.id));
    let nextIds = Array.isArray(profile.savedCourseIds) ? [...profile.savedCourseIds] : [];
    if (parsed.data.courseIds) {
      nextIds = Array.from(new Set(parsed.data.courseIds.filter((id) => validIds.has(id))));
    } else if (parsed.data.courseId) {
      if (!validIds.has(parsed.data.courseId)) {
        res.status(404).json({ error: 'Course not found in catalog.' });
        return;
      }
      if (nextIds.includes(parsed.data.courseId)) {
        nextIds = nextIds.filter((id) => id !== parsed.data.courseId);
      } else {
        nextIds.unshift(parsed.data.courseId);
      }
    }
    const updated = await repo.updateStudentProfile(req.user!.sub, { savedCourseIds: nextIds });
    res.json({ savedCourseIds: nextIds, profile: updated });
  });

  app.patch('/api/profile/saved-colleges', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = toggleSavedCollegeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid saved colleges update.' });
      return;
    }
    const repo = getStoreRepository();
    const [profile, colleges] = await Promise.all([
      repo.getStudentProfile(req.user!.sub),
      repo.getEffectiveColleges(),
    ]);
    if (!profile) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }
    const validIds = new Set(colleges.map((c) => c.id));
    let nextIds = Array.isArray(profile.savedCollegeIds) ? [...profile.savedCollegeIds] : [];
    if (parsed.data.collegeIds) {
      nextIds = Array.from(new Set(parsed.data.collegeIds.filter((id) => validIds.has(id))));
    } else if (parsed.data.collegeId) {
      if (!validIds.has(parsed.data.collegeId)) {
        res.status(404).json({ error: 'College not found in catalog.' });
        return;
      }
      if (nextIds.includes(parsed.data.collegeId)) {
        nextIds = nextIds.filter((id) => id !== parsed.data.collegeId);
      } else {
        nextIds.unshift(parsed.data.collegeId);
      }
    }
    const updated = await repo.updateStudentProfile(req.user!.sub, { savedCollegeIds: nextIds });
    res.json({ savedCollegeIds: nextIds, profile: updated });
  });

  app.post('/api/profile/recent-view', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = recentViewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid recent view payload.' });
      return;
    }
    const repo = getStoreRepository();
    const profile = await repo.getStudentProfile(req.user!.sub);
    if (!profile) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }
    const { kind, itemId } = parsed.data;
    const patch: Partial<StudentProfile> = {};
    if (kind === 'career') {
      const existing = profile.recentlyViewedCareers || [];
      patch.recentlyViewedCareers = [itemId, ...existing.filter((x) => x !== itemId)].slice(0, 8);
    } else if (kind === 'course') {
      const existing = profile.recentlyViewedCourses || [];
      patch.recentlyViewedCourses = [itemId, ...existing.filter((x) => x !== itemId)].slice(0, 8);
    } else {
      const existing = profile.recentlyViewedColleges || [];
      patch.recentlyViewedColleges = [itemId, ...existing.filter((x) => x !== itemId)].slice(0, 8);
    }
    const updated = await repo.updateStudentProfile(req.user!.sub, patch);
    res.json({ profile: updated });
  });

  app.patch('/api/profile/skill-progress', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = skillProgressUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid skill progress payload.' });
      return;
    }
    const repo = getStoreRepository();
    const profile = await repo.getStudentProfile(req.user!.sub);
    if (!profile) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }
    const nextProgress = {
      ...(profile.skillProgress || {}),
      [parsed.data.careerId]: Array.from(new Set(parsed.data.completedSkills)),
    };
    const updated = await repo.updateStudentProfile(req.user!.sub, { skillProgress: nextProgress });
    res.json({ skillProgress: nextProgress, profile: updated });
  });

  app.delete('/api/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    await repo.deleteStudentData(req.user!.sub);
    res.json({ deleted: true, message: 'All your profile data, roadmaps, and requests have been removed.' });
  });

  // --- Counsellor & Admin Auth ---
  app.get('/api/auth/counsellor/status', async (_req, res) => {
    const repo = getStoreRepository();
    res.json(await getCounsellorAuthStatus(repo));
  });

  app.post('/api/auth/counsellor/setup', authAndAiLimiter, async (req, res) => {
    const repo = getStoreRepository();
    const status = await getCounsellorAuthStatus(repo);
    if (status.accountsCount > 0 || !status.legacyTransitionActive) {
      res.status(403).json({
        error:
          'Shared counsellor passcode setup is disabled because individual counsellor accounts are managed by the admin.',
      });
      return;
    }

    if (!isFirstRunSetupAllowed()) {
      res.status(403).json({
        error: 'First-run counsellor setup is disabled in production. Create counsellor accounts in the Admin Console.',
      });
      return;
    }
    if ((await getPasscodeMode('COUNSELLOR_PASSCODE')) !== 'unclaimed') {
      res.status(403).json({ error: 'Counsellor passcode is already configured.' });
      return;
    }

    const parsed = passcodeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid passcode.' });
      return;
    }

    if (await repo.getPasscodeHash('counsellor')) {
      res.status(403).json({ error: 'Counsellor passcode was already claimed.' });
      return;
    }

    await repo.setPasscodeHash('counsellor', hashPassword(parsed.data.passcode));

    const token = signAuthToken({ sub: 'counsellor-primary', role: 'counsellor', name: 'School Counsellor' });
    res.status(201).json({ token, mode: 'claimed', legacyTransition: true });
  });

  app.post('/api/auth/counsellor/login', authAndAiLimiter, async (req, res) => {
    const parsed = counsellorLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid counsellor credentials.' });
      return;
    }

    const repo = getStoreRepository();

    if (parsed.data.email && parsed.data.password) {
      const account = await repo.findCounsellorByEmail(parsed.data.email);
      if (!account || !verifyPassword(parsed.data.password, account.passwordHash)) {
        res.status(401).json({ error: 'Invalid counsellor email or password.' });
        return;
      }
      if (!account.active) {
        res.status(403).json({
          error: 'This counsellor account has been deactivated. Please contact an administrator.',
        });
        return;
      }
      await repo.updateCounsellorAccount(account.id, { lastLoginAt: new Date().toISOString() });
      const token = signAuthToken({ sub: account.id, role: 'counsellor', name: account.name });
      res.json({
        token,
        counsellor: {
          id: account.id,
          name: account.name,
          email: account.email,
        },
        legacyTransition: false,
      });
      return;
    }

    const passcode = parsed.data.passcode!;
    const status = await getCounsellorAuthStatus(repo);
    if (!status.legacyTransitionActive) {
      res.status(403).json({
        error:
          'Shared counsellor passcode login has been replaced by individual counsellor accounts. Please sign in with your counsellor email and password.',
      });
      return;
    }

    const envCode = process.env.COUNSELLOR_PASSCODE?.trim();
    if (envCode) {
      if (!verifyTimingSafeString(passcode, envCode)) {
        res.status(401).json({ error: 'Invalid counsellor passcode.' });
        return;
      }
      const token = signAuthToken({ sub: 'counsellor-primary', role: 'counsellor', name: 'School Counsellor' });
      res.json({ token, legacyTransition: true });
      return;
    }

    if (!isFirstRunSetupAllowed()) {
      res.status(503).json({ error: 'Create individual counsellor accounts in the Admin Console.' });
      return;
    }

    const storedHash = await repo.getPasscodeHash('counsellor');
    if (!storedHash) {
      res.status(400).json({ error: 'No individual counsellor accounts or transitional passcode configured yet.' });
      return;
    }

    if (!verifyPassword(passcode, storedHash)) {
      res.status(401).json({ error: 'Invalid counsellor passcode.' });
      return;
    }

    const token = signAuthToken({ sub: 'counsellor-primary', role: 'counsellor', name: 'School Counsellor' });
    res.json({ token, legacyTransition: true });
  });

  app.get('/api/auth/counsellor/me', requireActiveCounsellor, async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    if (user.sub === 'counsellor-primary' || user.role === 'admin') {
      res.json({
        id: user.sub,
        name: user.name,
        email: null,
        isLegacySession: true,
      });
      return;
    }
    const repo = getStoreRepository();
    const account = await repo.findCounsellorById(user.sub);
    if (!account) {
      res.status(404).json({ error: 'Counsellor account not found.' });
      return;
    }
    res.json({
      id: account.id,
      name: account.name,
      email: account.email,
      isLegacySession: false,
    });
  });

  app.post(
    '/api/auth/counsellor/change-password',
    authAndAiLimiter,
    requireActiveCounsellor,
    async (req: AuthenticatedRequest, res) => {
      const parsed = counsellorChangePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password update.' });
        return;
      }
      const user = req.user!;
      if (user.sub === 'counsellor-primary' || user.role === 'admin') {
        res.status(400).json({
          error: 'Password updates are available for individual admin-created counsellor accounts.',
        });
        return;
      }
      const repo = getStoreRepository();
      const account = await repo.findCounsellorById(user.sub);
      if (!account) {
        res.status(404).json({ error: 'Counsellor account not found.' });
        return;
      }
      if (!verifyPassword(parsed.data.currentPassword, account.passwordHash)) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
      await repo.updateCounsellorAccount(account.id, {
        passwordHash: hashPassword(parsed.data.newPassword),
      });
      await recordAuditEvent(repo, req, {
        action: 'counsellor.password_change',
        targetType: 'counsellor_account',
        targetId: account.id,
        actorEmail: account.email,
        summary: `Counsellor ${account.name} updated their account password.`,
      });
      res.json({ updated: true, message: 'Counsellor password updated successfully.' });
    }
  );

  app.get('/api/auth/admin/status', async (_req, res) => {
    res.json({ mode: await getPasscodeMode('ADMIN_PASSCODE') });
  });

  app.post('/api/auth/admin/setup', authAndAiLimiter, async (req, res) => {
    if (!isFirstRunSetupAllowed()) {
      res.status(403).json({
        error: 'First-run admin setup is disabled in production. Set ADMIN_PASSCODE in environment variables.',
      });
      return;
    }
    if ((await getPasscodeMode('ADMIN_PASSCODE')) !== 'unclaimed') {
      res.status(403).json({ error: 'Admin passcode is already configured.' });
      return;
    }

    const parsed = passcodeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid passcode.' });
      return;
    }

    const repo = getStoreRepository();
    if (await repo.getPasscodeHash('admin')) {
      res.status(403).json({ error: 'Admin passcode was already claimed.' });
      return;
    }

    await repo.setPasscodeHash('admin', hashPassword(parsed.data.passcode));

    const token = signAuthToken({ sub: 'admin-primary', role: 'admin', name: 'Platform Administrator' });
    res.status(201).json({ token, mode: 'claimed' });
  });

  app.post('/api/auth/admin/login', authAndAiLimiter, async (req, res) => {
    const parsed = passcodeLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Passcode is required.' });
      return;
    }

    const envCode = process.env.ADMIN_PASSCODE?.trim();
    if (envCode) {
      if (!verifyTimingSafeString(parsed.data.passcode, envCode)) {
        res.status(401).json({ error: 'Invalid admin passcode.' });
        return;
      }
      const token = signAuthToken({ sub: 'admin-primary', role: 'admin', name: 'Platform Administrator' });
      res.json({ token });
      return;
    }

    if (!isFirstRunSetupAllowed()) {
      res.status(503).json({ error: 'ADMIN_PASSCODE must be configured in production.' });
      return;
    }

    const repo = getStoreRepository();
    const storedHash = await repo.getPasscodeHash('admin');
    if (!storedHash) {
      res.status(400).json({ error: 'Admin passcode is not set up yet. Complete first-run setup.' });
      return;
    }

    if (!verifyPassword(parsed.data.passcode, storedHash)) {
      res.status(401).json({ error: 'Invalid admin passcode.' });
      return;
    }

    const token = signAuthToken({ sub: 'admin-primary', role: 'admin', name: 'Platform Administrator' });
    res.json({ token });
  });

  // --- Admin Overview & Full CRUD ---
  app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
    const repo = getStoreRepository();
    const [
      users,
      customCareers,
      careers,
      colleges,
      scholarships,
      exams,
      roadmapsCount,
      counsellorRequests,
      counsellorAccounts,
      counsellorTransition,
      auditSummary,
    ] = await Promise.all([
      repo.listUsers(),
      repo.getCustomCareers(),
      repo.getEffectiveCareers(),
      repo.getEffectiveColleges(),
      repo.getEffectiveScholarships(),
      repo.getEffectiveExams(),
      repo.countRoadmaps(),
      repo.listAllCounsellorRequests(),
      repo.listCounsellorAccounts(),
      getCounsellorAuthStatus(repo),
      repo.listAuditLogs({ limit: 1 }),
    ]);

    const safeUsers = users.map(({ passwordHash: _ignored, ...u }) => u);
    const safeCounsellors = counsellorAccounts.map(stripCounsellorHash);
    const urgentCount = counsellorRequests.filter((r) => r.priority === 'URGENT').length;
    const elevatedCount = counsellorRequests.filter((r) => r.priority === 'ELEVATED').length;

    res.json({
      stats: {
        totalCareers: careers.length,
        customCareers: customCareers.length,
        totalColleges: colleges.length,
        totalScholarships: scholarships.length,
        totalExams: exams.length,
        registeredStudents: safeUsers.length,
        savedRoadmaps: roadmapsCount,
        counsellorCases: counsellorRequests.length,
        urgentCases: urgentCount,
        elevatedCases: elevatedCount,
        activeCounsellors: safeCounsellors.filter((c) => c.active).length,
        auditEvents: auditSummary.total,
      },
      users: safeUsers,
      counsellorAccounts: safeCounsellors,
      counsellorTransition,
      customCareers,
      careers,
      colleges,
      scholarships,
      exams,
    });
  });

  app.get('/api/admin/audit-logs', requireAdmin, async (req, res) => {
    const parsed = auditLogQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid audit log filters.' });
      return;
    }
    const repo = getStoreRepository();
    const result = await repo.listAuditLogs(parsed.data);
    res.json(result);
  });

  app.get('/api/admin/counsellors', requireAdmin, async (_req, res) => {
    const repo = getStoreRepository();
    const [accounts, transition] = await Promise.all([
      repo.listCounsellorAccounts(),
      getCounsellorAuthStatus(repo),
    ]);
    res.json({
      counsellors: accounts.map(stripCounsellorHash),
      transition,
    });
  });

  app.post('/api/admin/counsellors', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const parsed = adminCreateCounsellorSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid counsellor account details.' });
      return;
    }

    const repo = getStoreRepository();
    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const existing = await repo.findCounsellorByEmail(normalizedEmail);
    if (existing) {
      res.status(409).json({ error: 'A counsellor account with this email already exists.' });
      return;
    }

    const account: StoredCounsellorAccount = {
      id: `cns-${crypto.randomUUID().slice(0, 10)}`,
      name: parsed.data.name,
      email: normalizedEmail,
      passwordHash: hashPassword(parsed.data.password),
      active: true,
      createdByAdminId: req.user!.sub,
      createdAt: new Date().toISOString(),
    };
    await repo.createCounsellorAccount(account);

    if (process.env.ALLOW_LEGACY_COUNSELLOR_PASSCODE !== 'true') {
      await Promise.all([
        repo.setLegacyCounsellorRetired(true),
        repo.clearPasscodeHash('counsellor'),
      ]);
    }

    if (parsed.data.sendWelcomeEmail) {
      const portalUrl = `${resolveAppBaseUrl(req)}/counsellor`;
      await sendEmail({
        to: normalizedEmail,
        subject: 'Your PathFinder Counsellor Account is Ready',
        text: [
          `Hello ${account.name},`,
          '',
          'An administrator has created your individual PathFinder counsellor login.',
          `Sign-in email: ${normalizedEmail}`,
          `Counsellor Portal: ${portalUrl}`,
          '',
          'Please obtain your initial password directly from your administrator and update it after signing in.',
        ].join('\n'),
        html: `<p>Hello ${escapeHtml(account.name)},</p><p>An administrator has created your individual PathFinder counsellor login.</p><p><strong>Sign-in email:</strong> ${escapeHtml(normalizedEmail)}<br/><strong>Counsellor Portal:</strong> <a href="${escapeHtml(portalUrl)}">${escapeHtml(portalUrl)}</a></p><p>Please obtain your initial password directly from your administrator and update it after signing in.</p>`,
      }).catch(() => {});
    }

    await recordAuditEvent(repo, req, {
      action: 'counsellor.create',
      targetType: 'counsellor_account',
      targetId: account.id,
      summary: `Created counsellor account for ${account.name} (${account.email}).`,
      metadata: {
        email: account.email,
        welcomeEmailSent: Boolean(parsed.data.sendWelcomeEmail),
      },
    });

    const transition = await getCounsellorAuthStatus(repo);
    res.status(201).json({
      counsellor: stripCounsellorHash(account),
      transition,
    });
  });

  app.patch('/api/admin/counsellors/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const parsed = adminUpdateCounsellorSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid counsellor update.' });
      return;
    }

    const repo = getStoreRepository();
    const existing = await repo.findCounsellorById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Counsellor account not found.' });
      return;
    }

    if (parsed.data.email) {
      const normalizedEmail = parsed.data.email.trim().toLowerCase();
      if (normalizedEmail !== existing.email.toLowerCase()) {
        const conflict = await repo.findCounsellorByEmail(normalizedEmail);
        if (conflict) {
          res.status(409).json({ error: 'Another counsellor account already uses this email.' });
          return;
        }
      }
    }

    const updated = await repo.updateCounsellorAccount(req.params.id, {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.email !== undefined ? { email: parsed.data.email.trim().toLowerCase() } : {}),
      ...(parsed.data.active !== undefined ? { active: parsed.data.active } : {}),
      ...(parsed.data.password ? { passwordHash: hashPassword(parsed.data.password) } : {}),
    });

    if (!updated) {
      res.status(404).json({ error: 'Counsellor account not found.' });
      return;
    }

    const changedParts: string[] = [];
    if (parsed.data.name !== undefined && parsed.data.name !== existing.name) changedParts.push('name');
    if (parsed.data.email !== undefined && parsed.data.email.trim().toLowerCase() !== existing.email) changedParts.push('email');
    if (parsed.data.active !== undefined) changedParts.push(parsed.data.active ? 'activated' : 'deactivated');
    if (parsed.data.password) changedParts.push('password reset');

    await recordAuditEvent(repo, req, {
      action: 'counsellor.update',
      targetType: 'counsellor_account',
      targetId: updated.id,
      summary: `Updated counsellor ${updated.name} (${changedParts.join(', ') || 'profile'}).`,
      metadata: {
        email: updated.email,
        active: updated.active,
        passwordReset: Boolean(parsed.data.password),
      },
    });

    res.json({ counsellor: stripCounsellorHash(updated) });
  });

  app.delete('/api/admin/counsellors/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    const existing = await repo.findCounsellorById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Counsellor account not found.' });
      return;
    }
    const deleted = await repo.deleteCounsellorAccount(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Counsellor account not found.' });
      return;
    }
    await recordAuditEvent(repo, req, {
      action: 'counsellor.delete',
      targetType: 'counsellor_account',
      targetId: req.params.id,
      summary: `Removed counsellor account ${existing.name} (${existing.email}).`,
      metadata: { email: existing.email },
    });
    const transition = await getCounsellorAuthStatus(repo);
    res.json({ deleted: true, id: req.params.id, transition });
  });

  app.post('/api/admin/counsellors/retire-legacy', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    await Promise.all([
      repo.setLegacyCounsellorRetired(true),
      repo.clearPasscodeHash('counsellor'),
    ]);
    await recordAuditEvent(repo, req, {
      action: 'counsellor.retire_legacy',
      targetType: 'counsellor_auth',
      summary: 'Retired legacy shared counsellor passcode.',
    });
    const transition = await getCounsellorAuthStatus(repo);
    res.json({ retired: true, transition });
  });

  app.post('/api/admin/careers', requireAdmin, async (req, res) => {
    const parsed = adminCreateCareerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid career payload.' });
      return;
    }

    const d = parsed.data;
    const slug = d.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    const id = `${slug}-${crypto.randomUUID().slice(0, 4)}`;

    const newCareer: CareerItem = {
      id,
      title: d.title,
      category: d.category,
      stream: d.stream,
      summary: d.summary,
      dayInTheLife:
        d.dayInTheLife ||
        `Daily work in ${d.title} blends problem solving, collaboration, and domain tools in ${d.stream}.`,
      whyStudentsLoveIt: `Added by curriculum admin for ${d.stream} exploration.`,
      eligibility: d.eligibility,
      recommendedSubjects: [d.stream],
      interestTags: d.coreSkills.slice(0, 4).map((s) => s.toLowerCase()),
      riasecCodes: d.riasecCodes && d.riasecCodes.length ? d.riasecCodes : ['I', 'R'],
      requiredDegree: d.requiredDegree,
      duration: d.duration,
      entranceExams: d.entranceExams,
      costRange: {
        publicOption: d.publicCost,
        privateOption: d.privateCost,
        budgetFit: d.budgetFit,
      },
      scholarships: d.scholarships,
      coreSkills: d.coreSkills,
      certifications: ['Institutionally Recommended Foundations'],
      freeLearningSources: [
        { title: 'SWAYAM / NPTEL Open Courses', provider: 'Ministry of Education', url: 'https://swayam.gov.in/' },
      ],
      industries: ['Emerging & Regional Sectors'],
      jobRoles: [`Junior ${d.title} Specialist`],
      outlookNote: 'Reviewed and published by institution administrator.',
      sourceUrls: d.sourceUrls && d.sourceUrls.length ? d.sourceUrls : ['https://www.ncs.gov.in/', 'https://swayam.gov.in/'],
      lastVerified: new Date().toISOString().slice(0, 7),
      roadmapSteps: [
        {
          phase: 'School Foundation',
          title: `Prepare ${d.stream} Fundamentals`,
          timeline: 'Class 11–12',
          actions: [`Review eligibility: ${d.eligibility}`, `Track exam dates: ${d.entranceExams.join(', ')}`],
        },
        {
          phase: 'Degree & Skills',
          title: d.requiredDegree,
          timeline: d.duration,
          actions: d.coreSkills.slice(0, 3).map((skill) => `Build practical competence in ${skill}`),
        },
      ],
      alternativePathways: [
        {
          title: d.alternativeTitle,
          whenToChoose: d.alternativeWhen,
          duration: d.duration,
          estimatedCost: d.alternativeCost,
          steps: ['Start with an affordable public degree or diploma', 'Build core portfolio skills via open coursework'],
        },
      ],
    };

    const repo = getStoreRepository();
    await repo.createCustomCareer(newCareer);
    await recordAuditEvent(repo, req as AuthenticatedRequest, {
      action: 'career.create',
      targetType: 'career',
      targetId: newCareer.id,
      summary: `Added career: ${newCareer.title}.`,
    });
    res.status(201).json({ career: newCareer });
  });

  app.patch('/api/admin/careers/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const parsed = adminUpdateCareerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid career update payload.' });
      return;
    }

    const repo = getStoreRepository();
    const existing = (await repo.getEffectiveCareers()).find((c) => c.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Career not found.' });
      return;
    }

    const d = parsed.data;
    const updated: CareerItem = {
      ...existing,
      ...(d.title ? { title: d.title } : {}),
      ...(d.category ? { category: d.category } : {}),
      ...(d.stream ? { stream: d.stream } : {}),
      ...(d.summary ? { summary: d.summary } : {}),
      ...(d.dayInTheLife ? { dayInTheLife: d.dayInTheLife } : {}),
      ...(d.eligibility ? { eligibility: d.eligibility } : {}),
      ...(d.requiredDegree ? { requiredDegree: d.requiredDegree } : {}),
      ...(d.duration ? { duration: d.duration } : {}),
      ...(d.entranceExams ? { entranceExams: d.entranceExams } : {}),
      ...(d.scholarships ? { scholarships: d.scholarships } : {}),
      ...(d.coreSkills ? { coreSkills: d.coreSkills } : {}),
      ...(d.riasecCodes ? { riasecCodes: d.riasecCodes } : {}),
      costRange: {
        publicOption: d.publicCost || existing.costRange.publicOption,
        privateOption: d.privateCost || existing.costRange.privateOption,
        budgetFit: d.budgetFit || existing.costRange.budgetFit,
      },
      lastVerified: new Date().toISOString().slice(0, 7),
    };

    await repo.saveCareerUpdate(existing.id, updated);
    await recordAuditEvent(repo, req, {
      action: 'career.update',
      targetType: 'career',
      targetId: updated.id,
      summary: `Updated career: ${updated.title}.`,
    });
    res.json({ career: updated });
  });

  app.delete('/api/admin/careers/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    const existing = (await repo.getEffectiveCareers()).find((c) => c.id === req.params.id);
    await repo.deleteCareer(req.params.id);
    await recordAuditEvent(repo, req, {
      action: 'career.delete',
      targetType: 'career',
      targetId: req.params.id,
      summary: `Removed career${existing ? `: ${existing.title}` : ` (${req.params.id})`}.`,
    });
    res.json({ deleted: true, id: req.params.id });
  });

  // Admin Colleges CRUD
  app.post('/api/admin/colleges', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const parsed = adminCollegeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid college payload.' });
      return;
    }
    const d = parsed.data;
    const item: CollegeItem = {
      id: `col-${crypto.randomUUID().slice(0, 8)}`,
      name: d.name,
      state: d.state,
      type: d.type,
      courses: d.courses,
      acceptedExams: d.acceptedExams,
      feeLevel: d.feeLevel,
      feeRange: d.feeRange,
      nirfRank: d.nirfRank || 'Verify on NIRF portal',
      sourceUrl: d.sourceUrl,
      lastVerified: d.lastVerified || new Date().toISOString().slice(0, 7),
    };
    const repo = getStoreRepository();
    await repo.createCustomCollege(item);
    await recordAuditEvent(repo, req, {
      action: 'college.create',
      targetType: 'college',
      targetId: item.id,
      summary: `Added college: ${item.name}.`,
    });
    res.status(201).json({ college: item });
  });

  app.patch('/api/admin/colleges/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const parsed = adminCollegeSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid college update.' });
      return;
    }
    const repo = getStoreRepository();
    const existing = (await repo.getEffectiveColleges()).find((c) => c.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'College not found.' });
      return;
    }
    const updated: CollegeItem = { ...existing, ...parsed.data };
    await repo.saveCollegeUpdate(existing.id, updated);
    await recordAuditEvent(repo, req, {
      action: 'college.update',
      targetType: 'college',
      targetId: updated.id,
      summary: `Updated college: ${updated.name}.`,
    });
    res.json({ college: updated });
  });

  app.delete('/api/admin/colleges/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    const existing = (await repo.getEffectiveColleges()).find((c) => c.id === req.params.id);
    await repo.deleteCollege(req.params.id);
    await recordAuditEvent(repo, req, {
      action: 'college.delete',
      targetType: 'college',
      targetId: req.params.id,
      summary: `Removed college${existing ? `: ${existing.name}` : ` (${req.params.id})`}.`,
    });
    res.json({ deleted: true, id: req.params.id });
  });

  // Admin Scholarships CRUD
  app.post('/api/admin/scholarships', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const parsed = adminScholarshipSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid scholarship payload.' });
      return;
    }
    const d = parsed.data;
    const item: ScholarshipItem = {
      id: `sch-${crypto.randomUUID().slice(0, 8)}`,
      name: d.name,
      provider: d.provider,
      eligibility: {
        category: d.category,
        incomeLimit: d.incomeLimit,
        state: d.state,
        classLevel: d.classLevel,
      },
      amount: d.amount,
      officialUrl: d.officialUrl,
      lastVerified: d.lastVerified || new Date().toISOString().slice(0, 7),
    };
    const repo = getStoreRepository();
    await repo.createCustomScholarship(item);
    await recordAuditEvent(repo, req, {
      action: 'scholarship.create',
      targetType: 'scholarship',
      targetId: item.id,
      summary: `Added scholarship: ${item.name}.`,
    });
    res.status(201).json({ scholarship: item });
  });

  app.patch('/api/admin/scholarships/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const parsed = adminScholarshipSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid scholarship update.' });
      return;
    }
    const repo = getStoreRepository();
    const existing = (await repo.getEffectiveScholarships()).find((s) => s.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Scholarship not found.' });
      return;
    }
    const d = parsed.data;
    const updated: ScholarshipItem = {
      ...existing,
      ...(d.name ? { name: d.name } : {}),
      ...(d.provider ? { provider: d.provider } : {}),
      ...(d.amount ? { amount: d.amount } : {}),
      ...(d.officialUrl ? { officialUrl: d.officialUrl } : {}),
      ...(d.lastVerified ? { lastVerified: d.lastVerified } : {}),
      eligibility: {
        category: d.category || existing.eligibility.category,
        incomeLimit: d.incomeLimit || existing.eligibility.incomeLimit,
        state: d.state || existing.eligibility.state,
        classLevel: d.classLevel || existing.eligibility.classLevel,
      },
    };
    await repo.saveScholarshipUpdate(existing.id, updated);
    await recordAuditEvent(repo, req, {
      action: 'scholarship.update',
      targetType: 'scholarship',
      targetId: updated.id,
      summary: `Updated scholarship: ${updated.name}.`,
    });
    res.json({ scholarship: updated });
  });

  app.delete('/api/admin/scholarships/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    const existing = (await repo.getEffectiveScholarships()).find((s) => s.id === req.params.id);
    await repo.deleteScholarship(req.params.id);
    await recordAuditEvent(repo, req, {
      action: 'scholarship.delete',
      targetType: 'scholarship',
      targetId: req.params.id,
      summary: `Removed scholarship${existing ? `: ${existing.name}` : ` (${req.params.id})`}.`,
    });
    res.json({ deleted: true, id: req.params.id });
  });

  // Admin Exams CRUD
  app.post('/api/admin/exams', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const parsed = adminExamSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid exam payload.' });
      return;
    }
    const d = parsed.data;
    const item: ExamItem = {
      id: `exam-${crypto.randomUUID().slice(0, 8)}`,
      name: d.name,
      conductingBody: d.conductingBody,
      eligibility: d.eligibility,
      officialUrl: d.officialUrl,
      applicationWindow: d.applicationWindow,
      relatedCareers: d.relatedCareers,
      lastVerified: d.lastVerified || new Date().toISOString().slice(0, 7),
    };
    const repo = getStoreRepository();
    await repo.createCustomExam(item);
    await recordAuditEvent(repo, req, {
      action: 'exam.create',
      targetType: 'exam',
      targetId: item.id,
      summary: `Added entrance exam: ${item.name}.`,
    });
    res.status(201).json({ exam: item });
  });

  app.patch('/api/admin/exams/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const parsed = adminExamSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid exam update.' });
      return;
    }
    const repo = getStoreRepository();
    const existing = (await repo.getEffectiveExams()).find((e) => e.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Exam not found.' });
      return;
    }
    const updated: ExamItem = { ...existing, ...parsed.data };
    await repo.saveExamUpdate(existing.id, updated);
    await recordAuditEvent(repo, req, {
      action: 'exam.update',
      targetType: 'exam',
      targetId: updated.id,
      summary: `Updated entrance exam: ${updated.name}.`,
    });
    res.json({ exam: updated });
  });

  app.delete('/api/admin/exams/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    const existing = (await repo.getEffectiveExams()).find((e) => e.id === req.params.id);
    await repo.deleteExam(req.params.id);
    await recordAuditEvent(repo, req, {
      action: 'exam.delete',
      targetType: 'exam',
      targetId: req.params.id,
      summary: `Removed entrance exam${existing ? `: ${existing.name}` : ` (${req.params.id})`}.`,
    });
    res.json({ deleted: true, id: req.params.id });
  });

  // --- Public Curated Directories (Careers, Colleges, Scholarships, Exams) ---
  app.get('/api/careers', async (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const budget = typeof req.query.budget === 'string' ? req.query.budget.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const repo = getStoreRepository();
    const filtered = (await repo.getEffectiveCareers()).filter((c) => {
      if (category && category !== 'All' && c.category !== category) return false;
      if (budget && budget !== 'all' && c.costRange.budgetFit !== budget) return false;
      if (q) {
        const haystack = [
          c.title,
          c.summary,
          c.stream,
          c.category,
          ...(c.interestTags || []),
          ...(c.coreSkills || []),
          ...(c.entranceExams || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    res.json({ careers: filtered });
  });

  app.post('/api/careers/:id/view', viewLimiter, async (req, res) => {
    const id = req.params.id;
    const repo = getStoreRepository();
    const valid = (await repo.getEffectiveCareers()).some((c) => c.id === id);
    if (!valid) {
      res.status(404).json({ error: 'Career not found.' });
      return;
    }
    const views = await repo.incrementCareerView(id);
    res.json({ id, views });
  });

  app.get('/api/colleges', async (req, res) => {
    const repo = getStoreRepository();
    const colleges = filterColleges(await repo.getEffectiveColleges(), {
      exam: typeof req.query.exam === 'string' ? req.query.exam : '',
      state: typeof req.query.state === 'string' ? req.query.state : '',
      feeLevel: typeof req.query.feeLevel === 'string' ? req.query.feeLevel : '',
      type: typeof req.query.type === 'string' ? req.query.type : '',
      q: typeof req.query.q === 'string' ? req.query.q : '',
    });
    res.json({ colleges });
  });

  app.get('/api/scholarships', async (req, res) => {
    const repo = getStoreRepository();
    const scholarships = filterScholarships(await repo.getEffectiveScholarships(), {
      category: typeof req.query.category === 'string' ? req.query.category : '',
      state: typeof req.query.state === 'string' ? req.query.state : '',
      classLevel: typeof req.query.classLevel === 'string' ? req.query.classLevel : '',
      q: typeof req.query.q === 'string' ? req.query.q : '',
    });
    res.json({ scholarships });
  });

  app.get('/api/exams', async (req, res) => {
    const repo = getStoreRepository();
    const exams = filterExams(await repo.getEffectiveExams(), {
      careerId: typeof req.query.careerId === 'string' ? req.query.careerId : '',
      q: typeof req.query.q === 'string' ? req.query.q : '',
    });
    res.json({ exams });
  });

  app.get('/api/smart-matches', requireAuth, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    const [profile, careers, colleges, scholarships, exams] = await Promise.all([
      repo.getStudentProfile(req.user!.sub),
      repo.getEffectiveCareers(),
      repo.getEffectiveColleges(),
      repo.getEffectiveScholarships(),
      repo.getEffectiveExams(),
    ]);

    const profileCtx = profile || {};
    res.json({
      colleges: rankCollegesForStudent(colleges, profileCtx, careers),
      scholarships: rankScholarshipsForStudent(scholarships, profileCtx),
      exams: rankExamsForStudent(exams, profileCtx, careers),
    });
  });

  // --- Courses Directory, Recommendations, Comparison Engine, Reviews & Assistant ---
  const resolveOptionalStudentProfile = async (req: express.Request): Promise<Partial<StudentProfile> | null> => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) return null;
    const payload = verifyAuthToken(header.slice('Bearer '.length).trim());
    if (!payload?.sub) return null;
    const repo = getStoreRepository();
    return repo.getStudentProfile(payload.sub);
  };

  app.get('/api/courses', async (req, res) => {
    const repo = getStoreRepository();
    const courses = filterCourses(await repo.getEffectiveCourses(), {
      level: typeof req.query.level === 'string' ? req.query.level : '',
      categoryTag: typeof req.query.categoryTag === 'string' ? req.query.categoryTag : '',
      budget: typeof req.query.budget === 'string' ? req.query.budget : '',
      stream: typeof req.query.stream === 'string' ? req.query.stream : '',
      careerId: typeof req.query.careerId === 'string' ? req.query.careerId : '',
      q: typeof req.query.q === 'string' ? req.query.q : '',
    });
    res.json({ courses });
  });

  app.get('/api/courses/recommendations', async (req, res) => {
    const repo = getStoreRepository();
    const [profile, courses, careers] = await Promise.all([
      resolveOptionalStudentProfile(req),
      repo.getEffectiveCourses(),
      repo.getEffectiveCareers(),
    ]);
    const effectiveProfile: Partial<StudentProfile> = profile || {
      grade: typeof req.query.grade === 'string' ? req.query.grade : 'Class 11',
      stream: typeof req.query.stream === 'string' ? req.query.stream : 'Undecided',
      budgetTier: sanitizeBudgetTier(req.query.budgetTier),
    };
    const recommendations = getCategorizedCourseRecommendations(courses, effectiveProfile, careers);
    res.json({ recommendations });
  });

  app.post('/api/courses/compare', async (req, res) => {
    const parsed = courseCompareSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid course comparison input.' });
      return;
    }
    const { courseAId, courseBId, profile: bodyProfile } = parsed.data;
    if (courseAId === courseBId) {
      res.status(400).json({ error: 'Please select two different courses to compare side by side.' });
      return;
    }

    const repo = getStoreRepository();
    const [authProfile, courses, careers] = await Promise.all([
      resolveOptionalStudentProfile(req),
      repo.getEffectiveCourses(),
      repo.getEffectiveCareers(),
    ]);

    const courseA = courses.find((c) => c.id === courseAId);
    const courseB = courses.find((c) => c.id === courseBId);
    if (!courseA || !courseB) {
      res.status(404).json({ error: 'One or both selected courses could not be found.' });
      return;
    }

    const effectiveProfile = authProfile || bodyProfile || {};
    const comparison = compareCoursesPersonalized(courseA, courseB, effectiveProfile, careers);
    res.json({ comparison });
  });

  app.post('/api/courses/assistant', requireAuth, authAndAiLimiter, async (req: AuthenticatedRequest, res) => {
    const parsed = courseAssistantSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid course question.' });
      return;
    }
    const repo = getStoreRepository();
    const [profile, courses, careers] = await Promise.all([
      repo.getStudentProfile(req.user!.sub),
      repo.getEffectiveCourses(),
      repo.getEffectiveCareers(),
    ]);
    const courseA = parsed.data.courseAId ? courses.find((c) => c.id === parsed.data.courseAId) : undefined;
    const courseB = parsed.data.courseBId ? courses.find((c) => c.id === parsed.data.courseBId) : undefined;

    if (parsed.data.offlineFallback || !hasConfiguredGeminiKey()) {
      res.json(
        buildCourseAssistantFallback({
          question: parsed.data.question,
          courses,
          careers,
          profile: profile || undefined,
          courseA,
          courseB,
        })
      );
      return;
    }

    const reply = await generateCourseAssistantResponse({
      question: parsed.data.question,
      courses,
      careers,
      profile: profile || undefined,
      courseA,
      courseB,
      language: parsed.data.language || profile?.preferredLanguage || 'en',
    });
    res.json(reply);
  });

  app.get('/api/courses/:id/reviews', async (req, res) => {
    const repo = getStoreRepository();
    const courses = await repo.getEffectiveCourses();
    if (!courses.some((c) => c.id === req.params.id)) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    const reviews = await repo.listCourseReviews(req.params.id);
    res.json({ reviews });
  });

  app.post('/api/courses/:id/reviews', requireAuth, authAndAiLimiter, async (req: AuthenticatedRequest, res) => {
    const parsed = courseReviewCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid course review.' });
      return;
    }
    const repo = getStoreRepository();
    const [courses, profile] = await Promise.all([
      repo.getEffectiveCourses(),
      repo.getStudentProfile(req.user!.sub),
    ]);
    if (!courses.some((c) => c.id === req.params.id)) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }

    const firstName = (profile?.name || req.user!.name || 'Student').split(' ')[0];
    const review: CourseReview = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      courseId: req.params.id,
      authorDisplay: `${firstName} (${profile?.grade || 'Verified Account'})`,
      reviewerType: parsed.data.reviewerType,
      sourceLabel: 'User-Submitted PathFinder Review (Unverified Peer Opinion)',
      verifiedSource: false,
      rating: parsed.data.rating,
      pros: parsed.data.pros || '',
      cons: parsed.data.cons || '',
      comment: parsed.data.comment,
      createdAt: new Date().toISOString(),
    };
    await repo.createCourseReview(review);
    res.status(201).json({ review });
  });

  app.post('/api/colleges/compare', async (req, res) => {
    const parsed = collegeCompareSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid college comparison input.' });
      return;
    }
    const { collegeAId, collegeBId, profile: bodyProfile } = parsed.data;
    if (collegeAId === collegeBId) {
      res.status(400).json({ error: 'Please select two different colleges to compare side by side.' });
      return;
    }

    const repo = getStoreRepository();
    const [authProfile, colleges, careers, scholarships] = await Promise.all([
      resolveOptionalStudentProfile(req),
      repo.getEffectiveColleges(),
      repo.getEffectiveCareers(),
      repo.getEffectiveScholarships(),
    ]);

    const collegeA = colleges.find((c) => c.id === collegeAId);
    const collegeB = colleges.find((c) => c.id === collegeBId);
    if (!collegeA || !collegeB) {
      res.status(404).json({ error: 'One or both selected colleges could not be found.' });
      return;
    }

    const comparison = compareCollegesPersonalized(
      collegeA,
      collegeB,
      authProfile || bodyProfile || {},
      careers,
      scholarships
    );
    res.json({ comparison });
  });

  // --- Saved Comparison History & Anonymized Shareable Reports ---
  app.get('/api/comparisons', requireAuth, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    const comparisons = await repo.listComparisonsByStudent(req.user!.sub);
    res.json({ comparisons });
  });

  app.get('/api/comparisons/shared/:shareId', async (req, res) => {
    const repo = getStoreRepository();
    const record = await repo.findComparisonByShareId(req.params.shareId);
    if (!record) {
      res.status(404).json({ error: 'Shared comparison report not found.' });
      return;
    }
    // Strip studentId before returning read-only snapshot
    const { studentId: _omit, ...publicSnapshot } = record;
    res.json({ comparison: publicSnapshot });
  });

  app.post('/api/comparisons', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = saveComparisonSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid comparison save payload.' });
      return;
    }

    const { type, itemAId, itemBId, notes } = parsed.data;
    if (itemAId === itemBId) {
      res.status(400).json({ error: 'Cannot save comparison of an item with itself.' });
      return;
    }

    const repo = getStoreRepository();
    const profile = (await repo.getStudentProfile(req.user!.sub)) || {};
    const careers = await repo.getEffectiveCareers();

    let saved: SavedComparison | null = null;
    if (type === 'course') {
      const courses = await repo.getEffectiveCourses();
      const courseA = courses.find((c) => c.id === itemAId);
      const courseB = courses.find((c) => c.id === itemBId);
      if (!courseA || !courseB) {
        res.status(404).json({ error: 'Selected courses not found.' });
        return;
      }
      const snapshot = compareCoursesPersonalized(courseA, courseB, profile, careers);
      saved = {
        id: `cmp-${crypto.randomUUID().slice(0, 8)}`,
        studentId: req.user!.sub,
        shareId: `pf-${crypto.randomBytes(5).toString('hex')}`,
        type: 'course',
        itemAId,
        itemBId,
        itemATitle: courseA.name,
        itemBTitle: courseB.name,
        summaryHeadline: snapshot.personalizedRecommendation.headline,
        notes: notes || '',
        snapshot,
        createdAt: new Date().toISOString(),
      };
    } else {
      const [colleges, scholarships] = await Promise.all([
        repo.getEffectiveColleges(),
        repo.getEffectiveScholarships(),
      ]);
      const collegeA = colleges.find((c) => c.id === itemAId);
      const collegeB = colleges.find((c) => c.id === itemBId);
      if (!collegeA || !collegeB) {
        res.status(404).json({ error: 'Selected colleges not found.' });
        return;
      }
      const snapshot = compareCollegesPersonalized(collegeA, collegeB, profile, careers, scholarships);
      saved = {
        id: `cmp-${crypto.randomUUID().slice(0, 8)}`,
        studentId: req.user!.sub,
        shareId: `pf-${crypto.randomBytes(5).toString('hex')}`,
        type: 'college',
        itemAId,
        itemBId,
        itemATitle: collegeA.name,
        itemBTitle: collegeB.name,
        summaryHeadline: snapshot.personalizedRecommendation.headline,
        notes: notes || '',
        snapshot,
        createdAt: new Date().toISOString(),
      };
    }

    await repo.createComparison(saved);
    res.status(201).json({ comparison: saved });
  });

  app.delete('/api/comparisons/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    const existing = await repo.findComparisonById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Saved comparison not found.' });
      return;
    }
    if (existing.studentId !== req.user!.sub) {
      res.status(403).json({ error: 'You can only delete your own saved comparisons.' });
      return;
    }
    await repo.deleteComparison(req.params.id);
    res.json({ deleted: true, id: req.params.id });
  });

  // --- Personalized Student Dashboard Aggregation ---
  app.get('/api/dashboard', requireAuth, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    const [profile, careers, courses, colleges, exams, roadmaps, comparisons] = await Promise.all([
      repo.getStudentProfile(req.user!.sub),
      repo.getEffectiveCareers(),
      repo.getEffectiveCourses(),
      repo.getEffectiveColleges(),
      repo.getEffectiveExams(),
      repo.listRoadmapsByStudent(req.user!.sub),
      repo.listComparisonsByStudent(req.user!.sub),
    ]);

    const safeProfile: Partial<StudentProfile> = profile || {};
    const careerMap = new Map(careers.map((c) => [c.id, c]));
    const courseMap = new Map(courses.map((c) => [c.id, c]));
    const collegeMap = new Map(colleges.map((c) => [c.id, c]));

    const recommendedCourses = getCategorizedCourseRecommendations(courses, safeProfile, careers);

    const recentlyExploredCareers = (safeProfile.recentlyViewedCareers || [])
      .map((id) => careerMap.get(id))
      .filter(Boolean) as CareerItem[];
    const recentlyViewedCourses = (safeProfile.recentlyViewedCourses || [])
      .map((id) => courseMap.get(id))
      .filter(Boolean) as import('./src/types/pathfinder').CourseItem[];
    const savedCourses = (safeProfile.savedCourseIds || [])
      .map((id) => courseMap.get(id))
      .filter(Boolean) as import('./src/types/pathfinder').CourseItem[];
    const savedColleges = (safeProfile.savedCollegeIds || [])
      .map((id) => collegeMap.get(id))
      .filter(Boolean) as CollegeItem[];

    const scoredCareers = rankCareersRuleBased(careers, {
      subjects: safeProfile.subjects || [],
      interests: safeProfile.interests || [],
      budgetTier: sanitizeBudgetTier(safeProfile.budgetTier),
      riasecTopThree: safeProfile.riasecResult?.topThree,
    }).slice(0, 6);

    const recommendedCareers = scoredCareers.map((entry: { career: CareerItem; score: number }) => ({
      career: entry.career,
      matchScore: entry.score,
      matchReason: `Aligned with ${entry.career.stream} stream, ${entry.career.category} track, and ${entry.career.costRange.budgetFit} budget fit.`,
    }));

    const completionChecks = [
      Boolean(safeProfile.name && safeProfile.name.trim().length > 1),
      Boolean(safeProfile.grade),
      Boolean(safeProfile.stream && safeProfile.stream !== 'Undecided'),
      Boolean(safeProfile.state),
      (safeProfile.subjects || []).length > 0,
      (safeProfile.interests || []).length > 0,
      Boolean(safeProfile.riasecResult),
      (safeProfile.shortlistedCareerIds || []).length > 0 || savedCourses.length > 0,
    ];
    const profileCompletionPercent = Math.round(
      (completionChecks.filter(Boolean).length / completionChecks.length) * 100
    );

    const courseComparisons = comparisons.filter((c) => c.type === 'course');
    const collegeComparisons = comparisons.filter((c) => c.type === 'college');

    let totalSteps = 0;
    let completedSteps = 0;
    for (const rm of roadmaps) {
      totalSteps += rm.steps.length;
      completedSteps += (rm.completedSteps || []).length;
    }
    const overallRoadmapPercent = totalSteps === 0 ? 0 : Math.round((completedSteps / totalSteps) * 100);

    const skillProgress = safeProfile.skillProgress || {};
    const trackedCareerIds = Array.from(
      new Set([...(safeProfile.shortlistedCareerIds || []), ...Object.keys(skillProgress)])
    );
    const byCareer = trackedCareerIds
      .map((cid) => {
        const car = careerMap.get(cid);
        if (!car) return null;
        const done = (skillProgress[cid] || []).filter((s) => car.coreSkills.includes(s));
        const total = car.coreSkills.length || 1;
        return {
          careerId: cid,
          careerTitle: car.title,
          readinessPercent: Math.round((done.length / total) * 100),
          completedCount: done.length,
          totalCount: car.coreSkills.length,
        };
      })
      .filter(Boolean) as StudentDashboardSummary['overallSkillReadiness']['byCareer'];

    const averagePercent =
      byCareer.length === 0
        ? 0
        : Math.round(byCareer.reduce((acc, item) => acc + item.readinessPercent, 0) / byCareer.length);

    const savedExamSet = new Set(safeProfile.savedExamIds || []);
    const upcomingExams = rankExamsForStudent(exams, safeProfile, careers)
      .slice(0, 6)
      .map((entry) => ({
        ...entry,
        isSaved: savedExamSet.has(entry.item.id),
      }));

    const personalizedSuggestions: StudentDashboardSummary['personalizedSuggestions'] = [];
    if (!safeProfile.riasecResult) {
      personalizedSuggestions.push({
        id: 'sug-riasec',
        title: 'Complete the 30-Question Career Interest Quiz',
        description: 'Unlock RIASEC personality alignment across course comparisons and degree recommendations.',
        actionLabel: 'Take RIASEC Quiz',
        actionPath: '/quiz',
      });
    }
    if (courseComparisons.length === 0) {
      personalizedSuggestions.push({
        id: 'sug-compare',
        title: 'Compare Two Degree Courses Side by Side',
        description: 'Evaluate fees, eligibility, practical learning, and career scope (e.g., BCA vs B.Sc. Computer Science).',
        actionLabel: 'Compare Courses',
        actionPath: '/compare-courses',
      });
    }
    if ((safeProfile.shortlistedCareerIds || []).length === 0) {
      personalizedSuggestions.push({
        id: 'sug-careers',
        title: 'Shortlist 1–2 Target Careers',
        description: 'Link careers to matching degrees, entrance exams, and personalized roadmaps.',
        actionLabel: 'Explore Careers',
        actionPath: '/careers',
      });
    }
    if (roadmaps.length === 0) {
      personalizedSuggestions.push({
        id: 'sug-roadmap',
        title: 'Generate Your First Career & Degree Roadmap',
        description: 'Turn a shortlisted career into stage-by-stage milestones with projects and affordable alternatives.',
        actionLabel: 'Open Roadmap',
        actionPath: '/roadmap',
      });
    }
    if (savedCourses.length === 0) {
      personalizedSuggestions.push({
        id: 'sug-wishlist',
        title: 'Bookmark Courses & Colleges You Like',
        description: 'Save courses and institutions to track fees, eligibility, and entrance deadlines in one place.',
        actionLabel: 'Browse Courses',
        actionPath: '/courses',
      });
    }

    const summary: StudentDashboardSummary = {
      profile,
      profileCompletionPercent,
      recommendedCourses,
      recommendedCareers,
      recentlyExploredCareers,
      recentlyViewedCourses,
      savedCourses,
      savedColleges,
      courseComparisons,
      collegeComparisons,
      savedRoadmaps: roadmaps,
      overallRoadmapProgress: {
        totalSteps,
        completedSteps,
        percent: overallRoadmapPercent,
      },
      overallSkillReadiness: {
        trackedCareers: byCareer.length,
        averagePercent,
        byCareer,
      },
      upcomingExams,
      personalizedSuggestions: personalizedSuggestions.slice(0, 4),
    };

    res.json({ dashboard: summary });
  });

  // --- Rule-Based Career Matching + Gemini Explanation (with explicit fallback) ---
  app.post('/api/recommendations', requireAuth, authAndAiLimiter, async (req: AuthenticatedRequest, res) => {
    const parsed = recommendationRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile input.' });
      return;
    }

    const d = parsed.data;
    const repo = getStoreRepository();
    const careersCatalog = await repo.getEffectiveCareers();
    const scored = rankCareersRuleBased(careersCatalog, {
      subjects: d.subjects || [],
      interests: d.interests || [],
      budgetTier: sanitizeBudgetTier(d.budgetTier),
      riasecTopThree: d.riasecResult?.topThree,
    });

    const profileContext = {
      grade: d.grade || 'Class 11',
      stream: d.stream || 'Undecided',
      subjects: d.subjects || [],
      interests: d.interests || [],
      hobbies: d.hobbies || [],
      budgetTier: sanitizeBudgetTier(d.budgetTier),
      constraints: d.constraints || '',
      riasecResult: d.riasecResult
        ? {
            topThree: d.riasecResult.topThree as [any, any, any],
            scores: (d.riasecResult.scores || { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 }) as any,
            completedAt: d.riasecResult.completedAt || '',
          }
        : undefined,
    };

    if (d.offlineFallback || !hasConfiguredGeminiKey()) {
      res.json({
        recommendations: buildRuleBasedRecommendationsFallback(profileContext, scored),
        fallbackUsed: true,
      });
      return;
    }

    try {
      const recommendations = await generatePersonalizedRecommendations(profileContext, scored);
      res.json({
        recommendations,
        fallbackUsed: recommendations.some((r) => Boolean(r.fallbackUsed)),
      });
    } catch (err) {
      console.warn('Gemini recommendations fallback activated:', err instanceof Error ? err.message : err);
      res.json({
        recommendations: buildRuleBasedRecommendationsFallback(profileContext, scored),
        fallbackUsed: true,
      });
    }
  });

  // --- AI Career Chatbot & Persistent Chat History ---
  app.get('/api/chat/history', requireAuth, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    const messages = await repo.getChatHistory(req.user!.sub);
    res.json({ messages });
  });

  app.delete('/api/chat/history', requireAuth, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    await repo.clearChatHistory(req.user!.sub);
    res.json({ cleared: true });
  });

  app.post('/api/chat', requireAuth, authAndAiLimiter, async (req: AuthenticatedRequest, res) => {
    const parsed = chatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid chat input.' });
      return;
    }

    const d = parsed.data;
    const language = d.language || 'en';
    const safeguard = classifySafeguardingSignals(d.message);
    const repo = getStoreRepository();
    const now = new Date().toISOString();

    const persistTurn = async (payload: {
      reply: string;
      suggestedCareerIds: string[];
      flaggedForHuman: boolean;
      flagReason?: string;
      fallbackUsed?: boolean;
    }) => {
      const studentMsg: ChatMessage = {
        id: `m-${crypto.randomUUID().slice(0, 8)}`,
        sender: 'student',
        text: d.message,
        timestamp: now,
      };
      const assistantMsg: ChatMessage = {
        id: `m-${crypto.randomUUID().slice(0, 8)}`,
        sender: 'assistant',
        text: payload.reply,
        timestamp: new Date().toISOString(),
        suggestedCareers: payload.suggestedCareerIds,
        flaggedForHuman: payload.flaggedForHuman,
        flagReason: payload.flagReason,
        fallbackUsed: payload.fallbackUsed,
      };
      await repo.appendChatMessages(req.user!.sub, [studentMsg, assistantMsg], Boolean(d.comfortMode));
    };

    // CRITICAL SAFETY RULE: For URGENT distress/safety messages, skip Gemini completely!
    if (safeguard.priority === 'URGENT') {
      const urgentReply = buildUrgentSafeguardingChatReply(language);
      await persistTurn({
        reply: urgentReply.reply,
        suggestedCareerIds: urgentReply.suggestedCareerIds,
        flaggedForHuman: true,
        flagReason: safeguard.reason,
        fallbackUsed: false,
      });
      res.json({
        reply: urgentReply.reply,
        suggestedCareerIds: urgentReply.suggestedCareerIds,
        followUpQuestions: urgentReply.followUpQuestions,
        flaggedForHuman: true,
        flagReason: safeguard.reason,
        priority: 'URGENT',
        fallbackUsed: false,
      });
      return;
    }

    const catalog = await repo.getEffectiveCareers();
    const profileCtx = {
      grade: d.profile?.grade,
      stream: d.profile?.stream,
      subjects: d.profile?.subjects,
      interests: d.profile?.interests,
      budgetTier: sanitizeBudgetTier(d.profile?.budgetTier),
      constraints: d.profile?.constraints,
      riasecResult: d.profile?.riasecResult
        ? {
            topThree: d.profile.riasecResult.topThree as [any, any, any],
            scores: (d.profile.riasecResult.scores || { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 }) as any,
            completedAt: d.profile.riasecResult.completedAt || '',
          }
        : undefined,
    };

    if (d.offlineFallback || !hasConfiguredGeminiKey()) {
      const offline = buildRuleBasedChatFallback({
        message: d.message,
        comfortMode: Boolean(d.comfortMode),
        profile: profileCtx,
        catalog,
        language,
      });
      const safeReply = ensureHelplineSupportInReply(offline.reply, safeguard.priority, language);
      await persistTurn({
        reply: safeReply,
        suggestedCareerIds: offline.suggestedCareerIds,
        flaggedForHuman: safeguard.flaggedForHuman,
        flagReason: safeguard.flaggedForHuman ? safeguard.reason : undefined,
        fallbackUsed: offline.fallbackUsed,
      });
      res.json({
        ...offline,
        reply: safeReply,
        flaggedForHuman: safeguard.flaggedForHuman,
        flagReason: safeguard.flaggedForHuman ? safeguard.reason : undefined,
        priority: safeguard.priority,
      });
      return;
    }

    try {
      const aiResult = await generateCareerChatResponse({
        message: d.message,
        history: d.history || [],
        comfortMode: Boolean(d.comfortMode),
        profile: profileCtx,
        catalog,
        language,
      });

      const safeReply = ensureHelplineSupportInReply(aiResult.reply, safeguard.priority, language);
      await persistTurn({
        reply: safeReply,
        suggestedCareerIds: aiResult.suggestedCareerIds,
        flaggedForHuman: safeguard.flaggedForHuman,
        flagReason: safeguard.flaggedForHuman ? safeguard.reason : undefined,
        fallbackUsed: aiResult.fallbackUsed,
      });
      res.json({
        reply: safeReply,
        suggestedCareerIds: aiResult.suggestedCareerIds,
        followUpQuestions: aiResult.followUpQuestions,
        flaggedForHuman: safeguard.flaggedForHuman,
        flagReason: safeguard.flaggedForHuman ? safeguard.reason : undefined,
        priority: safeguard.priority,
        fallbackUsed: aiResult.fallbackUsed,
      });
    } catch (err) {
      console.warn('Gemini chat fallback activated:', err instanceof Error ? err.message : err);
      const offline = buildRuleBasedChatFallback({
        message: d.message,
        comfortMode: Boolean(d.comfortMode),
        profile: profileCtx,
        catalog,
        language,
      });
      const safeReply = ensureHelplineSupportInReply(offline.reply, safeguard.priority, language);
      await persistTurn({
        reply: safeReply,
        suggestedCareerIds: offline.suggestedCareerIds,
        flaggedForHuman: safeguard.flaggedForHuman,
        flagReason: safeguard.flaggedForHuman ? safeguard.reason : undefined,
        fallbackUsed: offline.fallbackUsed,
      });
      res.json({
        ...offline,
        reply: safeReply,
        flaggedForHuman: safeguard.flaggedForHuman,
        flagReason: safeguard.flaggedForHuman ? safeguard.reason : undefined,
        priority: safeguard.priority,
      });
    }
  });

  app.post('/api/chat/stream', requireAuth, authAndAiLimiter, async (req: AuthenticatedRequest, res) => {
    const parsed = chatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid chat input.' });
      return;
    }

    const d = parsed.data;
    const language = d.language || 'en';
    const safeguard = classifySafeguardingSignals(d.message);
    const repo = getStoreRepository();
    const now = new Date().toISOString();

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    const persistTurn = async (payload: {
      reply: string;
      suggestedCareerIds: string[];
      flaggedForHuman: boolean;
      flagReason?: string;
      fallbackUsed?: boolean;
    }) => {
      const studentMsg: ChatMessage = {
        id: `m-${crypto.randomUUID().slice(0, 8)}`,
        sender: 'student',
        text: d.message,
        timestamp: now,
      };
      const assistantMsg: ChatMessage = {
        id: `m-${crypto.randomUUID().slice(0, 8)}`,
        sender: 'assistant',
        text: payload.reply,
        timestamp: new Date().toISOString(),
        suggestedCareers: payload.suggestedCareerIds,
        flaggedForHuman: payload.flaggedForHuman,
        flagReason: payload.flagReason,
        fallbackUsed: payload.fallbackUsed,
      };
      await repo.appendChatMessages(req.user!.sub, [studentMsg, assistantMsg], Boolean(d.comfortMode));
    };

    // CRITICAL SAFETY RULE: For URGENT distress/safety messages, skip Gemini completely!
    if (safeguard.priority === 'URGENT') {
      const urgentReply = buildUrgentSafeguardingChatReply(language);
      await persistTurn({
        reply: urgentReply.reply,
        suggestedCareerIds: urgentReply.suggestedCareerIds,
        flaggedForHuman: true,
        flagReason: safeguard.reason,
        fallbackUsed: false,
      });
      sendEvent({
        type: 'done',
        reply: urgentReply.reply,
        suggestedCareerIds: urgentReply.suggestedCareerIds,
        followUpQuestions: urgentReply.followUpQuestions,
        flaggedForHuman: true,
        flagReason: safeguard.reason,
        priority: 'URGENT',
        fallbackUsed: false,
      });
      res.end();
      return;
    }

    const catalog = await repo.getEffectiveCareers();
    const profileCtx = {
      grade: d.profile?.grade,
      stream: d.profile?.stream,
      subjects: d.profile?.subjects,
      interests: d.profile?.interests,
      budgetTier: sanitizeBudgetTier(d.profile?.budgetTier),
      constraints: d.profile?.constraints,
      riasecResult: d.profile?.riasecResult
        ? {
            topThree: d.profile.riasecResult.topThree as [any, any, any],
            scores: (d.profile.riasecResult.scores || { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 }) as any,
            completedAt: d.profile.riasecResult.completedAt || '',
          }
        : undefined,
    };

    if (d.offlineFallback || !hasConfiguredGeminiKey()) {
      const offline = buildRuleBasedChatFallback({
        message: d.message,
        comfortMode: Boolean(d.comfortMode),
        profile: profileCtx,
        catalog,
        language,
      });
      const safeReply = ensureHelplineSupportInReply(offline.reply, safeguard.priority, language);
      await persistTurn({
        reply: safeReply,
        suggestedCareerIds: offline.suggestedCareerIds,
        flaggedForHuman: safeguard.flaggedForHuman,
        flagReason: safeguard.flaggedForHuman ? safeguard.reason : undefined,
        fallbackUsed: offline.fallbackUsed,
      });
      sendEvent({
        type: 'done',
        ...offline,
        reply: safeReply,
        flaggedForHuman: safeguard.flaggedForHuman,
        flagReason: safeguard.flaggedForHuman ? safeguard.reason : undefined,
        priority: safeguard.priority,
      });
      res.end();
      return;
    }

    let streamedChars = 0;
    const result = await streamCareerChatResponse(
      {
        message: d.message,
        history: d.history || [],
        comfortMode: Boolean(d.comfortMode),
        profile: profileCtx,
        catalog,
        language,
      },
      (textChunk) => {
        streamedChars += textChunk.length;
        sendEvent({ type: 'chunk', text: textChunk });
      }
    );

    const safeReply = ensureHelplineSupportInReply(result.reply, safeguard.priority, language);
    await persistTurn({
      reply: safeReply,
      suggestedCareerIds: result.suggestedCareerIds,
      flaggedForHuman: safeguard.flaggedForHuman,
      flagReason: safeguard.flaggedForHuman ? safeguard.reason : undefined,
      fallbackUsed: result.fallbackUsed,
    });

    sendEvent({
      type: 'done',
      reply: safeReply,
      suggestedCareerIds: result.suggestedCareerIds,
      followUpQuestions: result.followUpQuestions,
      flaggedForHuman: safeguard.flaggedForHuman,
      flagReason: safeguard.flaggedForHuman ? safeguard.reason : undefined,
      priority: safeguard.priority,
      fallbackUsed: result.fallbackUsed,
      streamedChars,
    });
    res.end();
  });

  // --- Roadmaps & Progress Tracking ---
  app.get('/api/roadmaps', requireAuth, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    const mine = await repo.listRoadmapsByStudent(req.user!.sub);
    res.json({ roadmaps: mine });
  });

  app.post('/api/roadmaps', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = roadmapCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid roadmap request.' });
      return;
    }

    const repo = getStoreRepository();
    const career = (await repo.getEffectiveCareers()).find((c) => c.id === parsed.data.careerId);
    if (!career) {
      res.status(404).json({ error: 'Selected career was not found in the catalog.' });
      return;
    }

    const includeAlternative = Boolean(parsed.data.includeAlternative);
    const allCourses = await repo.getEffectiveCourses();
    const linkedCourses = allCourses
      .filter((c) => c.relatedCareerIds.includes(career.id))
      .slice(0, 3)
      .map((c) => c.name);

    const steps = career.roadmapSteps.map((st, idx) => {
      const isSchoolStage = idx === 0;
      const isDegreeStage = idx === 1;
      return {
        ...st,
        qualification:
          st.qualification ||
          (isSchoolStage ? career.eligibility : isDegreeStage ? career.requiredDegree : `Career readiness (${career.jobRoles[0] || career.title})`),
        recommendedCourses:
          st.recommendedCourses ||
          (isSchoolStage
            ? [`Build ${career.recommendedSubjects.slice(0, 2).join(' & ')} fundamentals`]
            : linkedCourses.length > 0
              ? linkedCourses
              : [career.requiredDegree]),
        skillsToDevelop:
          st.skillsToDevelop ||
          career.coreSkills.slice(idx * 2, idx * 2 + 3).length > 0
            ? career.coreSkills.slice(idx * 2, idx * 2 + 3)
            : career.coreSkills.slice(0, 3),
        projectsToComplete:
          st.projectsToComplete ||
          (isSchoolStage
            ? [`Complete 1 introductory mini-project or portfolio piece in ${career.recommendedSubjects[0] || career.stream}`]
            : [`Build 2 documented real-world projects using ${career.coreSkills.slice(0, 2).join(' & ')}`]),
        certifications: st.certifications || career.certifications.slice(0, 2),
        examPrep:
          st.examPrep ||
          (isSchoolStage || isDegreeStage ? career.entranceExams.slice(0, 3) : ['Portfolio / Internship Interview Prep']),
        affordableAlternative:
          st.affordableAlternative ||
          (career.alternativePathways[0]
            ? `${career.alternativePathways[0].title} (${career.alternativePathways[0].estimatedCost})`
            : career.costRange.publicOption),
      };
    });

    if (includeAlternative && career.alternativePathways[0]) {
      const alt = career.alternativePathways[0];
      steps.push({
        phase: 'Alternative / Budget-Friendly Route',
        title: alt.title,
        timeline: `${alt.duration} (${alt.estimatedCost})`,
        actions: alt.steps,
        qualification: alt.title,
        recommendedCourses: linkedCourses,
        skillsToDevelop: career.coreSkills.slice(0, 3),
        projectsToComplete: [`Build a practical portfolio project using ${career.coreSkills[0] || career.stream}`],
        certifications: career.certifications.slice(0, 2),
        examPrep: career.entranceExams.slice(0, 2),
        affordableAlternative: `${alt.whenToChoose} — ${alt.estimatedCost}`,
      });
    }

    const saved: SavedRoadmap = {
      id: `rm-${crypto.randomUUID().slice(0, 8)}`,
      studentId: req.user!.sub,
      careerId: career.id,
      careerTitle: career.title,
      customNote: parsed.data.customNote || '',
      includeAlternative,
      steps,
      completedSteps: [],
      createdAt: new Date().toISOString(),
    };

    await repo.createRoadmap(saved);
    res.status(201).json({ roadmap: saved });
  });

  app.patch('/api/roadmaps/:id/progress', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = roadmapProgressSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid progress payload.' });
      return;
    }

    const repo = getStoreRepository();
    const existing = await repo.findRoadmapById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Roadmap not found.' });
      return;
    }
    if (existing.studentId !== req.user!.sub) {
      res.status(403).json({ error: 'You can only update your own saved roadmaps.' });
      return;
    }

    const updated = await repo.updateRoadmapCompletedSteps(req.params.id, parsed.data.completedSteps);
    res.json({ roadmap: updated });
  });

  // --- Student Counsellor Requests ---
  app.get('/api/requests/mine', requireAuth, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    const mine = await repo.listCounsellorRequestsByStudent(req.user!.sub);
    res.json({ requests: mine });
  });

  app.post('/api/requests', requireAuth, authAndAiLimiter, async (req: AuthenticatedRequest, res) => {
    const parsed = counsellorRequestCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid support request.' });
      return;
    }

    const repo = getStoreRepository();
    if (await isParentConsentBlockedForUser(repo, req.user!.sub, req.user!.role)) {
      res.status(403).json({
        error:
          'Parent or guardian email confirmation is required for students under 18 before sending counsellor requests. For immediate free support, call Tele-MANAS (14416 / 1800-891-4416) or Childline (1098).',
        code: 'PARENT_CONSENT_REQUIRED',
        helplines: PARENT_CONSENT_HELPLINES,
      });
      return;
    }

    const { studentNote, selectedCareerTitle } = parsed.data;
    const isAnonymous = Boolean(parsed.data.isAnonymous);
    const recentMessages = parsed.data.recentMessages || [];

    const combinedText = [studentNote, ...recentMessages.map((m) => m.text)].join(' ');
    const baseline = classifySafeguardingSignals(combinedText);
    const baselinePriority: PriorityLevel =
      baseline.priority === 'URGENT' || baseline.priority === 'ELEVATED'
        ? baseline.priority
        : 'STANDARD';

    let aiSummary = `${selectedCareerTitle ? `Context: ${selectedCareerTitle}. ` : ''}${studentNote.slice(0, 240)}`;
    let priority: PriorityLevel = baselinePriority;
    let priorityReason = baseline.reason;

    if (baselinePriority !== 'URGENT' && hasConfiguredGeminiKey()) {
      try {
        const aiBrief = await generateCounsellorSummaryWithAI({
          studentNote,
          selectedCareerTitle,
          recentMessages,
          baselinePriority,
          knownIdentifiers: [req.user!.name].filter(Boolean),
        });
        aiSummary = aiBrief.summary;
        priority = aiBrief.priority;
        priorityReason = aiBrief.reason;
      } catch (err) {
        console.warn('Counsellor summary AI fallback used:', err instanceof Error ? err.message : err);
      }
    }

    const safeguardRef = `SFG-${crypto.randomInt(1000, 9999)}`;
    const now = new Date().toISOString();

    const newReq: CounsellorRequest = {
      id: `req-${crypto.randomUUID().slice(0, 8)}`,
      studentId: req.user!.sub,
      studentDisplay: isAnonymous ? `Anonymous Student (${safeguardRef})` : `${req.user!.name}`,
      isAnonymous,
      safeguardRef,
      selectedCareerTitle,
      studentNote,
      aiSummary,
      priority,
      priorityReason,
      status: 'Open',
      createdAt: now,
      updatedAt: now,
      messages: [
        {
          id: `msg-${crypto.randomUUID().slice(0, 8)}`,
          sender: 'student',
          text: studentNote,
          timestamp: now,
        },
      ],
      actionItems: [],
    };

    await repo.createCounsellorRequest(newReq);
    res.status(201).json({ request: newReq });
  });

  app.post('/api/requests/:id/reply', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = replyMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reply.' });
      return;
    }

    const repo = getStoreRepository();
    if (await isParentConsentBlockedForUser(repo, req.user!.sub, req.user!.role)) {
      res.status(403).json({
        error:
          'Parent or guardian email confirmation is required before messaging a counsellor. For immediate free support, call Tele-MANAS (14416 / 1800-891-4416) or Childline (1098).',
        code: 'PARENT_CONSENT_REQUIRED',
        helplines: PARENT_CONSENT_HELPLINES,
      });
      return;
    }

    const record = await repo.findCounsellorRequestById(req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Request not found.' });
      return;
    }
    if (record.studentId !== req.user!.sub) {
      res.status(403).json({ error: 'You can only reply to your own counselling requests.' });
      return;
    }

    const now = new Date().toISOString();
    const updated = await repo.appendCounsellorMessage(req.params.id, {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      sender: 'student',
      text: parsed.data.text,
      timestamp: now,
    });
    res.json({ request: updated });
  });

  app.patch('/api/requests/:id/action-items/:itemId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = studentActionItemToggleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid action item toggle.' });
      return;
    }

    const repo = getStoreRepository();
    const record = await repo.findCounsellorRequestById(req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Request not found.' });
      return;
    }
    if (record.studentId !== req.user!.sub) {
      res.status(403).json({ error: 'You can only update your own action items.' });
      return;
    }

    const items = (record.actionItems || []).map((item) =>
      item.id === req.params.itemId ? { ...item, completed: parsed.data.completed } : item
    );
    const updated = await repo.updateCounsellorRequest(req.params.id, { actionItems: items });
    res.json({ request: updated });
  });

  // --- Appointments (Student Booking + Counsellor Slot Management) ---
  app.get('/api/appointments', requireAuth, async (req: AuthenticatedRequest, res) => {
    const repo = getStoreRepository();
    const slots = await repo.listAppointmentSlots();
    const isCounsellor = req.user!.role === 'counsellor';
    const sanitized = slots.map((slot) => {
      if (isCounsellor || slot.bookedByStudentId === req.user!.sub) {
        return slot;
      }
      return {
        id: slot.id,
        counsellorName: slot.counsellorName,
        dateLabel: slot.dateLabel,
        timeLabel: slot.timeLabel,
        mode: slot.mode,
        status: slot.status,
        createdAt: slot.createdAt,
      };
    });
    res.json({ slots: sanitized });
  });

  app.post('/api/appointments/:id/book', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = appointmentSlotBookSchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid appointment booking.' });
      return;
    }

    const repo = getStoreRepository();
    if (await isParentConsentBlockedForUser(repo, req.user!.sub, req.user!.role)) {
      res.status(403).json({
        error:
          'Parent or guardian email confirmation is required for students under 18 before booking appointments. For immediate free support, call Tele-MANAS (14416 / 1800-891-4416) or Childline (1098).',
        code: 'PARENT_CONSENT_REQUIRED',
        helplines: PARENT_CONSENT_HELPLINES,
      });
      return;
    }

    const display = parsed.data.isAnonymous
      ? `Anonymous Student (SFG-${crypto.randomInt(1000, 9999)})`
      : req.user!.name;
    const booked = await repo.bookAppointmentSlot(
      req.params.id,
      req.user!.sub,
      display,
      parsed.data.studentNote
    );
    if (!booked) {
      res.status(409).json({ error: 'Appointment slot is unavailable or already booked.' });
      return;
    }
    const userRecord = await repo.findUserById(req.user!.sub);
    if (userRecord?.notificationPreferences?.emailRemindersOptIn) {
      await dispatchRemindersForUser(repo, userRecord, {
        baseUrl: resolveAppBaseUrl(req),
        scope: 'appointments',
      }).catch(() => {});
    }
    res.json({ slot: booked });
  });

  // --- Protected Counsellor Dashboard & Analytics ---
  app.get('/api/counsellor/requests', requireActiveCounsellor, async (_req, res) => {
    const repo = getStoreRepository();
    const rank: Record<PriorityLevel, number> = { URGENT: 0, ELEVATED: 1, STANDARD: 2 };
    const sorted = [...(await repo.listAllCounsellorRequests())].sort(
      (a, b) => rank[a.priority] - rank[b.priority]
    );
    res.json({ requests: sorted });
  });

  app.get('/api/counsellor/analytics', requireActiveCounsellor, async (_req, res) => {
    const repo = getStoreRepository();
    const [requests, careers, careerViews] = await Promise.all([
      repo.listAllCounsellorRequests(),
      repo.getEffectiveCareers(),
      repo.getCareerViews(),
    ]);
    const titleMap = new Map(careers.map((c) => [c.id, c.title]));

    const weekCounts: Record<string, number> = {};
    for (const r of requests) {
      const wk = getIsoWeekLabel(r.createdAt);
      weekCounts[wk] = (weekCounts[wk] || 0) + 1;
    }
    const requestsPerWeek = Object.entries(weekCounts)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([week, count]) => ({ week, count }));

    const priorityCounts = {
      URGENT: requests.filter((r) => r.priority === 'URGENT').length,
      ELEVATED: requests.filter((r) => r.priority === 'ELEVATED').length,
      STANDARD: requests.filter((r) => r.priority === 'STANDARD').length,
    };

    const statusCounts = {
      Open: requests.filter((r) => r.status === 'Open').length,
      'In Review': requests.filter((r) => r.status === 'In Review').length,
      'Follow-up Scheduled': requests.filter((r) => r.status === 'Follow-up Scheduled').length,
      Resolved: requests.filter((r) => r.status === 'Resolved').length,
    };

    const topExploredCareers = Object.entries(careerViews)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 6)
      .map(([id, views]) => ({
        id,
        title: titleMap.get(id) || id,
        views,
      }));

    res.json({
      totalRequests: requests.length,
      requestsPerWeek,
      priorityCounts,
      statusCounts,
      topExploredCareers,
    });
  });

  app.patch('/api/counsellor/requests/:id', requireActiveCounsellor, async (req: AuthenticatedRequest, res) => {
    const parsed = counsellorRequestUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid case update.' });
      return;
    }

    const repo = getStoreRepository();
    const updated = await repo.updateCounsellorRequest(req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Counsellor request not found.' });
      return;
    }
    const changedFields: string[] = [];
    if (parsed.data.status) changedFields.push(`status=${parsed.data.status}`);
    if (parsed.data.priority) changedFields.push(`priority=${parsed.data.priority}`);
    if (parsed.data.aiSummary) changedFields.push('summary edited');
    await recordAuditEvent(repo, req, {
      action: 'case.update',
      targetType: 'counsellor_case',
      targetId: updated.id,
      summary: `Updated case ${updated.safeguardRef} (${changedFields.join(', ') || 'details'}).`,
      metadata: {
        safeguardRef: updated.safeguardRef,
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(parsed.data.priority ? { priority: parsed.data.priority } : {}),
      },
    });
    res.json({ request: updated });
  });

  app.post('/api/counsellor/requests/:id/reply', requireActiveCounsellor, async (req: AuthenticatedRequest, res) => {
    const parsed = replyMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reply.' });
      return;
    }

    const repo = getStoreRepository();
    const record = await repo.findCounsellorRequestById(req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Counsellor request not found.' });
      return;
    }

    const now = new Date().toISOString();
    const updated = await repo.appendCounsellorMessage(
      req.params.id,
      {
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        sender: 'counsellor',
        text: parsed.data.text,
        timestamp: now,
      },
      record.status === 'Open' ? 'Follow-up Scheduled' : undefined
    );
    await recordAuditEvent(repo, req, {
      action: 'case.reply',
      targetType: 'counsellor_case',
      targetId: record.id,
      summary: `Sent counsellor follow-up reply on case ${record.safeguardRef}.`,
      metadata: { safeguardRef: record.safeguardRef },
    });
    res.json({ request: updated });
  });

  app.post('/api/counsellor/requests/:id/action-items', requireActiveCounsellor, async (req: AuthenticatedRequest, res) => {
    const parsed = counsellorActionItemAddSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid action item.' });
      return;
    }

    const repo = getStoreRepository();
    const record = await repo.findCounsellorRequestById(req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Counsellor request not found.' });
      return;
    }

    const nextItem: CounsellorActionItem = {
      id: `act-${crypto.randomUUID().slice(0, 8)}`,
      text: parsed.data.text,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    const nextList = [...(record.actionItems || []), nextItem];
    const updated = await repo.updateCounsellorRequest(req.params.id, { actionItems: nextList });
    await recordAuditEvent(repo, req, {
      action: 'case.action_item_add',
      targetType: 'counsellor_case',
      targetId: record.id,
      summary: `Assigned roadmap action item on case ${record.safeguardRef}.`,
      metadata: { safeguardRef: record.safeguardRef },
    });
    res.status(201).json({ request: updated });
  });

  app.get('/api/counsellor/appointments', requireActiveCounsellor, async (_req, res) => {
    const repo = getStoreRepository();
    const slots = await repo.listAppointmentSlots();
    res.json({ slots });
  });

  app.post('/api/counsellor/appointments', requireActiveCounsellor, async (req: AuthenticatedRequest, res) => {
    const parsed = appointmentSlotCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid appointment slot.' });
      return;
    }

    const slot: AppointmentSlot = {
      id: `slot-${crypto.randomUUID().slice(0, 8)}`,
      counsellorName: parsed.data.counsellorName,
      dateLabel: parsed.data.dateLabel,
      timeLabel: parsed.data.timeLabel,
      mode: parsed.data.mode,
      status: 'Available',
      createdAt: new Date().toISOString(),
    };
    const repo = getStoreRepository();
    await repo.createAppointmentSlot(slot);
    await recordAuditEvent(repo, req, {
      action: 'appointment.create',
      targetType: 'appointment_slot',
      targetId: slot.id,
      summary: `Published appointment slot (${slot.dateLabel} · ${slot.timeLabel}).`,
      metadata: { mode: slot.mode },
    });
    res.status(201).json({ slot });
  });

  // --- Project Blueprint Docs & ZIP Export ---
  app.get('/api/blueprint', (_req, res) => {
    const docsDir = path.resolve(ROOT_DIR, 'docs');
    const docFiles = [
      { id: 'analysis', title: '01. Project Analysis & Gaps', file: '01-analysis-and-gaps.md' },
      { id: 'requirements', title: '02. Requirements Checklist', file: '03-requirements-checklist.md' },
      { id: 'architecture', title: '03. Architecture & Data Model', file: '04-architecture-and-data-model.md' },
      { id: 'api', title: '04. API Specification', file: '05-api-spec.md' },
      { id: 'guardrails', title: '05. AI Guardrails & Prompts', file: '06-ai-guardrails-and-prompts.md' },
      { id: 'verify', title: '06. Data to Verify', file: 'data-to-verify.md' },
      { id: 'evaluation', title: '07. Evaluation & SUS Templates', file: 'evaluation-template.md' },
      { id: 'literature', title: '08. Literature Survey Template', file: 'literature-survey-template.md' },
      { id: 'viva', title: '09. Testing, QA & Viva Guide', file: '04_Testing_QA_and_Viva_Guide.md' },
    ];
    const sections = docFiles
      .map((d) => {
        const target = path.resolve(docsDir, d.file);
        const content =
          target.startsWith(docsDir + path.sep) && fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
        return { id: d.id, title: d.title, file: d.file, content };
      })
      .filter((s) => s.content.length > 0);
    res.json({ sections });
  });

  app.get(
    '/api/export-zip',
    (req, res, next) => {
      if (process.env.NODE_ENV === 'production') {
        requireAdmin(req as AuthenticatedRequest, res, next);
        return;
      }
      next();
    },
    async (_req, res) => {
      try {
        const buffer = await buildProjectZipBuffer();
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', 'attachment; filename="PathFinder_Complete_Project.zip"');
        res.setHeader('Content-Length', String(buffer.length));
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).end(buffer);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to build ZIP package.';
        res.status(500).json({ error: msg });
      }
    }
  );

  if (!options.disableStaticZipAndVite) {
    if (process.env.NODE_ENV === 'production') {
      removeStaticProjectZipFromPublic();
    } else {
      // Pre-generate static ZIP in the background so port 3000 binds immediately
      void writeStaticProjectZipToPublic().catch((err) => {
        console.warn('Could not pre-generate static ZIP in public/:', err);
      });
    }

    // --- Vite Dev Middleware or Production Static Serving ---
    if (process.env.NODE_ENV !== 'production') {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path.resolve(ROOT_DIR, 'dist');
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  return app;
}

const isMainEntry =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainEntry) {
  createApp()
    .then((app) => {
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`PathFinder server listening on http://0.0.0.0:${PORT}`);
      });
      const baseUrl = process.env.APP_URL?.trim() || `http://localhost:${PORT}`;
      const timer = setInterval(() => {
        void dispatchRemindersForAllOptedInUsers(getStoreRepository(), baseUrl).catch((err) => {
          console.warn('[reminders] Periodic dispatch error:', err instanceof Error ? err.message : String(err));
        });
      }, 6 * 60 * 60 * 1000);
      timer.unref();
    })
    .catch((err) => {
      console.error('Failed to start PathFinder server:', err);
      process.exit(1);
    });
}
