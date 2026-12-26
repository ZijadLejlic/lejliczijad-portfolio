// Pure rules of /guide/web-app-cost (P2.LEAD.03, prd.md §7.13): meta, copy, the body sent to
// POST /api/lead, validation with the server's own schema and how a response turns into what the
// form shows. No DOM, so all of it is unit-tested; the behavior is in guide-form-controller.ts.

import { site } from '@/data/site';
import { LEAD_MAGNET_PATH } from '@/layouts/post';
import { breadcrumbList, createGraph, person, webPage, webSite } from '@/lib/seo/schema';
import { leadSchema } from '@/server/schemas/lead';

import { CONTACT_FORM_COPY, interpretResponse, type SendOutcome } from './contact-form';

export const GUIDE_PATH = LEAD_MAGNET_PATH;
export const LEAD_ENDPOINT = '/api/lead';

export const GUIDE_META = {
  title: `Web App Cost Guide 2027 — ${site.name}`,
  description:
    'Free 16-page PDF guide: what a custom web app costs in 2027, what moves the price, the costs after launch and how to get a quote that you can trust.',
} as const;

export const GUIDE_BREADCRUMBS = [{ name: 'Web app cost guide', path: GUIDE_PATH }];

export function guideGraph() {
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(GUIDE_BREADCRUMBS),
    webPage({
      path: GUIDE_PATH,
      name: GUIDE_META.title,
      description: GUIDE_META.description,
      breadcrumb: true,
    }),
  ]);
}

export const GUIDE_COPY = {
  eyebrow: 'Free guide',
  title: 'How Much Does a Custom Web App Cost in 2027?',
  lead: 'A 16-page PDF with my price ranges, what moves them and how to spend less. Written for owners and founders who want software built and do not write code.',
  insideTitle: 'What is inside',
  previewTitle: 'A look inside',
  formTitle: 'Get the guide',
  formLead: 'I will email you a download link that works for 7 days.',
  name: 'Name',
  email: 'Email',
  consentBefore: 'I agree to the',
  consentLink: 'Privacy Policy',
  privacyHref: '/privacy',
  noList: 'This does not add you to a mailing list.',
  honeypot: 'Leave this field empty',
  required: 'Fields marked * are required.',
  submit: 'Email me the guide',
  sending: 'Sending',
  sendingStatus: 'Sending your guide…',
  success: 'Check your email: the download link is on its way. It works for 7 days.',
  expired: 'That download link has expired or is not valid. Request a new one here.',
  networkError: `Your request could not be sent. Check your connection and try again, or email me at ${site.email}.`,
  noscriptBefore: 'This form needs JavaScript for its spam check. To get the guide, email me at',
} as const;

/** The guide's own table of contents (page 3 of the PDF). */
export const GUIDE_CONTENTS = [
  {
    title: 'Understand the price',
    items: [
      'Do you need a custom app at all?',
      'What you are really paying for',
      'Six things that move the price',
      'What common features cost',
    ],
  },
  {
    title: 'Plan your budget',
    items: ['Three worked examples', 'The costs after launch', 'How to spend less, safely'],
  },
  {
    title: 'Hire well',
    items: [
      'Freelancer, agency or in-house',
      'How to get a quote you can trust',
      'Warning signs in a proposal',
      'One real project, start to finish',
    ],
  },
  { title: 'Use it', items: ['A one-page project brief to fill in', 'Next steps and sources'] },
];

export const GUIDE_FIELDS = ['name', 'email', 'consent'] as const;
export type GuideField = (typeof GUIDE_FIELDS)[number];

export const GUIDE_FIELD_IDS: Record<GuideField, string> = {
  name: 'guide-name',
  email: 'guide-email',
  consent: 'guide-consent',
};

export interface GuideFormValues {
  name: string;
  email: string;
  consent: boolean;
  website: string;
  turnstileToken: string;
}

export function buildLeadPayload(values: GuideFormValues, elapsedMs: number) {
  const elapsed = Number.isFinite(elapsedMs) ? Math.round(elapsedMs) : 0;
  // Same upper bound as the schema's: a tab left open for a day must still be able to send.
  return { ...values, elapsedMs: Math.min(86_400_000, Math.max(0, elapsed)) };
}

export interface GuideProblems {
  fields: Partial<Record<GuideField, string>>;
  form?: string;
}

/** Client-side check with the server's own schema; `null` when the payload would pass it. */
export function validateLead(payload: Record<string, unknown>): GuideProblems | null {
  const result = leadSchema.safeParse(payload);
  if (result.success) return null;
  const problems: GuideProblems = { fields: {} };
  for (const issue of result.error.issues) {
    const key = issue.path[0];
    const field = GUIDE_FIELDS.find((name) => name === key);
    if (field) problems.fields[field] ??= issue.message;
    else problems.form ??= issue.message;
  }
  return problems;
}

/** The API answers like the contact form's (tech.md §9.1), so it is read the same way. */
export function leadOutcome(status: number, body: unknown): SendOutcome {
  return interpretResponse(status, body);
}

export const securityCheckMessage = CONTACT_FORM_COPY.securityCheckUnavailable;
