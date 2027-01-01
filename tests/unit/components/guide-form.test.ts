import { describe, expect, it } from 'vitest';

import {
  GUIDE_META,
  buildLeadPayload,
  leadOutcome,
  validateLead,
  type GuideFormValues,
} from '@/components/sections/guide-form';

const VALUES: GuideFormValues = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  consent: true,
  website: '',
  turnstileToken: 'XXXX.DUMMY.TOKEN',
};

describe('guide form', () => {
  it('keeps the meta within the SEO limits', () => {
    expect(GUIDE_META.title.length).toBeLessThanOrEqual(60);
    expect(GUIDE_META.description.length).toBeGreaterThanOrEqual(140);
    expect(GUIDE_META.description.length).toBeLessThanOrEqual(160);
  });

  it('accepts a filled form, also after a very long wait', () => {
    expect(validateLead(buildLeadPayload(VALUES, 4000))).toBeNull();
    expect(validateLead(buildLeadPayload(VALUES, 10 ** 12))).toBeNull();
  });

  it('names each field the visitor can fix', () => {
    const values = { ...VALUES, name: '', email: 'x', consent: false };
    const problems = validateLead(buildLeadPayload(values, 4000));
    expect(Object.keys(problems?.fields ?? {})).toEqual(['name', 'email', 'consent']);
  });

  it('puts a missing Turnstile token on the form, not on a field', () => {
    const problems = validateLead(buildLeadPayload({ ...VALUES, turnstileToken: '' }, 4000));
    expect(problems?.fields).toEqual({});
    expect(problems?.form).toBeDefined();
  });

  it('reads the API answer', () => {
    expect(leadOutcome(200, { ok: true })).toEqual({ kind: 'success' });
    expect(leadOutcome(503, { ok: false, error: { code: 'internal_error' } }).kind).toBe('error');
  });
});
