import { ExamItem } from '../types/pathfinder';

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function escapeIcsText(text: string): string {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatIcsDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

function inferIndicativeDate(applicationWindow: string): Date {
  const now = new Date();
  const lower = applicationWindow.toLowerCase();
  const match = lower.match(
    /\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)\b/
  );
  if (!match) {
    const fallback = new Date(now);
    fallback.setDate(fallback.getDate() + 14);
    return fallback;
  }
  const monthIdx = MONTH_INDEX[match[1]];
  let year = now.getFullYear();
  if (monthIdx < now.getMonth()) {
    year += 1;
  }
  return new Date(year, monthIdx, 15);
}

export function buildExamIcsContent(exams: ExamItem[]): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PathFinder//Exam Deadline Tracker//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const exam of exams) {
    const start = inferIndicativeDate(exam.applicationWindow);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const summary = `${exam.name} — Verify Application Window`;
    const description = [
      `Conducting Body: ${exam.conductingBody}`,
      `Indicative Window: ${exam.applicationWindow}`,
      `Eligibility: ${exam.eligibility}`,
      `Official Portal: ${exam.officialUrl}`,
      'Important: Verify exact application deadlines on the official portal.',
    ].join('\n');

    lines.push(
      'BEGIN:VEVENT',
      `UID:pathfinder-${exam.id}@pathfinder.edu.in`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${formatIcsDate(start)}`,
      `DTEND;VALUE=DATE:${formatIcsDate(end)}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      `URL:${exam.officialUrl}`,
      'BEGIN:VALARM',
      'TRIGGER:-P7D',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`Reminder: Verify ${exam.name} dates on official site`)}`,
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadExamsIcs(exams: ExamItem[], filename = 'pathfinder_exam_reminders.ics'): void {
  if (exams.length === 0) return;
  const content = buildExamIcsContent(exams);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
