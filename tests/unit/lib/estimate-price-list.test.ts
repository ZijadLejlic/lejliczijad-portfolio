import { existsSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import type { EstimateInput } from '@/data/pricing';
import { estimate } from '@/lib/estimate';
import { parsePricingConfig } from '@/server/schemas/estimate';

// Checks the real price list (P5.UP.08) where the private repo is cloned into content/intake, and is
// skipped elsewhere, CI included. Only results a visitor can see belong here, never hours or the
// rate (ADR-025).
const PRICE_LIST = 'content/intake/pricing.json';

/** "At most about double": rounding outward to a price step can push a small price slightly over. */
const MAX_SPREAD = 2.1;

const NOTHING = {
  fastTrack: false,
  features: [],
  integrations: 0,
  extraLanguages: 0,
  contentPages: 0,
} satisfies Partial<EstimateInput>;

const APP: EstimateInput = { type: 'web-app', roles: 3, ...NOTHING, features: ['auth', 'admin'] };

const TYPICAL: [name: string, input: EstimateInput, low: number, high: number][] = [
  ['a landing page', { type: 'landing', ...NOTHING }, 600, 1250],
  ['a small business website', { type: 'business', pages: 1, ...NOTHING }, 2000, 4000],
  ['a website with a CMS', { type: 'cms', pages: 6, ...NOTHING }, 2500, 5000],
  ['a web shop', { type: 'shop', ...NOTHING }, 3500, 7000],
  ['a basic web app', { type: 'web-app', roles: 1, ...NOTHING }, 6000, 12_000],
  ['an app with 3 kinds of users, login and admin', APP, 8000, 16_000],
];

describe.skipIf(!existsSync(PRICE_LIST))('real price list', () => {
  function rangeOf(input: EstimateInput) {
    const pricing = parsePricingConfig(readFileSync(PRICE_LIST, 'utf8'));
    if (!pricing) throw new Error('the price list is not valid');
    const result = estimate(input, pricing);
    if (result.kind !== 'range') throw new Error('expected a range');
    return result;
  }

  it.each(TYPICAL)('prices %s', (_name, input, priceLow, priceHigh) => {
    expect(rangeOf(input)).toMatchObject({ priceLow, priceHigh });
  });

  it.each<[string, EstimateInput]>([
    ...TYPICAL.map(([name, input]): [string, EstimateInput] => [name, input]),
    ['a fast-track app', { ...APP, fastTrack: true }],
    [
      'a 10-page website with extras',
      {
        type: 'business',
        pages: 10,
        ...NOTHING,
        features: ['custom-design', 'seo', 'migration'],
        extraLanguages: 1,
        contentPages: 10,
      },
    ],
    [
      'a booking app with payments, AI and an integration',
      {
        type: 'web-app',
        roles: 3,
        ...NOTHING,
        features: ['auth', 'payments', 'booking', 'ai'],
        integrations: 1,
      },
    ],
    ['one promo video', { type: 'promo-video', videos: 1, fastTrack: false }],
    ['a series of 10 lessons', { type: 'edu-video', videos: 10, fastTrack: false }],
  ])('keeps the high end of %s at about double the low end', (_name, input) => {
    const { priceLow, priceHigh } = rangeOf(input);
    expect(priceHigh / priceLow).toBeLessThanOrEqual(MAX_SPREAD);
  });
});
