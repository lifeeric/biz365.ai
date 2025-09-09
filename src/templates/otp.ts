export function renderOtpEmail(code: string, validMin = 10) {
  // Replace with your full inline HTML from Biz365_OTP_Email_inlined.html
  const html = `
  <div style="font-family:Inter,Arial,sans-serif">
    <h2>Verify your email</h2>
    <p>Your OTP is <b>${code}</b>. It expires in ${validMin} minutes.</p>
  </div>`;
  return html;
}
