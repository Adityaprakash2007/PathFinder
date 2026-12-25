import type { ExamItem } from '../types/pathfinder';

export const EXAMS_CATALOG: ExamItem[] = [
  { id: 'jee-main', name: 'JEE Main', conductingBody: 'NTA', eligibility: 'Class 12 or equivalent PCM', officialUrl: 'https://jeemain.nta.nic.in/', applicationWindow: 'Varies by session; check official notice', relatedCareers: ['career-engineering', 'career-cybersecurity'], lastVerified: '2026-12-01' },
  { id: 'neet-ug', name: 'NEET UG', conductingBody: 'NTA', eligibility: 'Class 12 PCB', officialUrl: 'https://neet.nta.nic.in/', applicationWindow: 'Usually announced in early year', relatedCareers: ['career-doctor', 'career-data-science'], lastVerified: '2026-12-01' },
  { id: 'cuet-ug', name: 'CUET UG', conductingBody: 'NTA', eligibility: 'Class 12 or equivalent', officialUrl: 'https://cuet.nta.nic.in/', applicationWindow: 'Usually announced between February and May', relatedCareers: ['career-commerce', 'career-data-science'], lastVerified: '2026-12-01' },
  { id: 'nift', name: 'NIFT Entrance Examination', conductingBody: 'NIFT', eligibility: 'Class 12 or equivalent', officialUrl: 'https://niftees.ntaonline.in/', applicationWindow: 'Usually announced before the exam year', relatedCareers: ['career-designer'], lastVerified: '2026-12-01' },
];
