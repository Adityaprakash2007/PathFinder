import type { CollegeItem } from '../types/pathfinder';

export const COLLEGES_CATALOG: CollegeItem[] = [
  { id: 'du', name: 'University of Delhi', state: 'Delhi', type: 'govt', courses: ['B.A.', 'B.Sc.', 'B.Com'], acceptedExams: ['CUET UG'], feeLevel: 'low', feeRange: '₹10k–₹35k/year', nirfRank: 'Top 20', sourceUrl: 'https://www.du.ac.in/', lastVerified: '2026-12-01' },
  { id: 'iit-bombay', name: 'IIT Bombay', state: 'Maharashtra', type: 'govt', courses: ['B.Tech', 'Dual Degree'], acceptedExams: ['JEE Advanced'], feeLevel: 'medium', feeRange: '₹2–3 lakh/year', nirfRank: 'Top 5', sourceUrl: 'https://www.iitb.ac.in/', lastVerified: '2026-12-01' },
  { id: 'aiims-delhi', name: 'AIIMS New Delhi', state: 'Delhi', type: 'govt', courses: ['MBBS', 'Nursing'], acceptedExams: ['NEET UG'], feeLevel: 'low', feeRange: '₹5k–₹10k/year', nirfRank: 'Top 5', sourceUrl: 'https://www.aiims.edu/', lastVerified: '2026-12-01' },
  { id: 'nift-delhi', name: 'NIFT Delhi', state: 'Delhi', type: 'govt', courses: ['Design', 'Fashion Technology'], acceptedExams: ['NIFT Entrance'], feeLevel: 'medium', feeRange: '₹2–3 lakh/year', nirfRank: 'Top design institution', sourceUrl: 'https://nift.ac.in/', lastVerified: '2026-12-01' },
  { id: 'christ-bangalore', name: 'Christ University', state: 'Karnataka', type: 'private', courses: ['BBA', 'B.A.', 'B.Sc.', 'B.Com'], acceptedExams: ['CUET UG', 'Christ Entrance'], feeLevel: 'high', feeRange: '₹2–5 lakh/year', nirfRank: 'Top 100', sourceUrl: 'https://christuniversity.in/', lastVerified: '2026-12-01' },
];
