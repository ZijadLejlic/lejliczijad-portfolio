// `lead-notify`: the email Zijad gets when someone requests the cost guide (tech.md §10,
// P2.LEAD.06). It goes only to him. The only visitor input in a header is the sanitized name in the
// subject and the validated address in Reply-To.

import { site } from '@/data/site';
import { escapeHtml, headerText, safeReplyTo } from '@/server/email/escape';
import { EMAIL_COLOR as COLOR, EMAIL_FONT as FONT } from '@/server/email/templates/brand';
import type { EmailContent } from '@/server/email/templates/contact-notify';
import type { LeadData } from '@/server/schemas/lead';

export function leadNotify(
  data: Pick<LeadData, 'name' | 'email'>,
  options: { receivedAt: Date },
): EmailContent {
  const rows: Array<[label: string, value: string]> = [
    ['Name', data.name],
    ['Email', data.email],
    ['Received', `${options.receivedAt.toISOString().slice(0, 16).replace('T', ' ')} UTC`],
  ];

  const subject = `New guide request from ${headerText(data.name)}`;
  const heading = 'Someone asked for the cost guide';
  // The form does not prove that the address belongs to the person who typed it, and asking for the
  // guide is not a newsletter signup (privacy policy: the consent covers sending the guide).
  const note = `The download link was emailed to that address. It is not a mailing list signup. Sent by the guide form on ${site.url}.`;

  const text = [
    heading,
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
    '',
    '--',
    note,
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
<p style="margin:24px 0 0;font-size:14px;color:${COLOR.muted};">${escapeHtml(note)}</p>
</td></tr>
</table>
</body>
</html>
`;

  const replyTo = safeReplyTo(data.email);
  return replyTo ? { subject, html, text, replyTo } : { subject, html, text };
}
