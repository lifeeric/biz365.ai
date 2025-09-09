import nodemailer from 'nodemailer';
import { env } from '../config/env';

export const transporter = nodemailer.createTransporter({
  host: env.smtp.host,
  port: env.smtp.port,
  secure: env.smtp.secure,
  auth: { user: env.smtp.user, pass: env.smtp.pass }
});

export async function sendHtml(to: string, subject: string, html: string) {
  const from = `"${env.smtp.fromName}" <${env.smtp.fromAddress}>`;
  const info = await transporter.sendMail({ from, to, subject, html });
  return info.messageId;
}
