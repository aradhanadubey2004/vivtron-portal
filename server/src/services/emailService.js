import nodemailer from 'nodemailer';

/**
 * Creates and returns the Nodemailer transporter using environment variables.
 * Supports Gmail (default), Hostinger SMTP, or any standard SMTP provider.
 */
function getTransporter() {
  const rawUser = (process.env.EMAIL_USER || process.env.SMTP_USER || '').trim();
  const user = rawUser.replace(/['"\s]/g, '');
  // Strip quotes and spaces in case user copied a 16-character Google App Password with quotes or spaces
  const rawPass = (process.env.EMAIL_PASS || process.env.SMTP_PASS || '').trim();
  const pass = rawPass.replace(/['"\s]/g, '');

  if (!user || !pass || pass === 'your_gmail_app_password_here') {
    return null;
  }

  const port = parseInt(process.env.EMAIL_PORT || '587', 10);
  const secure = process.env.EMAIL_SECURE === 'true' || port === 465;
  const service = (process.env.EMAIL_SERVICE || '').trim().toLowerCase();

  // If service is specified as gmail or host is smtp.gmail.com
  if (service === 'gmail') {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass },
      tls: {
        rejectUnauthorized: false
      },
      connectionTimeout: 15000,
      greetingTimeout: 10000,
      socketTimeout: 15000
    });
  }

  // If custom host is provided (e.g. smtp.hostinger.com)
  if (process.env.EMAIL_HOST) {
    return nodemailer.createTransport({
      host: process.env.EMAIL_HOST.trim(),
      port,
      secure,
      auth: { user, pass },
      tls: {
        rejectUnauthorized: false
      },
      connectionTimeout: 15000,
      greetingTimeout: 10000,
      socketTimeout: 15000
    });
  }

  // Default to standard service (Gmail)
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
    tls: {
      rejectUnauthorized: false
    },
    connectionTimeout: 15000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  });
}

/**
 * Safely format fromAddress, sanitizing single quotes or invalid characters
 */
function getFromAddress() {
  let from = (process.env.EMAIL_FROM || '').trim();
  if (from) {
    // Strip outer quotes if entire string was quoted
    if ((from.startsWith('"') && from.endsWith('"') && from.slice(1, -1).includes('"')) ||
      (from.startsWith("'") && from.endsWith("'") && from.slice(1, -1).includes("'"))) {
      from = from.slice(1, -1).trim();
    }
    // If name part has single quotes like 'Vivtron EVCS' <email>, replace with "Vivtron EVCS"
    from = from.replace(/^'([^']+)'/, '"$1"');
    return from;
  }
  return `"Vivtron EVCS" <${(process.env.EMAIL_USER || 'navodayahrs@gmail.com').trim()}>`;
}

/**
 * Send Login Notification Email to Member
 * @param {Object} params
 * @param {string} params.to - Member email address
 * @param {string} params.name - Member full name
 * @param {string} [params.phone] - Member registered mobile number
 * @param {string} params.email - Member login email
 * @param {string} params.password - Member password used to login
 * @param {string} [params.loginTime] - Timestamp of login
 */
export async function sendLoginNotificationEmail({ to, name, phone, email, password, loginTime }) {
  try {
    const transporter = getTransporter();
    const formattedTime = loginTime || new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
    const fromAddress = getFromAddress();

    const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Login Successful - Vivtron EVCS</title>
      <style>
        body { margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; }
        .wrapper { max-width: 600px; margin: 30px auto; background: #ffffff; border-radius: 14px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.06); border: 1px solid #e2e8f0; }
        .header { background: linear-gradient(135deg, #091322 0%, #0d213f 100%); padding: 32px 24px; text-align: center; }
        .brand { font-size: 26px; font-weight: 800; color: #10b981; letter-spacing: 1px; margin: 0; }
        .subbrand { font-size: 13px; color: #94a3b8; margin-top: 6px; letter-spacing: 0.5px; text-transform: uppercase; }
        .content { padding: 36px 30px; }
        .greeting { font-size: 20px; font-weight: 700; color: #0f172a; margin-top: 0; margin-bottom: 12px; }
        .lead { font-size: 15px; color: #475569; line-height: 1.6; margin-bottom: 24px; }
        .status-badge { display: inline-block; background-color: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; font-size: 13px; font-weight: 600; padding: 6px 14px; border-radius: 9999px; margin-bottom: 24px; }
        .card { background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 20px; margin-bottom: 24px; }
        .card-title { font-size: 14px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.5px; margin-top: 0; margin-bottom: 16px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; }
        .info-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px dashed #e2e8f0; font-size: 14px; }
        .info-row:last-child { border-bottom: none; }
        .info-label { color: #64748b; font-weight: 500; }
        .info-value { color: #0f172a; font-weight: 600; word-break: break-all; text-align: right; }
        .credentials-box { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 14px 18px; margin: 20px 0; }
        .cred-item { font-size: 14px; margin: 6px 0; color: #166534; }
        .cred-item strong { color: #14532d; }
        .alert-box { background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 14px; border-radius: 6px; font-size: 13px; color: #78350f; line-height: 1.5; margin: 24px 0; }
        .cta-container { text-align: center; margin: 28px 0 10px; }
        .btn { display: inline-block; background: #059669; color: #ffffff !important; text-decoration: none; font-size: 15px; font-weight: 600; padding: 12px 30px; border-radius: 8px; box-shadow: 0 4px 12px rgba(5,150,105,0.25); }
        .footer { background-color: #f8fafc; padding: 22px 24px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
        .footer p { margin: 4px 0; }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <div class="header">
          <h1 class="brand">⚡ VIVTRON EVCS</h1>
          <div class="subbrand">Smart Clean Energy & EV Infrastructure</div>
        </div>
        <div class="content">
          <div class="status-badge">✓ Login Successful</div>
          <h2 class="greeting">Hello, ${name || 'Valued Member'}!</h2>
          <p class="lead">You have logged in successfully to your <strong>Vivtron EVCS Member Account</strong>. Here are your verified account and login details:</p>

          <div class="credentials-box">
            <div class="cred-item"><strong>Registered Email:</strong> ${email || to}</div>
            ${phone ? `<div class="cred-item"><strong>Mobile Number:</strong> ${phone}</div>` : ''}
            <div class="cred-item"><strong>Account Password:</strong> ${password || '••••••••'}</div>
            <div class="cred-item"><strong>Login Time:</strong> ${formattedTime}</div>
          </div>

          <div class="card">
            <div class="card-title">Session Details</div>
            <div class="info-row">
              <span class="info-label">Member Name</span>
              <span class="info-value">${name || 'Member'}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Mobile / Email</span>
              <span class="info-value">${phone || email || to}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Portal URL</span>
              <span class="info-value">vivtronevcs.com</span>
            </div>
            <div class="info-row">
              <span class="info-label">Authentication Status</span>
              <span class="info-value" style="color: #059669;">Verified Active</span>
            </div>
          </div>

          <div class="alert-box">
            ⚠️ <strong>Security Notice:</strong> If you did not perform this login, please change your password immediately or call our official Helpline at <strong>9511450719</strong>.
          </div>

          <div class="cta-container">
            <a href="${(process.env.PORTAL_URL || 'https://vivtronportal.com').replace(/\/+$/, '')}/login" class="btn">Access Member Dashboard</a>
          </div>
        </div>
        <div class="footer">
          <p><strong>Vivtron EV & EVCS Platform</strong> • Powered by Navodaya Growth Pvt. Ltd.</p>
          <p>Helpline: +91 9511450719 | Support: navodayahrs@gmail.com</p>
          <p>© 2026 Vivtron Corporation. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
    `;

    const textContent = `
Hello ${name || 'Member'},

You have logged in successfully to your Vivtron EVCS Member Account.

Your Login & Account Details:
---------------------------------------------
Registered Email: ${email || to}
${phone ? `Mobile Number: ${phone}\n` : ''}Password: ${password || '••••••••'}
Login Time: ${formattedTime}
Portal: ${(process.env.PORTAL_URL || 'https://vivtronportal.com').replace(/\/+$/, '')}/login
---------------------------------------------

If you did not authorize this login, please contact support at navodayahrs@gmail.com or call +91 9511450719 immediately.

Regards,
Vivtron EV & EVCS Team
Powered by Navodaya Growth Pvt. Ltd.
    `;

    if (!transporter) {
      console.warn(`⚠️ [Email Service] EMAIL_USER or EMAIL_PASS is not configured in .env. Email to <${to}> skipped.`);
      console.log(`[Email Preview for ${to}]: Member ${name} (${email || phone}) logged in successfully.`);
      return { success: false, reason: 'NOT_CONFIGURED' };
    }

    const mailOptions = {
      from: fromAddress,
      to,
      subject: `Login Successful: Your Vivtron EVCS Account Details (${email || phone || to})`,
      text: textContent,
      html: htmlContent
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`✅ [Email Service] Login notification successfully sent to ${to} (MessageId: ${info.messageId})`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`❌ [Email Service] Failed to send login notification email to ${to}:`, error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Send Welcome / Registration Notification Email to Member
 * @param {Object} params
 * @param {string} params.to - Member email address
 * @param {string} params.name - Member full name
 * @param {string} [params.phone] - Member mobile number
 * @param {string} [params.referralId] - Member referral ID (mobile number)
 * @param {string} params.email - Member registered email
 * @param {string} params.password - Member chosen password
 * @param {string} [params.sponsorCode] - Sponsor ID if registered via referral
 */
export async function sendRegistrationNotificationEmail({ to, name, phone, referralId, email, password, sponsorCode }) {
  try {
    const transporter = getTransporter();
    const fromAddress = getFromAddress();

    const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Welcome to Vivtron EVCS</title>
      <style>
        body { margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1e293b; }
        .wrapper { max-width: 600px; margin: 30px auto; background: #ffffff; border-radius: 14px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.06); border: 1px solid #e2e8f0; }
        .header { background: linear-gradient(135deg, #091322 0%, #0d213f 100%); padding: 32px 24px; text-align: center; }
        .brand { font-size: 26px; font-weight: 800; color: #10b981; margin: 0; }
        .content { padding: 36px 30px; }
        .credentials-box { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 18px 20px; margin: 20px 0; }
        .cred-item { font-size: 14px; margin: 8px 0; color: #166534; }
        .cred-item strong { color: #14532d; }
        .footer { background-color: #f8fafc; padding: 22px 24px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <div class="header">
          <h1 class="brand">⚡ VIVTRON EVCS</h1>
          <div style="color: #94a3b8; font-size: 13px; margin-top: 6px;">Welcome to Vivtron Network</div>
        </div>
        <div class="content">
          <h2 style="color: #0f172a; margin-top: 0;">Welcome, ${name}!</h2>
          <p style="color: #475569; font-size: 15px; line-height: 1.6;">Your registration has been submitted successfully. Below are your account and login credentials (log in using your Mobile Number or Email):</p>

          <div class="credentials-box">
            ${referralId ? `<div class="cred-item"><strong>Referral ID (Mobile No.):</strong> ${referralId}</div>` : phone ? `<div class="cred-item"><strong>Mobile Number:</strong> ${phone}</div>` : ''}
            <div class="cred-item"><strong>Registered Email:</strong> ${email || to}</div>
            <div class="cred-item"><strong>Account Password:</strong> ${password}</div>
            ${sponsorCode ? `<div class="cred-item"><strong>Sponsor Referral ID:</strong> ${sponsorCode}</div>` : ''}
          </div>

          <p style="color: #64748b; font-size: 13px;">Please keep these credentials safe and do not share them with anyone.</p>
        </div>
        <div class="footer">
          <p><strong>Vivtron EV & EVCS Platform</strong> • Powered by Navodaya Growth Pvt. Ltd.</p>
          <p>Helpline: +91 9511450719 | Support: navodayahrs@gmail.com</p>
        </div>
      </div>
    </body>
    </html>
    `;

    const textContent = `
Hello ${name},

Welcome to Vivtron EVCS Network!

Your registration has been completed successfully. Here are your official login credentials:
---------------------------------------------
${referralId ? `Referral ID (Mobile No.): ${referralId}\n` : phone ? `Mobile Number: ${phone}\n` : ''}Registered Email: ${email || to}
Password: ${password}
${sponsorCode ? `Sponsor Referral ID: ${sponsorCode}\n` : ''}Portal URL: ${(process.env.PORTAL_URL || 'https://vivtronportal.com').replace(/\/+$/, '')}/login
---------------------------------------------

Helpline: +91 9511450719
Support: navodayahrs@gmail.com

Regards,
Vivtron EV & EVCS Team
Powered by Navodaya Growth Pvt. Ltd.
    `;

    if (!transporter) {
      console.warn(`⚠️ [Email Service] EMAIL_USER or EMAIL_PASS not configured. Welcome email to <${to}> skipped.`);
      return { success: false, reason: 'NOT_CONFIGURED' };
    }

    const mailOptions = {
      from: fromAddress,
      to,
      subject: `Welcome to Vivtron EVCS - Your Login Credentials`,
      text: textContent,
      html: htmlContent
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`✅ [Email Service] Registration email sent to ${to} (MessageId: ${info.messageId})`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`❌ [Email Service] Failed to send registration email to ${to}:`, error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Send Instant Visitor Inquiry Notification Email to Admin
 * @param {Object} params
 * @param {string} params.type - Inquiry type (e.g. EVCS_CONTACT, TEST_DRIVE)
 * @param {string} params.name - Visitor name
 * @param {string} params.email - Visitor email
 * @param {string} params.phone - Visitor phone
 * @param {string} params.message - Visitor message
 * @param {string} [params.submittedAt] - Timestamp of submission
 */
export async function sendInquiryNotificationEmail({ type, name, email, phone, message, submittedAt }) {
  try {
    const transporter = getTransporter();
    const formattedTime = submittedAt || new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
    const fromAddress = getFromAddress();
    const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || 'navodayahrs@gmail.com';

    const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>New Website Inquiry</title>
      <style>
        body { margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1e293b; }
        .wrapper { max-width: 600px; margin: 30px auto; background: #ffffff; border-radius: 14px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.06); border: 1px solid #e2e8f0; }
        .header { background: linear-gradient(135deg, #458B00 0%, #2f6100 100%); padding: 28px 24px; text-align: center; }
        .brand { font-size: 24px; font-weight: 800; color: #ffffff; margin: 0; }
        .content { padding: 32px 28px; }
        .lead-box { background: #f4faee; border: 1px solid #d1e7be; border-radius: 10px; padding: 20px; margin: 20px 0; }
        .lead-item { font-size: 14px; margin: 10px 0; color: #1a2e05; }
        .lead-item strong { color: #0d1702; display: inline-block; width: 110px; }
        .message-box { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin-top: 12px; font-size: 14px; color: #334155; line-height: 1.6; }
        .btn { display: inline-block; background-color: #458B00; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: bold; font-size: 14px; margin-top: 16px; }
        .footer { background-color: #f8fafc; padding: 18px 24px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <div class="header">
          <h1 class="brand">⚡ NEW VISITOR INQUIRY</h1>
          <div style="color: #e2f0d9; font-size: 13px; margin-top: 6px;">Vivtron EVCS Web Portal</div>
        </div>
        <div class="content">
          <h2 style="color: #0f172a; margin-top: 0; font-size: 20px;">You have received a new inquiry!</h2>
          <p style="color: #475569; font-size: 14px;">A visitor has submitted an inquiry on the Vivtron portal. Details are provided below:</p>

          <div class="lead-box">
            <div class="lead-item"><strong>Type:</strong> ${type || 'EVCS_CONTACT'}</div>
            <div class="lead-item"><strong>Name:</strong> ${name}</div>
            <div class="lead-item"><strong>Email:</strong> <a href="mailto:${email}" style="color: #458B00;">${email}</a></div>
            <div class="lead-item"><strong>Phone:</strong> <a href="tel:${phone}" style="color: #458B00; font-weight: bold;">${phone || 'Not provided'}</a></div>
            <div class="lead-item"><strong>Time:</strong> ${formattedTime}</div>
            <div style="margin-top: 14px; font-weight: bold; font-size: 13px; color: #1e293b;">Message:</div>
            <div class="message-box">${message ? message.replace(/\n/g, '<br/>') : 'No message provided.'}</div>
          </div>

          <div style="text-align: center;">
            <a href="https://vivtronevcs.com/admin/inquiries" class="btn">View in Admin Panel</a>
          </div>
        </div>
        <div class="footer">
          <p>Vivtron Platform • Automated Lead Alert</p>
        </div>
      </div>
    </body>
    </html>
    `;

    if (!transporter) {
      console.warn(`⚠️ [Email Service] EMAIL_USER or EMAIL_PASS not configured. Inquiry alert email skipped.`);
      return { success: false, reason: 'NOT_CONFIGURED' };
    }

    const mailOptions = {
      from: fromAddress,
      to: adminEmail,
      subject: `⚡ New Inquiry Alert from ${name} (${phone || email})`,
      html: htmlContent
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`✅ [Email Service] Inquiry alert email sent to ${adminEmail} (MessageId: ${info.messageId})`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`❌ [Email Service] Failed to send inquiry alert email:`, error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Send Test Email to verify SMTP configuration
 * @param {string} to
 */
export async function sendTestEmail(to) {
  try {
    const transporter = getTransporter();
    if (!transporter) {
      return {
        success: false,
        error: 'SMTP credentials missing or still set to placeholder in .env. Please configure EMAIL_USER and EMAIL_PASS.'
      };
    }

    const fromAddress = getFromAddress();
    const info = await transporter.sendMail({
      from: fromAddress,
      to,
      subject: '⚡ Vivtron EVCS - SMTP Test Email',
      text: `Hello,\n\nThis is a test email from Vivtron EVCS.\nYour SMTP settings are configured correctly!\n\nTimestamp: ${new Date().toLocaleString('en-IN')}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; max-width: 500px; margin: 20px auto;">
          <h2 style="color: #059669; margin-top: 0;">⚡ Vivtron EVCS - SMTP Operational!</h2>
          <p style="color: #334155; font-size: 14px; line-height: 1.5;">Congratulations! Your Nodemailer SMTP service is connected and successfully sending emails from the server.</p>
          <div style="background: #f8fafc; padding: 12px; border-radius: 8px; font-size: 12px; color: #64748b; margin-top: 16px;">
            <div><strong>From:</strong> ${fromAddress}</div>
            <div><strong>To:</strong> ${to}</div>
            <div><strong>Timestamp:</strong> ${new Date().toLocaleString('en-IN')}</div>
          </div>
        </div>
      `
    });

    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Test email failure:', error);
    return { success: false, error: error.message };
  }
}
