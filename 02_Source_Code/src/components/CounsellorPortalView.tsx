import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  FileDown,
  KeyRound,
  Lock,
  MailCheck,
  MessageSquare,
  PhoneCall,
  Plus,
  Send,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { CounsellorAnalytics, pathfinderApi } from '../api/client';
import {
  AppointmentSlot,
  CaseStatus,
  ChatMessage,
  CounsellorAuthStatus,
  CounsellorRequest,
  PriorityLevel,
  StudentProfile,
} from '../types/pathfinder';

interface Props {
  studentToken: string | null;
  profile?: StudentProfile | null;
  onProfileUpdated?: (profile: StudentProfile) => void;
  counsellorToken: string | null;
  onCounsellorLogin: (token: string) => void;
  onCounsellorLogout: () => void;
  onStudentDataDeleted: () => void;
  recentChatMessages: ChatMessage[];
  prefilledCareerTitle?: string;
  myRequests: CounsellorRequest[];
  onRequestCreated: (req: CounsellorRequest) => void;
  onRequestUpdated: (req: CounsellorRequest) => void;
}

function PriorityBadge({ priority }: { priority: PriorityLevel }) {
  if (priority === 'URGENT') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309]">
        <ShieldAlert className="h-3.5 w-3.5" />
        <span>URGENT REVIEW</span>
      </span>
    );
  }
  if (priority === 'ELEVATED') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706]">
        <AlertTriangle className="h-3.5 w-3.5" />
        <span>ELEVATED</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E5696]">
      <UserCheck className="h-3.5 w-3.5" />
      <span>STANDARD</span>
    </span>
  );
}

export const CounsellorPortalView: React.FC<Props> = ({
  studentToken,
  profile,
  onProfileUpdated,
  counsellorToken,
  onCounsellorLogin,
  onCounsellorLogout,
  onStudentDataDeleted,
  recentChatMessages,
  prefilledCareerTitle,
  myRequests,
  onRequestCreated,
  onRequestUpdated,
}) => {
  const [searchParams] = useSearchParams();
  const initialDeskTab =
    counsellorToken || searchParams.get('tab') === 'desk' ? 'counsellor-desk' : 'student-support';
  const [subTab, setSubTab] = useState<'student-support' | 'counsellor-desk'>(initialDeskTab);
  const [deskView, setDeskView] = useState<'queue' | 'appointments' | 'analytics'>('queue');

  useEffect(() => {
    if (searchParams.get('tab') === 'desk' || counsellorToken) {
      setSubTab('counsellor-desk');
    }
  }, [searchParams, counsellorToken]);

  // Student Request Form, Appointments & Data Deletion State
  const [careerContext, setCareerContext] = useState(prefilledCareerTitle || '');
  const [studentNote, setStudentNote] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [submittingReq, setSubmittingReq] = useState(false);
  const [reqError, setReqError] = useState('');
  const [studentReplyText, setStudentReplyText] = useState<Record<string, string>>({});
  const [studentSlots, setStudentSlots] = useState<AppointmentSlot[]>([]);
  const [bookingNote, setBookingNote] = useState('');
  const [bookingStatusMsg, setBookingStatusMsg] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingData, setDeletingData] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState('');
  const [parentEmailInput, setParentEmailInput] = useState(profile?.parentEmail || '');
  const [resendingConsent, setResendingConsent] = useState(false);
  const [consentNotice, setConsentNotice] = useState('');
  const [consentError, setConsentError] = useState('');

  const isParentConsentBlocked = Boolean(
    profile &&
      profile.role === 'student' &&
      profile.isUnder18 !== false &&
      !profile.parentConsentConfirmed
  );

  useEffect(() => {
    if (profile?.parentEmail) {
      setParentEmailInput(profile.parentEmail);
    }
  }, [profile?.parentEmail]);

  // Counsellor Auth, Queue, Appointments & Analytics State
  const [counsellorStatus, setCounsellorStatus] = useState<CounsellorAuthStatus | null>(null);
  const [counsellorEmail, setCounsellorEmail] = useState('');
  const [counsellorPassword, setCounsellorPassword] = useState('');
  const [useLegacyPasscode, setUseLegacyPasscode] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [counsellorMe, setCounsellorMe] = useState<{
    id: string;
    name: string;
    email: string | null;
    isLegacySession: boolean;
  } | null>(null);
  const [showChangePw, setShowChangePw] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [pwLoading, setPwLoading] = useState(false);

  const [cases, setCases] = useState<CounsellorRequest[]>([]);
  const [counsellorSlots, setCounsellorSlots] = useState<AppointmentSlot[]>([]);
  const [slotForm, setSlotForm] = useState({
    counsellorName: 'School Career Counsellor',
    dateLabel: '',
    timeLabel: '',
    mode: 'In-Person (School)' as 'In-Person (School)' | 'Audio / Video Call',
  });
  const [newActionItemText, setNewActionItemText] = useState('');
  const [analytics, setAnalytics] = useState<CounsellorAnalytics | null>(null);
  const [selectedCaseId, setSelectedCaseId] = useState<string>('');
  const [editedSummary, setEditedSummary] = useState('');
  const [counsellorReply, setCounsellorReply] = useState('');
  const [dashError, setDashError] = useState('');

  useEffect(() => {
    if (prefilledCareerTitle) {
      setCareerContext(prefilledCareerTitle);
    }
  }, [prefilledCareerTitle]);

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
    if (!studentToken) {
      setStudentSlots([]);
      return;
    }
    pathfinderApi
      .listAppointments(studentToken)
      .then((res) => setStudentSlots(res.slots))
      .catch(() => {});
  }, [studentToken]);

  useEffect(() => {
    if (!counsellorToken) {
      setCounsellorMe(null);
      return;
    }
    pathfinderApi
      .counsellorMe(counsellorToken)
      .then((me) => {
        setCounsellorMe(me);
        if (me.name && me.name !== 'School Counsellor') {
          setSlotForm((prev) => ({ ...prev, counsellorName: me.name }));
        }
      })
      .catch(() => {});

    pathfinderApi
      .listCounsellorRequests(counsellorToken)
      .then((res) => {
        setCases(res.requests);
        if (res.requests[0] && !selectedCaseId) {
          setSelectedCaseId(res.requests[0].id);
          setEditedSummary(res.requests[0].aiSummary);
        }
      })
      .catch((err) => setDashError(err instanceof Error ? err.message : 'Unable to load cases.'));

    pathfinderApi
      .listCounsellorAppointments(counsellorToken)
      .then((res) => setCounsellorSlots(res.slots))
      .catch(() => {});

    pathfinderApi
      .getCounsellorAnalytics(counsellorToken)
      .then((res) => setAnalytics(res))
      .catch(() => {});
  }, [counsellorToken]);

  const activeCase = cases.find((c) => c.id === selectedCaseId) || cases[0];

  const handleSubmitStudentRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentToken) {
      setReqError('Please start a student or guest session first.');
      return;
    }
    setSubmittingReq(true);
    setReqError('');
    try {
      const res = await pathfinderApi.createRequest(studentToken, {
        selectedCareerTitle: careerContext || undefined,
        studentNote,
        isAnonymous,
        recentMessages: recentChatMessages.slice(-8).map((m) => ({
          sender: m.sender,
          text: m.text.slice(0, 12000),
        })),
      });
      onRequestCreated(res.request);
      setStudentNote('');
    } catch (err) {
      setReqError(err instanceof Error ? err.message : 'Unable to send support request.');
    } finally {
      setSubmittingReq(false);
    }
  };

  const handleStudentReply = async (reqId: string) => {
    const txt = (studentReplyText[reqId] || '').trim();
    if (!txt || !studentToken) return;
    try {
      const res = await pathfinderApi.replyToMyRequest(studentToken, reqId, txt);
      onRequestUpdated(res.request);
      setStudentReplyText((prev) => ({ ...prev, [reqId]: '' }));
    } catch (err) {
      setReqError(err instanceof Error ? err.message : 'Failed to send reply.');
    }
  };

  const handleDeleteMyData = async () => {
    if (!studentToken) return;
    setDeletingData(true);
    try {
      const res = await pathfinderApi.deleteMyData(studentToken);
      setDeleteMessage(res.message);
      setConfirmDeleteOpen(false);
      onStudentDataDeleted();
    } catch (err) {
      setReqError(err instanceof Error ? err.message : 'Unable to delete your data.');
    } finally {
      setDeletingData(false);
    }
  };

  const handleResendParentConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentToken) return;
    setResendingConsent(true);
    setConsentError('');
    setConsentNotice('');
    try {
      const res = await pathfinderApi.resendParentConsent(
        studentToken,
        parentEmailInput.trim() || undefined
      );
      setConsentNotice(res.message);
      if (profile && res.parentEmail) {
        onProfileUpdated?.({ ...profile, parentEmail: res.parentEmail });
      }
    } catch (err) {
      setConsentError(err instanceof Error ? err.message : 'Unable to send parent confirmation link.');
    } finally {
      setResendingConsent(false);
    }
  };

  const handleCounsellorAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (useLegacyPasscode && counsellorStatus?.legacyTransitionActive) {
        if (counsellorStatus.mode === 'unclaimed') {
          const res = await pathfinderApi.counsellorSetup(passcode);
          onCounsellorLogin(res.token);
        } else {
          const res = await pathfinderApi.counsellorLogin({ passcode });
          onCounsellorLogin(res.token);
        }
        setPasscode('');
      } else {
        const res = await pathfinderApi.counsellorLogin({
          email: counsellorEmail,
          password: counsellorPassword,
        });
        setCounsellorPassword('');
        onCounsellorLogin(res.token);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleChangeCounsellorPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counsellorToken) return;
    setPwErr('');
    setPwMsg('');
    setPwLoading(true);
    try {
      const res = await pathfinderApi.counsellorChangePassword(counsellorToken, currentPw, newPw);
      setPwMsg(res.message);
      setCurrentPw('');
      setNewPw('');
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setPwLoading(false);
    }
  };

  const handleUpdateCase = async (payload: {
    status?: CaseStatus;
    priority?: PriorityLevel;
    aiSummary?: string;
  }) => {
    if (!counsellorToken || !activeCase) return;
    try {
      const res = await pathfinderApi.updateCounsellorRequest(counsellorToken, activeCase.id, payload);
      setCases((prev) => prev.map((c) => (c.id === activeCase.id ? res.request : c)));
      pathfinderApi
        .getCounsellorAnalytics(counsellorToken)
        .then((a) => setAnalytics(a))
        .catch(() => {});
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to update case.');
    }
  };

  const handleCounsellorReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counsellorToken || !activeCase || !counsellorReply.trim()) return;
    try {
      const res = await pathfinderApi.replyAsCounsellor(
        counsellorToken,
        activeCase.id,
        counsellorReply
      );
      setCases((prev) => prev.map((c) => (c.id === activeCase.id ? res.request : c)));
      setCounsellorReply('');
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to send follow-up.');
    }
  };

  const handleBookSlot = async (slotId: string) => {
    if (!studentToken) return;
    setReqError('');
    setBookingStatusMsg('');
    try {
      const res = await pathfinderApi.bookAppointmentSlot(studentToken, slotId, {
        studentNote: bookingNote.trim() || undefined,
        isAnonymous,
      });
      setStudentSlots((prev) => prev.map((s) => (s.id === slotId ? res.slot : s)));
      setBookingNote('');
      setBookingStatusMsg(`Booked ${res.slot.dateLabel} at ${res.slot.timeLabel} (${res.slot.mode}).`);
    } catch (err) {
      setReqError(err instanceof Error ? err.message : 'Unable to book slot.');
    }
  };

  const handleCreateSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counsellorToken) return;
    setDashError('');
    try {
      const res = await pathfinderApi.createAppointmentSlot(counsellorToken, slotForm);
      setCounsellorSlots((prev) => [res.slot, ...prev]);
      setSlotForm((prev) => ({ ...prev, dateLabel: '', timeLabel: '' }));
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to create appointment slot.');
    }
  };

  const handleAddActionItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counsellorToken || !activeCase || !newActionItemText.trim()) return;
    setDashError('');
    try {
      const res = await pathfinderApi.addCounsellorActionItem(
        counsellorToken,
        activeCase.id,
        newActionItemText.trim()
      );
      setCases((prev) => prev.map((c) => (c.id === activeCase.id ? res.request : c)));
      setNewActionItemText('');
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to add action item.');
    }
  };

  const downloadAnonymizedCaseBrief = (c: CounsellorRequest) => {
    const lines = [
      `# Anonymized Counsellor Case Brief — ${c.safeguardRef}`,
      '',
      `- **Reference ID:** ${c.safeguardRef}`,
      `- **Student Alias:** Anonymous Student (${c.safeguardRef})`,
      `- **Priority Level:** ${c.priority}`,
      `- **Current Status:** ${c.status}`,
      `- **Career Context:** ${c.selectedCareerTitle || 'General Exploration'}`,
      `- **Created:** ${new Date(c.createdAt).toLocaleString('en-IN')}`,
      '',
      '## AI / Counsellor Summary (PII-Redacted)',
      c.aiSummary,
      '',
      '## Triage Rationale',
      c.priorityReason || 'Standard review',
      '',
      '## Assigned Student Action Items',
      ...((c.actionItems || []).length > 0
        ? (c.actionItems || []).map((a) => `- [${a.completed ? 'x' : ' '}] ${a.text}`)
        : ['- No action items assigned yet.']),
      '',
      '## Conversation Log (De-identified)',
      ...c.messages.map(
        (m) => `- **${m.sender === 'counsellor' ? 'Counsellor' : c.safeguardRef}** (${new Date(m.timestamp).toLocaleString('en-IN')}): ${m.text}`
      ),
      '',
      '> Exported via PathFinder Safeguarding Desk. Personal identifiers removed.',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `case_brief_${c.safeguardRef}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5">
        <div>
          <h2 className="text-xl font-semibold text-[#1E293B]">
            Human Counsellor Support, Triage & Analytics
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            Students can request private or anonymous support and manage their data; counsellors review AI-summarized
            cases, priority flags, and weekly analytics.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] p-1">
          <button
            type="button"
            onClick={() => setSubTab('student-support')}
            className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
              subTab === 'student-support'
                ? 'bg-[#3B6FB6] text-white shadow-sm'
                : 'text-[#475569] hover:text-[#1E293B]'
            }`}
          >
            Student Support Request
          </button>
          <button
            type="button"
            onClick={() => setSubTab('counsellor-desk')}
            className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
              subTab === 'counsellor-desk'
                ? 'bg-[#3B6FB6] text-white shadow-sm'
                : 'text-[#475569] hover:text-[#1E293B]'
            }`}
          >
            Counsellor Dashboard
          </button>
        </div>
      </div>

      {subTab === 'student-support' ? (
        <div className="space-y-6">
          {/* Always-Accessible Safety Support & Helplines */}
          <div className="rounded-xl border border-[#C9DAF0] bg-[#F4F7FB] p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="rounded-lg border border-[#C9DAF0] bg-white p-2 text-[#2E5696]">
                  <PhoneCall className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1E293B]">
                    24x7 Safety Support & Verified Free Helplines (Always Available)
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                    If you ever feel overwhelmed by exam stress, bullying, family pressure, or unsafe situations, free
                    confidential support is always open—no login or parent confirmation needed:
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-3 text-xs font-semibold text-[#26457A]">
                    <span className="rounded-md border border-[#C9DAF0] bg-white px-2.5 py-1">
                      Tele-MANAS: <span className="font-mono">14416</span> /{' '}
                      <span className="font-mono">1800-891-4416</span>
                    </span>
                    <span className="rounded-md border border-[#C9DAF0] bg-white px-2.5 py-1">
                      Childline India (Under 18): <span className="font-mono">1098</span>
                    </span>
                    <span className="rounded-md border border-[#C9DAF0] bg-white px-2.5 py-1">
                      Kiran Mental Health: <span className="font-mono">1800-599-0019</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {isParentConsentBlocked && (
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-5 space-y-3">
              <div className="flex items-start gap-3">
                <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
                <div>
                  <h3 className="text-sm font-bold text-[#92400E]">
                    Parent or Guardian Email Confirmation Pending
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#78350F]">
                    Because you registered as under 18, human counsellor requests and appointment bookings stay paused
                    until your parent or guardian opens the confirmation link sent to{' '}
                    <strong>{profile?.parentEmail || 'their email address'}</strong>. You can still explore careers,
                    roadmaps, and reach any helpline above anytime.
                  </p>
                </div>
              </div>

              <form onSubmit={handleResendParentConsent} className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="email"
                  required
                  value={parentEmailInput}
                  onChange={(e) => setParentEmailInput(e.target.value)}
                  placeholder="Parent/guardian email address"
                  className="min-w-[240px] flex-1 rounded-lg border border-[#F59E0B]/50 bg-white px-3 py-2 text-xs text-[#1E293B] focus:border-[#B45309] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={resendingConsent}
                  className="rounded-lg bg-[#B45309] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#92400E] disabled:opacity-60"
                >
                  {resendingConsent ? 'Sending...' : 'Resend Parent Confirmation Link'}
                </button>
              </form>
              {consentNotice && <p className="text-xs font-semibold text-[#166534]">{consentNotice}</p>}
              {consentError && <p className="text-xs font-semibold text-[#991B1B]">{consentError}</p>}
            </div>
          )}

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-6">
              <div className="space-y-5 rounded-xl border border-[#E2E8F0] bg-white p-6">
                <div>
                  <h3 className="text-lg font-semibold text-[#1E293B]">Request Human Counsellor Support</h3>
                  <p className="mt-1 text-sm text-[#475569]">
                    PathFinder automatically generates a concise summary so your counsellor understands your question right
                    away.
                  </p>
                </div>

                <form onSubmit={handleSubmitStudentRequest} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#1E293B]">
                      Career or Topic Context (Optional)
                    </label>
                    <input
                      type="text"
                      value={careerContext}
                      onChange={(e) => setCareerContext(e.target.value)}
                      placeholder="e.g., Bioinformatics vs MBBS, Stream Choice after Class 10"
                      className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#1E293B]">
                      What would you like help with?
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={studentNote}
                      onChange={(e) => setStudentNote(e.target.value)}
                      placeholder="Share your questions, academic or financial concerns, or what feels confusing right now..."
                      className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                    />
                  </div>

                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-3.5">
                    <input
                      type="checkbox"
                      checked={isAnonymous}
                      onChange={(e) => setIsAnonymous(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-[#CBD5E1] accent-[#3B6FB6]"
                    />
                    <span className="text-xs leading-relaxed text-[#334155]">
                      <strong className="font-semibold text-[#1E293B]">
                        Use Anonymous Messaging (Institutional Safeguard Mode)
                      </strong>
                      <br />
                      Hides your name behind a safeguard reference token while keeping two-way counsellor follow-up active.
                    </span>
                  </label>

                  {reqError && (
                    <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                      {reqError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submittingReq || isParentConsentBlocked}
                    className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#3B6FB6] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#2E5696] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" />
                    <span>
                      {isParentConsentBlocked
                        ? 'Awaiting Parent Email Confirmation'
                        : submittingReq
                          ? 'Summarizing & Sending...'
                          : 'Send Request to Counsellor'}
                    </span>
                  </button>
                </form>
              </div>

            {/* Student Privacy & Data Deletion Control */}
            <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#1E293B]">Privacy & Data Minimization Controls</h3>
                  <p className="mt-0.5 text-xs text-[#475569]">
                    You can permanently remove your profile, RIASEC quiz result, saved roadmaps, and counsellor requests
                    from PathFinder anytime.
                  </p>
                </div>
                {studentToken && !confirmDeleteOpen && (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs font-semibold text-[#92400E] hover:border-[#D97706]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete My Data</span>
                  </button>
                )}
              </div>

              {confirmDeleteOpen && (
                <div className="space-y-2.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E]">
                  <p className="font-semibold">
                    Confirm permanent deletion? This removes your current session profile, saved roadmaps, and support
                    threads immediately.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={deletingData}
                      onClick={handleDeleteMyData}
                      className="rounded-md bg-[#D97706] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B45309]"
                    >
                      {deletingData ? 'Deleting...' : 'Yes, Delete Everything'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOpen(false)}
                      className="rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#1E293B]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {deleteMessage && (
                <p className="rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] px-3 py-2 text-xs text-[#26457A]">
                  {deleteMessage}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-6">
            <h3 className="text-lg font-semibold text-[#1E293B]">Your Support Requests & Counsellor Replies</h3>
            {myRequests.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#475569]">
                <MessageSquare className="mx-auto mb-2 h-7 w-7 text-[#64748B]" />
                No counsellor requests submitted yet in this session.
              </div>
            ) : (
              <div className="space-y-4">
                {myRequests.map((reqItem) => (
                  <div key={reqItem.id} className="space-y-3 rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <PriorityBadge priority={reqItem.priority} />
                      <span className="text-xs text-[#475569]">
                        {reqItem.status} · Ref <span className="font-mono font-semibold text-[#1E293B]">{reqItem.safeguardRef}</span>
                      </span>
                    </div>
                    <p className="text-xs text-[#334155]">
                      <strong className="text-[#1E293B]">Summary shared:</strong> {reqItem.aiSummary}
                    </p>
                    {reqItem.actionItems && reqItem.actionItems.length > 0 && (
                      <div className="rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-3 text-xs">
                        <p className="font-semibold text-[#26457A]">Counsellor Action Items (Also in Roadmap):</p>
                        <ul className="mt-1.5 space-y-1 text-[#2E5696]">
                          {reqItem.actionItems.map((item) => (
                            <li key={item.id} className="flex items-center gap-1.5">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                              <span className={item.completed ? 'line-through' : ''}>{item.text}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="space-y-2 border-t border-[#E2EBF6] pt-2">
                      {reqItem.messages.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-lg p-2.5 text-xs ${
                            m.sender === 'counsellor'
                              ? 'border border-[#C9DAF0] bg-[#F4F7FB] text-[#26457A]'
                              : 'border border-[#E2E8F0] bg-white text-[#1E293B]'
                          }`}
                        >
                          <span className="font-semibold capitalize">{m.sender}: </span>
                          {m.text}
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={studentReplyText[reqItem.id] || ''}
                        onChange={(e) =>
                          setStudentReplyText((prev) => ({
                            ...prev,
                            [reqItem.id]: e.target.value,
                          }))
                        }
                        placeholder="Add a follow-up message..."
                        className="flex-1 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isParentConsentBlocked}
                        onClick={() => handleStudentReply(reqItem.id)}
                        className="rounded-md bg-[#3B6FB6] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2E5696] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Appointment Slots for Student */}
            <div className="space-y-3 border-t border-[#E2EBF6] pt-4">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-[#2E5696]" />
                <h4 className="text-sm font-bold text-[#1E293B]">Book a Counsellor Appointment Slot</h4>
              </div>
              {profile?.role === 'student' && (
                <p className="text-[11px] text-[#475569]">
                  {profile.notificationPreferences?.emailRemindersOptIn &&
                  profile.notificationPreferences?.counsellorUpdates !== false
                    ? 'Opt-in appointment email reminders are active (your notes and chat messages stay private and are never emailed).'
                    : 'Email reminders for appointments are optional—enable opt-in reminders anytime in Profile & Settings.'}
                </p>
              )}
              {bookingStatusMsg && (
                <div className="rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] px-3 py-2 text-xs text-[#26457A]">
                  {bookingStatusMsg}
                </div>
              )}
              {!studentToken ? (
                <p className="text-xs text-[#475569]">Start a student or guest session to view and reserve open slots.</p>
              ) : studentSlots.length === 0 ? (
                <p className="text-xs text-[#475569]">
                  No counsellor slots published yet. Submit a support request on the left anytime.
                </p>
              ) : (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={bookingNote}
                    onChange={(e) => setBookingNote(e.target.value)}
                    placeholder="Optional topic note before booking a slot..."
                    className="w-full rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:outline-none"
                  />
                  {studentSlots.map((slot) => (
                    <div
                      key={slot.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#1E293B]">
                          {slot.dateLabel} · {slot.timeLabel}
                        </p>
                        <p className="text-[#475569]">
                          {slot.counsellorName} · {slot.mode}
                        </p>
                      </div>
                      {slot.status === 'Available' ? (
                        <button
                          type="button"
                          disabled={isParentConsentBlocked}
                          onClick={() => handleBookSlot(slot.id)}
                          className="rounded-md bg-[#3B6FB6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2E5696] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isParentConsentBlocked ? 'Parent Confirmation Required' : 'Book Slot'}
                        </button>
                      ) : (
                        <span className="font-semibold text-[#2E5696]">
                          {slot.bookedByDisplay ? `Booked by You` : 'Booked'}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          </div>
        </div>
      ) : !counsellorToken ? (
        <div className="mx-auto max-w-lg space-y-5 rounded-xl border border-[#E2E8F0] bg-white p-8">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-[#26457A] bg-[#2E5696] p-2.5 text-[#C9DAF0]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-[#1E293B]">
                {useLegacyPasscode && counsellorStatus?.legacyTransitionActive
                  ? counsellorStatus.mode === 'unclaimed'
                    ? 'Transitional Shared Passcode Setup'
                    : 'Transitional Shared Passcode Sign In'
                  : 'Counsellor Account Sign In'}
              </h3>
              <p className="mt-0.5 text-xs text-[#475569]">
                {useLegacyPasscode && counsellorStatus?.legacyTransitionActive
                  ? 'Temporary fallback while individual counsellor logins are provisioned in the Admin Console.'
                  : 'Sign in with your individual counsellor email and password created by your administrator.'}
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

          <div className="flex items-center gap-2 border-t border-[#E2EBF6] pt-2 text-xs text-[#475569]">
            <Shield className="h-4 w-4 shrink-0 text-[#26457A]" />
            <span>
              Individual counsellor accounts are managed by the Admin Console and verified with bcrypt password hashing.
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-5 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDeskView('queue')}
                className={`shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                  deskView === 'queue'
                    ? 'bg-[#3B6FB6] text-white'
                    : 'border border-[#E2E8F0] bg-[#F4F7FB] text-[#475569] hover:text-[#1E293B]'
                }`}
              >
                Triage Queue ({cases.length})
              </button>
              <button
                type="button"
                onClick={() => setDeskView('appointments')}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                  deskView === 'appointments'
                    ? 'bg-[#3B6FB6] text-white'
                    : 'border border-[#E2E8F0] bg-[#F4F7FB] text-[#475569] hover:text-[#1E293B]'
                }`}
              >
                <CalendarClock className="h-3.5 w-3.5" />
                <span>Appointments ({counsellorSlots.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setDeskView('analytics')}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                  deskView === 'analytics'
                    ? 'bg-[#3B6FB6] text-white'
                    : 'border border-[#E2E8F0] bg-[#F4F7FB] text-[#475569] hover:text-[#1E293B]'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span>Counsellor Analytics</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {counsellorMe && (
                <span className="text-xs text-[#475569]">
                  Signed in as <strong className="text-[#1E293B]">{counsellorMe.name}</strong>
                  {counsellorMe.email ? ` (${counsellorMe.email})` : ' (Transitional Session)'}
                </span>
              )}
              {counsellorMe && !counsellorMe.isLegacySession && (
                <button
                  type="button"
                  onClick={() => {
                    setShowChangePw((prev) => !prev);
                    setPwErr('');
                    setPwMsg('');
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#2E5696] hover:border-[#3B6FB6]"
                >
                  <KeyRound className="h-3 w-3" />
                  <span>Password</span>
                </button>
              )}
              <button
                type="button"
                onClick={onCounsellorLogout}
                className="text-xs font-medium text-[#475569] hover:text-[#1E293B]"
              >
                Sign Out
              </button>
            </div>
          </div>

          {showChangePw && counsellorMe && !counsellorMe.isLegacySession && (
            <form
              onSubmit={handleChangeCounsellorPassword}
              className="space-y-3 rounded-xl border border-[#C9DAF0] bg-[#F8FAFC] p-4"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#26457A]">
                  Update Your Counsellor Password
                </h4>
                <button
                  type="button"
                  onClick={() => setShowChangePw(false)}
                  className="text-xs text-[#475569] hover:underline"
                >
                  Close
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="password"
                  required
                  value={currentPw}
                  onChange={(e) => setCurrentPw(e.target.value)}
                  placeholder="Current password"
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#1E293B]"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  placeholder="New password (min 8 chars)"
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#1E293B]"
                />
                <button
                  type="submit"
                  disabled={pwLoading}
                  className="rounded-lg bg-[#3B6FB6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2E5696] disabled:opacity-50"
                >
                  {pwLoading ? 'Updating...' : 'Update Password'}
                </button>
              </div>
              {pwMsg && <p className="text-xs text-[#15803D]">{pwMsg}</p>}
              {pwErr && <p className="text-xs text-[#B45309]">{pwErr}</p>}
            </form>
          )}

          {deskView === 'appointments' ? (
            <div className="grid gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleCreateSlot}
                className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5"
              >
                <h3 className="text-base font-bold text-[#1E293B]">Publish Appointment Slot</h3>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#1E293B]">Counsellor Name</label>
                  <input
                    type="text"
                    required
                    value={slotForm.counsellorName}
                    onChange={(e) => setSlotForm((p) => ({ ...p, counsellorName: e.target.value }))}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B]"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#1E293B]">Date Label</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Mon, 15 Dec"
                      value={slotForm.dateLabel}
                      onChange={(e) => setSlotForm((p) => ({ ...p, dateLabel: e.target.value }))}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#1E293B]">Time Slot</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., 11:30 AM – 12:00 PM"
                      value={slotForm.timeLabel}
                      onChange={(e) => setSlotForm((p) => ({ ...p, timeLabel: e.target.value }))}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B]"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#1E293B]">Session Mode</label>
                  <select
                    value={slotForm.mode}
                    onChange={(e) =>
                      setSlotForm((p) => ({
                        ...p,
                        mode: e.target.value as 'In-Person (School)' | 'Audio / Video Call',
                      }))
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B]"
                  >
                    <option value="In-Person (School)">In-Person (School)</option>
                    <option value="Audio / Video Call">Audio / Video Call</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#3B6FB6] py-2.5 text-sm font-medium text-white hover:bg-[#2E5696]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Open Slot</span>
                </button>
              </form>

              <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
                <h3 className="text-base font-bold text-[#1E293B]">Scheduled & Open Slots ({counsellorSlots.length})</h3>
                {counsellorSlots.length === 0 ? (
                  <p className="text-sm text-[#475569]">No appointment slots created yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {counsellorSlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-3.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#1E293B]">
                            {slot.dateLabel} · {slot.timeLabel}
                          </p>
                          <p className="text-[#475569]">
                            {slot.counsellorName} · {slot.mode}
                          </p>
                          {slot.bookedByDisplay && (
                            <p className="mt-1 font-medium text-[#2E5696]">
                              Booked by: {slot.bookedByDisplay}
                              {slot.studentNote ? ` — "${slot.studentNote}"` : ''}
                            </p>
                          )}
                        </div>
                        <span
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                            slot.status === 'Booked'
                              ? 'border border-[#C9DAF0] bg-[#F4F7FB] text-[#2E5696]'
                              : 'border border-[#E2E8F0] bg-white text-[#475569]'
                          }`}
                        >
                          {slot.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : deskView === 'analytics' && analytics ? (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#475569]">
                  Requests by Priority Triage
                </h3>
                <div className="mt-4 space-y-3">
                  {(['URGENT', 'ELEVATED', 'STANDARD'] as const).map((p) => {
                    const count = analytics.priorityCounts[p] || 0;
                    const pct = analytics.totalRequests ? Math.round((count / analytics.totalRequests) * 100) : 0;
                    const barColor =
                      p === 'URGENT' ? 'bg-[#B45309]' : p === 'ELEVATED' ? 'bg-[#3882B8]' : 'bg-[#26457A]';
                    return (
                      <div key={p}>
                        <div className="flex justify-between text-xs font-semibold text-[#1E293B]">
                          <span>{p}</span>
                          <span className="font-mono tabular-nums">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-[#E2EBF6]">
                          <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#475569]">
                  Case Resolution Status
                </h3>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {Object.entries(analytics.statusCounts).map(([label, val]) => (
                    <div key={label} className="rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-3">
                      <p className="text-xs text-[#475569]">{label}</p>
                      <p className="mt-1 font-mono text-2xl font-bold text-[#26457A] tabular-nums">{val}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#475569]">
                  Weekly Request Volume
                </h3>
                <div className="mt-4 space-y-2.5">
                  {analytics.requestsPerWeek.map((wk) => {
                    const max = Math.max(...analytics.requestsPerWeek.map((x) => x.count), 1);
                    const pct = Math.round((wk.count / max) * 100);
                    return (
                      <div key={wk.week} className="flex items-center gap-3 text-xs">
                        <span className="w-24 shrink-0 font-mono text-[#475569] tabular-nums">{wk.week}</span>
                        <div className="h-3 flex-1 overflow-hidden rounded-full bg-[#E2EBF6]">
                          <div className="h-full rounded-full bg-[#3B6FB6]" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="w-8 text-right font-mono font-bold text-[#1E293B] tabular-nums">
                          {wk.count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#475569]">
                  Most-Explored Student Careers
                </h3>
                <div className="mt-4 space-y-2.5">
                  {analytics.topExploredCareers.map((item) => {
                    const max = Math.max(...analytics.topExploredCareers.map((x) => x.views), 1);
                    const pct = Math.round((item.views / max) * 100);
                    return (
                      <div key={item.id} className="space-y-1 text-xs">
                        <div className="flex justify-between font-medium text-[#1E293B]">
                          <span className="truncate pr-2">{item.title}</span>
                          <span className="font-mono font-semibold text-[#26457A] tabular-nums">{item.views} views</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2EBF6]">
                          <div className="h-full rounded-full bg-[#26457A]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
              {/* Left Queue */}
              <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
                <div className="flex items-center justify-between border-b border-[#E2EBF6] pb-3">
                  <h3 className="text-base font-semibold text-[#1E293B]">Student Queue ({cases.length})</h3>
                </div>

                {dashError && (
                  <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                    {dashError}
                  </div>
                )}

                <div className="space-y-2.5">
                  {cases.map((c) => {
                    const isSelected = activeCase?.id === c.id;
                    return (
                      <div
                        key={c.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setSelectedCaseId(c.id);
                          setEditedSummary(c.aiSummary);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            setSelectedCaseId(c.id);
                            setEditedSummary(c.aiSummary);
                          }
                        }}
                        className={`cursor-pointer rounded-lg border p-4 transition-colors ${
                          isSelected
                            ? 'border-[#3B6FB6] bg-[#F4F7FB] ring-1 ring-[#3B6FB6]'
                            : 'border-[#E5EAF2] bg-[#F8FAFC] hover:border-[#3B6FB6]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <PriorityBadge priority={c.priority} />
                          <span className="text-xs text-[#475569]">{c.status}</span>
                        </div>
                        <h4 className="mt-1.5 text-sm font-semibold text-[#1E293B]">{c.studentDisplay}</h4>
                        <p className="mt-1 line-clamp-2 text-xs text-[#334155]">{c.aiSummary}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Case Review Workspace */}
              {activeCase && (
                <div className="space-y-5 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2EBF6] pb-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <PriorityBadge priority={activeCase.priority} />
                        <span className="font-mono text-xs text-[#475569]">
                          Ref: {activeCase.safeguardRef}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-lg font-semibold text-[#1E293B]">
                        {activeCase.studentDisplay}
                      </h3>
                      {activeCase.selectedCareerTitle && (
                        <p className="mt-0.5 text-xs text-[#475569]">
                          Career Context: {activeCase.selectedCareerTitle}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => downloadAnonymizedCaseBrief(activeCase)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#C9DAF0] bg-[#F4F7FB] px-2.5 py-1.5 text-xs font-semibold text-[#2E5696] hover:bg-[#E2EBF6]"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        <span>Anonymized Brief</span>
                      </button>
                      <select
                        value={activeCase.priority}
                        onChange={(e) =>
                          handleUpdateCase({ priority: e.target.value as PriorityLevel })
                        }
                        className="rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#1E293B]"
                      >
                        <option value="URGENT">URGENT</option>
                        <option value="ELEVATED">ELEVATED</option>
                        <option value="STANDARD">STANDARD</option>
                      </select>
                      <select
                        value={activeCase.status}
                        onChange={(e) => handleUpdateCase({ status: e.target.value as CaseStatus })}
                        className="rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#1E293B]"
                      >
                        <option value="Open">Open</option>
                        <option value="In Review">In Review</option>
                        <option value="Follow-up Scheduled">Follow-up Scheduled</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-3 text-xs text-[#334155]">
                    <strong className="text-[#1E293B]">Triage Rationale:</strong> {activeCase.priorityReason}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                        Editable AI Concern Summary
                      </label>
                      <button
                        type="button"
                        onClick={() => handleUpdateCase({ aiSummary: editedSummary })}
                        className="text-xs font-semibold text-[#3B6FB6] hover:underline"
                      >
                        Save Summary Edit
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={editedSummary}
                      onChange={(e) => setEditedSummary(e.target.value)}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                    />
                  </div>

                  {/* Assigned Action Items (pushed to Student Roadmap) */}
                  <div className="space-y-2.5 rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#26457A]">
                      Student Action Items (Appears in Student Roadmap)
                    </h4>
                    {(activeCase.actionItems || []).length > 0 && (
                      <ul className="space-y-1.5 text-xs text-[#1E293B]">
                        {(activeCase.actionItems || []).map((item) => (
                          <li key={item.id} className="flex items-center justify-between gap-2 rounded-md bg-white px-3 py-1.5">
                            <span className={item.completed ? 'line-through text-[#475569]' : ''}>{item.text}</span>
                            <span className="font-mono text-[11px] text-[#2E5696]">
                              {item.completed ? 'Completed' : 'Pending'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <form onSubmit={handleAddActionItem} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newActionItemText}
                        onChange={(e) => setNewActionItemText(e.target.value)}
                        placeholder="Assign next step (e.g., Check CUET syllabus & book parent talk)..."
                        className="flex-1 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!newActionItemText.trim()}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#3B6FB6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2E5696] disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Assign</span>
                      </button>
                    </form>
                  </div>

                  <div className="space-y-2.5 border-t border-[#E2EBF6] pt-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                      Conversation & Follow-Up Thread
                    </h4>
                    <div className="max-h-60 space-y-2 overflow-y-auto">
                      {activeCase.messages.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-lg p-3 text-sm ${
                            m.sender === 'counsellor'
                              ? 'border border-[#C9DAF0] bg-[#F4F7FB] text-[#26457A]'
                              : 'border border-[#E5EAF2] bg-[#F8FAFC] text-[#1E293B]'
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between text-xs text-[#475569]">
                            <span className="font-semibold capitalize text-[#1E293B]">{m.sender}</span>
                            <span className="tabular-nums">
                              {new Date(m.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p>{m.text}</p>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={handleCounsellorReply} className="flex items-center gap-2 pt-2">
                      <input
                        type="text"
                        value={counsellorReply}
                        onChange={(e) => setCounsellorReply(e.target.value)}
                        placeholder="Write a supportive follow-up message..."
                        className="flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
                      />
                      <button
                        type="submit"
                        disabled={!counsellorReply.trim()}
                        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#3B6FB6] px-4 py-2 text-sm font-medium text-white hover:bg-[#2E5696] disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" />
                        <span>Send Reply</span>
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
