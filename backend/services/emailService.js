import '../config/env.js';
import nodemailer from 'nodemailer';

let cachedTransporter = null;

export function isSmtpConfigured() {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  return Boolean(user && pass && !user.includes('your_') && !pass.includes('your_'));
}

function getTransporter() {
  if (!isSmtpConfigured()) {
    return null;
  }

  if (!cachedTransporter) {
    const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT) || 587;
    cachedTransporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER.trim(),
        pass: process.env.SMTP_PASS.trim(),
      },
    });
  }
  return cachedTransporter;
}

export async function sendOtpEmail({ to, name, otp }) {
  const from =
    process.env.EMAIL_FROM?.trim() ||
    (process.env.SMTP_USER ? `"Lost & Found Detective" <${process.env.SMTP_USER.trim()}>` : 'no-reply@lostfounddetective.app');

  const subject = 'Your Verification Code — Lost & Found Detective';
  const text = `Hi ${name || 'there'},\n\nYour 6-digit verification code is: ${otp}\n\nThis code expires in 10 minutes. If you did not request this, please ignore this email.\n\n— Lost & Found Detective`;
  const html = `
    <div style="font-family: Inter, Arial, sans-serif; background:#F3F4F6; padding:32px;">
      <div style="max-width:480px; margin:0 auto; background:#FFFFFF; border:1px solid #E5E7EB; border-radius:14px; padding:28px;">
        <h2 style="margin:0 0 8px; color:#1F2937; font-size:20px;">Verify Your Email Address</h2>
        <p style="margin:0 0 20px; color:#64748B; font-size:14px;">Hi ${name || 'there'}, enter the 6-digit code below to activate your Lost &amp; Found Detective account:</p>
        <div style="background:#FFF7ED; border:1px solid #FED7AA; border-radius:10px; padding:16px; text-align:center; margin-bottom:20px;">
          <span style="font-size:32px; font-weight:800; letter-spacing:8px; color:#FF6500;">${otp}</span>
        </div>
        <p style="margin:0; color:#64748B; font-size:12px;">This verification code expires in 10 minutes.</p>
      </div>
    </div>
  `;

  const transporter = getTransporter();
  if (!transporter) {
    console.warn(`[EmailService] SMTP credentials not configured in backend/.env. OTP for ${to}: ${otp}`);
    return { sent: false, fallbackLogged: true };
  }

  await transporter.sendMail({
    from,
    to,
    subject,
    text,
    html,
  });

  return { sent: true, fallbackLogged: false };
}
