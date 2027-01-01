// `contact-autoreply`: the confirmation a visitor gets after the contact form (tech.md §10,
// P1.CONT.10). It goes to an address a stranger typed, so it is built to be useless for abuse:
// nothing the visitor entered (name, company, message) appears in it. A spammer who puts a victim's
// address in the form can only send that victim this fixed text, once per rate-limit window.
// The sender adds From from MAIL_FROM; with no Reply-To, a reply lands in the support@ inbox.

import { site } from '@/data/site';
import { escapeHtml } from '@/server/email/escape';
import { EMAIL_COLOR as COLOR, EMAIL_FONT as FONT } from '@/server/email/templates/brand';
import type { EmailContent } from '@/server/email/templates/contact-notify';

/** Approved copy lives in one place so tests and the PR show exactly what visitors read. */
export const AUTOREPLY_COPY = {
  subject: `Thanks, I got your message | ${site.name}`,
  heading: 'Thanks, I got your message',
  intro:
    'This is an automatic confirmation that your message reached me. I read every inquiry myself and reply within 24 hours on business days (CET).',
  callLead: 'Want to talk sooner? Book a free 15-minute intro call at a time that suits you.',
  callLabel: 'Book an intro call',
  workLead: 'In the meantime, you can see what I have built for other clients.',
  workLabel: 'View my work',
  notYou:
    'If you did not use the contact form, someone may have entered your address by mistake. Reply to this email and I will not write to you again.',
  signoff: 'Zijad',
  footer: `You are getting this email because this address was entered in the contact form on ${new URL(site.url).host}.`,
} as const;

export const AUTOREPLY_LINKS = {
  call: site.cal.intro,
  work: `${site.url}/work`,
} as const;

export function button(href: string, label: string): string {
  // A table cell button renders in Outlook, which ignores padding on <a>.
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:12px 0 24px;"><tr><td style="background:${COLOR.headerBg};border-radius:8px;"><a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 20px;color:${COLOR.headerText};font-weight:600;text-decoration:none;">${escapeHtml(label)}</a></td></tr></table>`;
}

/** Takes no visitor data on purpose (see the file comment). */
export function contactAutoreply(): EmailContent {
  const copy = AUTOREPLY_COPY;
  const host = new URL(site.url).host;

  const text = [
    copy.heading,
    '',
    copy.intro,
    '',
    copy.callLead,
    `${copy.callLabel}: ${AUTOREPLY_LINKS.call}`,
    '',
    copy.workLead,
    `${copy.workLabel}: ${AUTOREPLY_LINKS.work}`,
    '',
    copy.notYou,
    '',
    copy.signoff,
    '',
    '--',
    site.name,
    site.jobTitle,
    site.url,
    '',
    copy.footer,
  ].join('\n');

  const p = (content: string, extra = '') =>
    `<p style="margin:0 0 12px;${extra}">${escapeHtml(content)}</p>`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(copy.subject)}</title>
</head>
<body style="margin:0;padding:24px 12px;background:${COLOR.pageBg};font-family:${FONT};font-size:16px;line-height:1.5;color:${COLOR.text};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;border-collapse:collapse;">
<tr><td style="padding:20px 24px;background:${COLOR.headerBg};color:${COLOR.headerText};font-size:18px;font-weight:600;letter-spacing:-0.01em;">${escapeHtml(site.name)}</td></tr>
<tr><td style="padding:24px;background:${COLOR.bodyBg};">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;">${escapeHtml(copy.heading)}</h1>
${p(copy.intro, 'margin-bottom:24px;')}
${p(copy.callLead)}
${button(AUTOREPLY_LINKS.call, copy.callLabel)}
${p(copy.workLead)}
${button(AUTOREPLY_LINKS.work, copy.workLabel)}
${p(copy.notYou, `font-size:14px;color:${COLOR.muted};`)}
<p style="margin:24px 0 0;">${escapeHtml(copy.signoff)}</p>
<p style="margin:16px 0 0;padding-top:16px;border-top:1px solid ${COLOR.border};font-size:14px;color:${COLOR.muted};">${escapeHtml(site.name)}<br>${escapeHtml(site.jobTitle)}<br><a href="${escapeHtml(site.url)}" style="color:${COLOR.link};">${escapeHtml(host)}</a></p>
</td></tr>
<tr><td style="padding:16px 24px;font-size:12px;color:${COLOR.muted};">${escapeHtml(copy.footer)}</td></tr>
</table>
</body>
</html>
`;

  return { subject: copy.subject, html, text };
}
