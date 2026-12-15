import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export const CAPTURE_FILE = path.resolve(process.cwd(), 'tmp', 'mail-capture.jsonl');

const COPY = {
  VERIFY_EMAIL: {
    subject: 'Your Aicolate verification code',
    heading: 'Verify your email',
    intro: 'Use this code to finish creating your Aicolate account.',
  },
  RESET_PASSWORD: {
    subject: 'Your Aicolate password reset code',
    heading: 'Reset your password',
    intro: 'Use this code to reset your Aicolate password.',
  },
};

export function renderOtpMail(purpose, code) {
  const copy = COPY[purpose];
  const text = [
    `AICOLATE`,
    '',
    copy.heading,
    copy.intro,
    '',
    `Your code: ${code}`,
    '',
    'The code expires in 5 minutes and can be used once.',
    'If you did not request it, you can ignore this email. Never share this code with anyone.',
  ].join('\n');

  const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:#faf7f2;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf7f2;padding:32px 12px;">
<tr><td align="center">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;background:#ffffff;border:1px solid #ddd2c1;">
<tr><td style="padding:28px 32px;border-bottom:1px solid #ddd2c1;font-family:Georgia,'Times New Roman',serif;font-size:20px;letter-spacing:6px;text-transform:uppercase;color:#141210;">Aicolate</td></tr>
<tr><td style="padding:32px;font-family:Arial,Helvetica,sans-serif;color:#141210;">
<h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:400;font-size:28px;line-height:1.2;">${copy.heading}</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#6b5648;">${copy.intro}</p>
<p style="margin:0 0 24px;padding:18px 0;text-align:center;background:#f3ede3;border:1px solid #ddd2c1;font-family:Georgia,'Times New Roman',serif;font-size:36px;letter-spacing:12px;color:#3b2a20;">${code}</p>
<p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#6b5648;">The code expires in 5 minutes and can be used once.</p>
<p style="margin:0;font-size:13px;line-height:1.6;color:#6b5648;">If you did not request it, you can ignore this email. Never share this code with anyone.</p>
</td></tr>
</table>
</td></tr>
</table>
</body></html>`;

  return { subject: copy.subject, text, html };
}

const smtpConfigured = () => Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

let transport;
function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT ?? 587,
      secure: env.SMTP_SECURE,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    });
  }
  return transport;
}

export async function sendOtpMail({ to, purpose, code }) {
  if (env.MAIL_TRANSPORT === 'capture') {
    await mkdir(path.dirname(CAPTURE_FILE), { recursive: true });
    await appendFile(CAPTURE_FILE, `${JSON.stringify({ to, purpose, code, at: new Date().toISOString() })}\n`);
    return;
  }

  const message = renderOtpMail(purpose, code);

  if (smtpConfigured()) {
    await getTransport().sendMail({
      from: env.SMTP_FROM ?? `Aicolate <${env.SMTP_USER}>`,
      to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    return;
  }

  if (!env.isProduction) {
    console.log(`[dev mail] SMTP is not configured. ${message.subject} for ${to}: ${code}`);
    return;
  }

  throw new Error('SMTP is not configured.');
}