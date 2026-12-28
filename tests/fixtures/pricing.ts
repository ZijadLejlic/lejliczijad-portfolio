import type { PricingConfig } from '@/data/pricing';

// Made-up numbers, chosen to be easy to add up. The real price list is private (ADR-025).
export const PRICING: PricingConfig = {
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
