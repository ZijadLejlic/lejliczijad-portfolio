import { describe, expect, it } from 'vitest';

import {
  buildEstimateEmailPayload,
  validateEstimateEmail,
  type EstimateEmailValues,
} from '@/components/sections/estimate-email-form';
import type { EstimateInput } from '@/data/pricing';

const ANSWERS: EstimateInput = { type: 'promo-video', videos: 3, fastTrack: false };
const VALUES: EstimateEmailValues = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  consent: true,
  website: '',
  turnstileToken: 'XXXX.DUMMY.TOKEN',
};
const problemsOf = (values: Partial<EstimateEmailValues>, answers: EstimateInput = ANSWERS) =>
  validateEstimateEmail(buildEstimateEmailPayload({ ...VALUES, ...values }, answers, 4000));

describe('estimate email form', () => {
  it('accepts a filled form, also after a very long wait', () => {
    expect(problemsOf({})).toBeNull();
    expect(validateEstimateEmail(buildEstimateEmailPayload(VALUES, ANSWERS, 10 ** 12))).toBeNull();
  });

  it('names each field the visitor can fix', () => {
    const problems = problemsOf({ name: '', email: 'x', consent: false });
    expect(Object.keys(problems?.fields ?? {})).toEqual(['name', 'email', 'consent']);
  });

  it('puts a missing Turnstile token on the form, not on a field', () => {
    expect(problemsOf({ turnstileToken: '' })).toEqual({
      fields: {},
      form: 'Complete the security check.',
    });
  });

  it('never passes answers the server would refuse', () => {
    const problems = problemsOf({}, { type: 'promo-video', videos: 0, fastTrack: false });
    expect(problems?.fields).toEqual({});
    expect(problems?.form).toBeDefined();
  });
});
