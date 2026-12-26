import { describe, expect, it } from 'vitest';

import { ESTIMATE_LIMITS, FEATURES } from '@/data/pricing';
import { estimateInputSchema, parsePricingConfig } from '@/server/schemas/estimate';

const selection = {
  fastTrack: false,
  features: [...FEATURES],
  integrations: 0,
  extraLanguages: 0,
  contentPages: 0,
};

const accepts = (input: unknown) => estimateInputSchema.safeParse(input).success;

describe('estimate input schema', () => {
  it('accepts each shape of project', () => {
    expect(accepts({ type: 'landing', ...selection })).toBe(true);
    expect(accepts({ type: 'cms', pages: 3, ...selection })).toBe(true);
    expect(accepts({ type: 'web-app', roles: 3, ...selection })).toBe(true);
    expect(accepts({ type: 'edu-video', videos: 3, fastTrack: true })).toBe(true);
  });

  it('rejects unknown types, features and keys', () => {
    expect(accepts({ type: 'game', ...selection })).toBe(false);
    expect(accepts({ type: 'landing', ...selection, features: ['blockchain'] })).toBe(false);
    expect(accepts({ type: 'landing', ...selection, rate: 1 })).toBe(false);
  });

  it('rejects fields that belong to another project type', () => {
    expect(accepts({ type: 'shop', pages: 3, ...selection })).toBe(false);
    expect(accepts({ type: 'promo-video', videos: 1, ...selection })).toBe(false);
  });

  it.each([
    ['cms', 'pages', ESTIMATE_LIMITS.pagesMin, ESTIMATE_LIMITS.pagesMax],
    ['web-app', 'roles', ESTIMATE_LIMITS.rolesMin, ESTIMATE_LIMITS.rolesMax],
    ['cms', 'integrations', 0, ESTIMATE_LIMITS.integrationsMax],
    ['cms', 'extraLanguages', 0, ESTIMATE_LIMITS.extraLanguagesMax],
    ['cms', 'contentPages', 0, ESTIMATE_LIMITS.contentPagesMax],
  ])('bounds %s %s to whole numbers', (type, field, min, max) => {
    const scope = type === 'cms' ? { pages: 1 } : { roles: 1 };
    const at = (value: number) => accepts({ type, ...scope, ...selection, [field]: value });
    expect([at(min), at(max)]).toEqual([true, true]);
    expect([at(min - 1), at(max + 1), at(min + 0.5), at(Number.NaN)]).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });

  it('bounds the number of videos', () => {
    const at = (videos: number) => accepts({ type: 'promo-video', videos, fastTrack: false });
    expect([at(0), at(1), at(100), at(101)]).toEqual([false, true, true, false]);
  });
});

describe('parsePricingConfig', () => {
  // Made-up numbers; the real price list is private (ADR-025).
  const range = [1, 2];
  const config = {
    rate: range,
    priceStep: 1,
    minPrice: 1,
    hoursPerWeek: range,
    fastTrack: { priceMultiplier: 2, weeksMultiplier: 0.5 },
    scoping: { threshold: 10, fromPrice: 5 },
    baseHours: {
      landing: range,
      business: range,
      cms: range,
      shop: range,
      'web-app': range,
      'complex-app': range,
      'promo-video': range,
      'edu-video': range,
    },
    includedPages: { business: 1, cms: 1 },
    extraPageHours: range,
    includedRoles: 1,
    extraRoleHours: range,
    videoSeries: { minVideos: 2, discount: 0.5 },
    featureHours: {
      auth: range,
      payments: range,
      booking: range,
      admin: range,
      ai: range,
      seo: range,
      migration: range,
    },
    integrationHours: range,
    contentPageHours: range,
    customDesignShare: 0.5,
    extraLanguageShare: 0.5,
  };

  it('reads a complete price list', () => {
    expect(parsePricingConfig(JSON.stringify(config))).toEqual(config);
  });

  it.each([
    ['a missing secret', undefined],
    ['an empty secret', ''],
    ['broken JSON', '{'],
    ['a missing field', JSON.stringify({ ...config, rate: undefined })],
    ['an unknown field', JSON.stringify({ ...config, extra: 1 })],
    ['a reversed range', JSON.stringify({ ...config, rate: [2, 1] })],
    ['a zero price step', JSON.stringify({ ...config, priceStep: 0 })],
  ])('returns null for %s', (_name, secret) => {
    expect(parsePricingConfig(secret)).toBeNull();
  });
});
