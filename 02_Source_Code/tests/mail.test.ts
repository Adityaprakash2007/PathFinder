import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  escapeHtml,
  getSmtpConfig,
  isSmtpConfigured,
  resetMailTransportCache,
  sendEmail,
  setMailTransportOverrideForTests,
} from '../server/mail';

const ORIGINAL_ENV = {
  NODE_ENV: process.env.NODE_ENV,
  SMTP_HOST: process.env.SMTP_HOST,
  SMTP_PORT: process.env.SMTP_PORT,
  SMTP_SECURE: process.env.SMTP_SECURE,
  SMTP_USER: process.env.SMTP_USER,
  SMTP_PASS: process.env.SMTP_PASS,
  SMTP_FROM: process.env.SMTP_FROM,
};

function clearSmtpEnv() {
  delete process.env.SMTP_HOST;
  delete process.env.SMTP_PORT;
  delete process.env.SMTP_SECURE;
  delete process.env.SMTP_USER;
  delete process.env.SMTP_PASS;
  delete process.env.SMTP_FROM;
}

afterEach(() => {
  setMailTransportOverrideForTests(null);
  resetMailTransportCache();
  for (const [key, val] of Object.entries(ORIGINAL_ENV)) {
    if (val === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = val;
    }
  }
});

test('sendEmail validates inputs with Zod and blocks invalid email or header breaks', async () => {
  clearSmtpEnv();
  process.env.NODE_ENV = 'development';

  await assert.rejects(
    () =>
      sendEmail({
        to: 'not-an-email',
        subject: 'Hello',
        text: 'Body text',
      }),
    /Valid recipient email/i
  );

  await assert.rejects(
    () =>
      sendEmail({
        to: 'student@example.com',
        subject: 'Bad\nSubject',
        text: 'Body text',
      }),
    /cannot contain line breaks/i
  );

  await assert.rejects(
    () =>
      sendEmail({
        to: 'student@example.com',
        subject: 'Valid subject',
        text: '   ',
      }),
    /text body is required/i
  );
});

test('sendEmail logs emails in development only when SMTP settings are omitted', async () => {
  clearSmtpEnv();
  assert.equal(isSmtpConfigured(), false);

  const infoCalls: string[] = [];
  const warnCalls: string[] = [];
  const origInfo = console.info;
  const origWarn = console.warn;
  console.info = (...args: unknown[]) => {
    infoCalls.push(args.map(String).join(' '));
  };
  console.warn = (...args: unknown[]) => {
    warnCalls.push(args.map(String).join(' '));
  };

  try {
    process.env.NODE_ENV = 'development';
    const devRes = await sendEmail({
      to: 'student@example.com',
      subject: 'Dev Verification Code',
      text: 'Hello student, verify your PathFinder email.',
    });
    assert.equal(devRes.delivered, false);
    assert.equal(devRes.mode, 'dev-log');
    assert.equal(infoCalls.length, 1);
    assert.match(infoCalls[0], /student@example\.com/);
    assert.match(infoCalls[0], /Dev Verification Code/);

    infoCalls.length = 0;
    process.env.NODE_ENV = 'production';
    const prodRes = await sendEmail({
      to: 'secret-user@example.com',
      subject: 'Production Secret Link',
      text: 'Sensitive recovery body should never be logged',
    });
    assert.equal(prodRes.delivered, false);
    assert.equal(prodRes.mode, 'disabled');
    assert.equal(infoCalls.length, 0);
    assert.equal(warnCalls.length, 1);
    assert.doesNotMatch(warnCalls[0], /secret-user@example\.com/);
    assert.doesNotMatch(warnCalls[0], /Sensitive recovery body/);
  } finally {
    console.info = origInfo;
    console.warn = origWarn;
  }
});

test('sendEmail uses configured SMTP settings and delivers through Nodemailer transport', async () => {
  process.env.NODE_ENV = 'production';
  process.env.SMTP_HOST = 'smtp.example.org';
  process.env.SMTP_PORT = '465';
  process.env.SMTP_USER = 'mailer@example.org';
  process.env.SMTP_PASS = 'app-password';
  process.env.SMTP_FROM = 'PathFinder <mailer@example.org>';

  const cfg = getSmtpConfig();
  assert.ok(cfg);
  assert.equal(cfg.host, 'smtp.example.org');
  assert.equal(cfg.port, 465);
  assert.equal(cfg.secure, true);

  const sentMessages: Array<Record<string, unknown>> = [];
  setMailTransportOverrideForTests({
    async sendMail(mailOptions) {
      sentMessages.push(mailOptions as Record<string, unknown>);
      return { messageId: 'msg-123' } as never;
    },
  });

  const res = await sendEmail({
    to: 'student@example.com',
    subject: 'Welcome to PathFinder',
    text: 'Your account is ready.',
    html: `<p>Hello ${escapeHtml('<Aarav>')}</p>`,
  });

  assert.equal(res.delivered, true);
  assert.equal(res.mode, 'smtp');
  assert.equal(res.messageId, 'msg-123');
  assert.equal(sentMessages.length, 1);
  assert.equal(sentMessages[0].to, 'student@example.com');
  assert.equal(sentMessages[0].from, 'PathFinder <mailer@example.org>');
  assert.equal(sentMessages[0].html, '<p>Hello &lt;Aarav&gt;</p>');
});
