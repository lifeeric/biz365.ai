import nodemailer from 'nodemailer';

type Mail = { to: string; subject: string; html: string; text?: string };

const enabled = String(process.env.EMAIL_ENABLED || '').toLowerCase() === 'true';

const transporter = enabled ? nodemailer.createTransport({
  host: process.env.SMTP_HOST!,
  port: Number(process.env.SMTP_PORT || 587),
  secure: String(process.env.SMTP_SECURE || 'false') === 'true',
  auth: { user: process.env.SMTP_USER!, pass: process.env.SMTP_PASS! },
}) : null;

export async function sendMail(mail: Mail) {
  if (!enabled) {
    console.warn('[MAIL:DISABLED]', mail.subject, '->', mail.to);
    return { disabled: true };
  }
  const info = await transporter!.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_FROM || process.env.MAIL_FROM_EMAIL || 'noreply@biz365.ai',
    to: mail.to,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
  });
  return { messageId: info.messageId };
}

export function isMailEnabled() { return enabled; }
