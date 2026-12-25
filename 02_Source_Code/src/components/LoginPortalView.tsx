import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  GraduationCap,
  Lock,
  LogOut,
  Shield,
  UserCheck,
} from 'lucide-react';
import { pathfinderApi } from '../api/client';
import { CounsellorAuthStatus, StudentProfile } from '../types/pathfinder';
import { StudentOnboardingPanel } from './StudentOnboardingPanel';

interface Props {
  initialProfile: Partial<StudentProfile>;
  studentToken: string | null;
  profile: StudentProfile | null;
  onStudentAuthenticated: (token: string, profile: StudentProfile) => void;
  onStudentLogout: () => void;
  counsellorToken: string | null;
  onCounsellorLogin: (token: string) => void;
  onCounsellorLogout: () => void;
}

export const LoginPortalView: React.FC<Props> = ({
  initialProfile,
  studentToken,
  profile,
  onStudentAuthenticated,
  onStudentLogout,
  counsellorToken,
  onCounsellorLogin,
  onCounsellorLogout,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const paramRole = searchParams.get('role') === 'counsellor' ? 'counsellor' : 'student';
  const [activeRole, setActiveRole] = useState<'student' | 'counsellor'>(paramRole);

  useEffect(() => {
    setActiveRole(searchParams.get('role') === 'counsellor' ? 'counsellor' : 'student');
  }, [searchParams]);

  const [counsellorStatus, setCounsellorStatus] = useState<CounsellorAuthStatus | null>(null);
  const [counsellorEmail, setCounsellorEmail] = useState('');
  const [counsellorPassword, setCounsellorPassword] = useState('');
  const [useLegacyPasscode, setUseLegacyPasscode] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [counsellorMe, setCounsellorMe] = useState<{
    name: string;
    email: string | null;
  } | null>(null);

  useEffect(() => {
    pathfinderApi
      .counsellorStatus()
      .then((res) => {
        setCounsellorStatus(res);
        if (!res.legacyTransitionActive) {
          setUseLegacyPasscode(false);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!counsellorToken) {
      setCounsellorMe(null);
      return;
    }
    pathfinderApi
      .counsellorMe(counsellorToken)
      .then((me) => setCounsellorMe({ name: me.name, email: me.email }))
      .catch(() => setCounsellorMe(null));
  }, [counsellorToken]);

  const switchRole = (role: 'student' | 'counsellor') => {
    setActiveRole(role);
    setSearchParams({ role });
    setAuthError('');
  };

  const handleCounsellorAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (useLegacyPasscode && counsellorStatus?.legacyTransitionActive) {
        const res =
          counsellorStatus.mode === 'unclaimed'
            ? await pathfinderApi.counsellorSetup(passcode)
            : await pathfinderApi.counsellorLogin({ passcode });
        setPasscode('');
        onCounsellorLogin(res.token);
      } else {
        const res = await pathfinderApi.counsellorLogin({
          email: counsellorEmail,
          password: counsellorPassword,
        });
        setCounsellorPassword('');
        onCounsellorLogin(res.token);
      }
      navigate('/counsellor?tab=desk');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Counsellor sign-in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">
              Sign In to PathFinder
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
              Choose your portal to access student guidance, saved roadmaps, or the counsellor triage desk.
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] p-1 self-start">
            <button
              type="button"
              onClick={() => switchRole('student')}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                activeRole === 'student'
                  ? 'bg-[#2E5696] text-white shadow-sm'
                  : 'text-[#475569] hover:text-[#1E293B]'
              }`}
            >
              <GraduationCap className="h-4 w-4" />
              <span>Student Login</span>
            </button>
            <button
              type="button"
              onClick={() => switchRole('counsellor')}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                activeRole === 'counsellor'
                  ? 'bg-[#2E5696] text-white shadow-sm'
                  : 'text-[#475569] hover:text-[#1E293B]'
              }`}
            >
              <UserCheck className="h-4 w-4" />
              <span>Counsellor Login</span>
            </button>
          </div>
        </div>
      </div>

      {activeRole === 'student' ? (
        studentToken && profile ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wide text-[#2E5696]">
                  Student Session Active
                </span>
                <h2 className="mt-1 text-lg font-semibold text-[#1E293B]">
                  Signed in as {profile.name}
                </h2>
                <p className="mt-0.5 text-sm text-[#475569]">
                  {profile.email ? profile.email : 'Guest Explorer session'} · {profile.grade} · {profile.stream}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B6FB6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2E5696]"
                >
                  <span>Go to My Dashboard</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to="/profile"
                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-[#1E293B] hover:border-[#3B6FB6]"
                >
                  Profile & Settings
                </Link>
                <button
                  type="button"
                  onClick={onStudentLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <StudentOnboardingPanel
            initialProfile={initialProfile}
            defaultMode="login"
            onAuthenticated={(tok, prof) => {
              onStudentAuthenticated(tok, prof);
              navigate('/dashboard');
            }}
          />
        )
      ) : counsellorToken ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-[#2E5696]">
                Counsellor Session Active
              </span>
              <h2 className="mt-1 text-lg font-semibold text-[#1E293B]">
                {counsellorMe ? `Signed in as ${counsellorMe.name}` : 'Counsellor Desk Unlocked'}
              </h2>
              {counsellorMe?.email && (
                <p className="mt-0.5 text-sm text-[#475569]">{counsellorMe.email}</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/counsellor?tab=desk"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B6FB6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2E5696]"
              >
                <span>Open Counsellor Desk</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={onCounsellorLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-lg space-y-5 rounded-xl border border-[#E2E8F0] bg-white p-8">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-[#26457A] bg-[#2E5696] p-2.5 text-[#C9DAF0]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#1E293B]">
                {useLegacyPasscode && counsellorStatus?.legacyTransitionActive
                  ? counsellorStatus.mode === 'unclaimed'
                    ? 'Transitional Shared Passcode Setup'
                    : 'Transitional Shared Passcode Sign In'
                  : 'Counsellor Account Sign In'}
              </h2>
              <p className="mt-0.5 text-xs text-[#475569]">
                {useLegacyPasscode && counsellorStatus?.legacyTransitionActive
                  ? 'Temporary fallback while individual counsellor logins are provisioned in the Admin Console.'
                  : 'Sign in with your counsellor email and password assigned by your school administrator.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleCounsellorAuth} className="space-y-4">
            {useLegacyPasscode && counsellorStatus?.legacyTransitionActive ? (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#1E293B]">
                  {counsellorStatus.mode === 'unclaimed'
                    ? 'Create Transitional Passcode (min 6 chars)'
                    : 'Shared Counsellor Passcode'}
                </label>
                <input
                  type="password"
                  required
                  minLength={counsellorStatus.mode === 'unclaimed' ? 6 : 1}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter shared passcode"
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                />
              </div>
            ) : (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#1E293B]">
                    Counsellor Email
                  </label>
                  <input
                    type="email"
                    required
                    value={counsellorEmail}
                    onChange={(e) => setCounsellorEmail(e.target.value)}
                    placeholder="counsellor@school.edu"
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#1E293B]">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={counsellorPassword}
                    onChange={(e) => setCounsellorPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                  />
                </div>
              </>
            )}

            {authError && (
              <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full rounded-lg bg-[#3B6FB6] py-2.5 text-sm font-medium text-white hover:bg-[#2E5696] disabled:opacity-60"
            >
              {authLoading
                ? 'Verifying...'
                : useLegacyPasscode && counsellorStatus?.legacyTransitionActive
                  ? counsellorStatus.mode === 'unclaimed'
                    ? 'Claim Transitional Passcode'
                    : 'Unlock with Shared Passcode'
                  : 'Sign In to Counsellor Desk'}
            </button>
          </form>

          {counsellorStatus?.legacyTransitionActive && (
            <div className="rounded-lg border border-[#E2EBF6] bg-[#F8FAFC] p-3 text-xs text-[#475569]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {useLegacyPasscode
                    ? 'Have an individual counsellor login?'
                    : 'Migrating from a shared passcode setup?'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setUseLegacyPasscode((prev) => !prev);
                    setAuthError('');
                  }}
                  className="font-semibold text-[#2E5696] hover:underline"
                >
                  {useLegacyPasscode ? 'Use Email & Password' : 'Use Transitional Shared Passcode'}
                </button>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2 border-t border-[#E2EBF6] pt-3 text-xs text-[#475569]">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#26457A]" />
            <span>
              Individual counsellor accounts are created by your administrator in{' '}
              <Link to="/admin" className="font-semibold text-[#2E5696] hover:underline">
                Admin Console → Manage Counsellors
              </Link>
              .
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
