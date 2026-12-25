import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Accessibility,
  Bell,
  CheckCircle2,
  HeartHandshake,
  KeyRound,
  LogOut,
  MailCheck,
  Moon,
  Save,
  Shield,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import { pathfinderApi } from '../api/client';
import { BudgetTier, LanguageCode, NotificationPreferences, StudentProfile } from '../types/pathfinder';
import { StudentOnboardingPanel } from './StudentOnboardingPanel';

interface Props {
  studentToken: string | null;
  profile: StudentProfile | null;
  language: LanguageCode;
  accessibilityMode: boolean;
  themeMode: 'light' | 'dark';
  onAuthenticated: (token: string, profile: StudentProfile) => void;
  onProfileUpdated: (profile: StudentProfile) => void;
  onLanguageChange: (lang: LanguageCode) => void;
  onToggleAccessibilityMode: () => void;
  onToggleThemeMode: () => void;
  onDataDeleted: () => void;
}

const GRADES = ['Class 9', 'Class 10', 'Class 11', 'Class 12', 'Gap Year / Dropper', 'College Undergraduate'];
const STREAMS = [
  'Undecided',
  'Science (PCM)',
  'Science (PCB)',
  'Science (PCMB)',
  'Commerce',
  'Arts / Humanities',
  'Vocational / Polytechnic',
];

export const ProfileSettingsView: React.FC<Props> = ({
  studentToken,
  profile,
  language,
  accessibilityMode,
  themeMode,
  onAuthenticated,
  onProfileUpdated,
  onLanguageChange,
  onToggleAccessibilityMode,
  onToggleThemeMode,
  onDataDeleted,
}) => {
  const [name, setName] = useState(profile?.name || '');
  const [grade, setGrade] = useState(profile?.grade || 'Class 11');
  const [stream, setStream] = useState(profile?.stream || 'Undecided');
  const [stateName, setStateName] = useState(profile?.state || 'All India');
  const [budgetTier, setBudgetTier] = useState<BudgetTier>(profile?.budgetTier || 'low');
  const [subjectsText, setSubjectsText] = useState((profile?.subjects || []).join(', '));
  const [interestsText, setInterestsText] = useState((profile?.interests || []).join(', '));
  const [hobbiesText, setHobbiesText] = useState((profile?.hobbies || []).join(', '));
  const [constraints, setConstraints] = useState(profile?.constraints || '');

  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(
    profile?.notificationPreferences || {
      examDeadlines: true,
      roadmapReminders: true,
      counsellorUpdates: true,
      emailRemindersOptIn: false,
    }
  );

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');
  const [profileError, setProfileError] = useState('');

  // Password Change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPw, setChangingPw] = useState(false);
  const [pwNotice, setPwNotice] = useState('');
  const [pwError, setPwError] = useState('');

  // Delete confirmation
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Email verification
  const [sendingVerify, setSendingVerify] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState('');

  // Parent/guardian consent (for under-18 students)
  const [parentEmailInput, setParentEmailInput] = useState(profile?.parentEmail || '');
  const [sendingParentConsent, setSendingParentConsent] = useState(false);
  const [parentConsentNotice, setParentConsentNotice] = useState('');

  useEffect(() => {
    if (!profile) return;
    setName(profile.name || '');
    setGrade(profile.grade || 'Class 11');
    setStream(profile.stream || 'Undecided');
    setStateName(profile.state || 'All India');
    setBudgetTier(profile.budgetTier || 'low');
    setSubjectsText((profile.subjects || []).join(', '));
    setInterestsText((profile.interests || []).join(', '));
    setHobbiesText((profile.hobbies || []).join(', '));
    setConstraints(profile.constraints || '');
    setParentEmailInput(profile.parentEmail || '');
    if (profile.notificationPreferences) {
      setNotifPrefs(profile.notificationPreferences);
    }
  }, [profile]);

  const parseCommaList = (val: string) =>
    val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentToken || !profile) return;
    setSavingProfile(true);
    setProfileNotice('');
    setProfileError('');
    try {
      const res = await pathfinderApi.updatePreferences(studentToken, {
        name: name.trim() || profile.name,
        grade,
        stream,
        state: stateName.trim() || 'All India',
        budgetTier,
        subjects: parseCommaList(subjectsText),
        interests: parseCommaList(interestsText),
        hobbies: parseCommaList(hobbiesText),
        constraints: constraints.trim(),
        notificationPreferences: notifPrefs,
        themeMode,
      });
      if (res.profile) onProfileUpdated(res.profile);
      setProfileNotice('Profile and preferences saved across your recommendations and dashboard.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to save profile updates.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleComfort = async () => {
    if (!studentToken || !profile) return;
    const nextVal = !profile.comfortMode;
    try {
      const res = await pathfinderApi.updatePreferences(studentToken, { comfortMode: nextVal });
      if (res.profile) onProfileUpdated(res.profile);
    } catch {}
  };

  // Reminders dispatch
  const [sendingReminders, setSendingReminders] = useState(false);
  const [reminderNotice, setReminderNotice] = useState('');

  const handleToggleNotification = async (key: keyof NotificationPreferences) => {
    const next = { ...notifPrefs, [key]: !Boolean(notifPrefs[key]) };
    setNotifPrefs(next);
    setReminderNotice('');
    if (studentToken) {
      try {
        const res = await pathfinderApi.updatePreferences(studentToken, { notificationPreferences: next });
        if (res.profile) onProfileUpdated(res.profile);
      } catch {}
    }
  };

  const handleSendPendingReminders = async () => {
    if (!studentToken) return;
    setSendingReminders(true);
    setReminderNotice('');
    try {
      const res = await pathfinderApi.sendMyReminders(studentToken, 'all');
      const total = res.examsSent + res.appointmentsSent;
      if (total > 0) {
        setReminderNotice(
          `Sent ${total} reminder email${total > 1 ? 's' : ''} (${res.examsSent} exam, ${res.appointmentsSent} appointment).`
        );
      } else if (res.skippedAlreadySent > 0) {
        setReminderNotice('All current saved exam and appointment reminders were already sent (no duplicates).');
      } else if (res.skippedByPreferences > 0) {
        setReminderNotice('Reminders skipped because matching alert categories are turned off above.');
      } else {
        setReminderNotice('No saved exams or booked appointments to remind right now.');
      }
    } catch (err) {
      setReminderNotice(err instanceof Error ? err.message : 'Unable to send reminders right now.');
    } finally {
      setSendingReminders(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentToken) return;
    setPwError('');
    setPwNotice('');
    if (newPassword.length < 6) {
      setPwError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }
    setChangingPw(true);
    try {
      const res = await pathfinderApi.changePassword(studentToken, currentPassword, newPassword);
      setPwNotice(res.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setChangingPw(false);
    }
  };

  const handleDeleteAllData = async () => {
    if (!studentToken) return;
    setDeleting(true);
    try {
      await pathfinderApi.deleteMyData(studentToken);
      onDataDeleted();
    } catch {
      setDeleting(false);
    }
  };

  const handleSendVerification = async () => {
    if (!studentToken) return;
    setSendingVerify(true);
    setVerifyNotice('');
    try {
      const res = await pathfinderApi.resendVerification({ token: studentToken });
      setVerifyNotice(res.message || 'Verification link sent.');
    } catch (err) {
      setVerifyNotice(err instanceof Error ? err.message : 'Unable to send verification link.');
    } finally {
      setSendingVerify(false);
    }
  };

  const handleSendParentConsent = async () => {
    if (!studentToken || !profile) return;
    setSendingParentConsent(true);
    setParentConsentNotice('');
    try {
      const res = await pathfinderApi.resendParentConsent(
        studentToken,
        parentEmailInput.trim() || undefined
      );
      setParentConsentNotice(res.message || 'Parent confirmation email sent.');
      if (res.parentEmail) {
        onProfileUpdated({ ...profile, parentEmail: res.parentEmail });
      }
    } catch (err) {
      setParentConsentNotice(err instanceof Error ? err.message : 'Unable to send parent confirmation link.');
    } finally {
      setSendingParentConsent(false);
    }
  };

  if (!studentToken || !profile) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6] dark:text-[#93C5FD]">
            Profile & Display Settings
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#1E293B] dark:text-white">
            Sign In or Start a Session to Manage Your Profile
          </h1>
          <p className="mt-1 text-sm text-[#475569] dark:text-slate-300">
            Customize your education level, subjects, interests, theme preference, and privacy controls.
          </p>

          <div className="mt-4 flex flex-wrap gap-3 border-t border-[#E2E8F0] pt-4 dark:border-[#1E293B]">
            <button
              type="button"
              onClick={onToggleThemeMode}
              className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#1E293B] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-200"
            >
              {themeMode === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-[#2E5696]" />}
              <span>Theme: {themeMode === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleAccessibilityMode}
              className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#1E293B] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-200"
            >
              <Accessibility className="h-4 w-4 text-[#3B6FB6]" />
              <span>Accessible View: {accessibilityMode ? 'On' : 'Off'}</span>
            </button>
          </div>
        </div>

        <StudentOnboardingPanel initialProfile={{}} onAuthenticated={onAuthenticated} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white p-6 md:flex-row md:items-center dark:border-[#1E293B] dark:bg-[#111A2E]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6] dark:text-[#93C5FD]">
            Account & Preferences
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#1E293B] dark:text-white">Profile & Settings</h1>
          <p className="mt-1 text-sm text-[#475569] dark:text-slate-300">
            Signed in as <strong>{profile.name}</strong> ({profile.role === 'guest' ? 'Guest Session' : profile.email})
          </p>
        </div>

        <button
          type="button"
          onClick={onDataDeleted}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-[#1E293B] hover:border-[#2E5696] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-200"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Edit Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7 dark:border-[#1E293B] dark:bg-[#111A2E]"
        >
          <div className="flex items-center gap-2 border-b border-[#E2EBF6] pb-3 dark:border-[#1E293B]">
            <User className="h-4 w-4 text-[#2E5696]" />
            <h2 className="text-base font-bold text-[#1E293B] dark:text-white">Academic Profile & Interests</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-slate-300">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-slate-300">
                Education Level / Grade
              </label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:outline-none dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
              >
                {GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-slate-300">
                Academic Stream
              </label>
              <select
                value={stream}
                onChange={(e) => setStream(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:outline-none dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
              >
                {STREAMS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-slate-300">
                State / Region
              </label>
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="e.g., Maharashtra, Tamil Nadu, All India"
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-slate-300">
              Fee / Budget Comfort Tier
            </label>
            <select
              value={budgetTier}
              onChange={(e) => setBudgetTier(e.target.value as BudgetTier)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:outline-none dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
            >
              <option value="low">Low Cost (Govt Universities, Scholarships, IGNOU/Open)</option>
              <option value="moderate">Moderate Cost (Govt / Aided / State CET Colleges)</option>
              <option value="flexible">Flexible Budget (Private & Autonomous Institutions Included)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-slate-300">
              Subjects (comma-separated)
            </label>
            <input
              type="text"
              value={subjectsText}
              onChange={(e) => setSubjectsText(e.target.value)}
              placeholder="Mathematics, Computer Science, Physics, English"
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-slate-300">
                Career Interests (comma-separated)
              </label>
              <input
                type="text"
                value={interestsText}
                onChange={(e) => setInterestsText(e.target.value)}
                placeholder="coding, design, healthcare, analytics"
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-slate-300">
                Hobbies & Activities (comma-separated)
              </label>
              <input
                type="text"
                value={hobbiesText}
                onChange={(e) => setHobbiesText(e.target.value)}
                placeholder="robotics, sketching, debating"
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-slate-300">
              Personal Career Goals & Practical Constraints
            </label>
            <textarea
              rows={2}
              value={constraints}
              onChange={(e) => setConstraints(e.target.value)}
              placeholder="e.g., Prefer staying near home or public universities with hostel waivers"
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
            />
          </div>

          {profileNotice && (
            <div className="flex items-center gap-2 rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-3 text-xs font-medium text-[#2E5696] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#93C5FD]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{profileNotice}</span>
            </div>
          )}
          {profileError && (
            <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
              {profileError}
            </div>
          )}

          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2E5696] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#26457A] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{savingProfile ? 'Saving Changes...' : 'Save Profile Changes'}</span>
          </button>
        </form>

        {/* Right: Settings, Notifications, Security & DPDP Controls */}
        <div className="space-y-5 lg:col-span-5">
          {/* Appearance & Accessibility */}
          <section className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
            <h2 className="text-base font-bold text-[#1E293B] dark:text-white">Display & Learning Preferences</h2>

            <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]">
              <div className="flex items-center gap-2.5">
                {themeMode === 'dark' ? (
                  <Moon className="h-4 w-4 text-[#93C5FD]" />
                ) : (
                  <Sun className="h-4 w-4 text-[#2E5696]" />
                )}
                <div>
                  <p className="font-semibold text-[#1E293B] dark:text-white">Color Theme</p>
                  <p className="text-[11px] text-[#475569] dark:text-slate-400">
                    Currently using {themeMode === 'dark' ? 'Dark Mode' : 'Light Mode'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleThemeMode}
                className="rounded-lg bg-[#2E5696] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#26457A]"
              >
                Switch to {themeMode === 'dark' ? 'Light' : 'Dark'}
              </button>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]">
              <div className="flex items-center gap-2.5">
                <HeartHandshake className="h-4 w-4 text-[#4F46E5]" />
                <div>
                  <p className="font-semibold text-[#1E293B] dark:text-white">Low-Stress Comfort Mode</p>
                  <p className="text-[11px] text-[#475569] dark:text-slate-400">
                    Calmer AI chat pacing & gentle career exploration prompts
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleToggleComfort}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  profile.comfortMode
                    ? 'bg-[#4F46E5] text-white'
                    : 'border border-[#CBD5E1] bg-white text-[#334155] dark:border-[#334155] dark:bg-[#1E293B] dark:text-slate-200'
                }`}
              >
                {profile.comfortMode ? 'Enabled' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]">
              <div className="flex items-center gap-2.5">
                <Accessibility className="h-4 w-4 text-[#3B6FB6]" />
                <div>
                  <p className="font-semibold text-[#1E293B] dark:text-white">Accessible High-Contrast View</p>
                  <p className="text-[11px] text-[#475569] dark:text-slate-400">
                    Larger text size, high-contrast outlines, reduced motion
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleAccessibilityMode}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  accessibilityMode
                    ? 'bg-[#2E5696] text-white'
                    : 'border border-[#CBD5E1] bg-white text-[#334155] dark:border-[#334155] dark:bg-[#1E293B] dark:text-slate-200'
                }`}
              >
                {accessibilityMode ? 'Enabled' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]">
              <span className="font-semibold text-[#1E293B] dark:text-white">Preferred Language</span>
              <select
                aria-label="Preferred language"
                value={language}
                onChange={(e) => onLanguageChange(e.target.value as LanguageCode)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#1E293B] dark:border-[#334155] dark:bg-[#111A2E] dark:text-slate-100"
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="ta">தமிழ் (Tamil)</option>
              </select>
            </div>
          </section>

          {/* Notification Preferences */}
          <section className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#2E5696]" />
              <h2 className="text-base font-bold text-[#1E293B] dark:text-white">Notification Preferences</h2>
            </div>

            {profile.role !== 'guest' && (
              <label className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] px-3.5 py-2.5 text-xs dark:border-[#334155] dark:bg-[#0B1120]">
                <div>
                  <span className="font-semibold text-[#1E293B] dark:text-white">
                    Opt-in Email Reminders (Saved Exams & Appointments)
                  </span>
                  <p className="mt-0.5 text-[11px] text-[#475569] dark:text-slate-400">
                    Respects your alert toggles below. Never duplicates reminders and never includes private chat content.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(notifPrefs.emailRemindersOptIn)}
                  onChange={() => handleToggleNotification('emailRemindersOptIn')}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#2E5696]"
                />
              </label>
            )}

            {(
              [
                { key: 'examDeadlines', label: 'Entrance Exam Window Alerts' },
                { key: 'roadmapReminders', label: 'Roadmap Milestone Reminders' },
                { key: 'counsellorUpdates', label: 'Counsellor Case & Action Item Updates' },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]"
              >
                <span className="font-medium text-[#1E293B] dark:text-slate-200">{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(notifPrefs[item.key])}
                  onChange={() => handleToggleNotification(item.key)}
                  className="h-4 w-4 rounded accent-[#2E5696]"
                />
              </label>
            ))}

            {profile.role !== 'guest' && Boolean(notifPrefs.emailRemindersOptIn) && (
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={sendingReminders}
                  onClick={handleSendPendingReminders}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#2E5696] hover:border-[#2E5696] disabled:opacity-60 dark:border-[#334155] dark:bg-[#0B1120] dark:text-[#93C5FD]"
                >
                  {sendingReminders ? 'Checking...' : 'Send Pending Email Reminders Now'}
                </button>
                {reminderNotice && (
                  <p className="text-[11px] font-medium text-[#2E5696] dark:text-[#93C5FD]">{reminderNotice}</p>
                )}
              </div>
            )}
          </section>

          {/* Change Password */}
          <section className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111A2E]">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#4F46E5]" />
              <h2 className="text-base font-bold text-[#1E293B] dark:text-white">Account Security</h2>
            </div>
            {profile.role === 'guest' ? (
              <p className="text-xs text-[#475569] dark:text-slate-400">
                You are currently in a quick <strong>Guest Session</strong>. Password updates apply only to registered
                email accounts.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]">
                  <div className="flex items-center gap-2">
                    <MailCheck className={`h-4 w-4 ${profile.emailVerified ? 'text-[#15803D]' : 'text-[#B45309]'}`} />
                    <div>
                      <p className="font-semibold text-[#1E293B] dark:text-white">
                        {profile.emailVerified ? 'Email Address Verified' : 'Email Verification Pending'}
                      </p>
                      <p className="text-[11px] text-[#475569] dark:text-slate-400">{profile.email}</p>
                    </div>
                  </div>
                  {!profile.emailVerified && (
                    <button
                      type="button"
                      disabled={sendingVerify}
                      onClick={handleSendVerification}
                      className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#2E5696] hover:border-[#2E5696] disabled:opacity-60 dark:border-[#334155] dark:bg-[#111A2E] dark:text-[#93C5FD]"
                    >
                      {sendingVerify ? 'Sending...' : 'Send Verification Email'}
                    </button>
                  )}
                </div>
                {verifyNotice && (
                  <p className="text-[11px] font-medium text-[#2E5696] dark:text-[#93C5FD]">{verifyNotice}</p>
                )}

                {profile.isUnder18 !== false && (
                  <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#1E293B] dark:bg-[#0B1120]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#1E293B] dark:text-white">
                          {profile.parentConsentConfirmed
                            ? 'Parent/Guardian Consent Confirmed'
                            : 'Parent/Guardian Consent Pending'}
                        </p>
                        <p className="text-[11px] text-[#475569] dark:text-slate-400">
                          {profile.parentConsentConfirmed
                            ? `Confirmed${profile.parentEmail ? ` by ${profile.parentEmail}` : ''}. Counsellor messaging and bookings are enabled.`
                            : 'Counsellor requests and bookings remain paused until your parent/guardian confirms via email. Helplines remain active.'}
                        </p>
                      </div>
                    </div>
                    {!profile.parentConsentConfirmed && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="email"
                          value={parentEmailInput}
                          onChange={(e) => setParentEmailInput(e.target.value)}
                          placeholder="Parent/guardian email address"
                          className="min-w-[180px] flex-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] text-[#1E293B] dark:border-[#334155] dark:bg-[#111A2E] dark:text-slate-100"
                        />
                        <button
                          type="button"
                          disabled={sendingParentConsent}
                          onClick={handleSendParentConsent}
                          className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#2E5696] hover:border-[#2E5696] disabled:opacity-60 dark:border-[#334155] dark:bg-[#111A2E] dark:text-[#93C5FD]"
                        >
                          {sendingParentConsent ? 'Sending...' : 'Send Parent Confirmation'}
                        </button>
                      </div>
                    )}
                    {parentConsentNotice && (
                      <p className="text-[11px] font-medium text-[#2E5696] dark:text-[#93C5FD]">
                        {parentConsentNotice}
                      </p>
                    )}
                  </div>
                )}

                <form onSubmit={handleChangePassword} className="space-y-2.5 text-xs">
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  required
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#1E293B] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 6 characters)"
                  required
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#1E293B] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
                />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  required
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#1E293B] dark:border-[#334155] dark:bg-[#0B1120] dark:text-slate-100"
                />
                {pwError && <p className="text-[#92400E]">{pwError}</p>}
                {pwNotice && <p className="font-semibold text-[#2E5696] dark:text-[#93C5FD]">{pwNotice}</p>}
                <button
                  type="submit"
                  disabled={changingPw}
                  className="w-full rounded-lg bg-[#4F46E5] px-4 py-2 font-semibold text-white hover:bg-[#4338CA] disabled:opacity-60"
                >
                  {changingPw ? 'Updating Password...' : 'Update Password'}
                </button>
              </form>
              </>
            )}
          </section>

          {/* Privacy & Data Deletion */}
          <section className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6 text-xs dark:border-[#1E293B] dark:bg-[#111A2E]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#2E5696]" />
                <h2 className="text-sm font-bold text-[#1E293B] dark:text-white">Privacy & DPDP Data Controls</h2>
              </div>
              <Link to="/privacy" className="font-semibold text-[#3B6FB6] hover:underline dark:text-[#93C5FD]">
                Read Policy →
              </Link>
            </div>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 font-semibold text-[#991B1B] hover:bg-[#FEE2E2] dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete All My Data</span>
              </button>
            ) : (
              <div className="space-y-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-[#991B1B] dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
                <p>This permanently deletes your profile, saved roadmaps, comparisons, and chat history.</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDeleteAllData}
                    className="rounded-md bg-[#991B1B] px-3 py-1.5 font-semibold text-white"
                  >
                    {deleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 font-semibold text-[#334155]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
