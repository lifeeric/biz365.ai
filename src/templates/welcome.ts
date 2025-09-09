export function renderWelcomeEmail(name: string) {
  // Replace with full HTML from Welcome_Biz365_Email_design.html
  return `<div style="font-family:Inter,Arial,sans-serif">
    <h2>Welcome to Biz365, ${name || 'there'}!</h2>
    <p>Start here: <a href="/">Dashboard</a></p>
  </div>`;
}
