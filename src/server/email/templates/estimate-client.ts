// `estimate-client`: the estimate a visitor asked to get by email (tech.md §10, P2.EST.10). Like the
// guide email it goes to an address a stranger typed, so it holds no text the visitor entered, not
// even the name: the form cannot be used to send someone else's words to a victim.

import { CONSULTATION_PATH, ESTIMATE_COPY } from '@/components/sections/estimator';
import type { EstimateInput } from '@/data/pricing';
import { site } from '@/data/site';
import type { EstimateResult } from '@/lib/estimate';
import { escapeHtml } from '@/server/email/escape';
import { EMAIL_COLOR as COLOR } from '@/server/email/templates/brand';
import { button } from '@/server/email/templates/contact-autoreply';
import type { EmailContent } from '@/server/email/templates/contact-notify';
import {
  emailPage,
  estimateContent,
  list,
  paragraph,
} from '@/server/email/templates/estimate-content';

const host = new URL(site.url).host;

export const ESTIMATE_CLIENT_COPY = {
  subject: `Your project estimate | ${site.name}`,
  heading: 'Your project estimate',
  intro: 'Here is the estimate you asked for.',
  includedTitle: ESTIMATE_COPY.includedTitle,
  disclaimer: ESTIMATE_COPY.disclaimer,
  callLead:
    'Want an exact quote? Book a consultation and we will go through your project together.',
  callLabel: ESTIMATE_COPY.cta,
  question: 'Have a question first? Reply to this email and I will answer it myself.',
  notYou:
    'If you did not ask for this estimate, someone may have entered your address by mistake. You can ignore this email.',
  signoff: 'Zijad',
  footer: `You are getting this email because this address was entered in the estimate calculator on ${host}.`,
} as const;

export const ESTIMATE_CALL_URL = `${site.url}${CONSULTATION_PATH}`;

export function estimateClient(answers: EstimateInput, result: EstimateResult): EmailContent {
  const copy = ESTIMATE_CLIENT_COPY;
  const { price, detail, included } = estimateContent(answers, result);

  const text = [
    copy.heading,
    '',
    copy.intro,
    '',
    price,
    detail,
    '',
    `${copy.includedTitle}:`,
    ...included.map((item) => `- ${item}`),
    '',
    copy.disclaimer,
    '',
    copy.callLead,
    `${copy.callLabel}: ${ESTIMATE_CALL_URL}`,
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

  const small = `font-size:14px;color:${COLOR.muted};`;
  const body = [
    paragraph(copy.intro),
    paragraph(price, 'margin-bottom:0;font-size:28px;line-height:1.3;font-weight:600;'),
    paragraph(detail, `margin-bottom:24px;color:${COLOR.muted};`),
    `<h2 style="margin:0 0 8px;font-size:16px;line-height:1.5;">${escapeHtml(copy.includedTitle)}</h2>`,
    list(included),
    paragraph(copy.disclaimer, small),
    paragraph(copy.callLead, 'margin-top:24px;'),
    button(ESTIMATE_CALL_URL, copy.callLabel),
    paragraph(copy.question, 'margin-bottom:24px;'),
    paragraph(copy.notYou, small),
    paragraph(copy.signoff, 'margin:24px 0 0;'),
    `<p style="margin:16px 0 0;padding-top:16px;border-top:1px solid ${COLOR.border};${small}">${escapeHtml(site.name)}<br>${escapeHtml(site.jobTitle)}<br><a href="${escapeHtml(site.url)}" style="color:${COLOR.link};">${escapeHtml(host)}</a></p>`,
  ].join('\n');

  return {
    subject: copy.subject,
    html: emailPage({ title: copy.subject, heading: copy.heading, body, footer: copy.footer }),
    text,
  };
}
