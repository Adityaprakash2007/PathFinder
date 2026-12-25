import React from 'react';
import { ExternalLink, Globe2, PhoneCall, ShieldCheck } from 'lucide-react';
import { UI_TRANSLATIONS } from '../i18n/translations';
import { LanguageCode } from '../types/pathfinder';

interface Props {
  language: LanguageCode;
}

const OFFICIAL_PORTALS = [
  {
    name: 'National Career Service (NCS)',
    body: 'Ministry of Labour & Employment, Govt. of India',
    purpose: 'Verified career profiles, skill-sector insights, apprenticeships, and vocational guidance across India.',
    url: 'https://www.ncs.gov.in/',
  },
  {
    name: 'Ministry of Education — Career Guidance & Manodarpan',
    body: 'Ministry of Education, Govt. of India',
    purpose: 'Student psychosocial support, exam stress guidance, and school-level career resources.',
    url: 'https://manodarpan.education.gov.in/',
  },
  {
    name: 'Samagra Shiksha — Vocational Education',
    body: 'Dept. of School Education & Literacy',
    purpose: 'NSQF-aligned school vocational subjects (IT, Healthcare, Electronics, Automotive, Tourism, Agriculture) from Class 9–12.',
    url: 'https://samagra.education.gov.in/vocational.html',
  },
  {
    name: 'National Scholarship Portal (NSP)',
    body: 'Government of India',
    purpose: 'Single verified portal for central, AICTE, UGC, and state post-matric & merit-cum-means scholarships.',
    url: 'https://scholarships.gov.in/',
  },
  {
    name: 'NIRF India Rankings',
    body: 'Ministry of Education',
    purpose: 'Official annual ranking parameters for Indian universities, engineering, medical, design, law, and management institutes.',
    url: 'https://www.nirfindia.org/',
  },
  {
    name: 'SWAYAM & NPTEL Free Courses',
    body: 'IITs, IIMs, UGC & Ministry of Education',
    purpose: '100% free video lectures and college-level foundation courses (certificates optional for nominal exam fee).',
    url: 'https://swayam.gov.in/',
  },
  {
    name: 'Skill India Digital Hub & NCVET / ITI Portal',
    body: 'Ministry of Skill Development & Entrepreneurship',
    purpose: 'Free and affordable skill courses, ITI trade directories, and National Apprenticeship Promotion Scheme (NAPS).',
    url: 'https://www.skillindiadigital.gov.in/',
  },
  {
    name: 'NCERT Vocational & Career Textbooks (e-Pathshala)',
    body: 'NCERT',
    purpose: 'Free Class 9–12 NCERT textbooks and skill-education manuals in English and Hindi.',
    url: 'https://ncert.nic.in/',
  },
];

export const ResourcesView: React.FC<Props> = ({ language }) => {
  const t = UI_TRANSLATIONS[language];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6]">
          Verified Public Portals
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[#1E293B]">{t.resourcesTitle}</h1>
        <p className="mt-1.5 text-sm text-[#475569]">
          Bookmark these official Indian government and academic portals to verify entrance dates, fee waivers,
          vocational courses, and free study materials.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {OFFICIAL_PORTALS.map((portal) => (
          <a
            key={portal.name}
            href={portal.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 transition hover:border-[#3B6FB6]"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#2E5696]">{portal.body}</span>
                <ExternalLink className="h-4 w-4 text-[#3B6FB6]" />
              </div>
              <h2 className="mt-1.5 flex items-center gap-2 text-base font-bold text-[#1E293B]">
                <Globe2 className="h-4 w-4 shrink-0 text-[#2E5696]" />
                <span>{portal.name}</span>
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#334155]">{portal.purpose}</p>
            </div>
            <p className="mt-3 font-mono text-[11px] text-[#475569]">{portal.url}</p>
          </a>
        ))}
      </div>

      <div className="rounded-xl border border-[#C9DAF0] bg-[#F4F7FB] p-5">
        <div className="flex items-start gap-3">
          <PhoneCall className="mt-0.5 h-5 w-5 shrink-0 text-[#2E5696]" />
          <div className="space-y-1 text-xs text-[#2E5696]">
            <p className="font-bold text-[#26457A]">24×7 Free Student Support & Mental Wellbeing Helplines (India)</p>
            <p className="text-[#334155]">
              <strong className="text-[#26457A]">Tele-MANAS (Govt. of India):</strong> 14416 or 1800-891-4416 ·{' '}
              <strong className="text-[#26457A]">Manodarpan Toll-Free:</strong> 8448440632 ·{' '}
              <strong className="text-[#26457A]">Childline:</strong> 1098
            </p>
            <p className="flex items-center gap-1.5 pt-1 text-[#2E5696]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#2E5696]" />
              PathFinder does not diagnose or replace human counselling. Use the Counsellor tab anytime to talk to a
              school counsellor confidentially.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
