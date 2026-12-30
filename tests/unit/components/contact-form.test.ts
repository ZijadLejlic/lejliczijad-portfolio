import { describe, expect, it } from 'vitest';

import {
  CONTACT_FIELD_IDS,
  CONTACT_FORM_COPY,
  VISIBLE_FIELDS,
  buildPayload,
  failureMessage,
  firstInvalidField,
  interpretResponse,
  problemsFromFields,
  validateContact,
  type ContactFormValues,
} from '@/components/sections/contact-form';
import { site } from '@/data/site';
import { contactSchema } from '@/server/schemas/contact';

// P1.CONT.03: the form builds the same payload the API expects, validates it with the server's
// own schema, and turns every API answer into a field error, a form message or success.

const VALID: ContactFormValues = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  company: '',
  projectType: 'web-app',
  budget: '10-25k',
  timeline: '',
  message: 'I need a booking system for three clinics.',
  consent: true,
  website: '',
  turnstileToken: 'token',
};

describe('buildPayload', () => {
  it('passes the server schema for a filled-in form', () => {
    const payload = buildPayload(VALID, 5_000);
    expect(contactSchema.safeParse(payload).success).toBe(true);
    expect(validateContact(payload)).toBeNull();
  });

  it('accepts an exploratory inquiry without optional details using existing schema options', () => {
    const payload = buildPayload({ ...VALID, projectType: 'other', budget: 'not-sure' }, 5_000);
    expect(validateContact(payload)).toBeNull();
    expect(contactSchema.safeParse(payload).success).toBe(true);
  });

  it('leaves out an empty timeline and keeps a chosen one', () => {
    expect(buildPayload(VALID, 0)).not.toHaveProperty('timeline');
    expect(buildPayload({ ...VALID, timeline: 'asap' }, 0)).toHaveProperty('timeline', 'asap');
  });

  it('sends the elapsed time as a whole number inside the schema range', () => {
    expect(buildPayload(VALID, 3_456.7)['elapsedMs']).toBe(3_457);
    expect(buildPayload(VALID, -5)['elapsedMs']).toBe(0);
    expect(buildPayload(VALID, Number.NaN)['elapsedMs']).toBe(0);
    expect(buildPayload(VALID, 1e12)['elapsedMs']).toBe(86_400_000);
  });

  it('sends raw values, leaving normalization to the server', () => {
    expect(buildPayload({ ...VALID, name: '  Ada  ' }, 0)['name']).toBe('  Ada  ');
  });
});

describe('validateContact', () => {
  it('puts each visible field error on its field, with the schema message', () => {
    const problems = validateContact(
      buildPayload(
        { ...VALID, name: '', email: 'nope', projectType: '', message: 'short', consent: false },
        5_000,
      ),
    );
    expect(problems?.fields).toEqual({
      name: 'Enter your name (2–100 characters).',
      email: 'Enter a valid email address.',
      projectType: 'Choose a project type.',
      message: 'Tell me a bit more (at least 20 characters).',
      consent: 'Please agree to the Privacy Policy.',
    });
    expect(problems?.form).toBeUndefined();
  });

  it('sends a missing security check to the form status, not to a field', () => {
    const problems = validateContact(buildPayload({ ...VALID, turnstileToken: '' }, 5_000));
    expect(problems).toEqual({ fields: {}, form: 'Complete the security check.' });
  });

  it('refuses a name with a line break, like the server', () => {
    const problems = validateContact(buildPayload({ ...VALID, name: 'Ada\r\nBcc: x' }, 5_000));
    expect(problems?.fields.name).toBeDefined();
  });
});

describe('firstInvalidField', () => {
  it('follows DOM order, not the order of the messages', () => {
    expect(firstInvalidField({ fields: { consent: 'x', email: 'y' } })).toBe('email');
    expect(firstInvalidField({ fields: { company: 'x', message: 'y' } })).toBe('message');
    expect(firstInvalidField({ fields: { timeline: 'x', budget: 'y' } })).toBe('budget');
    expect(firstInvalidField({ fields: {}, form: 'x' })).toBeUndefined();
  });

  it('has a control id for every visible field', () => {
    for (const field of VISIBLE_FIELDS) expect(CONTACT_FIELD_IDS[field]).toMatch(/^contact-/);
  });
});

describe('problemsFromFields', () => {
  it('ignores unknown keys and non-string messages', () => {
    expect(problemsFromFields({ evil: 'x', name: 42, email: 'Bad.' })).toEqual({
      fields: { email: 'Bad.' },
    });
  });

  it('maps hidden fields to one form message', () => {
    expect(problemsFromFields({ website: 'Reload.', elapsedMs: 'Other.' })).toEqual({
      fields: {},
      form: 'Reload.',
    });
  });
});

describe('failureMessage', () => {
  it('says the visitor is offline, whether or not the send also timed out', () => {
    for (const timedOut of [false, true]) {
      expect(failureMessage({ offline: true, timedOut })).toBe(CONTACT_FORM_COPY.offlineError);
    }
  });

  it('tells a timeout from a failed connection, and always offers email', () => {
    const timedOut = failureMessage({ offline: false, timedOut: true });
    const failed = failureMessage({ offline: false, timedOut: false });
    expect(timedOut).toBe(CONTACT_FORM_COPY.timeoutError);
    expect(failed).toBe(CONTACT_FORM_COPY.networkError);
    for (const message of [timedOut, failed, CONTACT_FORM_COPY.offlineError]) {
      expect(message).toContain(site.email);
    }
  });
});

describe('interpretResponse', () => {
  it('treats { ok: true } with a 2xx status as success', () => {
    expect(interpretResponse(200, { ok: true })).toEqual({ kind: 'success' });
  });

  it('maps a 422 with fields to field errors', () => {
    const outcome = interpretResponse(422, {
      ok: false,
      error: {
        code: 'validation_failed',
        message: 'Please check the highlighted fields.',
        fields: { email: 'Enter a valid email address.' },
      },
    });
    expect(outcome).toEqual({
      kind: 'invalid',
      problems: { fields: { email: 'Enter a valid email address.' } },
    });
  });

  it('shows the server message for other errors', () => {
    expect(
      interpretResponse(502, {
        ok: false,
        error: {
          code: 'delivery_failed',
          message: 'Your message could not be sent. Please email me directly.',
        },
      }),
    ).toEqual({
      kind: 'error',
      message: 'Your message could not be sent. Please email me directly.',
    });
  });

  it('falls back to the generic message with the email for anything unexpected', () => {
    const generic = { kind: 'error', message: CONTACT_FORM_COPY.unexpectedError };
    expect(interpretResponse(500, null)).toEqual(generic);
    expect(interpretResponse(500, '<html>')).toEqual(generic);
    expect(interpretResponse(201, { ok: 'yes' })).toEqual(generic);
    expect(interpretResponse(500, { ok: true })).toEqual(generic);
    expect(interpretResponse(400, { ok: false, error: { message: 'x'.repeat(201) } })).toEqual(
      generic,
    );
    expect(CONTACT_FORM_COPY.unexpectedError).toContain('support@lejliczijad.com');
  });

  it('a 422 without usable fields still shows its message', () => {
    expect(
      interpretResponse(422, {
        ok: false,
        error: { code: 'validation_failed', message: 'Please check the highlighted fields.' },
      }),
    ).toEqual({ kind: 'error', message: 'Please check the highlighted fields.' });
  });
});
