// Input schema of POST /api/contact (tech.md §9.2), shared by the server and the contact form.
// Every field is normalized (NFC, trimmed) before its length is checked, and messages never echo
// what was sent (AGENTS.md §6.5).

import { z } from 'astro/zod';

import {
  hasUnsafeLineChars,
  hasUnsafeTextChars,
  hasVisibleText,
  normalizeLine,
  normalizeMultiline,
} from './normalize';

// On its first parse zod probes for eval with `new Function('')`. The page CSP has no
// 'unsafe-eval', so the browser reports that probe as a violation even though zod catches it
// (P3.SEC.02). jitless skips the probe; the Worker cannot eval either, so nothing is lost there.
z.config({ jitless: true });

/**
 * Turnstile `action` of the contact widget (tech.md §9.2). The form renders the widget with it and
 * the server accepts only tokens that carry it, so both read this one constant.
 */
export const CONTACT_TURNSTILE_ACTION = 'contact';

export const CONTACT_LIMITS = {
  nameMin: 2,
  nameMax: 100,
  emailMax: 254,
  companyMax: 120,
  messageMin: 20,
  messageMax: 5000,
  // The honeypot must stay empty, but step 7 of tech.md §9.1 drops a filled one silently with a fake
  // success; a hard `max(0)` here would answer 422 first and tell the bot which field gave it away.
  honeypotMax: 500,
  // One day: a form left open longer than this is not a real visit worth trusting the timer of.
  elapsedMsMax: 86_400_000,
  turnstileTokenMax: 2048,
} as const;

export const PROJECT_TYPES = [
  'web-app',
  'website',
  'promo-video',
  'educational-video',
  'seo',
  'ai',
  'other',
] as const;
export const BUDGETS = ['<5k', '5-10k', '10-25k', '25-50k', '50k+', 'not-sure'] as const;
export const TIMELINES = ['asap', '1-3-months', '3-6-months', 'flexible'] as const;

const L = CONTACT_LIMITS;

const lineField = (min: number, max: number, message: string) =>
  z
    .string({ error: message })
    .transform(normalizeLine)
    .pipe(
      z
        .string()
        .min(min, { error: message })
        .max(max, { error: message })
        .refine((value) => !hasUnsafeLineChars(value) && hasVisibleText(value), { error: message }),
    );

const optionalLine = (max: number, message: string) =>
  z
    .string({ error: message })
    .transform(normalizeLine)
    .pipe(
      z
        .string()
        .max(max, { error: message })
        .refine((value) => !hasUnsafeLineChars(value), { error: message }),
    )
    // An empty optional field counts as not filled in, so templates only check for `undefined`.
    .transform((value) => (value === '' ? undefined : value))
    .optional();

const EMAIL_MESSAGE = 'Enter a valid email address.';
const HIDDEN_FIELD_MESSAGE = 'Please reload the page and try again.';

export const contactSchema = z.strictObject({
  name: lineField(L.nameMin, L.nameMax, `Enter your name (${L.nameMin}–${L.nameMax} characters).`),
  // Lowercased and ASCII-only: zod's email pattern refuses Unicode, so look-alike (homoglyph)
  // addresses never reach Reply-To. International domains can still be typed in punycode.
  email: z
    .string({ error: EMAIL_MESSAGE })
    .transform((value) => normalizeLine(value).toLowerCase())
    .pipe(z.email({ error: EMAIL_MESSAGE }).max(L.emailMax, { error: EMAIL_MESSAGE })),
  company: optionalLine(L.companyMax, `Keep the company name under ${L.companyMax} characters.`),
  projectType: z.enum(PROJECT_TYPES, { error: 'Choose a project type.' }),
  budget: z.enum(BUDGETS, { error: 'Choose a budget range.' }),
  timeline: z.enum(TIMELINES, { error: 'Choose a timeline.' }).optional(),
  message: z
    .string({ error: 'Enter a message.' })
    .transform(normalizeMultiline)
    .pipe(
      z
        .string()
        .min(L.messageMin, { error: `Tell me a bit more (at least ${L.messageMin} characters).` })
        .max(L.messageMax, { error: `Keep the message under ${L.messageMax} characters.` })
        .refine((value) => !hasUnsafeTextChars(value), {
          error: 'Remove hidden control characters from the message.',
        })
        .refine(hasVisibleText, { error: 'Enter a message.' }),
    ),
  consent: z.literal(true, { error: 'Please agree to the Privacy Policy.' }),
  // Hidden fields: the visitor cannot fix them, so they only say to reload.
  website: z
    .string({ error: HIDDEN_FIELD_MESSAGE })
    .max(L.honeypotMax, { error: HIDDEN_FIELD_MESSAGE }),
  elapsedMs: z
    .number({ error: HIDDEN_FIELD_MESSAGE })
    .int({ error: HIDDEN_FIELD_MESSAGE })
    .min(0, { error: HIDDEN_FIELD_MESSAGE })
    .max(L.elapsedMsMax, { error: HIDDEN_FIELD_MESSAGE }),
  turnstileToken: z
    .string({ error: 'Complete the security check.' })
    .min(1, { error: 'Complete the security check.' })
    .max(L.turnstileTokenMax, { error: 'Complete the security check.' }),
});

export type ContactInput = z.input<typeof contactSchema>;
export type ContactData = z.output<typeof contactSchema>;
export type ContactField = keyof typeof contactSchema.shape;

// Human-readable labels for the select options, shared by the form and the notification email.
export const PROJECT_TYPE_LABELS: Record<(typeof PROJECT_TYPES)[number], string> = {
  'web-app': 'Web app',
  website: 'Website',
  'promo-video': 'Promo video',
  'educational-video': 'Educational video',
  seo: 'SEO',
  ai: 'AI integration',
  other: 'Other',
};
export const BUDGET_LABELS: Record<(typeof BUDGETS)[number], string> = {
  '<5k': 'Under €5k',
  '5-10k': '€5k–10k',
  '10-25k': '€10k–25k',
  '25-50k': '€25k–50k',
  '50k+': '€50k+',
  'not-sure': 'Not sure yet',
};
export const TIMELINE_LABELS: Record<(typeof TIMELINES)[number], string> = {
  asap: 'As soon as possible',
  '1-3-months': '1–3 months',
  '3-6-months': '3–6 months',
  flexible: 'Flexible',
};
