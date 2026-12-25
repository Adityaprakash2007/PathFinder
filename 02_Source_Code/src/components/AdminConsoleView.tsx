import React, { useEffect, useState } from 'react';
import { ClipboardList, Download, Edit3, KeyRound, Lock, Plus, RefreshCw, Shield, Trash2, UserCheck, Users } from 'lucide-react';
import { pathfinderApi } from '../api/client';
import { downloadProjectZip } from '../utils/zipDownload';
import {
  AuditActorRole,
  AuditLogEntry,
  AuditTargetType,
  BudgetTier,
  CareerItem,
  CollegeItem,
  CounsellorAccountSummary,
  CounsellorAuthStatus,
  ExamItem,
  ScholarshipItem,
} from '../types/pathfinder';

interface Props {
  adminToken: string | null;
  onAdminLogin: (token: string) => void;
  onAdminLogout: () => void;
  onCareersUpdated: (careers: CareerItem[]) => void;
}

type AdminTab = 'careers' | 'colleges' | 'scholarships' | 'exams' | 'counsellors' | 'audit';

export const AdminConsoleView: React.FC<Props> = ({
  adminToken,
  onAdminLogin,
  onAdminLogout,
  onCareersUpdated,
}) => {
  const [authMode, setAuthMode] = useState<'env' | 'claimed' | 'unclaimed'>('unclaimed');
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('careers');
  const [overview, setOverview] = useState<{
    stats: {
      totalCareers: number;
      customCareers: number;
      totalColleges: number;
      totalScholarships: number;
      totalExams: number;
      registeredStudents: number;
      savedRoadmaps: number;
      counsellorCases: number;
      urgentCases: number;
      elevatedCases: number;
      activeCounsellors?: number;
      auditEvents?: number;
    };
    users: Array<{ id: string; name: string; email?: string; grade: string; stream: string }>;
    counsellorAccounts?: CounsellorAccountSummary[];
    counsellorTransition?: CounsellorAuthStatus;
    careers: CareerItem[];
    colleges: CollegeItem[];
    scholarships: ScholarshipItem[];
    exams: ExamItem[];
  } | null>(null);

  const [formMsg, setFormMsg] = useState('');
  const [formErr, setFormErr] = useState('');

  // Counsellor Account Management State
  const [cnsName, setCnsName] = useState('');
  const [cnsEmail, setCnsEmail] = useState('');
  const [cnsPassword, setCnsPassword] = useState('');
  const [cnsSendWelcome, setCnsSendWelcome] = useState(true);
  const [resetCnsId, setResetCnsId] = useState<string | null>(null);
  const [resetCnsPassword, setResetCnsPassword] = useState('');

  // Audit Log State
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditErr, setAuditErr] = useState('');
  const [auditRoleFilter, setAuditRoleFilter] = useState<'' | AuditActorRole>('');
  const [auditTargetFilter, setAuditTargetFilter] = useState<'' | AuditTargetType>('');
  const [auditSearch, setAuditSearch] = useState('');
  const [zipDownloading, setZipDownloading] = useState(false);

  // Career Add/Edit Form
  const [editingCareerId, setEditingCareerId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CareerItem['category']>('Emerging');
  const [stream, setStream] = useState('Any Stream');
  const [summary, setSummary] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [requiredDegree, setRequiredDegree] = useState('');
  const [duration, setDuration] = useState('3 to 4 years');
  const [entranceExams, setEntranceExams] = useState('CUET-UG');
  const [publicCost, setPublicCost] = useState('₹20,000 – ₹60,000/yr (approximate, verify)');
  const [privateCost, setPrivateCost] = useState('₹1.5L – ₹3.0L/yr (approximate, verify)');
  const [budgetFit, setBudgetFit] = useState<BudgetTier>('low');
  const [scholarshipsText, setScholarshipsText] = useState('NSP Central Sector Scholarship');
  const [coreSkills, setCoreSkills] = useState('Communication, Research, Digital Literacy');
  const [alternativeTitle, setAlternativeTitle] = useState('Public University Degree + Open Certifications');
  const [alternativeWhen, setAlternativeWhen] = useState('If private institute tuition is unaffordable');
  const [alternativeCost, setAlternativeCost] = useState('₹12,000 – ₹35,000/yr');

  // College Form
  const [editingCollegeId, setEditingCollegeId] = useState<string | null>(null);
  const [colName, setColName] = useState('');
  const [colState, setColState] = useState('');
  const [colType, setColType] = useState<'govt' | 'private'>('govt');
  const [colCourses, setColCourses] = useState('');
  const [colExams, setColExams] = useState('CUET-UG');
  const [colFeeLevel, setColFeeLevel] = useState<'low' | 'medium' | 'high'>('low');
  const [colFeeRange, setColFeeRange] = useState('Approx. ₹15,000 – ₹45,000/yr (verify)');
  const [colNirf, setColNirf] = useState('Verify on NIRF portal');
  const [colUrl, setColUrl] = useState('https://www.nirfindia.org/');

  // Scholarship Form
  const [editingSchId, setEditingSchId] = useState<string | null>(null);
  const [schName, setSchName] = useState('');
  const [schProvider, setSchProvider] = useState('');
  const [schCategory, setSchCategory] = useState('Merit / All Categories');
  const [schIncome, setSchIncome] = useState('Up to ₹4.5 Lakh/yr (verify)');
  const [schState, setSchState] = useState('All India');
  const [schLevel, setSchLevel] = useState('UG / Class 12+');
  const [schAmount, setSchAmount] = useState('Approx. ₹12,000 – ₹20,000/yr');
  const [schUrl, setSchUrl] = useState('https://scholarships.gov.in/');

  // Exam Form
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [exName, setExName] = useState('');
  const [exBody, setExBody] = useState('');
  const [exElig, setExElig] = useState('');
  const [exWindow, setExWindow] = useState('Check official portal for dates');
  const [exUrl, setExUrl] = useState('https://nta.ac.in/');
  const [exCareers, setExCareers] = useState('ai-data-science');

  const refreshOverview = async (tok: string) => {
    const res = await pathfinderApi.adminOverview(tok);
    setOverview(res);
    onCareersUpdated(res.careers);
  };

  const fetchAuditLogs = async (
    tok: string,
    overrides?: {
      actorRole?: '' | AuditActorRole;
      targetType?: '' | AuditTargetType;
      q?: string;
    }
  ) => {
    setAuditLoading(true);
    setAuditErr('');
    const roleVal = overrides?.actorRole !== undefined ? overrides.actorRole : auditRoleFilter;
    const targetVal = overrides?.targetType !== undefined ? overrides.targetType : auditTargetFilter;
    const qVal = overrides?.q !== undefined ? overrides.q : auditSearch;
    try {
      const res = await pathfinderApi.adminListAuditLogs(tok, {
        actorRole: roleVal || undefined,
        targetType: targetVal || undefined,
        q: qVal.trim() || undefined,
        limit: 100,
      });
      setAuditLogs(res.logs);
      setAuditTotal(res.total);
    } catch (err) {
      setAuditErr(err instanceof Error ? err.message : 'Failed to load audit log.');
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => {
    pathfinderApi
      .adminStatus()
      .then((res) => setAuthMode(res.mode))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!adminToken) return;
    refreshOverview(adminToken).catch(() => {});
  }, [adminToken]);

  useEffect(() => {
    if (!adminToken || activeTab !== 'audit') return;
    fetchAuditLogs(adminToken).catch(() => {});
  }, [adminToken, activeTab, auditRoleFilter, auditTargetFilter]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (authMode === 'unclaimed') {
        const res = await pathfinderApi.adminSetup(passcode);
        setAuthMode('claimed');
        onAdminLogin(res.token);
      } else {
        const res = await pathfinderApi.adminLogin(passcode);
        onAdminLogin(res.token);
      }
      setPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const resetCareerForm = () => {
    setEditingCareerId(null);
    setTitle('');
    setSummary('');
    setEligibility('');
    setRequiredDegree('');
  };

  const handleSaveCareer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setFormMsg('');
    setFormErr('');
    const payload = {
      title,
      category,
      stream,
      summary,
      eligibility,
      requiredDegree,
      duration,
      entranceExams: entranceExams.split(',').map((s) => s.trim()).filter(Boolean),
      publicCost,
      privateCost,
      budgetFit,
      scholarships: scholarshipsText.split(',').map((s) => s.trim()).filter(Boolean),
      coreSkills: coreSkills.split(',').map((s) => s.trim()).filter(Boolean),
      alternativeTitle,
      alternativeWhen,
      alternativeCost,
    };
    try {
      if (editingCareerId) {
        await pathfinderApi.adminUpdateCareer(adminToken, editingCareerId, payload);
        setFormMsg(`Updated "${title}".`);
      } else {
        await pathfinderApi.adminCreateCareer(adminToken, payload);
        setFormMsg(`Published "${title}" to the live catalog.`);
      }
      resetCareerForm();
      await refreshOverview(adminToken);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Failed to save career.');
    }
  };

  const handleDeleteCareer = async (id: string) => {
    if (!adminToken) return;
    try {
      await pathfinderApi.adminDeleteCareer(adminToken, id);
      setFormMsg('Career removed from catalog.');
      await refreshOverview(adminToken);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleSaveCollege = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setFormMsg('');
    setFormErr('');
    const payload = {
      name: colName,
      state: colState,
      type: colType,
      courses: colCourses.split(',').map((s) => s.trim()).filter(Boolean),
      acceptedExams: colExams.split(',').map((s) => s.trim()).filter(Boolean),
      feeLevel: colFeeLevel,
      feeRange: colFeeRange,
      nirfRank: colNirf,
      sourceUrl: colUrl,
    };
    try {
      if (editingCollegeId) {
        await pathfinderApi.adminUpdateCollege(adminToken, editingCollegeId, payload);
        setFormMsg(`Updated college "${colName}".`);
      } else {
        await pathfinderApi.adminCreateCollege(adminToken, payload);
        setFormMsg(`Added college "${colName}".`);
      }
      setEditingCollegeId(null);
      setColName('');
      setColState('');
      setColCourses('');
      await refreshOverview(adminToken);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Failed to save college.');
    }
  };

  const handleSaveScholarship = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setFormMsg('');
    setFormErr('');
    const payload = {
      name: schName,
      provider: schProvider,
      category: schCategory,
      incomeLimit: schIncome,
      state: schState,
      classLevel: schLevel,
      amount: schAmount,
      officialUrl: schUrl,
    };
    try {
      if (editingSchId) {
        await pathfinderApi.adminUpdateScholarship(adminToken, editingSchId, payload);
        setFormMsg(`Updated scholarship "${schName}".`);
      } else {
        await pathfinderApi.adminCreateScholarship(adminToken, payload);
        setFormMsg(`Added scholarship "${schName}".`);
      }
      setEditingSchId(null);
      setSchName('');
      setSchProvider('');
      await refreshOverview(adminToken);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Failed to save scholarship.');
    }
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setFormMsg('');
    setFormErr('');
    const payload = {
      name: exName,
      conductingBody: exBody,
      eligibility: exElig,
      applicationWindow: exWindow,
      officialUrl: exUrl,
      relatedCareers: exCareers.split(',').map((s) => s.trim()).filter(Boolean),
    };
    try {
      if (editingExamId) {
        await pathfinderApi.adminUpdateExam(adminToken, editingExamId, payload);
        setFormMsg(`Updated exam "${exName}".`);
      } else {
        await pathfinderApi.adminCreateExam(adminToken, payload);
        setFormMsg(`Added exam "${exName}".`);
      }
      setEditingExamId(null);
      setExName('');
      setExBody('');
      setExElig('');
      await refreshOverview(adminToken);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Failed to save exam.');
    }
  };

  const handleCreateCounsellor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setFormMsg('');
    setFormErr('');
    try {
      const res = await pathfinderApi.adminCreateCounsellor(adminToken, {
        name: cnsName,
        email: cnsEmail,
        password: cnsPassword,
        sendWelcomeEmail: cnsSendWelcome,
      });
      setCnsName('');
      setCnsEmail('');
      setCnsPassword('');
      setFormMsg(
        `Created individual login for ${res.counsellor.name} (${res.counsellor.email}).${
          res.transition.legacyTransitionActive
            ? ''
            : ' Shared counsellor passcode sign-in is now retired.'
        }`
      );
      await refreshOverview(adminToken);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Failed to create counsellor account.');
    }
  };

  const handleToggleCounsellorActive = async (account: CounsellorAccountSummary) => {
    if (!adminToken) return;
    setFormMsg('');
    setFormErr('');
    try {
      const res = await pathfinderApi.adminUpdateCounsellor(adminToken, account.id, {
        active: !account.active,
      });
      setFormMsg(
        `${res.counsellor.name} is now ${res.counsellor.active ? 'active' : 'disabled'}.`
      );
      await refreshOverview(adminToken);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Failed to update counsellor status.');
    }
  };

  const handleResetCounsellorPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !resetCnsId) return;
    setFormMsg('');
    setFormErr('');
    try {
      const res = await pathfinderApi.adminUpdateCounsellor(adminToken, resetCnsId, {
        password: resetCnsPassword,
      });
      setResetCnsId(null);
      setResetCnsPassword('');
      setFormMsg(`Password reset for ${res.counsellor.name}.`);
      await refreshOverview(adminToken);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Failed to reset counsellor password.');
    }
  };

  const handleDeleteCounsellor = async (account: CounsellorAccountSummary) => {
    if (!adminToken) return;
    setFormMsg('');
    setFormErr('');
    try {
      await pathfinderApi.adminDeleteCounsellor(adminToken, account.id);
      setFormMsg(`Removed counsellor account for ${account.name}.`);
      await refreshOverview(adminToken);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Failed to delete counsellor account.');
    }
  };

  const handleRetireLegacyPasscode = async () => {
    if (!adminToken) return;
    setFormMsg('');
    setFormErr('');
    try {
      await pathfinderApi.adminRetireLegacyCounsellor(adminToken);
      setFormMsg('Legacy shared counsellor passcode has been retired.');
      await refreshOverview(adminToken);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Failed to retire shared passcode.');
    }
  };

  if (!adminToken) {
    return (
      <div className="mx-auto max-w-lg space-y-5 rounded-xl border border-[#E2E8F0] bg-white p-8">
        <div className="flex items-center gap-3">
          <div className="rounded-lg border border-[#26457A] bg-[#2E5696] p-2.5 text-[#C9DAF0]">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[#1E293B]">
              {authMode === 'unclaimed' ? 'First-Run Admin Setup' : 'Administrator Sign In'}
            </h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              {authMode === 'unclaimed'
                ? 'Claim an institutional admin passcode to manage careers, colleges, scholarships, and exams.'
                : 'Enter your administrator passcode to open content management.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleAuth} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#1E293B]">
              {authMode === 'unclaimed' ? 'Create Admin Passcode (min 6 chars)' : 'Admin Passcode'}
            </label>
            <input
              type="password"
              required
              minLength={authMode === 'unclaimed' ? 6 : 1}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Enter admin passcode"
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
            />
          </div>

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
            {authLoading ? 'Verifying...' : authMode === 'unclaimed' ? 'Claim Admin Passcode' : 'Unlock Admin Console'}
          </button>
        </form>

        <div className="flex items-center gap-2 border-t border-[#E2EBF6] pt-2 text-xs text-[#475569]">
          <Shield className="h-4 w-4 shrink-0 text-[#2E5696]" />
          <span>Protected by JWT role-based access (`admin`) and bcryptjs hashing.</span>
        </div>
      </div>
    );
  }

  const fieldCls =
    'rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div>
          <h2 className="text-xl font-semibold text-[#1E293B]">Platform Content & Admin Console</h2>
          <p className="mt-1 text-sm text-[#475569]">
            Add, edit, or delete Careers, Colleges, Scholarships, and Entrance Exams live without touching source code.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={zipDownloading}
            onClick={async () => {
              setZipDownloading(true);
              setFormErr('');
              try {
                await downloadProjectZip(adminToken);
              } catch (err) {
                setFormErr(err instanceof Error ? err.message : 'Unable to download project ZIP.');
              } finally {
                setZipDownloading(false);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E5696] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26457A] disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{zipDownloading ? 'Preparing ZIP...' : 'Download Project ZIP'}</span>
          </button>
          <button
            type="button"
            onClick={onAdminLogout}
            className="rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-4 py-2 text-xs font-medium text-[#1E293B] hover:border-[#3B6FB6]"
          >
            Lock Admin Console
          </button>
        </div>
      </div>

      {overview && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-6">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#475569]">Careers</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#1E293B] tabular-nums">
              {overview.stats.totalCareers}
            </div>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#475569]">Colleges</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#1E293B] tabular-nums">
              {overview.stats.totalColleges}
            </div>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#475569]">Scholarships</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#1E293B] tabular-nums">
              {overview.stats.totalScholarships}
            </div>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#475569]">Exams</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#1E293B] tabular-nums">
              {overview.stats.totalExams}
            </div>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#475569]">Students</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#2E5696] tabular-nums">
              {overview.stats.registeredStudents}
            </div>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="text-xs text-[#475569]">Cases</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#3B6FB6] tabular-nums">
              {overview.stats.counsellorCases}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3">
        {(['careers', 'colleges', 'scholarships', 'exams', 'counsellors', 'audit'] as AdminTab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => {
              setActiveTab(tab);
              setFormMsg('');
              setFormErr('');
            }}
            className={`shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === tab
                ? 'bg-[#3B6FB6] text-white'
                : 'border border-[#E2E8F0] bg-[#F4F7FB] text-[#475569] hover:text-[#1E293B]'
            }`}
          >
            {tab === 'audit'
              ? `Audit Log${overview?.stats.auditEvents !== undefined ? ` (${overview.stats.auditEvents})` : ''}`
              : `Manage ${tab.charAt(0).toUpperCase()}${tab.slice(1)}`}
          </button>
        ))}
      </div>

      {formMsg && (
        <div className="rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-3 text-xs text-[#2E5696]">
          {formMsg}
        </div>
      )}
      {formErr && (
        <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
          {formErr}
        </div>
      )}

      {activeTab === 'careers' && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Plus className="h-4 w-4 text-[#3B6FB6]" />
                <h3 className="text-base font-semibold text-[#1E293B]">
                  {editingCareerId ? 'Edit Career Pathway' : 'Add Career Pathway'}
                </h3>
              </div>
              {editingCareerId && (
                <button
                  type="button"
                  onClick={resetCareerForm}
                  className="text-xs font-medium text-[#475569] hover:text-[#1E293B] hover:underline"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <form onSubmit={handleSaveCareer} className="space-y-3 text-sm">
              <div className="grid gap-3 md:grid-cols-2">
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Career Title"
                  className={fieldCls}
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CareerItem['category'])}
                  className={fieldCls}
                >
                  <option value="Emerging">Emerging</option>
                  <option value="Traditional">Traditional</option>
                  <option value="Creative & Design">Creative & Design</option>
                  <option value="Healthcare & Impact">Healthcare & Impact</option>
                  <option value="Commerce & Policy">Commerce & Policy</option>
                  <option value="Vocational & Skilled Trades">Vocational & Skilled Trades</option>
                </select>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <input
                  type="text"
                  required
                  value={stream}
                  onChange={(e) => setStream(e.target.value)}
                  placeholder="School Stream"
                  className={fieldCls}
                />
                <input
                  type="text"
                  required
                  value={requiredDegree}
                  onChange={(e) => setRequiredDegree(e.target.value)}
                  placeholder="Required Degree / Diploma"
                  className={fieldCls}
                />
              </div>
              <textarea
                rows={2}
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Plain-language summary..."
                className={`w-full ${fieldCls}`}
              />
              <div className="grid gap-3 md:grid-cols-2">
                <input
                  type="text"
                  required
                  value={eligibility}
                  onChange={(e) => setEligibility(e.target.value)}
                  placeholder="Eligibility (e.g. Class 12 Any Stream)"
                  className={fieldCls}
                />
                <input
                  type="text"
                  required
                  value={entranceExams}
                  onChange={(e) => setEntranceExams(e.target.value)}
                  placeholder="Exams (comma separated)"
                  className={fieldCls}
                />
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <input
                  type="text"
                  required
                  value={publicCost}
                  onChange={(e) => setPublicCost(e.target.value)}
                  placeholder="Public cost"
                  className={`${fieldCls} text-xs`}
                />
                <input
                  type="text"
                  required
                  value={privateCost}
                  onChange={(e) => setPrivateCost(e.target.value)}
                  placeholder="Private cost"
                  className={`${fieldCls} text-xs`}
                />
                <select
                  value={budgetFit}
                  onChange={(e) => setBudgetFit(e.target.value as BudgetTier)}
                  className={`${fieldCls} text-xs`}
                >
                  <option value="low">Low Cost</option>
                  <option value="moderate">Moderate</option>
                  <option value="flexible">Flexible</option>
                </select>
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[#3B6FB6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2E5696]"
              >
                {editingCareerId ? 'Save Career Changes' : 'Publish Career'}
              </button>
            </form>
          </div>

          <div className="max-h-[540px] space-y-2 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-6">
            <h3 className="text-base font-semibold text-[#1E293B]">
              Live Career Records ({overview?.careers.length || 0})
            </h3>
            {overview?.careers.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#1E293B]">{c.title}</p>
                  <p className="text-[#475569]">
                    {c.category} · {c.stream}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCareerId(c.id);
                      setTitle(c.title);
                      setCategory(c.category);
                      setStream(c.stream);
                      setSummary(c.summary);
                      setEligibility(c.eligibility);
                      setRequiredDegree(c.requiredDegree);
                      setDuration(c.duration);
                      setEntranceExams(c.entranceExams.join(', '));
                      setPublicCost(c.costRange.publicOption);
                      setPrivateCost(c.costRange.privateOption);
                      setBudgetFit(c.costRange.budgetFit);
                      setScholarshipsText(c.scholarships.join(', '));
                      setCoreSkills(c.coreSkills.join(', '));
                    }}
                    className="rounded p-1 text-[#2E5696] hover:bg-[#F4F7FB]"
                    title="Edit"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCareer(c.id)}
                    className="rounded p-1 text-[#B45309] hover:bg-[#FFFBEB]"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'colleges' && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveCollege}
            className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6 text-sm lg:col-span-5"
          >
            <h3 className="text-base font-semibold text-[#1E293B]">
              {editingCollegeId ? 'Edit College' : 'Add College'}
            </h3>
            <input
              type="text"
              required
              value={colName}
              onChange={(e) => setColName(e.target.value)}
              placeholder="Institute / University Name"
              className={`w-full ${fieldCls}`}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={colState}
                onChange={(e) => setColState(e.target.value)}
                placeholder="State (e.g. Maharashtra)"
                className={fieldCls}
              />
              <select
                value={colType}
                onChange={(e) => setColType(e.target.value as 'govt' | 'private')}
                className={fieldCls}
              >
                <option value="govt">Government</option>
                <option value="private">Private</option>
              </select>
            </div>
            <input
              type="text"
              required
              value={colCourses}
              onChange={(e) => setColCourses(e.target.value)}
              placeholder="Courses (comma separated)"
              className={`w-full ${fieldCls}`}
            />
            <input
              type="text"
              required
              value={colExams}
              onChange={(e) => setColExams(e.target.value)}
              placeholder="Accepted Exams (comma separated)"
              className={`w-full ${fieldCls}`}
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={colFeeLevel}
                onChange={(e) => setColFeeLevel(e.target.value as 'low' | 'medium' | 'high')}
                className={fieldCls}
              >
                <option value="low">Low Fee</option>
                <option value="medium">Medium Fee</option>
                <option value="high">High Fee</option>
              </select>
              <input
                type="text"
                required
                value={colFeeRange}
                onChange={(e) => setColFeeRange(e.target.value)}
                placeholder="Fee Range"
                className={fieldCls}
              />
            </div>
            <input
              type="url"
              required
              value={colUrl}
              onChange={(e) => setColUrl(e.target.value)}
              placeholder="Official URL (https://...)"
              className={`w-full ${fieldCls}`}
            />
            <button
              type="submit"
              className="rounded-lg bg-[#3B6FB6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2E5696]"
            >
              {editingCollegeId ? 'Save College Changes' : 'Add College'}
            </button>
          </form>

          <div className="max-h-[480px] space-y-2 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
            <h3 className="text-base font-semibold text-[#1E293B]">
              Colleges ({overview?.colleges.length || 0})
            </h3>
            {overview?.colleges.map((col) => (
              <div
                key={col.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#1E293B]">{col.name}</p>
                  <p className="text-[#475569]">
                    {col.state} · {col.type.toUpperCase()} · {col.acceptedExams.join(', ')}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCollegeId(col.id);
                      setColName(col.name);
                      setColState(col.state);
                      setColType(col.type);
                      setColCourses(col.courses.join(', '));
                      setColExams(col.acceptedExams.join(', '));
                      setColFeeLevel(col.feeLevel);
                      setColFeeRange(col.feeRange);
                      setColNirf(col.nirfRank);
                      setColUrl(col.sourceUrl);
                    }}
                    className="rounded p-1 text-[#2E5696] hover:bg-[#F4F7FB]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!adminToken) return;
                      await pathfinderApi.adminDeleteCollege(adminToken, col.id);
                      await refreshOverview(adminToken);
                    }}
                    className="rounded p-1 text-[#B45309] hover:bg-[#FFFBEB]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'scholarships' && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveScholarship}
            className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6 text-sm lg:col-span-5"
          >
            <h3 className="text-base font-semibold text-[#1E293B]">
              {editingSchId ? 'Edit Scholarship' : 'Add Scholarship'}
            </h3>
            <input
              type="text"
              required
              value={schName}
              onChange={(e) => setSchName(e.target.value)}
              placeholder="Scholarship Name"
              className={`w-full ${fieldCls}`}
            />
            <input
              type="text"
              required
              value={schProvider}
              onChange={(e) => setSchProvider(e.target.value)}
              placeholder="Provider / Ministry"
              className={`w-full ${fieldCls}`}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={schCategory}
                onChange={(e) => setSchCategory(e.target.value)}
                placeholder="Category"
                className={fieldCls}
              />
              <input
                type="text"
                required
                value={schIncome}
                onChange={(e) => setSchIncome(e.target.value)}
                placeholder="Income Limit"
                className={fieldCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={schState}
                onChange={(e) => setSchState(e.target.value)}
                placeholder="State / All India"
                className={fieldCls}
              />
              <input
                type="text"
                required
                value={schLevel}
                onChange={(e) => setSchLevel(e.target.value)}
                placeholder="Class Level"
                className={fieldCls}
              />
            </div>
            <input
              type="text"
              required
              value={schAmount}
              onChange={(e) => setSchAmount(e.target.value)}
              placeholder="Award Amount"
              className={`w-full ${fieldCls}`}
            />
            <input
              type="url"
              required
              value={schUrl}
              onChange={(e) => setSchUrl(e.target.value)}
              placeholder="Official URL"
              className={`w-full ${fieldCls}`}
            />
            <button
              type="submit"
              className="rounded-lg bg-[#3B6FB6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2E5696]"
            >
              {editingSchId ? 'Save Scholarship' : 'Add Scholarship'}
            </button>
          </form>

          <div className="max-h-[480px] space-y-2 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
            <h3 className="text-base font-semibold text-[#1E293B]">
              Scholarships ({overview?.scholarships.length || 0})
            </h3>
            {overview?.scholarships.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#1E293B]">{s.name}</p>
                  <p className="text-[#475569]">
                    {s.provider} · {s.amount}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSchId(s.id);
                      setSchName(s.name);
                      setSchProvider(s.provider);
                      setSchCategory(s.eligibility.category);
                      setSchIncome(s.eligibility.incomeLimit);
                      setSchState(s.eligibility.state);
                      setSchLevel(s.eligibility.classLevel);
                      setSchAmount(s.amount);
                      setSchUrl(s.officialUrl);
                    }}
                    className="rounded p-1 text-[#2E5696] hover:bg-[#F4F7FB]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!adminToken) return;
                      await pathfinderApi.adminDeleteScholarship(adminToken, s.id);
                      await refreshOverview(adminToken);
                    }}
                    className="rounded p-1 text-[#B45309] hover:bg-[#FFFBEB]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'exams' && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveExam}
            className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6 text-sm lg:col-span-5"
          >
            <h3 className="text-base font-semibold text-[#1E293B]">
              {editingExamId ? 'Edit Exam' : 'Add Entrance Exam'}
            </h3>
            <input
              type="text"
              required
              value={exName}
              onChange={(e) => setExName(e.target.value)}
              placeholder="Exam Name"
              className={`w-full ${fieldCls}`}
            />
            <input
              type="text"
              required
              value={exBody}
              onChange={(e) => setExBody(e.target.value)}
              placeholder="Conducting Body (e.g. NTA)"
              className={`w-full ${fieldCls}`}
            />
            <textarea
              rows={2}
              required
              value={exElig}
              onChange={(e) => setExElig(e.target.value)}
              placeholder="Eligibility"
              className={`w-full ${fieldCls}`}
            />
            <input
              type="text"
              required
              value={exWindow}
              onChange={(e) => setExWindow(e.target.value)}
              placeholder="Typical Application Window (mark confirm on site)"
              className={`w-full ${fieldCls}`}
            />
            <input
              type="text"
              value={exCareers}
              onChange={(e) => setExCareers(e.target.value)}
              placeholder="Linked Career IDs (comma separated)"
              className={`w-full ${fieldCls}`}
            />
            <input
              type="url"
              required
              value={exUrl}
              onChange={(e) => setExUrl(e.target.value)}
              placeholder="Official URL"
              className={`w-full ${fieldCls}`}
            />
            <button
              type="submit"
              className="rounded-lg bg-[#3B6FB6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2E5696]"
            >
              {editingExamId ? 'Save Exam' : 'Add Exam'}
            </button>
          </form>

          <div className="max-h-[480px] space-y-2 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
            <h3 className="text-base font-semibold text-[#1E293B]">
              Entrance Exams ({overview?.exams.length || 0})
            </h3>
            {overview?.exams.map((ex) => (
              <div
                key={ex.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#1E293B]">{ex.name}</p>
                  <p className="text-[#475569]">
                    {ex.conductingBody} · {ex.applicationWindow}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingExamId(ex.id);
                      setExName(ex.name);
                      setExBody(ex.conductingBody);
                      setExElig(ex.eligibility);
                      setExWindow(ex.applicationWindow);
                      setExUrl(ex.officialUrl);
                      setExCareers(ex.relatedCareers.join(', '));
                    }}
                    className="rounded p-1 text-[#2E5696] hover:bg-[#F4F7FB]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!adminToken) return;
                      await pathfinderApi.adminDeleteExam(adminToken, ex.id);
                      await refreshOverview(adminToken);
                    }}
                    className="rounded p-1 text-[#B45309] hover:bg-[#FFFBEB]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {activeTab === 'counsellors' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5">
            <div className="flex items-start gap-3">
              <div className="rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-2.5 text-[#2E5696]">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#1E293B]">
                  Individual Counsellor Access & Transition
                </h3>
                <p className="mt-1 text-xs text-[#475569]">
                  {overview?.counsellorTransition?.legacyTransitionActive
                    ? 'Transitional shared passcode sign-in is still available until your first individual counsellor account is created or retired.'
                    : 'Individual admin-managed counsellor logins are active. Shared passcode sign-in is retired.'}
                </p>
              </div>
            </div>
            {overview?.counsellorTransition?.legacyTransitionActive && (
              <button
                type="button"
                onClick={handleRetireLegacyPasscode}
                className="rounded-lg border border-[#F59E0B] bg-[#FFFBEB] px-3.5 py-2 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7]"
              >
                Retire Shared Passcode Now
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleCreateCounsellor}
              className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6 text-sm lg:col-span-5"
            >
              <div className="flex items-center gap-2">
                <Plus className="h-4 w-4 text-[#3B6FB6]" />
                <h3 className="text-base font-semibold text-[#1E293B]">Create Counsellor Login</h3>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1E293B]">Full Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={cnsName}
                  onChange={(e) => setCnsName(e.target.value)}
                  placeholder="e.g., Ms. Ananya Iyer"
                  className={`w-full ${fieldCls}`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1E293B]">Work Email</label>
                <input
                  type="email"
                  required
                  value={cnsEmail}
                  onChange={(e) => setCnsEmail(e.target.value)}
                  placeholder="counsellor@school.edu"
                  className={`w-full ${fieldCls}`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#1E293B]">
                  Initial Password (min 8 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={cnsPassword}
                  onChange={(e) => setCnsPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className={`w-full ${fieldCls}`}
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#475569]">
                <input
                  type="checkbox"
                  checked={cnsSendWelcome}
                  onChange={(e) => setCnsSendWelcome(e.target.checked)}
                  className="rounded border-[#CBD5E1]"
                />
                <span>Send portal invitation email (password is never sent by email)</span>
              </label>
              <button
                type="submit"
                className="w-full rounded-lg bg-[#3B6FB6] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2E5696]"
              >
                Create Counsellor Account
              </button>
            </form>

            <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
              <h3 className="text-base font-semibold text-[#1E293B]">
                Counsellor Accounts ({overview?.counsellorAccounts?.length || 0})
              </h3>
              {!overview?.counsellorAccounts || overview.counsellorAccounts.length === 0 ? (
                <p className="text-xs text-[#475569]">
                  No individual counsellor logins created yet. Add one on the left to replace the shared passcode.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {overview.counsellorAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="space-y-2 rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-3.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <UserCheck className="h-3.5 w-3.5 text-[#2E5696]" />
                            <span className="font-semibold text-[#1E293B]">{acc.name}</span>
                            <span
                              className={`font-semibold ${
                                acc.active ? 'text-[#15803D]' : 'text-[#B45309]'
                              }`}
                            >
                              · {acc.active ? 'Active' : 'Disabled'}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[#475569]">
                            {acc.email} · Created {new Date(acc.createdAt).toLocaleDateString()}
                            {acc.lastLoginAt
                              ? ` · Last sign-in ${new Date(acc.lastLoginAt).toLocaleString()}`
                              : ' · Never signed in'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setResetCnsId(resetCnsId === acc.id ? null : acc.id);
                              setResetCnsPassword('');
                            }}
                            className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#2E5696] hover:border-[#3B6FB6]"
                          >
                            <KeyRound className="h-3 w-3" />
                            <span>Reset Password</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleCounsellorActive(acc)}
                            className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1E293B] hover:border-[#3B6FB6]"
                          >
                            {acc.active ? 'Disable' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCounsellor(acc)}
                            className="rounded p-1 text-[#B45309] hover:bg-[#FFFBEB]"
                            title="Remove counsellor account"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {resetCnsId === acc.id && (
                        <form
                          onSubmit={handleResetCounsellorPassword}
                          className="flex flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-2"
                        >
                          <input
                            type="password"
                            required
                            minLength={8}
                            value={resetCnsPassword}
                            onChange={(e) => setResetCnsPassword(e.target.value)}
                            placeholder="New password (min 8 chars)"
                            className="flex-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#1E293B]"
                          />
                          <button
                            type="submit"
                            className="rounded-md bg-[#3B6FB6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2E5696]"
                          >
                            Save Password
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetCnsId(null);
                              setResetCnsPassword('');
                            }}
                            className="text-xs text-[#475569] hover:underline"
                          >
                            Cancel
                          </button>
                        </form>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'audit' && (
        <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-2 text-[#2E5696]">
                <ClipboardList className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#1E293B]">
                  Admin & Counsellor Audit Log ({auditTotal})
                </h3>
                <p className="text-xs text-[#475569]">
                  Admin-only activity trail recording who made changes, what changed, and when. Private message bodies are never stored here.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => adminToken && fetchAuditLogs(adminToken)}
              disabled={auditLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F4F7FB] px-3 py-1.5 text-xs font-medium text-[#1E293B] hover:border-[#3B6FB6] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${auditLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (adminToken) fetchAuditLogs(adminToken);
            }}
            className="grid grid-cols-1 gap-3 md:grid-cols-12"
          >
            <select
              value={auditRoleFilter}
              onChange={(e) => setAuditRoleFilter(e.target.value as '' | AuditActorRole)}
              className={`md:col-span-3 text-xs ${fieldCls}`}
              aria-label="Filter by actor role"
            >
              <option value="">All Roles</option>
              <option value="admin">Admin only</option>
              <option value="counsellor">Counsellor only</option>
            </select>
            <select
              value={auditTargetFilter}
              onChange={(e) => setAuditTargetFilter(e.target.value as '' | AuditTargetType)}
              className={`md:col-span-3 text-xs ${fieldCls}`}
              aria-label="Filter by record type"
            >
              <option value="">All Record Types</option>
              <option value="counsellor_account">Counsellor Accounts</option>
              <option value="counsellor_auth">Counsellor Passwords</option>
              <option value="counsellor_case">Counsellor Cases</option>
              <option value="appointment_slot">Appointment Slots</option>
              <option value="career">Careers</option>
              <option value="college">Colleges</option>
              <option value="scholarship">Scholarships</option>
              <option value="exam">Entrance Exams</option>
            </select>
            <input
              type="text"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Search actor, email, action, or summary..."
              className={`md:col-span-4 text-xs ${fieldCls}`}
            />
            <button
              type="submit"
              className="md:col-span-2 rounded-lg bg-[#3B6FB6] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2E5696]"
            >
              Search
            </button>
          </form>

          {auditErr && (
            <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
              {auditErr}
            </div>
          )}

          {auditLoading && auditLogs.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#475569]">Loading audit trail...</p>
          ) : auditLogs.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#475569]">
              No matching audit entries recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
              <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">When</th>
                    <th className="px-3.5 py-2.5 font-semibold">Who</th>
                    <th className="px-3.5 py-2.5 font-semibold">Action</th>
                    <th className="px-3.5 py-2.5 font-semibold">What Changed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF2] bg-white">
                  {auditLogs.map((entry) => (
                    <tr key={entry.id} className="align-top hover:bg-[#F8FAFC]">
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] text-[#475569]">
                        {new Date(entry.createdAt).toLocaleString()}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                              entry.actorRole === 'admin'
                                ? 'bg-[#E2EBF6] text-[#2E5696]'
                                : 'bg-[#ECFDF5] text-[#047857]'
                            }`}
                          >
                            {entry.actorRole}
                          </span>
                          <span className="font-semibold text-[#1E293B]">{entry.actorName}</span>
                        </div>
                        {entry.actorEmail && (
                          <div className="mt-0.5 text-[11px] text-[#475569]">{entry.actorEmail}</div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <div className="font-mono text-[11px] font-medium text-[#1E293B]">
                          {entry.action}
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {entry.targetType}
                          {entry.targetId ? ` · ${entry.targetId}` : ''}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-[#1E293B]">{entry.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
