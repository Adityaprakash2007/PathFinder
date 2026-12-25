import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileText, Layers } from 'lucide-react';
import { pathfinderApi } from '../api/client';

const MAJOR_ITEMS = [
  {
    code: 'M1',
    title: 'Multi-Role JWT Auth & Consent',
    detail: 'Guest entry + bcryptjs/JWT accounts for Student, Counsellor, and Admin roles with explicit consent gate.',
  },
  {
    code: 'M2',
    title: '30-Question RIASEC Quiz & Skill Gap',
    detail: 'One-question-at-a-time Holland interest exploration plus interactive NPTEL/SWAYAM skill-readiness tracker.',
  },
  {
    code: 'M3',
    title: 'AI Career Chat & Comfort Mode',
    detail: 'Pre-AI urgent distress triage, Hindi/Tamil/English replies, rule-based fallback, and gentle Comfort Mode.',
  },
  {
    code: 'M4',
    title: '47+ Careers, Colleges, Scholarships & Exams',
    detail: 'Includes Vocational & Skilled Trades, NIRF/fee filters, scholarship portals, and Admin live CRUD console.',
  },
  {
    code: 'M5',
    title: 'Actionable Roadmaps & PDF Report',
    detail: 'Phase-wise school milestones with completion checkboxes, budget-friendly backups, and jsPDF export.',
  },
  {
    code: 'M6',
    title: 'Counsellor Desk & Analytics',
    detail: 'Protected RBAC triage queue, anonymous safeguard tokens, editable AI summaries, and weekly charts.',
  },
];

const MINOR_ITEMS = [
  'Express security & observability: helmet, scoped cors, express-rate-limit, zod validation & morgan logs',
  'MongoDB Mongoose schemas (server/models/mongooseModels.ts) with instant local fallback when MONGODB_URI is unset',
  'React Router v7 SPA navigation with JWT Bearer tokens held strictly in React memory + Delete My Data control',
  'Accessibility Mode (high contrast, larger type, reduced motion) + English / Hindi / Tamil UI support',
  'Node built-in test runner suite (10 unit tests via npm test) + importable Postman v2.1 API collection',
  'Complete docs/ pack: data-to-verify.md, evaluation-template.md, literature-survey-template.md & Viva guide',
];

export const BlueprintView: React.FC<{ adminToken?: string | null }> = () => {
  const [sections, setSections] = useState<
    Array<{ id: string; title: string; file: string; content: string }>
  >([]);
  const [activeDocId, setActiveDocId] = useState('analysis');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    pathfinderApi
      .getBlueprintDocs()
      .then((res) => {
        setSections(res.sections);
        if (res.sections[0]) setActiveDocId(res.sections[0].id);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const activeDoc = sections.find((s) => s.id === activeDocId) || sections[0];

  return (
    <div className="space-y-6">
      {/* Top Banner in Royal Sapphire Blue (#2E5696) anchoring the white documentation below */}
      <div className="rounded-xl border border-[#26457A] bg-[#2E5696] p-6 text-white">
        <div className="max-w-3xl space-y-1.5">
          <div className="text-xs text-[#C9DAF0]">
            <span>PathFinder Documentation & Architecture</span>
            <span aria-hidden="true"> · </span>
            <span>Research & Verification Reference</span>
          </div>
          <h2 className="text-2xl font-semibold text-white text-balance">
            Platform Architecture, Safeguards & Research Documentation
          </h2>
          <p className="text-sm text-[#E2EBF6]">
            Browse the complete project analysis, data verification checklist, evaluation & literature templates,
            architecture notes, and API specifications below.
          </p>
        </div>
      </div>

      {/* Major vs Minor Snapshot */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#3B6FB6]" />
            <h3 className="text-base font-semibold text-[#1E293B]">6 Major Functional Pillars</h3>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {MAJOR_ITEMS.map((item) => (
              <div key={item.code} className="space-y-1 rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-4">
                <div className="font-mono text-xs font-semibold text-[#3B6FB6]">{item.code}</div>
                <h4 className="text-sm font-semibold text-[#1E293B]">{item.title}</h4>
                <p className="text-xs leading-relaxed text-[#334155]">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#3B6FB6]" />
            <h3 className="text-base font-semibold text-[#1E293B]">Supporting Components & Documentation</h3>
          </div>
          <ul className="space-y-2.5 text-sm text-[#334155]">
            {MINOR_ITEMS.map((m) => (
              <li key={m} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2E5696]" />
                <span>{m}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Full Markdown Documentation Viewer */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F4F7FB] p-4">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white p-1">
            {sections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveDocId(sec.id)}
                className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeDocId === sec.id
                    ? 'bg-[#3B6FB6] text-white shadow-sm'
                    : 'text-[#475569] hover:text-[#1E293B]'
                }`}
              >
                {sec.title}
              </button>
            ))}
          </div>
          {activeDoc && (
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#2E5696]">
              <FileText className="h-3.5 w-3.5" />
              <span>docs/{activeDoc.file}</span>
            </span>
          )}
        </div>

        <div className="p-6">
          {loading ? (
            <p className="text-sm text-[#475569]">Loading project documentation...</p>
          ) : activeDoc ? (
            <pre className="max-h-[540px] overflow-y-auto whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#1E293B]">
              {activeDoc.content}
            </pre>
          ) : (
            <p className="text-sm text-[#475569]">Documentation unavailable.</p>
          )}
        </div>
      </div>
    </div>
  );
};
