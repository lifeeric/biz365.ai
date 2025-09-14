import * as nodemailer from 'nodemailer';
import { env } from '../config/env';

export const transporter = nodemailer.createTransport({
  host: env.smtp.host,
  port: env.smtp.port,
  secure: env.smtp.secure,
  auth: { user: env.smtp.user, pass: env.smtp.pass }
});

export async function sendHtml(to: string, subject: string, html: string) {
  try {
    const from = `"${env.smtp.fromName}" <${env.smtp.fromAddress}>`;
    const info = await transporter.sendMail({ from, to, subject, html });
    return info.messageId;
  } catch (error) {
    console.error('SMTP send failed:', error);
    
    // In development, log but don't fail
    if (process.env.NODE_ENV === 'development') {
      console.log(`[DEV] Email would be sent to ${to} with subject: ${subject}`);
      return 'dev-mode-skip';
    }
    
    // In production, re-throw the error
    throw error;
  }
}
