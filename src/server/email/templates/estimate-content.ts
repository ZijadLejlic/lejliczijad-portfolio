// What both estimate emails show (P2.EST.10): the range, the weeks and the visitor's own choices.
// All of it is our own wording plus numbers: the answers are enums and bounded integers, so no text
// that somebody typed can get in here.

import { EMPTY_DRAFT, estimateSummary, resultText } from '@/components/sections/estimator';
import type { EstimateInput } from '@/data/pricing';
import { site } from '@/data/site';
import type { EstimateResult } from '@/lib/estimate';
import { escapeHtml } from '@/server/email/escape';
import { EMAIL_COLOR as COLOR, EMAIL_FONT as FONT } from '@/server/email/templates/brand';

/** The same words as on the result step, so the email cannot say something else than the page. */
export function estimateContent(answers: EstimateInput, result: EstimateResult) {
  return { ...resultText(result), included: estimateSummary({ ...EMPTY_DRAFT, ...answers }) };
}

/** `extra` is trusted CSS from a template, `content` is escaped. */
export const paragraph = (content: string, extra = ''): string =>
  `<p style="margin:0 0 12px;${extra}">${escapeHtml(content)}</p>`;

export const list = (items: readonly string[]): string =>
  `<ul style="margin:0 0 24px;padding:0 0 0 20px;">${items
    .map((item) => `<li style="margin:0 0 4px;">${escapeHtml(item)}</li>`)
    .join('')}</ul>`;

/** The shared frame: dark header with the wordmark, light body (tech.md §10). `body` is ready HTML. */
export function emailPage(parts: { title: string; heading: string; body: string; footer: string }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(parts.title)}</title>
</head>
<body style="margin:0;padding:24px 12px;background:${COLOR.pageBg};font-family:${FONT};font-size:16px;line-height:1.5;color:${COLOR.text};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;border-collapse:collapse;">
<tr><td style="padding:20px 24px;background:${COLOR.headerBg};color:${COLOR.headerText};font-size:18px;font-weight:600;letter-spacing:-0.01em;">${escapeHtml(site.name)}</td></tr>
<tr><td style="padding:24px;background:${COLOR.bodyBg};">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;">${escapeHtml(parts.heading)}</h1>
${parts.body}
</td></tr>
<tr><td style="padding:16px 24px;font-size:12px;color:${COLOR.muted};">${escapeHtml(parts.footer)}</td></tr>
</table>
</body>
</html>
`;
}
