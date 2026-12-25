import nodemailer, { type Transporter } from 'nodemailer';
import { z } from 'zod';

const noHeaderBreaks = (val: string) => !/[\r\n]/.test(val);

export const sendEmailSchema = z.object({
  to: z
    .string()
    .trim()
    .email('Valid recipient email address is required.')
    .max(254)
    .refine(noHeaderBreaks, 'Recipient email cannot contain line breaks.'),
  subject: z
    .string()
    .trim()
    .min(1, 'Email subject is required.')
    .max(200)
    .refine(noHeaderBreaks, 'Email subject cannot contain line breaks.'),
  text: z.string().trim().min(1, 'Email text body is required.').max(20000),
  html: z.string().trim().max(50000).optional(),
  from: z
    .string()
    .trim()
    .min(1)
    .max(254)
    .refine(noHeaderBreaks, 'Sender address cannot contain line breaks.')
    .optional(),
});

export type SendEmailInput = z.infer<typeof sendEmailSchema>;

export interface SendEmailResult {
  delivered: boolean;
  mode: 'smtp' | 'dev-log' | 'disabled';
  messageId?: string;
}

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  pass?: string;
  from: string;
}

type MailTransporterLike = Pick<Transporter, 'sendMail'>;

let transportOverrideForTests: MailTransporterLike | null = null;
let cachedTransportKey = '';
let cachedTransport: Transporter | null = null;

export function setMailTransportOverrideForTests(transport: MailTransporterLike | null): void {
  transportOverrideForTests = transport;
}

export function resetMailTransportCache(): void {
  cachedTransportKey = '';
  cachedTransport = null;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getSmtpConfig(env: NodeJS.ProcessEnv = process.env): SmtpConfig | null {
  const host = env.SMTP_HOST?.trim() || '';
  if (!host) {
    return null;
  }

  const user = env.SMTP_USER?.trim() || '';
  const pass = env.SMTP_PASS || '';
  if ((user && !pass) || (!user && pass)) {
    return null;
  }

  const rawPort = env.SMTP_PORT?.trim();
  const parsedPort = rawPort ? Number.parseInt(rawPort, 10) : 587;
  const port = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 587;

  const secureEnv = env.SMTP_SECURE?.trim().toLowerCase();
  const secure = secureEnv === 'true' || (secureEnv !== 'false' && port === 465);
  const from = env.SMTP_FROM?.trim() || (user && user.includes('@') ? `PathFinder <${user}>` : 'PathFinder <no-reply@pathfinder.local>');

  return {
    host,
    port,
    secure,
    ...(user ? { user, pass } : {}),
    from,
  };
}

export function isSmtpConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return getSmtpConfig(env) !== null;
}

function getOrCreateTransporter(config: SmtpConfig): MailTransporterLike {
  if (transportOverrideForTests) {
    return transportOverrideForTests;
  }

  const key = `${config.host}:${config.port}:${config.secure}:${config.user || ''}:${config.from}`;
  if (!cachedTransport || cachedTransportKey !== key) {
    cachedTransport = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      ...(config.user && config.pass
        ? {
            auth: {
              user: config.user,
              pass: config.pass,
            },
          }
        : {}),
    });
    cachedTransportKey = key;
  }
  return cachedTransport;
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const parsed = sendEmailSchema.parse(input);
  const config = getSmtpConfig(process.env);

  if (!config) {
    if (process.env.NODE_ENV === 'production') {
      console.warn('[mail] SMTP settings are not configured; email delivery skipped in production.');
      return { delivered: false, mode: 'disabled' };
    }

    const from = parsed.from || process.env.SMTP_FROM?.trim() || 'PathFinder <no-reply@pathfinder.local>';
    console.info(
      [
        '[mail:dev] SMTP not configured — logging email in development only:',
        `From: ${from}`,
        `To: ${parsed.to}`,
        `Subject: ${parsed.subject}`,
        '---',
        parsed.text,
        '---',
      ].join('\n')
    );
    return { delivered: false, mode: 'dev-log' };
  }

  const transporter = getOrCreateTransporter(config);
  const info = await transporter.sendMail({
    from: parsed.from || config.from,
    to: parsed.to,
    subject: parsed.subject,
    text: parsed.text,
    ...(parsed.html ? { html: parsed.html } : {}),
  });

  return {
    delivered: true,
    mode: 'smtp',
    messageId: typeof info?.messageId === 'string' ? info.messageId : undefined,
  };
}
