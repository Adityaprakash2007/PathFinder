import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Compass, ExternalLink, HeartHandshake, Mail, Shield, X } from 'lucide-react';

const FAQS = [
  {
    q: 'Are the course fees and exam dates shown on PathFinder official?',
    a: 'All fee ranges and application windows are approximate starting points compiled from public university portals (UGC, AICTE, NTA, JoSAA, CUET). Always confirm final fees and dates on the official institution or conducting body website.',
  },
  {
    q: 'Is the 30-question RIASEC quiz a psychological or IQ diagnosis?',
    a: 'No. The RIASEC quiz helps reflect your current work-style preferences (Realistic, Investigative, Artistic, Social, Enterprising, Conventional) to suggest careers worth exploring.',
  },
  {
    q: 'How does PathFinder protect student privacy under DPDP Act 2023?',
    a: 'Only minimal study inputs are stored, and under-18 students require parent/guardian consent. You can delete all saved roadmaps, chat history, and profile records anytime from Profile & Settings or Privacy.',
  },
  {
    q: 'Can I speak with a human counsellor instead of relying only on AI?',
    a: 'Yes. Visit the Counsellor Portal to submit a confidential or anonymous request, track action items, and book an appointment slot.',
  },
];

export const GlobalFooter: React.FC = () => {
  const [modalTopic, setModalTopic] = useState<'about' | 'contact' | 'faq' | 'terms' | null>(null);

  return (
    <footer className="mt-16 border-t border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] dark:border-[#1E293B] dark:bg-[#0B1120] dark:text-slate-300">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="space-y-3 md:col-span-4">
            <Link to="/" className="font-display text-lg font-bold tracking-tight text-[#26457A] dark:text-white">
              Path<span className="text-[#3B6FB6] dark:text-[#93C5FD]">Finder</span>
            </Link>
            <p className="text-xs font-semibold text-[#2E5696] dark:text-[#93C5FD]">
              Discover Your Path. Build Your Future.
            </p>
            <p className="text-xs leading-relaxed text-[#475569] dark:text-slate-400">
              An explainable career guidance, course comparison, and skill readiness platform built for Indian students
              and parents—prioritizing affordability, transparency, and practical choices.
            </p>
          </div>

          <div className="space-y-2.5 md:col-span-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E293B] dark:text-white">Platform</h3>
            <ul className="space-y-1.5 text-xs">
              <li><Link to="/" className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]">Home</Link></li>
              <li><Link to="/courses" className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]">Explore Courses</Link></li>
              <li><Link to="/compare-courses" className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]">Compare Courses</Link></li>
              <li><Link to="/roadmap" className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]">Career Roadmap</Link></li>
              <li><Link to="/recommendations" className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]">AI Recommendations</Link></li>
              <li><Link to="/skills" className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]">Skill Analyzer</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5 md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E293B] dark:text-white">
              Directories & Support
            </h3>
            <ul className="space-y-1.5 text-xs">
              <li><Link to="/quiz" className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]">RIASEC Interest Quiz</Link></li>
              <li><Link to="/colleges" className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]">Colleges Directory</Link></li>
              <li><Link to="/scholarships" className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]">Scholarships & Fee Aid</Link></li>
              <li><Link to="/exams" className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]">Entrance Exam Calendar</Link></li>
              <li><Link to="/counsellor" className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]">School Counsellor Portal</Link></li>
              <li><Link to="/resources" className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]">Official Govt Portals</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5 md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E293B] dark:text-white">
              Company & Legal
            </h3>
            <ul className="space-y-1.5 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => setModalTopic('about')}
                  className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setModalTopic('contact')}
                  className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]"
                >
                  Contact & Helpline
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setModalTopic('faq')}
                  className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]"
                >
                  Frequently Asked Questions (FAQ)
                </button>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]">
                  Privacy Policy (DPDP 2023)
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setModalTopic('terms')}
                  className="hover:text-[#2E5696] dark:hover:text-[#93C5FD]"
                >
                  Terms of Educational Use
                </button>
              </li>
            </ul>
            <div className="flex flex-wrap gap-3 pt-2 text-[11px] text-[#475569] dark:text-slate-400">
              <a
                href="https://www.ncs.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[#2E5696] dark:hover:text-[#93C5FD]"
              >
                <span>NCS India</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="https://swayam.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[#2E5696] dark:hover:text-[#93C5FD]"
              >
                <span>SWAYAM</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="https://scholarships.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[#2E5696] dark:hover:text-[#93C5FD]"
              >
                <span>NSP</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col justify-between gap-3 border-t border-[#E2E8F0] pt-6 text-[11px] text-[#64748B] sm:flex-row sm:items-center dark:border-[#1E293B] dark:text-slate-400">
          <p>© {new Date().getFullYear()} PathFinder Student Guidance Platform. Educational planning support only.</p>
          <p>Free Mental Health & Career Support (India): Tele-MANAS 14416 · Kiran 1800-599-0019</p>
        </div>
      </div>

      {modalTopic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/70 p-4 backdrop-blur-xs"
          onClick={() => setModalTopic(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl dark:border-[#334155] dark:bg-[#0F172A] dark:text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3 dark:border-[#1E293B]">
              <h3 className="text-base font-bold text-[#1E293B] dark:text-white">
                {modalTopic === 'about' && 'About PathFinder'}
                {modalTopic === 'contact' && 'Contact & Student Support'}
                {modalTopic === 'faq' && 'Frequently Asked Questions'}
                {modalTopic === 'terms' && 'Terms of Educational Use'}
              </h3>
              <button
                type="button"
                onClick={() => setModalTopic(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#475569] hover:bg-[#F8FAFC] dark:text-slate-300 dark:hover:bg-[#1E293B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#334155] dark:text-slate-300">
              {modalTopic === 'about' && (
                <>
                  <div className="flex items-center gap-2 font-semibold text-[#2E5696] dark:text-[#93C5FD]">
                    <Compass className="h-4 w-4" />
                    <span>Discover Your Path. Build Your Future.</span>
                  </div>
                  <p>
                    PathFinder helps Class 9–12 students and early undergraduates move from confusion to clear,
                    affordable education decisions—combining transparent course comparisons, RIASEC exploration, public
                    scholarship discovery, and human counsellor coordination.
                  </p>
                </>
              )}

              {modalTopic === 'contact' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 font-semibold text-[#2E5696] dark:text-[#93C5FD]">
                    <Mail className="h-4 w-4" />
                    <span>School & Student Guidance Channels</span>
                  </div>
                  <p>
                    Need personal academic guidance? Submit an inquiry or book a time slot through the{' '}
                    <Link
                      to="/counsellor"
                      onClick={() => setModalTopic(null)}
                      className="font-semibold text-[#3B6FB6] underline"
                    >
                      School Counsellor Portal
                    </Link>
                    .
                  </p>
                  <div className="rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-3 dark:border-[#1E293B] dark:bg-[#111A2E]">
                    <p className="font-semibold text-[#26457A] dark:text-[#93C5FD]">24x7 National Student Helplines</p>
                    <p className="mt-1">Tele-MANAS: 14416 or 1-800-891-4416 · Childline India: 1098 · NCS India: 1514</p>
                  </div>
                </div>
              )}

              {modalTopic === 'faq' && (
                <div className="space-y-3">
                  {FAQS.map((f) => (
                    <div
                      key={f.q}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#1E293B] dark:bg-[#111A2E]"
                    >
                      <p className="flex items-center gap-1.5 font-semibold text-[#1E293B] dark:text-white">
                        <BookOpen className="h-3.5 w-3.5 text-[#3B6FB6]" />
                        <span>{f.q}</span>
                      </p>
                      <p className="mt-1 text-[#475569] dark:text-slate-300">{f.a}</p>
                    </div>
                  ))}
                </div>
              )}

              {modalTopic === 'terms' && (
                <div className="space-y-2.5">
                  <p className="flex items-center gap-1.5 font-semibold text-[#26457A] dark:text-[#93C5FD]">
                    <Shield className="h-4 w-4" />
                    <span>Educational Guidance Disclaimer</span>
                  </p>
                  <p>
                    PathFinder provides curated informational comparisons and AI-assisted guidance strictly for
                    educational planning. Admissions, eligibility cutoffs, scholarships, and fee schedules are governed by
                    individual institutions and statutory bodies (NTA, UGC, AICTE, NMC, BCI).
                  </p>
                  <p className="flex items-center gap-1.5 text-[#475569] dark:text-slate-400">
                    <HeartHandshake className="h-4 w-4 text-[#3B6FB6]" />
                    <span>Always consult a parent, teacher, or certified school counsellor before final enrollment.</span>
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};
