import { describe, expect, it } from 'vitest';

import { PROJECT_TYPES, type EstimateInput, type PricingConfig } from '@/data/pricing';
import { estimate } from '@/lib/estimate';

// Made-up numbers, chosen to be easy to add up. The real price list is private (ADR-025).
const PRICING: PricingConfig = {
  rate: [10, 20],
  priceStep: 100,
  minPrice: 300,
  hoursPerWeek: [10, 20],
  fastTrack: { priceMultiplier: 2, weeksMultiplier: 0.5 },
  scoping: { threshold: 20_000, fromPrice: 9999 },
  baseHours: {
    landing: [40, 60],
    business: [100, 200],
    cms: [200, 300],
    shop: [300, 400],
    'web-app': [400, 500],
    'complex-app': [500, 600],
    'promo-video': [20, 30],
    'edu-video': [10, 20],
  },
  includedPages: { business: 5, cms: 8 },
  extraPageHours: [10, 20],
  includedRoles: 3,
  extraRoleHours: [30, 40],
  videoSeries: { minVideos: 4, discount: 0.5 },
  featureHours: {
    auth: [1, 2],
    payments: [3, 4],
    booking: [5, 6],
    admin: [7, 8],
    ai: [9, 10],
    seo: [11, 12],
    migration: [13, 14],
  },
  integrationHours: [10, 20],
  contentPageHours: [6, 8],
  customDesignShare: 0.5,
  extraLanguageShare: 0.3,
};

const NOTHING = {
  fastTrack: false,
  features: [],
  integrations: 0,
  extraLanguages: 0,
  contentPages: 0,
} satisfies Partial<EstimateInput>;

const landing: EstimateInput = { type: 'landing', ...NOTHING };

/** The range for `input`, failing the test if it was sent to scoping instead. */
function rangeOf(input: EstimateInput, pricing = PRICING) {
  const result = estimate(input, pricing);
  if (result.kind !== 'range') throw new Error('expected a range');
  return [result.priceLow, result.priceHigh, result.weeksLow, result.weeksHigh];
}

describe('base estimate', () => {
  it('turns base hours into a price and a duration', () => {
    // 40–60 h: 400 and 1200; 40/20 and 60/10 weeks.
    expect(estimate(landing, PRICING)).toEqual({
      kind: 'range',
      priceLow: 400,
      priceHigh: 1200,
      weeksLow: 2,
      weeksHigh: 6,
    });
  });

  it('has a result for every project type', () => {
    for (const type of PROJECT_TYPES) {
      const input = { ...NOTHING, type, pages: 1, roles: 1, videos: 1 } as EstimateInput;
      expect(['range', 'scope']).toContain(estimate(input, PRICING).kind);
    }
  });

  it('is deterministic and leaves its input alone', () => {
    const input: EstimateInput = { type: 'shop', ...NOTHING, features: ['auth', 'auth'] };
    const copy = structuredClone(input);
    expect(estimate(input, PRICING)).toEqual(estimate(input, PRICING));
    expect(input).toEqual(copy);
  });
});

describe('rounding and minimum', () => {
  it('rounds the low price down, the high price up and both weeks up', () => {
    const pricing = { ...PRICING, baseHours: { ...PRICING.baseHours, landing: [41, 61] as const } };
    expect(rangeOf(landing, pricing)).toEqual([400, 1300, 3, 7]);
  });

  it('keeps an exact value despite binary fractions', () => {
    // 150 h × 20 × 1.1 / 100 is 33.00000000000001 in floating point, which must not round up a step.
    const pricing: PricingConfig = {
      ...PRICING,
      baseHours: { ...PRICING.baseHours, landing: [150, 150] },
      fastTrack: { priceMultiplier: 1.1, weeksMultiplier: 0.5 },
    };
    expect(rangeOf({ ...landing, fastTrack: true }, pricing)).toEqual([1600, 3300, 4, 8]);
  });

  it('never quotes below the minimum, at either end', () => {
    const pricing: PricingConfig = { ...PRICING, minPrice: 2000 };
    expect(rangeOf(landing, pricing).slice(0, 2)).toEqual([2000, 2000]);
  });
});

describe('scope', () => {
  it.each(['business', 'cms'] as const)('charges %s only for pages over the included', (type) => {
    const included = PRICING.includedPages[type];
    const at = (pages: number) => rangeOf({ type, pages, ...NOTHING });
    expect(at(1)).toEqual(at(included));
    // Two extra pages add 20–40 h: 200 and 800.
    expect(at(included + 2)[0]).toBe((at(included)[0] ?? 0) + 200);
    expect(at(included + 2)[1]).toBe((at(included)[1] ?? 0) + 800);
  });

  it('charges a web app only for roles over the included', () => {
    const at = (roles: number) => rangeOf({ type: 'web-app', roles, ...NOTHING });
    expect(at(1)).toEqual(at(3));
    expect(at(3)).toEqual([4000, 10_000, 20, 50]);
    expect(at(4)).toEqual([4300, 10_800, 22, 54]);
  });

  it.each([
    // One under the series size pays full price for each video.
    [1, [300, 600, 1, 3]],
    [3, [600, 1800, 3, 9]],
    // From the series size the discount covers every video, not just the extra ones.
    [4, [400, 1200, 2, 6]],
  ])('prices %i promo videos', (videos, expected) => {
    expect(rangeOf({ type: 'promo-video', videos, fastTrack: false })).toEqual(expected);
  });

  it('gives educational videos the same series discount', () => {
    expect(rangeOf({ type: 'edu-video', videos: 8, fastTrack: false })).toEqual([400, 1600, 2, 8]);
  });
});

describe('features', () => {
  it.each([
    ['auth', 1, 2],
    ['payments', 3, 4],
    ['booking', 5, 6],
    ['admin', 7, 8],
    ['ai', 9, 10],
    ['seo', 11, 12],
    ['migration', 13, 14],
    ['custom-design', 20, 30],
  ] as const)('adds the hours of %s', (feature, low, high) => {
    const pricing: PricingConfig = { ...PRICING, priceStep: 1 };
    expect(rangeOf({ ...landing, features: [feature] }, pricing).slice(0, 2)).toEqual([
      (40 + low) * 10,
      (60 + high) * 20,
    ]);
  });

  it('charges a repeated feature once', () => {
    expect(rangeOf({ ...landing, features: ['admin', 'admin'] })).toEqual(
      rangeOf({ ...landing, features: ['admin'] }),
    );
  });

  it('multiplies the counted extras', () => {
    // 40–60 + 2 integrations (20–40) + 1 language (12–18) + 3 pages of copy (18–24) = 90–142 h.
    const input = { ...landing, integrations: 2, extraLanguages: 1, contentPages: 3 };
    expect(rangeOf(input)).toEqual([900, 2900, 5, 15]);
  });

  it('takes shares from the base hours, not from the total', () => {
    const input: EstimateInput = {
      type: 'business',
      pages: 6,
      ...NOTHING,
      features: ['custom-design'],
      extraLanguages: 1,
    };
    // 100–200 base + 10–20 page + 50–100 design + 30–60 language = 190–380 h.
    expect(rangeOf(input)).toEqual([1900, 7600, 10, 38]);
  });
});

describe('fast-track', () => {
  it('multiplies the price and shortens the weeks', () => {
    expect(rangeOf({ ...landing, fastTrack: true })).toEqual([800, 2400, 1, 3]);
  });

  it('applies to videos too', () => {
    expect(rangeOf({ type: 'promo-video', videos: 3, fastTrack: true })).toEqual([
      1200, 3600, 2, 5,
    ]);
  });
});

describe('scoping instead of a range', () => {
  const scope = { kind: 'scope', priceFrom: 9999 };

  it('always applies to a complex app, however small', () => {
    expect(estimate({ type: 'complex-app', roles: 1, ...NOTHING }, PRICING)).toEqual(scope);
  });

  it('starts just above the threshold', () => {
    const at = (threshold: number) =>
      estimate(landing, { ...PRICING, scoping: { threshold, fromPrice: 9999 } });
    expect(at(1200).kind).toBe('range');
    expect(at(1199)).toEqual(scope);
  });

  it('is reached by fast-track alone', () => {
    const pricing = { ...PRICING, scoping: { threshold: 1200, fromPrice: 9999 } };
    expect(estimate({ ...landing, fastTrack: true }, pricing)).toEqual(scope);
  });
});
