// `contact-notify`: the email Zijad gets for every contact form message (tech.md §10, P1.CONT.09).
// Pure function: the sender (P1.CONT.11) adds From and To from Worker vars, and takes Reply-To from
// here only. Nothing the visitor typed reaches any other header, except the sanitized name in the
// subject that tech.md §10 allows.

import { site } from '@/data/site';
import { escapeHtml, escapeMultiline, headerText, safeReplyTo } from '@/server/email/escape';
import {
  BUDGET_LABELS,
  PROJECT_TYPE_LABELS,
  TIMELINE_LABELS,
  type ContactData,
} from '@/server/schemas/contact';

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
  /** Validated visitor address, or `undefined` (then the email is sent without Reply-To). */
  replyTo?: string;
}

// Email clients ignore stylesheets and custom properties, so the brand colors are inlined here.
// Values mirror tokens.css: dark header with the wordmark, light body for readability.
const COLOR = {
  headerBg: '#050507',
  headerText: '#F4F4F6',
  bodyBg: '#FFFFFF',
  pageBg: '#F4F4F6',
  text: '#13131A',
  muted: '#52525B',
  border: '#E4E4E7',
} as const;
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const NOT_GIVEN = 'Not given';

export interface ContactNotifyOptions {
  /** When the request arrived; shown in UTC so it reads the same in every mail client. */
  receivedAt: Date;
}

export function contactNotify(data: ContactData, options: ContactNotifyOptions): EmailContent {
  const rows: Array<[label: string, value: string]> = [
    ['Name', data.name],
    ['Email', data.email],
    ['Company', data.company ?? NOT_GIVEN],
    ['Project type', PROJECT_TYPE_LABELS[data.projectType]],
    ['Budget', BUDGET_LABELS[data.budget]],
    ['Timeline', data.timeline ? TIMELINE_LABELS[data.timeline] : NOT_GIVEN],
    ['Received', `${options.receivedAt.toISOString().slice(0, 16).replace('T', ' ')} UTC`],
  ];

  const subject = `New project inquiry from ${headerText(data.name)}`;
  const heading = 'New message from the contact form';
  const replyHint = 'Reply to this email to answer them directly.';

  const text = [
    heading,
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
    '',
    'Message:',
    data.message,
    '',
    '--',
    `${replyHint} Sent by the contact form on ${site.url}.`,
  ].join('\n');

  const rowHtml = rows
    .map(
      ([label, value]) =>
        `<tr><th align="left" valign="top" style="padding:6px 16px 6px 0;font-weight:600;color:${COLOR.muted};white-space:nowrap;">${escapeHtml(label)}</th>` +
        `<td style="padding:6px 0;color:${COLOR.text};word-break:break-word;">${escapeHtml(value)}</td></tr>`,
    )
    .join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:24px 12px;background:${COLOR.pageBg};font-family:${FONT};font-size:16px;line-height:1.5;color:${COLOR.text};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;border-collapse:collapse;">
<tr><td style="padding:20px 24px;background:${COLOR.headerBg};color:${COLOR.headerText};font-size:18px;font-weight:600;letter-spacing:-0.01em;">${escapeHtml(site.name)}</td></tr>
<tr><td style="padding:24px;background:${COLOR.bodyBg};">
<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;">${escapeHtml(heading)}</h1>
<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:15px;">
${rowHtml}
</table>
<h2 style="margin:24px 0 8px;font-size:16px;">Message</h2>
<div style="padding:16px;border:1px solid ${COLOR.border};border-radius:8px;word-break:break-word;">${escapeMultiline(data.message)}</div>
<p style="margin:24px 0 0;font-size:14px;color:${COLOR.muted};">${escapeHtml(replyHint)} Sent by the contact form on ${escapeHtml(site.url)}.</p>
</td></tr>
</table>
</body>
</html>
`;

  const replyTo = safeReplyTo(data.email);
  return replyTo ? { subject, html, text, replyTo } : { subject, html, text };
}
