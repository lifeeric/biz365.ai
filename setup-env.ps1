# Add missing environment variables to .env file
Add-Content -Path ".env" -Value "SMTP_PORT=587"
Add-Content -Path ".env" -Value "SMTP_SECURE=false"
Add-Content -Path ".env" -Value "SMTP_USER=your-email@gmail.com"
Add-Content -Path ".env" -Value "SMTP_PASS=your-app-password"
Add-Content -Path ".env" -Value "EMAIL_FROM_NAME=Biz365"
Add-Content -Path ".env" -Value "EMAIL_FROM_ADDRESS=noreply@biz365.ai"
Add-Content -Path ".env" -Value "FRONTEND_ORIGINS=http://localhost:3000,https://biz365.ai,https://app.biz365.ai,https://admin.biz365.ai"
Add-Content -Path ".env" -Value "BASE_DOMAIN=localhost"
