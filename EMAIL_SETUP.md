# Email Verification Setup Guide

This guide explains how to configure email verification for the PawPal application.

## Environment Variables

Add the following environment variables to your `.env` file in the `pawpal-backend` directory:

```env
# Email Configuration
EMAIL_SERVICE=gmail  # or 'smtp' for custom SMTP
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password  # For Gmail, use App Password, not regular password

# SMTP Configuration (if not using Gmail)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587

# Frontend URL (for verification links)
FRONTEND_URL=http://localhost:5174
```

## Gmail Setup (Recommended for Development)

1. **Enable 2-Step Verification** on your Google Account
2. **Generate an App Password**:
   - Go to your Google Account settings
   - Security → 2-Step Verification → App passwords
   - Generate a new app password for "Mail"
   - Use this app password in `EMAIL_PASSWORD` (not your regular password)

## Other Email Providers

### Outlook/Hotmail
```env
EMAIL_SERVICE=smtp
SMTP_HOST=smtp-mail.outlook.com
SMTP_PORT=587
EMAIL_USER=your-email@outlook.com
EMAIL_PASSWORD=your-password
```

### Custom SMTP
```env
EMAIL_SERVICE=smtp
SMTP_HOST=your-smtp-server.com
SMTP_PORT=587
EMAIL_USER=your-email@domain.com
EMAIL_PASSWORD=your-password
```

## Production Recommendations

For production, consider using:
- **SendGrid** (recommended)
- **Mailgun**
- **AWS SES**
- **Postmark**

These services provide better deliverability and analytics.

## Testing

1. Start the backend server
2. Register a new user
3. Check the email inbox for the verification link
4. Click the link to verify the email
5. Try logging in with the verified account

## Troubleshooting

- **Email not sending**: Check your email credentials and SMTP settings
- **Email going to spam**: Check SPF/DKIM records for your domain
- **Token expired**: Tokens expire after 24 hours. Use "Resend Verification Email" feature
- **Gmail blocking**: Make sure you're using an App Password, not your regular password

