// Pure rules of the "Email me this estimate" form (P2.EST.10, prd.md §7.9): copy, the body sent to
// POST /api/estimate/email and validation with the server's own schema. No DOM; the behavior is in
// estimate-email-controller.ts.

import type { EstimateInput } from '@/data/pricing';
import { site } from '@/data/site';
import { CONTACT_LIMITS } from '@/server/schemas/contact';
import { estimateEmailSchema } from '@/server/schemas/estimate-email';

import {
  CONTACT_FORM_COPY,
  hasProblems,
  problemsFromFields,
  type FormProblems,
} from './contact-form';

export const ESTIMATE_EMAIL_ENDPOINT = '/api/estimate/email';
export const ESTIMATE_EMAIL_FORM_ID = 'estimate-email-form';

export const ESTIMATE_EMAIL_COPY = {
  title: 'Email me this estimate',
  lead: 'You get the price range and your choices by email. I get a copy with your name and email address.',
  name: 'Name',
  email: 'Email',
  consentBefore: 'I agree to the',
  consentLink: 'Privacy Policy',
  privacyHref: '/privacy',
  honeypot: 'Leave this field empty',
  required: 'Fields marked * are required.',
  submit: 'Send the estimate',
  noList: 'This does not add you to a mailing list.',
  sending: 'Sending',
  sendingStatus: 'Sending your estimate…',
  success: 'Check your email: your estimate is on its way.',
  networkError: `Your estimate could not be sent. Check your connection and try again, or email me at ${site.email}.`,
  securityCheckUnavailable: CONTACT_FORM_COPY.securityCheckUnavailable,
} as const;

/** Fields the visitor sees, in DOM order: the first invalid one gets focus. */
export const ESTIMATE_EMAIL_FIELDS = ['name', 'email', 'consent'] as const;

export const ESTIMATE_EMAIL_FIELD_IDS: Record<(typeof ESTIMATE_EMAIL_FIELDS)[number], string> = {
  name: 'estimate-email-name',
  email: 'estimate-email-address',
  consent: 'estimate-email-consent',
};

export interface EstimateEmailValues {
  name: string;
  email: string;
  consent: boolean;
  website: string;
  turnstileToken: string;
}

/** Only the answers are sent, never the price on the page: the server computes it again. */
export function buildEstimateEmailPayload(
  values: EstimateEmailValues,
  answers: EstimateInput,
  elapsedMs: number,
) {
  // Same upper bound as the schema's: a tab left open for a day must still be able to send.
  const elapsed = Math.min(CONTACT_LIMITS.elapsedMsMax, Math.max(0, Math.round(elapsedMs)));
  return { ...values, elapsedMs: elapsed, answers };
}

/** Client-side check with the server's own schema; `null` when the payload would pass it. */
export function validateEstimateEmail(payload: Record<string, unknown>): FormProblems | null {
  const result = estimateEmailSchema.safeParse(payload);
  if (result.success) return null;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0];
    if (typeof key === 'string') fields[key] ??= issue.message;
  }
  const problems = problemsFromFields(fields);
  // A failure the form cannot place (should not happen) still must not pass silently.
  return hasProblems(problems) ? problems : { fields: {}, form: CONTACT_FORM_COPY.unexpectedError };
}
