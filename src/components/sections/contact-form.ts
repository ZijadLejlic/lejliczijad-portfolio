// Pure rules of the contact form (P1.CONT.03, prd.md §7.10): copy, field ids, the payload sent to
// POST /api/contact, client-side validation with the same zod schema the server uses, and how a
// response turns into what the form shows. No DOM here, so all of it is unit-tested in Node; the
// behavior lives in contact-form-controller.ts.
import { site } from '@/data/site';
import {
  BUDGETS,
  BUDGET_LABELS,
  CONTACT_LIMITS,
  PROJECT_TYPES,
  PROJECT_TYPE_LABELS,
  TIMELINES,
  TIMELINE_LABELS,
  contactSchema,
} from '@/server/schemas/contact';

import type { SelectOption } from '../forms/form';

export const CONTACT_ENDPOINT = '/api/contact';

/**
 * Worst case on the server: Turnstile (2 × 5 s) and Resend (2 × 8 s + 0.5 s). Past this the form
 * gives up and offers email instead of spinning forever.
 */
export const SEND_TIMEOUT_MS = 30_000;

/** Fields the visitor sees, in DOM order: the first invalid one gets focus. */
export const VISIBLE_FIELDS = [
  'name',
  'email',
  'projectType',
  'budget',
  'message',
  'company',
  'timeline',
  'consent',
] as const;
export type VisibleField = (typeof VISIBLE_FIELDS)[number];

/** Control id per field; errors and hints derive from it (fieldIds in form.ts). */
export const CONTACT_FIELD_IDS: Record<VisibleField, string> = {
  name: 'contact-name',
  email: 'contact-email',
  company: 'contact-company',
  projectType: 'contact-project-type',
  budget: 'contact-budget',
  timeline: 'contact-timeline',
  message: 'contact-message',
  consent: 'contact-consent',
};

export const CONTACT_FORM_COPY = {
  title: 'Send a message',
  required: 'Fields marked * are required.',
  name: 'Name',
  email: 'Email',
  company: 'Company (optional)',
  projectType: 'Project type',
  projectTypePlaceholder: 'Choose a project type',
  budget: 'Budget',
  budgetPlaceholder: 'Choose a budget range',
  budgetHint: 'No fixed budget? Choose “Not sure yet.”',
  projectTypeHint: 'Choose “Other” if your project doesn’t fit a category.',
  timeline: 'Timeline (optional)',
  timelinePlaceholder: 'Choose a timeline',
  message: 'Message',
  messageHint: `What are you building? A short description of at least ${CONTACT_LIMITS.messageMin} characters is enough.`,
  consentBefore: 'I agree to the',
  consentLink: 'Privacy Policy',
  privacyHref: '/privacy',
  honeypot: 'Leave this field empty',
  submit: 'Send message',
  emailInstead: 'Email me instead',
  sending: 'Sending',
  sendingStatus: 'Sending your message…',
  success: 'Thanks, your message is on its way. I reply within 24h on business days.',
  checkFields: 'Please check the highlighted fields.',
  unexpectedError: `Something went wrong. Please email me directly at ${site.email}.`,
  securityCheckUnavailable: `The security check could not load. Reload the page, or email me at ${site.email}.`,
  networkError: `Your message could not be sent. Check your connection, or email me at ${site.email}.`,
  offlineError: `You're offline, so your message was not sent. Your text is still here: reconnect and send it again, or email me at ${site.email}.`,
  timeoutError: `The server took too long to answer, so your message may not have been sent. Try again, or email me at ${site.email}.`,
  noscriptBefore: 'This form needs JavaScript for its spam check. You can email me at',
} as const;

const toOptions = <T extends string>(
  values: readonly T[],
  labels: Record<T, string>,
): SelectOption[] => values.map((value) => ({ value, label: labels[value] }));

export const PROJECT_TYPE_OPTIONS = toOptions(PROJECT_TYPES, PROJECT_TYPE_LABELS);
export const BUDGET_OPTIONS = toOptions(BUDGETS, BUDGET_LABELS);
export const TIMELINE_OPTIONS = toOptions(TIMELINES, TIMELINE_LABELS);

export { CONTACT_LIMITS };

/** Raw values read from the form, before any normalization (the schema does that). */
export interface ContactFormValues {
  name: string;
  email: string;
  company: string;
  projectType: string;
  budget: string;
  timeline: string;
  message: string;
  consent: boolean;
  website: string;
  turnstileToken: string;
}

/**
 * Body of the request. Values are sent as typed: the server normalizes them itself and must not
 * trust a client that already did. An empty optional select is left out, because "" is not a
 * timeline; `elapsedMs` is a whole number inside the schema's range.
 */
export function buildPayload(
  values: ContactFormValues,
  elapsedMs: number,
): Record<string, unknown> {
  const elapsed = Number.isFinite(elapsedMs)
    ? Math.min(CONTACT_LIMITS.elapsedMsMax, Math.max(0, Math.round(elapsedMs)))
    : 0;
  return {
    name: values.name,
    email: values.email,
    company: values.company,
    projectType: values.projectType,
    budget: values.budget,
    ...(values.timeline === '' ? {} : { timeline: values.timeline }),
    message: values.message,
    consent: values.consent,
    website: values.website,
    elapsedMs: elapsed,
    turnstileToken: values.turnstileToken,
  };
}

/** What the form shows: one message per visible field, and one for the whole form. */
export interface FormProblems {
  fields: Partial<Record<VisibleField, string>>;
  form?: string;
}

const isVisibleField = (key: string): key is VisibleField =>
  (VISIBLE_FIELDS as readonly string[]).includes(key);

/**
 * Sorts per-field messages into visible fields and a form-level message. Hidden fields (honeypot,
 * timer, Turnstile token) cannot be fixed by typing, so their message goes to the form status.
 * Unknown keys are ignored. The first message per field wins.
 */
export function problemsFromFields(fields: Record<string, unknown>): FormProblems {
  const problems: FormProblems = { fields: {} };
  for (const [key, message] of Object.entries(fields)) {
    if (typeof message !== 'string' || message.trim() === '') continue;
    if (isVisibleField(key)) {
      problems.fields[key] ??= message;
    } else if (key === 'website' || key === 'elapsedMs' || key === 'turnstileToken') {
      problems.form ??= message;
    }
  }
  return problems;
}

export function hasProblems(problems: FormProblems): boolean {
  return problems.form !== undefined || Object.keys(problems.fields).length > 0;
}

/** Client-side check with the server's own schema; `null` when the payload would pass it. */
export function validateContact(payload: Record<string, unknown>): FormProblems | null {
  const result = contactSchema.safeParse(payload);
  if (result.success) return null;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && !(key in fields)) fields[key] = issue.message;
  }
  const problems = problemsFromFields(fields);
  // A failure the form cannot place (should not happen) still must not pass silently.
  return hasProblems(problems) ? problems : { fields: {}, form: CONTACT_FORM_COPY.unexpectedError };
}

/** First field in DOM order that has a message: it receives focus after a failed submit. */
export function firstInvalidField(problems: FormProblems): VisibleField | undefined {
  return VISIBLE_FIELDS.find((field) => problems.fields[field] !== undefined);
}

export type SendOutcome =
  | { kind: 'success' }
  | { kind: 'invalid'; problems: FormProblems }
  | { kind: 'error'; message: string };

/**
 * What to say when no answer came back. `offline` is `navigator.onLine === false`, which is only
 * trustworthy in that direction, so it picks the wording and never blocks a send.
 */
export function failureMessage({ offline, timedOut }: { offline: boolean; timedOut: boolean }) {
  if (offline) return CONTACT_FORM_COPY.offlineError;
  return timedOut ? CONTACT_FORM_COPY.timeoutError : CONTACT_FORM_COPY.networkError;
}

const MAX_SERVER_MESSAGE = 200;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Turns the API's `{ ok, error? }` answer (tech.md §9.1) into what the form shows. Anything that is
 * not that shape (a proxy error page, an empty body) becomes the generic error with the email
 * address. Server messages are generic English text of our own and are shown as text, never HTML.
 */
export function interpretResponse(status: number, body: unknown): SendOutcome {
  if (!isRecord(body)) return { kind: 'error', message: CONTACT_FORM_COPY.unexpectedError };
  if (body['ok'] === true && status >= 200 && status < 300) return { kind: 'success' };

  const error = body['error'];
  if (body['ok'] !== false || !isRecord(error)) {
    return { kind: 'error', message: CONTACT_FORM_COPY.unexpectedError };
  }
  const message =
    typeof error['message'] === 'string' &&
    error['message'].trim() !== '' &&
    error['message'].length <= MAX_SERVER_MESSAGE
      ? error['message']
      : CONTACT_FORM_COPY.unexpectedError;

  if (error['code'] === 'validation_failed' && isRecord(error['fields'])) {
    const problems = problemsFromFields(error['fields']);
    if (hasProblems(problems)) return { kind: 'invalid', problems };
  }
  return { kind: 'error', message };
}
