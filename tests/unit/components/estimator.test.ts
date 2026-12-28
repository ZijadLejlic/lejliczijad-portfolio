import { describe, expect, it } from 'vitest';

import {
  EMPTY_DRAFT,
  ESTIMATE_META,
  ESTIMATE_STEPS,
  countError,
  countRange,
  estimateHash,
  featuresFor,
  isEstimateHash,
  neighborStep,
  parseEstimateHash,
  reachableStep,
  readCount,
  stepProgress,
  stepsFor,
  type EstimateState,
} from '@/components/sections/estimator';
import { PROJECT_TYPES } from '@/data/pricing';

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
