import type { ScholarshipItem } from '../types/pathfinder';

export const SCHOLARSHIPS_CATALOG: ScholarshipItem[] = [
  { id: 'national-scholarship', name: 'National Scholarship Portal Schemes', provider: 'Government of India', eligibility: { category: 'Scheme-specific', incomeLimit: 'Scheme-specific', state: 'All India', classLevel: 'School and higher education' }, amount: 'Varies by scheme', officialUrl: 'https://scholarships.gov.in/', lastVerified: '2026-12-01' },
  { id: 'national-means-cum-merit', name: 'National Means-cum-Merit Scholarship', provider: 'Department of School Education & Literacy', eligibility: { category: 'Eligible students', incomeLimit: '₹3.5 lakh/year or as notified', state: 'All India', classLevel: 'Classes 9–12' }, amount: '₹12,000 per year', officialUrl: 'https://scholarships.gov.in/', lastVerified: '2026-12-01' },
  { id: 'begum-hazrat-mahal', name: 'Begum Hazrat Mahal National Scholarship', provider: 'Maulana Azad Education Foundation', eligibility: { category: 'Girl students', incomeLimit: 'Scheme-specific', state: 'All India', classLevel: 'Classes 9–12 and college' }, amount: 'Varies', officialUrl: 'https://maef.nic.in/', lastVerified: '2026-12-01' },
  { id: 'pms-sc', name: 'Post Matric Scholarship for SC Students', provider: 'Central/state governments', eligibility: { category: 'SC', incomeLimit: 'State/central rules', state: 'Eligible states', classLevel: 'Post matriculation' }, amount: 'Tuition + maintenance as notified', officialUrl: 'https://scholarships.gov.in/', lastVerified: '2026-12-01' },
];
