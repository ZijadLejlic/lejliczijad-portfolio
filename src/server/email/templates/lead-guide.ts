// `lead-guide`: the email with the download link for the cost guide (tech.md §10, P2.LEAD.04). Like
// the contact confirmation it goes to an address a stranger typed, so it holds nothing the visitor
// entered, not even the name: the form cannot be used to send someone else's text to a victim.

import { site } from '@/data/site';
import { escapeHtml } from '@/server/email/escape';
import { EMAIL_COLOR as COLOR, EMAIL_FONT as FONT } from '@/server/email/templates/brand';
import { button } from '@/server/email/templates/contact-autoreply';
import type { EmailContent } from '@/server/email/templates/contact-notify';
import { GUIDE_LINK_DAYS } from '@/server/guide-token';

export const LEAD_GUIDE_COPY = {
  subject: `Your web app cost guide | ${site.name}`,
  heading: 'Your guide is ready',
  intro:
    'Here is the guide you asked for: "How Much Does a Custom Web App Cost in 2027?" It is a PDF.',
  downloadLabel: 'Download the guide',
  expiry: `The link works for ${GUIDE_LINK_DAYS} days. After that, you can request a new one on the site.`,
  question:
    'Have a question about your own project? Reply to this email and I will answer it myself.',
  notYou:
    'If you did not ask for this guide, someone may have entered your address by mistake. You can ignore this email.',
  signoff: 'Zijad',
  footer: `You are getting this email because this address was entered in the guide form on ${new URL(site.url).host}.`,
} as const;

/** `downloadUrl` comes from `guideDownloadUrl()`, never from the request. */
export function leadGuide(downloadUrl: string): EmailContent {
  const copy = LEAD_GUIDE_COPY;

  const text = [
    copy.heading,
    '',
    copy.intro,
    '',
    `${copy.downloadLabel}: ${downloadUrl}`,
    '',
    copy.expiry,
    '',
    copy.question,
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
${p(copy.intro)}
${button(downloadUrl, copy.downloadLabel)}
${p(copy.expiry)}
${p(copy.question, 'margin-bottom:24px;')}
${p(copy.notYou, `font-size:14px;color:${COLOR.muted};`)}
<p style="margin:24px 0 0;">${escapeHtml(copy.signoff)}</p>
<p style="margin:16px 0 0;padding-top:16px;border-top:1px solid ${COLOR.border};font-size:14px;color:${COLOR.muted};">${escapeHtml(site.name)}<br>${escapeHtml(site.jobTitle)}<br><a href="${escapeHtml(site.url)}" style="color:${COLOR.link};">${escapeHtml(new URL(site.url).host)}</a></p>
</td></tr>
<tr><td style="padding:16px 24px;font-size:12px;color:${COLOR.muted};">${escapeHtml(copy.footer)}</td></tr>
</table>
</body>
</html>
`;

  return { subject: copy.subject, html, text };
}
