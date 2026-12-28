// Input schema of POST /api/estimate/email (tech.md §9.3), shared by the server and the form on the
// result step of the calculator.

import { z } from 'astro/zod';

import { estimateInputSchema } from './estimate';
import { leadSchema } from './lead';

/** Turnstile `action` of this form's widget; a token of another form is refused here (EST-D1). */
export const ESTIMATE_TURNSTILE_ACTION = 'estimate';

// The form fields are the guide form's, so they are normalized and refused the same way. `extend`
// keeps the object strict: a body that also carries a price is refused, never partly used.
export const estimateEmailSchema = leadSchema.extend({
  // One fixed message for anything wrong in here: the visitor cannot fix the answers in this form,
  // and zod's own messages would name the keys that were sent.
  answers: z.unknown().transform((value, ctx) => {
    const answers = estimateInputSchema.safeParse(value);
    if (answers.success) return answers.data;
    ctx.addIssue({ code: 'custom', message: 'Please reload the page and try again.' });
    return z.NEVER;
  }),
});

export type EstimateEmailData = z.output<typeof estimateEmailSchema>;
