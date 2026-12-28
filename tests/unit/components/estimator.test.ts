import { describe, expect, it } from 'vitest';

import {
  CONSULTATION_PATH,
  EMPTY_DRAFT,
  ESTIMATE_COPY,
  ESTIMATE_META,
  ESTIMATE_STEPS,
  countError,
  countRange,
  estimateHash,
  estimateOutcome,
  estimateRequest,
  estimateSummary,
  featuresFor,
  isEstimateHash,
  neighborStep,
  parseEstimateHash,
  reachableStep,
  readCount,
  resultText,
  stepProgress,
  stepsFor,
  type EstimateState,
} from '@/components/sections/estimator';
import { CALL_TYPES } from '@/components/sections/contact';
import { ESTIMATE_LIMITS, FEATURES, PROJECT_TYPES } from '@/data/pricing';
import { estimateInputSchema } from '@/server/schemas/estimate';

const state = (
  step: EstimateState['step'],
  draft: Partial<EstimateState['draft']> = {},
): EstimateState => ({ step, draft: { ...EMPTY_DRAFT, ...draft } });

describe('estimate page', () => {
  it('keeps the meta within the SEO limits', () => {
    expect(ESTIMATE_META.title.length).toBeLessThanOrEqual(60);
    expect(ESTIMATE_META.description.length).toBeGreaterThanOrEqual(140);
    expect(ESTIMATE_META.description.length).toBeLessThanOrEqual(160);
  });
});

describe('steps', () => {
  it('skips the steps a project type has no questions for', () => {
    expect(stepsFor(null)).toEqual(ESTIMATE_STEPS);
    expect(stepsFor('web-app')).toEqual(ESTIMATE_STEPS);
    expect(stepsFor('landing')).toEqual(['type', 'features', 'timeline', 'result']);
    expect(stepsFor('promo-video')).toEqual(['type', 'scope', 'timeline', 'result']);
  });

  it('finds the neighbors, across skipped steps and up to both ends', () => {
    expect(neighborStep(state('type', { type: 'shop' }), 'next')).toBe('features');
    expect(neighborStep(state('timeline', { type: 'edu-video' }), 'previous')).toBe('scope');
    expect(neighborStep(state('type'), 'previous')).toBeNull();
    expect(neighborStep(state('result', { type: 'cms' }), 'next')).toBeNull();
  });

  it('never opens a step that needs a type before one is picked', () => {
    expect(reachableStep('result', null)).toBe('type');
    expect(reachableStep('scope', 'landing')).toBe('features');
    expect(reachableStep('features', 'promo-video')).toBe('timeline');
    expect(reachableStep('scope', 'cms')).toBe('scope');
  });

  it('reports progress out of the steps the type has', () => {
    expect(stepProgress(state('type'))).toEqual({ text: 'Step 1 of 5', ratio: 0.2 });
    expect(stepProgress(state('features', { type: 'landing' }))).toEqual({
      text: 'Step 2 of 4',
      ratio: 0.5,
    });
    expect(stepProgress(state('result', { type: 'cms' })).ratio).toBe(1);
  });
});

describe('number fields', () => {
  it('accepts whole numbers inside the range, both ends included', () => {
    expect(readCount('pages', '1')).toBe(1);
    expect(readCount('pages', ' 100 ')).toBe(100);
    expect(readCount('integrations', '0')).toBe(0);
  });

  it('rejects empty, fractional, signed, exponent and out-of-range entries', () => {
    for (const value of ['', ' ', '2.5', '-1', '1e1', 'ten', '0', '101', '99999999']) {
      expect(readCount('pages', value), `"${value}"`).toBeNull();
    }
  });

  it('names the range in the error', () => {
    expect(countRange('roles')).toEqual({ min: 1, max: 20 });
    expect(countError('extraLanguages')).toBe('Enter a whole number from 0 to 10.');
  });
});

describe('state in the URL', () => {
  it('is empty until a type is picked and leaves out default answers', () => {
    expect(estimateHash(state('type'))).toBe('');
    expect(estimateHash(state('type', { type: 'landing' }))).toBe('#type=landing');
  });

  it('writes a readable link with every answer', () => {
    const full = state('timeline', {
      type: 'web-app',
      roles: 3,
      features: ['auth', 'payments'],
      integrations: 2,
      extraLanguages: 1,
      contentPages: 4,
      fastTrack: true,
    });
    const hash = estimateHash(full);
    expect(hash).toBe(
      '#type=web-app&roles=3&integrations=2&languages=1&copy=4&features=auth.payments&timeline=fast&step=timeline',
    );
    expect(parseEstimateHash(hash)).toEqual(full);
  });

  it.each(PROJECT_TYPES)('survives a round trip on every step of %s', (type) => {
    for (const step of stepsFor(type)) {
      const link = estimateHash(state(step, { type, fastTrack: true }));
      expect(parseEstimateHash(link)).toEqual(state(step, { type, fastTrack: true }));
    }
  });

  it('leaves out answers the type does not ask for', () => {
    const draft = { pages: 9, roles: 4, videos: 6, features: ['ai' as const], integrations: 2 };
    expect(estimateHash(state('type', { ...draft, type: 'promo-video' }))).toBe(
      '#type=promo-video&videos=6',
    );
    expect(estimateHash(state('type', { ...draft, type: 'shop' }))).toBe(
      '#type=shop&integrations=2&features=ai',
    );
    expect(parseEstimateHash('#type=landing&pages=9&roles=4&videos=6').draft).toEqual({
      ...EMPTY_DRAFT,
      type: 'landing',
    });
  });

  it('does not offer a web shop the payments its base price includes', () => {
    expect(featuresFor('shop')).not.toContain('payments');
    expect(featuresFor('cms')).toContain('payments');
    expect(featuresFor('edu-video')).toEqual([]);
    expect(parseEstimateHash('#type=shop&features=payments.ai').draft.features).toEqual(['ai']);
    // Kept in the draft, so switching back to another type brings it back.
    expect(estimateHash(state('type', { type: 'shop', features: ['payments', 'ai'] }))).toBe(
      '#type=shop&features=ai',
    );
  });

  it('starts over on a link without a valid type', () => {
    for (const hash of ['', '#', '#main', '#type=yacht&step=result', '#step=result', '#%E0%A4%A']) {
      expect(parseEstimateHash(hash)).toEqual(state('type'));
    }
  });

  it('ignores unknown values and pulls numbers into range', () => {
    const { step, draft } = parseEstimateHash(
      '#type=business&pages=5000&integrations=-3&languages=2.5&copy=1e3&features=seo.auth.seo.hack&timeline=now&step=payment',
    );
    expect(step).toBe('type');
    expect(draft).toEqual({
      ...EMPTY_DRAFT,
      type: 'business',
      pages: 100,
      features: ['auth', 'seo'],
    });
    expect(parseEstimateHash('#type=business&pages=0').draft.pages).toBe(1);
  });

  it('tells its own fragment from an in-page anchor', () => {
    expect(isEstimateHash('#type=shop')).toBe(true);
    expect(isEstimateHash('#main')).toBe(false);
    expect(isEstimateHash('')).toBe(false);
  });
});

describe('result request', () => {
  // Every answer set, as after switching between all the types.
  const full = {
    ...EMPTY_DRAFT,
    pages: ESTIMATE_LIMITS.pagesMax,
    roles: ESTIMATE_LIMITS.rolesMax,
    videos: ESTIMATE_LIMITS.videosMax,
    features: [...FEATURES],
    integrations: ESTIMATE_LIMITS.integrationsMax,
    extraLanguages: ESTIMATE_LIMITS.extraLanguagesMax,
    contentPages: ESTIMATE_LIMITS.contentPagesMax,
    fastTrack: true,
  };

  it.each(PROJECT_TYPES)('builds a body the server accepts for %s', (type) => {
    for (const draft of [EMPTY_DRAFT, full]) {
      const request = estimateRequest({ ...draft, type });
      expect(estimateInputSchema.safeParse(request).success).toBe(true);
    }
  });

  it('leaves out answers given for another type', () => {
    expect(estimateRequest({ ...full, type: 'promo-video' })).toEqual({
      type: 'promo-video',
      videos: 100,
      fastTrack: true,
    });
    expect(estimateRequest({ ...full, type: 'shop' })).not.toHaveProperty('pages');
    const shop = estimateRequest({ ...full, type: 'shop' });
    expect(shop && 'features' in shop && shop.features).not.toContain('payments');
  });

  it('is null before a type is picked', () => {
    expect(estimateRequest(EMPTY_DRAFT)).toBeNull();
  });
});

describe('result summary', () => {
  it('lists what was picked, in the order of the steps', () => {
    expect(
      estimateSummary({
        ...EMPTY_DRAFT,
        type: 'business',
        pages: 8,
        features: ['seo', 'custom-design'],
        extraLanguages: 1,
        contentPages: 4,
      }),
    ).toEqual([
      'Business website',
      '8 pages',
      'Custom design',
      'SEO setup',
      '1 extra language',
      '4 pages of text written for you',
      'Standard timeline',
    ]);
  });

  it('leaves out what the type does not ask', () => {
    const draft = { ...EMPTY_DRAFT, features: [...FEATURES], integrations: 3, fastTrack: true };
    expect(estimateSummary({ ...draft, type: 'edu-video' })).toEqual([
      'Educational video series',
      '1 video',
      'Fast-track timeline',
    ]);
    expect(estimateSummary({ ...draft, type: 'shop' })).not.toContain('Online payments');
    expect(estimateSummary(EMPTY_DRAFT)).toEqual([]);
  });
});

describe('result text', () => {
  const range = {
    kind: 'range',
    priceLow: 4500,
    priceHigh: 7000,
    weeksLow: 4,
    weeksHigh: 7,
  } as const;

  it('formats a range', () => {
    expect(resultText(range)).toEqual({ price: '€4,500 – €7,000', detail: '4–7 weeks' });
  });

  it('shows equal ends once', () => {
    expect(resultText({ ...range, priceHigh: 4500, weeksLow: 1, weeksHigh: 1 })).toEqual({
      price: '€4,500',
      detail: '1 week',
    });
  });

  it('shows only the starting price of a project to scope', () => {
    expect(resultText({ kind: 'scope', priceFrom: 12000 })).toEqual({
      price: 'From €12,000',
      detail: 'Let’s scope it together.',
    });
  });

  it('reads a valid answer and treats everything else as a failure', () => {
    expect(estimateOutcome(200, { ok: true, estimate: range })).toEqual({
      ok: true,
      result: range,
    });
    const failed = { ok: false, message: ESTIMATE_COPY.failed };
    expect(estimateOutcome(503, { ok: false, error: { code: 'internal_error' } })).toEqual(failed);
    for (const body of [
      null,
      'text',
      { ok: true },
      { estimate: null },
      { estimate: { kind: 'other' } },
      { estimate: { ...range, priceHigh: '7000' } },
    ]) {
      expect(estimateOutcome(200, body), JSON.stringify(body)).toEqual(failed);
    }
    expect(estimateOutcome(429, null)).toEqual({ ok: false, message: ESTIMATE_COPY.rateLimited });
  });

  it('links to the consultation on the contact page', () => {
    expect(CALL_TYPES.map((call) => `/contact#${call.id}`)).toContain(CONSULTATION_PATH);
  });
});
