import { readFileSync } from 'fs';
import { join } from 'path';

export function renderOtpEmail(email: string, code: string, validMin = 10) {
  try {
    // Read the HTML template file
    const templatePath = join(__dirname, 'otp-template.html');
    let html = readFileSync(templatePath, 'utf8');
    
    // Replace placeholders with actual values
    html = html.replace(/\{\{EMAIL\}\}/g, email);
    html = html.replace(/\{\{OTP_CODE\}\}/g, code);
    html = html.replace(/\{\{OTP_VALID_MIN\}\}/g, validMin.toString());
    html = html.replace(/\{\{VERIFY_URL\}\}/g, 'https://app.biz365.ai/verify');
    
    return html;
  } catch (error) {
    console.error('Error loading OTP template:', error);
    // Fallback to simple HTML
    return `
    <div style="font-family:Inter,Arial,sans-serif">
      <h2>Verify your email</h2>
      <p>Hello ${email},</p>
      <p>Your OTP is <b>${code}</b>. It expires in ${validMin} minutes.</p>
      <p>Best regards,<br>Biz365 Team</p>
    </div>`;
  }
}
