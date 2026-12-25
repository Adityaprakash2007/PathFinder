import React, { useEffect, useMemo, useState } from 'react';
import { Award, ExternalLink, Search, Sparkles } from 'lucide-react';
import { pathfinderApi } from '../api/client';
import { UI_TRANSLATIONS } from '../i18n/translations';
import { LanguageCode, ScholarshipItem, StudentProfile } from '../types/pathfinder';

interface Props {
  language: LanguageCode;
  studentToken?: string | null;
  profile?: StudentProfile | null;
}

export const ScholarshipsView: React.FC<Props> = ({ language, studentToken, profile }) => {
  const t = UI_TRANSLATIONS[language];
  const [scholarships, setScholarships] = useState<ScholarshipItem[]>([]);
  const [matchMap, setMatchMap] = useState<Record<string, { matchScore: number; matchReason: string }>>({});
  const [smartSort, setSmartSort] = useState(Boolean(studentToken));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    pathfinderApi
      .listScholarships()
      .then((res) => {
        if (active) setScholarships(res.scholarships);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load scholarships.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!studentToken) {
      setMatchMap({});
      return;
    }
    let active = true;
    pathfinderApi
      .getSmartMatches(studentToken)
      .then((res) => {
        if (!active) return;
        const map: Record<string, { matchScore: number; matchReason: string }> = {};
        for (const m of res.scholarships) {
          map[m.item.id] = { matchScore: m.matchScore, matchReason: m.matchReason };
        }
        setMatchMap(map);
        setSmartSort(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [studentToken, profile?.state, profile?.budgetTier, profile?.grade, profile?.stream]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = scholarships.filter((s) => {
      if (categoryFilter !== 'all' && !s.eligibility.category.toLowerCase().includes(categoryFilter)) {
        return false;
      }
      if (classFilter !== 'all' && !s.eligibility.classLevel.toLowerCase().includes(classFilter)) {
        return false;
      }
      if (q) {
        const hay = [s.name, s.provider, s.amount, s.eligibility.category, s.eligibility.state]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (smartSort && Object.keys(matchMap).length > 0) {
      return [...list].sort(
        (a, b) => (matchMap[b.id]?.matchScore || 0) - (matchMap[a.id]?.matchScore || 0)
      );
    }
    return list;
  }, [scholarships, categoryFilter, classFilter, query, smartSort, matchMap]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6]">
              Financial Support & Official Portals
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[#1E293B]">{t.scholarshipsTitle}</h1>
            <p className="mt-1.5 text-sm text-[#475569]">
              Never drop a dream solely due to tuition costs without checking central and state portals first. Always verify
              current annual deadlines and income ceilings directly on the official portal.
            </p>
          </div>
          {studentToken && Object.keys(matchMap).length > 0 && (
            <button
              type="button"
              onClick={() => setSmartSort((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                smartSort
                  ? 'border-[#3B6FB6] bg-[#3B6FB6] text-white'
                  : 'border-[#CBD5E1] bg-[#F4F7FB] text-[#2E5696]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{smartSort ? 'Smart Match Order: On' : 'Smart Match Order: Off'}</span>
            </button>
          )}
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search scholarship, provider, scheme..."
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#1E293B] placeholder:text-[#64748B] focus:border-[#3B6FB6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3B6FB6]"
            />
          </div>

          <select
            aria-label="Filter by student category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:outline-none"
          >
            <option value="all">All Categories</option>
            <option value="merit">Merit / All Categories</option>
            <option value="girl">Girl Students</option>
            <option value="sc/st/obc">SC / ST / OBC / Minority / EWS</option>
            <option value="differently-abled">Students with Disabilities (PwD)</option>
          </select>

          <select
            aria-label="Filter by class level"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#1E293B] focus:border-[#3B6FB6] focus:outline-none"
          >
            <option value="all">All Education Levels</option>
            <option value="class 11">Class 11–12</option>
            <option value="ug">Undergraduate (UG)</option>
            <option value="diploma">Diploma / Technical</option>
            <option value="ca">CA / Professional</option>
          </select>
        </div>
      </div>

      {loading && <p className="text-sm text-[#475569]">Loading scholarships...</p>}
      {error && <p className="text-sm text-[#92400E]">{error}</p>}

      {!loading && !error && (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((s) => {
            const match = matchMap[s.id];
            return (
              <article key={s.id} className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5">
                <div>
                  <div className="flex items-center justify-between text-xs text-[#475569]">
                    <span className="font-semibold text-[#2E5696]">{s.provider}</span>
                    <span className="font-mono text-[11px]">Verified {s.lastVerified}</span>
                  </div>
                  <h2 className="mt-1.5 flex items-start gap-2 text-base font-bold text-[#1E293B]">
                    <Award className="mt-0.5 h-4 w-4 shrink-0 text-[#2E5696]" />
                    <span>{s.name}</span>
                  </h2>
                  {match && (
                    <div className="mt-2.5 rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] px-3 py-2 text-xs text-[#26457A]">
                      <span className="font-mono font-semibold text-[#2E5696]">{match.matchScore}% match</span>
                      <span aria-hidden="true"> · </span>
                      <span>Why this matches you: {match.matchReason}</span>
                    </div>
                  )}
                  <div className="mt-3 space-y-1.5 text-xs text-[#334155]">
                    <p>
                      <strong className="text-[#1E293B]">Eligibility:</strong> {s.eligibility.category} · {s.eligibility.classLevel}
                    </p>
                    <p>
                      <strong className="text-[#1E293B]">Income Ceiling:</strong> {s.eligibility.incomeLimit}{' '}
                      <span className="ml-1 inline-block rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                        {t.verifyOnOfficialSite}
                      </span>
                    </p>
                    <p>
                      <strong className="text-[#1E293B]">Region:</strong> {s.eligibility.state}
                    </p>
                    <p className="tabular-nums">
                      <strong className="text-[#1E293B]">Support / Amount:</strong> {s.amount}{' '}
                      <span className="ml-1 inline-block rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                        {t.verifyOnOfficialSite}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#E2EBF6] pt-3">
                  <a
                    href={s.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B6FB6] hover:underline"
                  >
                    Apply / Check Official Portal
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <span className="text-[11px] text-[#475569]">Always use .gov.in / official links</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

