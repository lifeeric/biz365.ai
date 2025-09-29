import nodemailer from 'nodemailer';
import { promises as fs } from 'fs';
import path from 'path';
import { CustomError } from '../utils/customError';

// Email configuration interface
export interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user: string;
    pass: string;
  };
  from: string;
}

// Email template interface
export interface EmailTemplate {
  subject: string;
  html: string;
  text?: string;
  variables?: string[];
}

// Email sending interface
export interface EmailData {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer | string;
    contentType?: string;
  }>;
  trackingPixel?: boolean;
  unsubscribeUrl?: string;
}

// Email delivery status
export interface EmailDeliveryStatus {
  messageId: string;
  accepted: string[];
  rejected: string[];
  pending: string[];
  response: string;
}

export class EmailService {
  private transporter: nodemailer.Transporter;
  private config: EmailConfig;

  constructor() {
    this.config = {
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER || '',
        pass: process.env.SMTP_PASSWORD || '',
      },
      from: process.env.EMAIL_FROM_ADDRESS || 'noreply@biz365.ai',
    };

    this.transporter = nodemailer.createTransport(this.config);
  }

  /**
   * Send email
   */
  async sendEmail(emailData: EmailData): Promise<EmailDeliveryStatus> {
    try {
      const mailOptions = {
        from: this.config.from,
        to: Array.isArray(emailData.to) ? emailData.to.join(', ') : emailData.to,
        subject: emailData.subject,
        html: emailData.html,
        text: emailData.text || this.stripHtml(emailData.html),
        attachments: emailData.attachments,
        headers: {
          'X-Mailer': 'Biz365 Email Service',
          'X-Priority': '3',
        },
      };

      // Add tracking pixel if requested
      if (emailData.trackingPixel) {
        mailOptions.html += this.generateTrackingPixel();
      }

      // Add unsubscribe link if provided
      if (emailData.unsubscribeUrl) {
        mailOptions.html += this.generateUnsubscribeFooter(emailData.unsubscribeUrl);
      }

      const info = await this.transporter.sendMail(mailOptions);
      
      return {
        messageId: info.messageId,
        accepted: info.accepted,
        rejected: info.rejected,
        pending: info.pending,
        response: info.response,
      };
    } catch (error) {
      console.error('Error sending email:', error);
      throw new CustomError('Failed to send email', 500);
    }
  }

  /**
   * Send welcome email
   */
  async sendWelcomeEmail(userData: {
    email: string;
    name: string;
    dashboardUrl?: string;
  }): Promise<EmailDeliveryStatus> {
    try {
      const template = await this.getWelcomeEmailTemplate();
      const html = this.replaceTemplateVariables(template.html, {
        name: userData.name,
        PRIMARY_CTA_URL: userData.dashboardUrl || `${process.env.FRONTEND_URL}/dashboard`,
        POLICY_URL: `${process.env.FRONTEND_URL}/privacy`,
        TERMS_URL: `${process.env.FRONTEND_URL}/terms`,
        CONTACT_URL: `${process.env.FRONTEND_URL}/contact`,
      });

      return await this.sendEmail({
        to: userData.email,
        subject: `Welcome to Biz365, ${userData.name}! 🎉`,
        html,
        trackingPixel: true,
        unsubscribeUrl: `${process.env.FRONTEND_URL}/unsubscribe?email=${encodeURIComponent(userData.email)}`,
      });
    } catch (error) {
      console.error('Error sending welcome email:', error);
      throw new CustomError('Failed to send welcome email', 500);
    }
  }

  /**
   * Send password reset email
   */
  async sendPasswordResetEmail(userData: {
    email: string;
    name: string;
    resetToken: string;
  }): Promise<EmailDeliveryStatus> {
    try {
      const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${userData.resetToken}`;
      
      const html = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Reset Your Password - Biz365</title>
            <style>
                body { font-family: ui-sans-serif, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; line-height: 1.6; color: #111827; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { text-align: center; padding: 20px 0; }
                .logo { width: 160px; height: auto; }
                .gradient-line { height: 2px; background: linear-gradient(90deg, #8B5CF6, #22D3EE); margin: 20px 0; }
                .content { padding: 20px; text-align: center; }
                .cta-button { display: inline-block; background-color: #000000; color: #FFFFFF; text-decoration: none; padding: 14px 32px; border-radius: 9999px; font-weight: 600; margin: 20px 0; }
                .footer { background-color: #0B0B0C; padding: 20px; text-align: center; color: #E6E8EC; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <img src="https://raw.githubusercontent.com/CoreBiz365/Biz365Asset/main/logos/black_full_biz365.png" alt="BIZ365 logo" class="logo">
                    <div class="gradient-line"></div>
                </div>
                <div class="content">
                    <h1>Reset Your Password</h1>
                    <p>Hi ${userData.name},</p>
                    <p>You requested to reset your password. Click the button below to create a new password:</p>
                    <a href="${resetUrl}" class="cta-button">Reset Password</a>
                    <p>If you didn't request this, please ignore this email.</p>
                    <p>This link will expire in 24 hours.</p>
                </div>
                <div class="footer">
                    <p>© 2025 Biz365. All rights reserved.</p>
                </div>
            </div>
        </body>
        </html>
      `;

      return await this.sendEmail({
        to: userData.email,
        subject: 'Reset Your Biz365 Password',
        html,
        trackingPixel: true,
      });
    } catch (error) {
      console.error('Error sending password reset email:', error);
      throw new CustomError('Failed to send password reset email', 500);
    }
  }

  /**
   * Send verification email
   */
  async sendVerificationEmail(userData: {
    email: string;
    name: string;
    verificationToken: string;
  }): Promise<EmailDeliveryStatus> {
    try {
      const verificationUrl = `${process.env.FRONTEND_URL}/verify-email?token=${userData.verificationToken}`;
      
      const html = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Verify Your Email - Biz365</title>
            <style>
                body { font-family: ui-sans-serif, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; line-height: 1.6; color: #111827; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { text-align: center; padding: 20px 0; }
                .logo { width: 160px; height: auto; }
                .gradient-line { height: 2px; background: linear-gradient(90deg, #8B5CF6, #22D3EE); margin: 20px 0; }
                .content { padding: 20px; text-align: center; }
                .cta-button { display: inline-block; background-color: #000000; color: #FFFFFF; text-decoration: none; padding: 14px 32px; border-radius: 9999px; font-weight: 600; margin: 20px 0; }
                .footer { background-color: #0B0B0C; padding: 20px; text-align: center; color: #E6E8EC; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <img src="https://raw.githubusercontent.com/CoreBiz365/Biz365Asset/main/logos/black_full_biz365.png" alt="BIZ365 logo" class="logo">
                    <div class="gradient-line"></div>
                </div>
                <div class="content">
                    <h1>Verify Your Email</h1>
                    <p>Hi ${userData.name},</p>
                    <p>Please verify your email address to complete your Biz365 account setup:</p>
                    <a href="${verificationUrl}" class="cta-button">Verify Email</a>
                    <p>If you didn't create an account, please ignore this email.</p>
                </div>
                <div class="footer">
                    <p>© 2025 Biz365. All rights reserved.</p>
                </div>
            </div>
        </body>
        </html>
      `;

      return await this.sendEmail({
        to: userData.email,
        subject: 'Verify Your Biz365 Email',
        html,
        trackingPixel: true,
      });
    } catch (error) {
      console.error('Error sending verification email:', error);
      throw new CustomError('Failed to send verification email', 500);
    }
  }

  /**
   * Send notification email
   */
  async sendNotificationEmail(notificationData: {
    to: string | string[];
    subject: string;
    content: string;
    actionUrl?: string;
    actionText?: string;
  }): Promise<EmailDeliveryStatus> {
    try {
      const html = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>${notificationData.subject}</title>
            <style>
                body { font-family: ui-sans-serif, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; line-height: 1.6; color: #111827; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { text-align: center; padding: 20px 0; }
                .logo { width: 160px; height: auto; }
                .gradient-line { height: 2px; background: linear-gradient(90deg, #8B5CF6, #22D3EE); margin: 20px 0; }
                .content { padding: 20px; }
                .cta-button { display: inline-block; background-color: #000000; color: #FFFFFF; text-decoration: none; padding: 14px 32px; border-radius: 9999px; font-weight: 600; margin: 20px 0; }
                .footer { background-color: #0B0B0C; padding: 20px; text-align: center; color: #E6E8EC; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <img src="https://raw.githubusercontent.com/CoreBiz365/Biz365Asset/main/logos/black_full_biz365.png" alt="BIZ365 logo" class="logo">
                    <div class="gradient-line"></div>
                </div>
                <div class="content">
                    <h1>${notificationData.subject}</h1>
                    <div>${notificationData.content}</div>
                    ${notificationData.actionUrl && notificationData.actionText ? 
                      `<a href="${notificationData.actionUrl}" class="cta-button">${notificationData.actionText}</a>` : ''
                    }
                </div>
                <div class="footer">
                    <p>© 2025 Biz365. All rights reserved.</p>
                </div>
            </div>
        </body>
        </html>
      `;

      return await this.sendEmail({
        to: notificationData.to,
        subject: notificationData.subject,
        html,
        trackingPixel: true,
      });
    } catch (error) {
      console.error('Error sending notification email:', error);
      throw new CustomError('Failed to send notification email', 500);
    }
  }

  /**
   * Get welcome email template
   */
  private async getWelcomeEmailTemplate(): Promise<EmailTemplate> {
    try {
      // Read the welcome email template from the file
      const templatePath = path.join(process.cwd(), 'Welcome Email.html');
      const html = await fs.readFile(templatePath, 'utf-8');
      
      return {
        subject: 'Welcome to Biz365! 🎉',
        html,
        variables: ['name', 'PRIMARY_CTA_URL', 'POLICY_URL', 'TERMS_URL', 'CONTACT_URL'],
      };
    } catch (error) {
      console.error('Error reading welcome email template:', error);
      throw new CustomError('Failed to load welcome email template', 500);
    }
  }

  /**
   * Replace template variables
   */
  private replaceTemplateVariables(template: string, variables: Record<string, string>): string {
    let result = template;
    
    Object.entries(variables).forEach(([key, value]) => {
      const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
      result = result.replace(regex, value);
    });
    
    return result;
  }

  /**
   * Strip HTML tags to create plain text version
   */
  private stripHtml(html: string): string {
    return html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();
  }

  /**
   * Generate tracking pixel
   */
  private generateTrackingPixel(): string {
    const trackingId = crypto.randomUUID();
    return `
      <img src="${process.env.BACKEND_URL}/api/email/track/${trackingId}" 
           width="1" height="1" style="display:none;" alt="" />
    `;
  }

  /**
   * Generate unsubscribe footer
   */
  private generateUnsubscribeFooter(unsubscribeUrl: string): string {
    return `
      <div style="margin-top: 40px; padding: 20px; text-align: center; font-size: 12px; color: #6B7280;">
        <p>You received this email because you signed up for Biz365.</p>
        <p><a href="${unsubscribeUrl}" style="color: #6B7280;">Unsubscribe</a> | <a href="${process.env.FRONTEND_URL}/preferences" style="color: #6B7280;">Email Preferences</a></p>
      </div>
    `;
  }

  /**
   * Test email configuration
   */
  async testConnection(): Promise<boolean> {
    try {
      await this.transporter.verify();
      return true;
    } catch (error) {
      console.error('Email configuration test failed:', error);
      return false;
    }
  }

  /**
   * Get email configuration status
   */
  getConfigStatus(): {
    configured: boolean;
    host: string;
    port: number;
    secure: boolean;
    from: string;
  } {
    return {
      configured: !!(this.config.auth.user && this.config.auth.pass),
      host: this.config.host,
      port: this.config.port,
      secure: this.config.secure,
      from: this.config.from,
    };
  }

  /**
   * Send bulk emails
   */
  async sendBulkEmails(emails: EmailData[]): Promise<{
    successful: number;
    failed: number;
    errors: string[];
  }> {
    const results = {
      successful: 0,
      failed: 0,
      errors: [] as string[],
    };

    for (const email of emails) {
      try {
        await this.sendEmail(email);
        results.successful++;
      } catch (error) {
        results.failed++;
        results.errors.push(`${email.to}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return results;
  }

  /**
   * Validate email address
   */
  validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Get email statistics
   */
  async getEmailStats(): Promise<{
    totalSent: number;
    totalDelivered: number;
    totalFailed: number;
    openRate: number;
    clickRate: number;
  }> {
    // This would typically query a database for email statistics
    // For now, return mock data
    return {
      totalSent: 0,
      totalDelivered: 0,
      totalFailed: 0,
      openRate: 0,
      clickRate: 0,
    };
  }
}

export default new EmailService();