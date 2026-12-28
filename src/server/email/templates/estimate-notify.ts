// `estimate-notify`: the email Zijad gets when someone has an estimate emailed to them (tech.md §10,
// P2.EST.10). It goes only to him. The only visitor input in a header is the sanitized name in the
// subject and the validated address in Reply-To.

import { site } from '@/data/site';
import type { EstimateResult } from '@/lib/estimate';
import { escapeHtml, headerText, safeReplyTo } from '@/server/email/escape';
import { EMAIL_COLOR as COLOR } from '@/server/email/templates/brand';
import type { EmailContent } from '@/server/email/templates/contact-notify';
import {
  emailPage,
  estimateContent,
  list,
  paragraph,
} from '@/server/email/templates/estimate-content';
import type { EstimateEmailData } from '@/server/schemas/estimate-email';

export function estimateNotify(
  data: Pick<EstimateEmailData, 'name' | 'email' | 'answers'>,
  result: EstimateResult,
  options: { receivedAt: Date },
): EmailContent {
  const { price, detail, included } = estimateContent(data.answers, result);
  const rows: Array<[label: string, value: string]> = [
    ['Name', data.name],
    ['Email', data.email],
    ['Estimate', price],
    // A project that needs scoping has no weeks, only an invitation meant for the visitor.
    ...(result.kind === 'range' ? [['Timeline', detail] as [string, string]] : []),
    ['Received', `${options.receivedAt.toISOString().slice(0, 16).replace('T', ' ')} UTC`],
  ];

  const subject = `New estimate request from ${headerText(data.name)}`;
  const heading = 'Someone emailed themselves an estimate';
  const answersTitle = 'What they chose';
  // The form does not prove that the address belongs to the person who typed it.
  const note = `The estimate was emailed to that address. Sent by the estimate calculator on ${site.url}.`;

  const text = [
    heading,
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
    '',
    `${answersTitle}:`,
    ...included.map((item) => `- ${item}`),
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
  const body = [
    `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:15px;">\n${rowHtml}\n</table>`,
    paragraph(answersTitle, 'margin:24px 0 8px;font-weight:600;'),
    list(included),
  ].join('\n');

  const html = emailPage({ title: subject, heading, body, footer: note });
  const replyTo = safeReplyTo(data.email);
  return replyTo ? { subject, html, text, replyTo } : { subject, html, text };
}
