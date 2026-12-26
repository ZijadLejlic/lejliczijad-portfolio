// Input schema of POST /api/lead (tech.md §9.4), shared by the server and the guide form.

import type { z } from 'astro/zod';

import { contactSchema } from './contact';

/** Turnstile `action` of the guide form's widget; a contact token is refused here (EST-D1). */
export const LEAD_TURNSTILE_ACTION = 'lead';

// Picked from the contact schema, so both forms normalize and validate these fields the same way.
// `pick` keeps the object strict: unknown keys are still refused.
export const leadSchema = contactSchema.pick({
  name: true,
  email: true,
  consent: true,
  website: true,
  elapsedMs: true,
  turnstileToken: true,
});

export type LeadData = z.infer<typeof leadSchema>;
