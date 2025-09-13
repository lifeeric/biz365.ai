export function otpEmailTemplate(otp: string, minutes: number) {
  const title = 'Your BIZ365 verification code';
  const body = `
  <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #eee;border-radius:12px">
    <h2 style="margin:0 0 12px;color:#111">${title}</h2>
    <p style="margin:0 0 8px;color:#333">Use this code to finish signing up. It expires in ${minutes} minutes.</p>
    <div style="font-size:28px;letter-spacing:6px;font-weight:700;margin:16px 0;padding:12px 16px;background:#f7f7f8;border-radius:10px;color:#111;text-align:center">
      ${otp}
    </div>
    <p style="font-size:12px;color:#555;margin-top:16px">If you didn't request this, you can ignore this email.</p>
  </div>`;
  return { subject: title, html: body, text: `Your BIZ365 verification code is ${otp}. It expires in ${minutes} minutes.` };
}
