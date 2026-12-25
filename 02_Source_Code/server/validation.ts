import { z } from 'zod';

export const budgetTierSchema = z.enum(['low', 'moderate', 'flexible']);
export const riasecCodeSchema = z.enum(['R', 'I', 'A', 'S', 'E', 'C']);
export const languageCodeSchema = z.enum(['en', 'hi', 'ta']);

export const careerCategorySchema = z.enum([
  'Traditional',
  'Emerging',
  'Creative & Design',
  'Healthcare & Impact',
  'Commerce & Policy',
  'Vocational & Skilled Trades',
]);

const baseOnboardingFields = {
  consentAccepted: z.literal(true, {
    error: 'Please accept the privacy and data minimization notice before starting.',
  }),
  isUnder18: z.boolean().optional(),
  parentConsentAccepted: z.boolean().optional(),
  parentEmail: z.string().trim().email('Valid parent or guardian email is required.').max(120).optional(),
  name: z.string().trim().max(80).optional(),
  grade: z.string().trim().max(30).optional(),
  stream: z.string().trim().max(60).optional(),
  state: z.string().trim().max(60).optional(),
  subjects: z.array(z.string().trim().max(60)).max(15).optional(),
  interests: z.array(z.string().trim().max(60)).max(15).optional(),
  hobbies: z.array(z.string().trim().max(60)).max(15).optional(),
  budgetTier: budgetTierSchema.optional(),
  constraints: z.string().trim().max(300).optional(),
  comfortMode: z.boolean().optional(),
  accessibilityMode: z.boolean().optional(),
  preferredLanguage: languageCodeSchema.optional(),
};

function enforceMinorParentConsent(
  data: { isUnder18?: boolean; parentConsentAccepted?: boolean },
  ctx: z.RefinementCtx
) {
  const under18 = data.isUnder18 ?? true;
  if (under18 && data.parentConsentAccepted !== true) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['parentConsentAccepted'],
      message:
        'For students under 18, parent or guardian consent is required under DPDP Act 2023 guidelines.',
    });
  }
}

export const guestAuthSchema = z.object(baseOnboardingFields).superRefine(enforceMinorParentConsent);

export const studentRegisterSchema = z
  .object({
    ...baseOnboardingFields,
    name: z.string().trim().min(1, 'Name is required.').max(80),
    email: z.string().trim().email('Valid email address is required.').max(120),
    password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  })
  .superRefine((data, ctx) => {
    enforceMinorParentConsent(data, ctx);
    const under18 = data.isUnder18 ?? true;
    if (under18) {
      if (!data.parentEmail) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['parentEmail'],
          message: 'A parent or guardian email address is required for students under 18.',
        });
      } else if (data.parentEmail.toLowerCase() === data.email.toLowerCase()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['parentEmail'],
          message: 'Parent or guardian email must be different from your student email.',
        });
      }
    }
  });

export const studentLoginSchema = z.object({
  email: z.string().trim().email('Valid email address is required.').max(120),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const passcodeSchema = z.object({
  passcode: z.string().trim().min(6, 'Passcode must be at least 6 characters.').max(128),
});

export const passcodeLoginSchema = z.object({
  passcode: z.string().trim().min(1, 'Passcode is required.').max(128),
});

export const counsellorLoginSchema = z
  .object({
    email: z.string().trim().email('Valid counsellor email is required.').max(120).optional(),
    password: z.string().min(1, 'Password is required.').max(128).optional(),
    passcode: z.string().trim().min(1, 'Passcode is required.').max(128).optional(),
  })
  .superRefine((data, ctx) => {
    const hasEmailAuth = Boolean(data.email || data.password);
    const hasPasscode = Boolean(data.passcode);
    if (hasEmailAuth && (!data.email || !data.password)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: !data.email ? ['email'] : ['password'],
        message: 'Both counsellor email and password are required.',
      });
    } else if (!hasEmailAuth && !hasPasscode) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['email'],
        message: 'Counsellor email and password are required.',
      });
    }
  });

export const counsellorChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.').max(128),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

export const adminCreateCounsellorSchema = z.object({
  name: z.string().trim().min(2, 'Counsellor name must be at least 2 characters.').max(80),
  email: z.string().trim().email('Valid counsellor email is required.').max(120),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  sendWelcomeEmail: z.boolean().optional(),
});

export const adminUpdateCounsellorSchema = z
  .object({
    name: z.string().trim().min(2, 'Counsellor name must be at least 2 characters.').max(80).optional(),
    email: z.string().trim().email('Valid counsellor email is required.').max(120).optional(),
    active: z.boolean().optional(),
    password: z.string().min(8, 'Password must be at least 8 characters.').max(128).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: 'At least one field to update must be provided.',
  });

export const auditLogQuerySchema = z.object({
  actorRole: z.enum(['admin', 'counsellor']).optional(),
  targetType: z
    .enum([
      'counsellor_account',
      'counsellor_auth',
      'career',
      'college',
      'scholarship',
      'exam',
      'counsellor_case',
      'appointment_slot',
    ])
    .optional(),
  q: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const riasecSubmitSchema = z.object({
  answers: z.record(z.string(), z.number().min(1).max(5)),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.').max(128),
  newPassword: z.string().min(6, 'New password must be at least 6 characters.').max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email address is required.').max(120),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Invalid or expired reset token.').max(256),
  newPassword: z.string().min(6, 'New password must be at least 6 characters.').max(128),
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(16, 'Invalid or expired verification token.').max(256),
});

export const resendVerificationSchema = z.object({
  email: z.string().trim().email('Valid email address is required.').max(120).optional(),
});

export const confirmParentConsentSchema = z.object({
  token: z.string().trim().min(16, 'Invalid or expired parent confirmation token.').max(256),
});

export const requestParentConsentSchema = z.object({
  parentEmail: z.string().trim().email('Valid parent or guardian email is required.').max(120).optional(),
});

export const profilePreferencesSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  comfortMode: z.boolean().optional(),
  accessibilityMode: z.boolean().optional(),
  preferredLanguage: languageCodeSchema.optional(),
  themeMode: z.enum(['light', 'dark']).optional(),
  notificationPreferences: z
    .object({
      examDeadlines: z.boolean(),
      roadmapReminders: z.boolean(),
      counsellorUpdates: z.boolean(),
      emailRemindersOptIn: z.boolean().optional(),
    })
    .optional(),
  customSkills: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  grade: z.string().trim().max(30).optional(),
  stream: z.string().trim().max(60).optional(),
  state: z.string().trim().max(60).optional(),
  subjects: z.array(z.string().trim().max(60)).max(15).optional(),
  interests: z.array(z.string().trim().max(60)).max(15).optional(),
  hobbies: z.array(z.string().trim().max(60)).max(15).optional(),
  budgetTier: budgetTierSchema.optional(),
  constraints: z.string().trim().max(300).optional(),
  shortlistedCareerIds: z.array(z.string().trim().max(80)).max(25).optional(),
  savedExamIds: z.array(z.string().trim().max(80)).max(25).optional(),
  savedCourseIds: z.array(z.string().trim().max(80)).max(30).optional(),
  savedCollegeIds: z.array(z.string().trim().max(80)).max(30).optional(),
  skillProgress: z.record(z.string().max(80), z.array(z.string().trim().max(80)).max(20)).optional(),
});

export const reminderDispatchSchema = z.object({
  scope: z.enum(['all', 'exams', 'appointments']).optional(),
});

export const toggleShortlistSchema = z.object({
  careerId: z.string().trim().min(1).max(80).optional(),
  careerIds: z.array(z.string().trim().max(80)).max(25).optional(),
});

export const toggleSavedExamSchema = z.object({
  examId: z.string().trim().min(1).max(80).optional(),
  examIds: z.array(z.string().trim().max(80)).max(25).optional(),
});

export const toggleSavedCourseSchema = z.object({
  courseId: z.string().trim().min(1).max(80).optional(),
  courseIds: z.array(z.string().trim().max(80)).max(30).optional(),
});

export const toggleSavedCollegeSchema = z.object({
  collegeId: z.string().trim().min(1).max(80).optional(),
  collegeIds: z.array(z.string().trim().max(80)).max(30).optional(),
});

export const recentViewSchema = z.object({
  kind: z.enum(['career', 'course', 'college']),
  itemId: z.string().trim().min(1).max(80),
});

export const skillProgressUpdateSchema = z.object({
  careerId: z.string().trim().min(1).max(80),
  completedSkills: z.array(z.string().trim().max(100)).max(25),
});

export const courseCompareSchema = z.object({
  courseAId: z.string().trim().min(1).max(80),
  courseBId: z.string().trim().min(1).max(80),
  profile: z
    .object({
      grade: z.string().max(30).optional(),
      stream: z.string().max(60).optional(),
      subjects: z.array(z.string().max(60)).max(15).optional(),
      interests: z.array(z.string().max(60)).max(15).optional(),
      hobbies: z.array(z.string().max(60)).max(15).optional(),
      budgetTier: budgetTierSchema.optional(),
      shortlistedCareerIds: z.array(z.string().max(80)).max(25).optional(),
      riasecResult: z
        .object({
          topThree: z.array(riasecCodeSchema).length(3),
          scores: z.record(z.string(), z.number()).optional(),
          completedAt: z.string().optional(),
        })
        .optional(),
    })
    .optional(),
});

export const collegeCompareSchema = z.object({
  collegeAId: z.string().trim().min(1).max(80),
  collegeBId: z.string().trim().min(1).max(80),
  profile: z
    .object({
      grade: z.string().max(30).optional(),
      stream: z.string().max(60).optional(),
      state: z.string().max(60).optional(),
      subjects: z.array(z.string().max(60)).max(15).optional(),
      interests: z.array(z.string().max(60)).max(15).optional(),
      budgetTier: budgetTierSchema.optional(),
      shortlistedCareerIds: z.array(z.string().max(80)).max(25).optional(),
    })
    .optional(),
});

export const saveComparisonSchema = z.object({
  type: z.enum(['course', 'college']),
  itemAId: z.string().trim().min(1).max(80),
  itemBId: z.string().trim().min(1).max(80),
  notes: z.string().trim().max(400).optional(),
});

export const courseReviewCreateSchema = z.object({
  reviewerType: z.enum(['Student', 'Alumni']).default('Student'),
  rating: z.number().int().min(1).max(5),
  pros: z.string().trim().max(220).optional(),
  cons: z.string().trim().max(220).optional(),
  comment: z.string().trim().min(8, 'Please write at least 8 characters for your review.').max(600),
});

export const courseAssistantSchema = z.object({
  question: z.string().trim().min(3, 'Please enter a course question.').max(600),
  courseAId: z.string().trim().max(80).optional(),
  courseBId: z.string().trim().max(80).optional(),
  language: languageCodeSchema.optional(),
  offlineFallback: z.boolean().optional(),
});

export const appointmentSlotCreateSchema = z.object({
  counsellorName: z.string().trim().min(2).max(100),
  dateLabel: z.string().trim().min(3).max(60),
  timeLabel: z.string().trim().min(3).max(60),
  mode: z.enum(['In-Person (School)', 'Audio / Video Call']),
});

export const appointmentSlotBookSchema = z.object({
  studentNote: z.string().trim().max(400).optional(),
  isAnonymous: z.boolean().optional(),
});

export const counsellorActionItemAddSchema = z.object({
  text: z.string().trim().min(3, 'Action item must be at least 3 characters.').max(300),
});

export const studentActionItemToggleSchema = z.object({
  completed: z.boolean(),
});

export const chatRequestSchema = z.object({
  message: z.string().trim().min(1, 'Message text cannot be empty.').max(2500),
  comfortMode: z.boolean().optional(),
  language: languageCodeSchema.optional(),
  offlineFallback: z.boolean().optional(),
  history: z
    .array(
      z.object({
        sender: z.enum(['student', 'assistant']),
        text: z.string().max(15000),
      })
    )
    .max(20)
    .optional(),
  profile: z
    .object({
      grade: z.string().max(30).optional(),
      stream: z.string().max(60).optional(),
      subjects: z.array(z.string().max(60)).max(15).optional(),
      interests: z.array(z.string().max(60)).max(15).optional(),
      budgetTier: budgetTierSchema.optional(),
      constraints: z.string().max(300).optional(),
      riasecResult: z
        .object({
          topThree: z.array(riasecCodeSchema).length(3),
          scores: z.record(z.string(), z.number()).optional(),
          completedAt: z.string().optional(),
        })
        .optional(),
    })
    .optional(),
});

export const recommendationRequestSchema = z.object({
  grade: z.string().max(30).optional(),
  stream: z.string().max(60).optional(),
  subjects: z.array(z.string().max(60)).max(15).optional(),
  interests: z.array(z.string().max(60)).max(15).optional(),
  hobbies: z.array(z.string().max(60)).max(15).optional(),
  budgetTier: budgetTierSchema.optional(),
  constraints: z.string().max(300).optional(),
  offlineFallback: z.boolean().optional(),
  riasecResult: z
    .object({
      topThree: z.array(riasecCodeSchema).length(3),
      scores: z.record(z.string(), z.number()).optional(),
      completedAt: z.string().optional(),
    })
    .optional(),
});

export const roadmapCreateSchema = z.object({
  careerId: z.string().trim().min(1).max(80),
  includeAlternative: z.boolean().optional(),
  customNote: z.string().trim().max(400).optional(),
});

export const roadmapProgressSchema = z.object({
  completedSteps: z.array(z.number().int().min(0).max(30)).max(30),
});

export const counsellorRequestCreateSchema = z.object({
  selectedCareerTitle: z.string().trim().max(120).optional(),
  studentNote: z
    .string()
    .trim()
    .min(10, 'Please share a brief note (at least 10 characters) describing what you would like help with.')
    .max(1500),
  isAnonymous: z.boolean().optional(),
  recentMessages: z
    .array(
      z.object({
        sender: z.string().max(30),
        text: z.string().max(15000),
      })
    )
    .max(12)
    .optional(),
});

export const counsellorRequestUpdateSchema = z.object({
  status: z.enum(['Open', 'In Review', 'Follow-up Scheduled', 'Resolved']).optional(),
  priority: z.enum(['URGENT', 'ELEVATED', 'STANDARD']).optional(),
  aiSummary: z.string().trim().min(5).max(1200).optional(),
});

export const replyMessageSchema = z.object({
  text: z.string().trim().min(1, 'Reply message cannot be empty.').max(1500),
});

export const adminCreateCareerSchema = z.object({
  title: z.string().trim().min(3).max(120),
  category: careerCategorySchema,
  stream: z.string().trim().min(2).max(100),
  summary: z.string().trim().min(15).max(600),
  dayInTheLife: z.string().trim().max(600).optional(),
  eligibility: z.string().trim().min(5).max(300),
  requiredDegree: z.string().trim().min(3).max(200),
  duration: z.string().trim().min(2).max(60),
  entranceExams: z.array(z.string().trim().max(60)).min(1).max(8),
  publicCost: z.string().trim().min(3).max(120),
  privateCost: z.string().trim().min(3).max(120),
  budgetFit: budgetTierSchema,
  scholarships: z.array(z.string().trim().max(120)).min(1).max(8),
  coreSkills: z.array(z.string().trim().max(80)).min(1).max(10),
  riasecCodes: z.array(riasecCodeSchema).min(1).max(3).optional(),
  sourceUrls: z.array(z.string().trim().max(300)).max(6).optional(),
  alternativeTitle: z.string().trim().min(3).max(120),
  alternativeWhen: z.string().trim().min(5).max(200),
  alternativeCost: z.string().trim().min(3).max(80),
});

export const adminUpdateCareerSchema = adminCreateCareerSchema.partial();

export const adminCollegeSchema = z.object({
  name: z.string().trim().min(3).max(160),
  state: z.string().trim().min(2).max(80),
  type: z.enum(['govt', 'private']),
  courses: z.array(z.string().trim().max(120)).min(1).max(12),
  acceptedExams: z.array(z.string().trim().max(80)).min(1).max(10),
  feeLevel: z.enum(['low', 'medium', 'high']),
  feeRange: z.string().trim().min(3).max(180),
  nirfRank: z.string().trim().max(100).optional(),
  sourceUrl: z.string().trim().url().max(300),
  lastVerified: z.string().trim().max(30).optional(),
});

export const adminScholarshipSchema = z.object({
  name: z.string().trim().min(3).max(180),
  provider: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(120),
  incomeLimit: z.string().trim().min(2).max(140),
  state: z.string().trim().min(2).max(80),
  classLevel: z.string().trim().min(2).max(140),
  amount: z.string().trim().min(2).max(180),
  officialUrl: z.string().trim().url().max(300),
  lastVerified: z.string().trim().max(30).optional(),
});

export const adminExamSchema = z.object({
  name: z.string().trim().min(2).max(140),
  conductingBody: z.string().trim().min(2).max(140),
  eligibility: z.string().trim().min(5).max(300),
  officialUrl: z.string().trim().url().max(300),
  applicationWindow: z.string().trim().min(4).max(200),
  relatedCareers: z.array(z.string().trim().max(80)).max(15),
  lastVerified: z.string().trim().max(30).optional(),
});
