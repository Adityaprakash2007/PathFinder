import crypto from 'crypto';
import { escapeHtml, sendEmail } from './mail';
import type { StoreRepository } from './repository';
import type { StoredUserRecord } from './store';

export type ReminderScope = 'all' | 'exams' | 'appointments';

export interface DispatchRemindersResult {
  optedIn: boolean;
  examsSent: number;
  appointmentsSent: number;
  skippedAlreadySent: number;
  skippedByPreferences: number;
}

function normalizeWindowKey(windowLabel: string): string {
  return windowLabel.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 100);
}

export async function dispatchRemindersForUser(
  repo: StoreRepository,
  user: StoredUserRecord,
  options: { baseUrl: string; scope?: ReminderScope }
): Promise<DispatchRemindersResult> {
  const result: DispatchRemindersResult = {
    optedIn: false,
    examsSent: 0,
    appointmentsSent: 0,
    skippedAlreadySent: 0,
    skippedByPreferences: 0,
  };

  if (user.role !== 'student' || !user.email) {
    return result;
  }

  const prefs = user.notificationPreferences || {
    examDeadlines: true,
    roadmapReminders: true,
    counsellorUpdates: true,
    emailRemindersOptIn: false,
  };

  if (prefs.emailRemindersOptIn !== true) {
    return result;
  }

  result.optedIn = true;
  const scope = options.scope || 'all';
  const baseUrl = options.baseUrl.replace(/\/$/, '');

  if (scope === 'all' || scope === 'exams') {
    const savedExamIds = Array.isArray(user.savedExamIds) ? user.savedExamIds : [];
    if (savedExamIds.length > 0) {
      if (prefs.examDeadlines === false) {
        result.skippedByPreferences += savedExamIds.length;
      } else {
        const exams = await repo.getEffectiveExams();
        const examMap = new Map(exams.map((ex) => [ex.id, ex]));

        for (const examId of savedExamIds) {
          const exam = examMap.get(examId);
          if (!exam) continue;

          const dedupKey = `exam:${user.id}:${exam.id}:${normalizeWindowKey(exam.applicationWindow)}`;
          const claimed = await repo.tryClaimReminderDelivery({
            id: `rem-${crypto.randomUUID().slice(0, 12)}`,
            dedupKey,
            userId: user.id,
            kind: 'exam_date',
            targetId: exam.id,
            sentAt: new Date().toISOString(),
          });

          if (!claimed) {
            result.skippedAlreadySent += 1;
            continue;
          }

          try {
            const sendRes = await sendEmail({
              to: user.email,
              subject: `Saved Exam Reminder: ${exam.name} — PathFinder`,
              text: [
                `Hello ${user.name},`,
                '',
                `You opted in to PathFinder email reminders for your saved entrance exam:`,
                `- Exam: ${exam.name}`,
                `- Conducting Body: ${exam.conductingBody}`,
                `- Indicative Application Window: ${exam.applicationWindow}`,
                `- Official Portal: ${exam.officialUrl}`,
                '',
                'Please verify final dates and registration deadlines on the official portal.',
                `Manage your saved exams: ${baseUrl}/exams`,
                `Update reminder preferences: ${baseUrl}/profile`,
              ].join('\n'),
              html: [
                `<p>Hello ${escapeHtml(user.name)},</p>`,
                '<p>You opted in to PathFinder email reminders for your saved entrance exam:</p>',
                '<ul>',
                `<li><strong>Exam:</strong> ${escapeHtml(exam.name)}</li>`,
                `<li><strong>Conducting Body:</strong> ${escapeHtml(exam.conductingBody)}</li>`,
                `<li><strong>Indicative Application Window:</strong> ${escapeHtml(exam.applicationWindow)}</li>`,
                `<li><strong>Official Portal:</strong> <a href="${escapeHtml(exam.officialUrl)}">${escapeHtml(exam.officialUrl)}</a></li>`,
                '</ul>',
                '<p>Please verify final dates and registration deadlines on the official portal.</p>',
                `<p><a href="${escapeHtml(baseUrl)}/exams">View Saved Exams</a> · <a href="${escapeHtml(baseUrl)}/profile">Manage Email Preferences</a></p>`,
              ].join(''),
            });

            if (sendRes.mode === 'disabled') {
              await repo.releaseReminderDeliveryClaim(dedupKey);
            } else {
              result.examsSent += 1;
            }
          } catch (err) {
            await repo.releaseReminderDeliveryClaim(dedupKey);
            console.warn(
              '[reminders] Exam reminder email warning:',
              err instanceof Error ? err.message : String(err)
            );
          }
        }
      }
    }
  }

  if (scope === 'all' || scope === 'appointments') {
    const allSlots = await repo.listAppointmentSlots();
    const bookedSlots = allSlots.filter(
      (s) => s.status === 'Booked' && s.bookedByStudentId === user.id
    );

    if (bookedSlots.length > 0) {
      if (prefs.counsellorUpdates === false) {
        result.skippedByPreferences += bookedSlots.length;
      } else {
        for (const slot of bookedSlots) {
          const dedupKey = `appointment:${user.id}:${slot.id}`;
          const claimed = await repo.tryClaimReminderDelivery({
            id: `rem-${crypto.randomUUID().slice(0, 12)}`,
            dedupKey,
            userId: user.id,
            kind: 'appointment',
            targetId: slot.id,
            sentAt: new Date().toISOString(),
          });

          if (!claimed) {
            result.skippedAlreadySent += 1;
            continue;
          }

          try {
            // Strictly omit studentNote, counsellor thread messages, and AI chat content from emails
            const sendRes = await sendEmail({
              to: user.email,
              subject: `Counsellor Appointment Reminder (${slot.dateLabel}) — PathFinder`,
              text: [
                `Hello ${user.name},`,
                '',
                'This is your scheduled PathFinder counsellor appointment reminder:',
                `- Counsellor: ${slot.counsellorName}`,
                `- Date: ${slot.dateLabel}`,
                `- Time: ${slot.timeLabel}`,
                `- Session Mode: ${slot.mode}`,
                `- Booking Reference: ${slot.id}`,
                '',
                'For your privacy, no chat messages or personal notes are included in reminder emails.',
                `View appointment details: ${baseUrl}/counsellor`,
                `Update reminder preferences: ${baseUrl}/profile`,
              ].join('\n'),
              html: [
                `<p>Hello ${escapeHtml(user.name)},</p>`,
                '<p>This is your scheduled PathFinder counsellor appointment reminder:</p>',
                '<ul>',
                `<li><strong>Counsellor:</strong> ${escapeHtml(slot.counsellorName)}</li>`,
                `<li><strong>Date:</strong> ${escapeHtml(slot.dateLabel)}</li>`,
                `<li><strong>Time:</strong> ${escapeHtml(slot.timeLabel)}</li>`,
                `<li><strong>Session Mode:</strong> ${escapeHtml(slot.mode)}</li>`,
                `<li><strong>Booking Reference:</strong> ${escapeHtml(slot.id)}</li>`,
                '</ul>',
                '<p>For your privacy, no chat messages or personal notes are included in reminder emails.</p>',
                `<p><a href="${escapeHtml(baseUrl)}/counsellor">Open Counsellor Desk</a> · <a href="${escapeHtml(baseUrl)}/profile">Manage Email Preferences</a></p>`,
              ].join(''),
            });

            if (sendRes.mode === 'disabled') {
              await repo.releaseReminderDeliveryClaim(dedupKey);
            } else {
              result.appointmentsSent += 1;
            }
          } catch (err) {
            await repo.releaseReminderDeliveryClaim(dedupKey);
            console.warn(
              '[reminders] Appointment reminder email warning:',
              err instanceof Error ? err.message : String(err)
            );
          }
        }
      }
    }
  }

  return result;
}

export async function dispatchRemindersForAllOptedInUsers(
  repo: StoreRepository,
  baseUrl: string
): Promise<{ usersProcessed: number; emailsSent: number }> {
  const users = await repo.listUsers();
  let usersProcessed = 0;
  let emailsSent = 0;

  for (const user of users) {
    if (user.role !== 'student' || !user.email) continue;
    if (user.notificationPreferences?.emailRemindersOptIn !== true) continue;
    usersProcessed += 1;
    const res = await dispatchRemindersForUser(repo, user, { baseUrl, scope: 'all' });
    emailsSent += res.examsSent + res.appointmentsSent;
  }

  return { usersProcessed, emailsSent };
}
