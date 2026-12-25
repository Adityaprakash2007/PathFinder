import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { pathfinderApi } from '../api/client';
import { BudgetTier, StudentProfile } from '../types/pathfinder';

interface Props {
  initialProfile: Partial<StudentProfile>;
  onAuthenticated: (token: string, profile: StudentProfile) => void;
  onCancel?: () => void;
  defaultMode?: 'guest' | 'register' | 'login';
}

const SUBJECT_OPTIONS = [
  'Mathematics',
  'Biology',
  'Physics',
  'Chemistry',
  'Computer Science',
  'Accountancy',
  'Economics',
  'Psychology',
  'Fine Arts',
  'Geography',
  'English',
];

const INTEREST_OPTIONS = [
  'coding',
  'biology',
  'design',
  'math',
  'helping',
  'environment',
  'finance',
  'hardware',
  'storytelling',
  'research',
  'psychology',
  'policy',
];

export const StudentOnboardingPanel: React.FC<Props> = ({
  initialProfile,
  onAuthenticated,
  onCancel,
  defaultMode = 'guest',
}) => {
  const [mode, setMode] = useState<'guest' | 'register' | 'login'>(defaultMode);
  const [name, setName] = useState(initialProfile.name || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [grade, setGrade] = useState(initialProfile.grade || 'Class 11');
  const [stream, setStream] = useState(initialProfile.stream || 'Undecided');
  const [subjects, setSubjects] = useState<string[]>(
    initialProfile.subjects?.length ? initialProfile.subjects : ['Mathematics', 'English']
  );
  const [interests, setInterests] = useState<string[]>(
    initialProfile.interests?.length ? initialProfile.interests : ['technology', 'design']
  );
  const [budgetTier, setBudgetTier] = useState<BudgetTier>(initialProfile.budgetTier || 'low');
  const [stateName, setStateName] = useState(initialProfile.state || 'All India');
  const [constraints, setConstraints] = useState(initialProfile.constraints || '');
  const [comfortMode, setComfortMode] = useState(Boolean(initialProfile.comfortMode));
  const [isUnder18, setIsUnder18] = useState(initialProfile.isUnder18 ?? true);
  const [parentEmail, setParentEmail] = useState(initialProfile.parentEmail || '');
  const [parentConsentAccepted, setParentConsentAccepted] = useState(
    Boolean(initialProfile.parentConsentAccepted)
  );
  const [consentAccepted, setConsentAccepted] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [recoveryNotice, setRecoveryNotice] = useState('');

  const toggleItem = (list: string[], setList: (next: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setRecoveryNotice('');
    setLoading(true);
    try {
      if (mode === 'login' && forgotMode) {
        const res = await pathfinderApi.forgotPassword(email);
        setRecoveryNotice(
          res.message || 'If an account is registered with this email, password reset instructions have been sent.'
        );
      } else if (mode === 'login') {
        const res = await pathfinderApi.loginStudent(email, password);
        onAuthenticated(res.token, res.profile);
      } else if (mode === 'register') {
        const res = await pathfinderApi.registerStudent({
          name: name || 'Student',
          email,
          password,
          grade,
          stream,
          state: stateName,
          subjects,
          interests,
          budgetTier,
          constraints,
          comfortMode,
          isUnder18,
          parentConsentAccepted,
          ...(isUnder18 ? { parentEmail: parentEmail.trim() } : {}),
          consentAccepted,
        });
        onAuthenticated(res.token, res.profile);
      } else {
        const res = await pathfinderApi.guestEntry({
          name: name || 'Guest Explorer',
          grade,
          stream,
          state: stateName,
          subjects,
          interests,
          budgetTier,
          constraints,
          comfortMode,
          isUnder18,
          parentConsentAccepted,
          consentAccepted,
        });
        onAuthenticated(res.token, res.profile);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start session.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl rounded-xl border border-[#E2E8F0] bg-white p-6 md:p-8">
      <div className="flex flex-col gap-4 border-b border-[#E2EBF6] pb-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#1E293B] text-balance">
            Personalize Your Career Exploration & Open AI Chat
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            Share only what helps tailor suggestions, costs, and alternative pathways—then start chatting with PathFinder AI.
          </p>
        </div>

        <div className="flex items-center gap-1 self-start rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('guest');
              setForgotMode(false);
              setRecoveryNotice('');
              setError('');
            }}
            className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === 'guest'
                ? 'bg-[#3B6FB6] text-white'
                : 'text-[#475569] hover:text-[#1E293B]'
            }`}
          >
            Guest Entry
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setForgotMode(false);
              setRecoveryNotice('');
              setError('');
            }}
            className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === 'register'
                ? 'bg-[#3B6FB6] text-white'
                : 'text-[#475569] hover:text-[#1E293B]'
            }`}
          >
            Create Profile
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setForgotMode(false);
              setRecoveryNotice('');
              setError('');
            }}
            className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === 'login'
                ? 'bg-[#3B6FB6] text-white'
                : 'text-[#475569] hover:text-[#1E293B]'
            }`}
          >
            Sign In
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        {mode === 'login' ? (
          <div className="space-y-4">
            <div className={`grid grid-cols-1 gap-4 ${forgotMode ? '' : 'md:grid-cols-2'}`}>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1E293B]">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@school.edu"
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                />
              </div>
              {!forgotMode && (
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1E293B]">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                  />
                </div>
              )}
            </div>
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setForgotMode(!forgotMode);
                  setError('');
                  setRecoveryNotice('');
                }}
                className="font-semibold text-[#3B6FB6] hover:underline"
              >
                {forgotMode ? '← Back to Sign In' : 'Forgot password?'}
              </button>
              {forgotMode && (
                <span className="text-[#475569]">We will email a single-use reset link valid for 30 minutes.</span>
              )}
            </div>
            {recoveryNotice && (
              <div className="rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-3 text-xs font-medium text-[#2E5696]">
                {recoveryNotice}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1E293B]">
                  First Name or Nickname
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Aarav"
                  required={mode === 'register'}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1E293B]">Class / Grade</label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                >
                  <option>Class 8</option>
                  <option>Class 9</option>
                  <option>Class 10</option>
                  <option>Class 11</option>
                  <option>Class 12</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1E293B]">Current Stream</label>
                <select
                  value={stream}
                  onChange={(e) => setStream(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                >
                  <option>Undecided</option>
                  <option>Science (PCM)</option>
                  <option>Science (PCB)</option>
                  <option>Science (PCMB)</option>
                  <option>Commerce</option>
                  <option>Arts / Humanities</option>
                  <option>Vocational / Diploma</option>
                </select>
              </div>
            </div>

            {mode === 'register' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1E293B]">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@school.edu"
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1E293B]">
                    Password (min 6 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a password"
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-2 block text-sm font-medium text-[#1E293B]">
                Subjects You Enjoy or Study
              </label>
              <div className="flex flex-wrap gap-2">
                {SUBJECT_OPTIONS.map((sub) => {
                  const active = subjects.includes(sub);
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => toggleItem(subjects, setSubjects, sub)}
                      className={`shrink-0 whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#3B6FB6] bg-[#3B6FB6] text-white'
                          : 'border-[#E2E8F0] bg-[#F4F7FB] text-[#1E293B] hover:border-[#3B6FB6]/60 hover:bg-[#E2EBF6]'
                      }`}
                    >
                      {sub}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-[#1E293B]">
                Interests & Curiosity Areas
              </label>
              <div className="flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map((tag) => {
                  const active = interests.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleItem(interests, setInterests, tag)}
                      className={`shrink-0 whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                        active
                          ? 'border-[#3B6FB6] bg-[#3B6FB6] text-white'
                          : 'border-[#E2E8F0] bg-[#F4F7FB] text-[#1E293B] hover:border-[#3B6FB6]/60 hover:bg-[#E2EBF6]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1E293B]">
                  Education Cost Preference
                </label>
                <select
                  value={budgetTier}
                  onChange={(e) => setBudgetTier(e.target.value as BudgetTier)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                >
                  <option value="low">Budget-Focused (Prefer govt colleges & scholarships)</option>
                  <option value="moderate">Moderate (Open to public & affordable private)</option>
                  <option value="flexible">Flexible (Open to all options)</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1E293B]">
                  Home State / UT (Optional)
                </label>
                <input
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="e.g., Tamil Nadu, Maharashtra, Delhi"
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1E293B]">
                  Practical Constraints (Optional)
                </label>
                <input
                  type="text"
                  value={constraints}
                  onChange={(e) => setConstraints(e.target.value)}
                  placeholder="e.g., Need scholarships, prefer staying in home state"
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-[#E2EBF6] pt-3">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={comfortMode}
                  onChange={(e) => setComfortMode(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-[#CBD5E1] accent-[#3B6FB6]"
                />
                <span className="text-sm text-[#334155]">
                  <strong className="font-medium text-[#1E293B]">Enable Comfort Mode</strong> — Uses gentler,
                  low-pressure conversation starters if you feel unsure where to begin.
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-[#CBD5E1] accent-[#3B6FB6]"
                />
                <span className="text-sm text-[#475569]">
                  I consent to PathFinder using my academic preferences to personalize career suggestions. PathFinder
                  offers exploratory guidance only—not medical diagnoses or guaranteed career outcomes.{' '}
                  <Link to="/privacy" className="font-medium text-[#3B6FB6] hover:underline">
                    Read plain-language Privacy Notice
                  </Link>
                </span>
              </label>

              <div className="rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-3.5 space-y-2.5">
                <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[#1E293B]">
                  <input
                    type="checkbox"
                    checked={isUnder18}
                    onChange={(e) => setIsUnder18(e.target.checked)}
                    className="h-4 w-4 rounded border-[#CBD5E1] accent-[#3B6FB6]"
                  />
                  <span>I am under 18 years old (School Student — DPDP Act 2023)</span>
                </label>

                {isUnder18 && (
                  <div className="space-y-2.5">
                    <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#334155]">
                      <input
                        type="checkbox"
                        checked={parentConsentAccepted}
                        onChange={(e) => setParentConsentAccepted(e.target.checked)}
                        required
                        className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#3B6FB6]"
                      />
                      <span>
                        <strong className="font-semibold text-[#26457A]">Parent / Guardian Consent (Required under 18):</strong>{' '}
                        My parent or legal guardian has reviewed the{' '}
                        <Link to="/privacy" className="font-semibold text-[#3B6FB6] hover:underline">
                          Privacy Notice
                        </Link>{' '}
                        and approves my use of PathFinder for educational career exploration.
                      </span>
                    </label>
                    {mode === 'register' && (
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#26457A]">
                          Parent / Guardian Email (for consent confirmation link)
                        </label>
                        <input
                          type="email"
                          required
                          value={parentEmail}
                          onChange={(e) => setParentEmail(e.target.value)}
                          placeholder="parent.guardian@example.com"
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:outline-none"
                        />
                        <p className="mt-1 text-[11px] text-[#475569]">
                          We will email your parent/guardian a confirmation link. Human counsellor requests and bookings stay paused until they confirm (safety helplines remain always available).
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {error && (
          <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-sm text-[#92400E]">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="shrink-0 whitespace-nowrap rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-4 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#E2EBF6]"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={loading}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#3B6FB6] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#2E5696] disabled:opacity-60"
          >
            {mode === 'login' ? <UserCheck className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            <span>
              {loading
                ? 'Preparing Workspace...'
                : mode === 'login' && forgotMode
                ? 'Send Reset Link'
                : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                ? 'Save Profile & Explore'
                : 'Start Exploring'}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 pt-1 text-xs text-[#475569]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#2E5696]" />
          <span>Your email and name are excluded from AI prompts; human counsellors are only notified if you request support.</span>
        </div>
      </form>
    </div>
  );
};
