// What the estimate calculator asks and how its price list is shaped (tech.md §11). It holds no
// prices on purpose: the repo is public, so the numbers live in the ESTIMATE_PRICING Worker secret
// and the estimate is computed on the server only (ADR-025). Never add a real number here.

export const PROJECT_TYPES = [
  'landing',
  'business',
  'cms',
  'shop',
  'web-app',
  'complex-app',
  'promo-video',
  'edu-video',
] as const;

/** Features that cost a fixed number of hours. */
export const FLAT_FEATURES = [
  'auth',
  'payments',
  'booking',
  'admin',
  'ai',
  'seo',
  'migration',
] as const;

/** Every feature checkbox. Counted extras (integrations, languages, content) are number fields. */
export const FEATURES = ['custom-design', ...FLAT_FEATURES] as const;

/** Technical caps on the counted fields, far above any real project. Not pricing data. */
export const ESTIMATE_LIMITS = {
  pagesMin: 1,
  pagesMax: 100,
  videosMin: 1,
  videosMax: 100,
  rolesMin: 1,
  rolesMax: 20,
  integrationsMax: 20,
  extraLanguagesMax: 10,
  contentPagesMax: 100,
} as const;

export type ProjectType = (typeof PROJECT_TYPES)[number];
export type FlatFeature = (typeof FLAT_FEATURES)[number];
export type Feature = (typeof FEATURES)[number];

interface FeatureSelection {
  fastTrack: boolean;
  features: Feature[];
  integrations: number;
  extraLanguages: number;
  /** Pages of copy to be written; 0 when the client brings the content. */
  contentPages: number;
}

export type EstimateInput =
  | ({ type: 'landing' | 'shop' } & FeatureSelection)
  | ({ type: 'business' | 'cms'; pages: number } & FeatureSelection)
  | ({ type: 'web-app' | 'complex-app'; roles: number } & FeatureSelection)
  // Videos have no feature step.
  | { type: 'promo-video' | 'edu-video'; videos: number; fastTrack: boolean };

/** `[low, high]`, in hours unless the field says otherwise. */
export type Range = readonly [low: number, high: number];

export interface PricingConfig {
  /** Price of one hour. Never shown to a visitor. */
  rate: Range;
  /** Prices are rounded out to a multiple of this: low down, high up. */
  priceStep: number;
  minPrice: number;
  /** `[slowest, fastest]` pace, used to turn hours into weeks. */
  hoursPerWeek: Range;
  fastTrack: { priceMultiplier: number; weeksMultiplier: number };
  /** Above `threshold`, and always for a complex app, only `fromPrice` is shown. */
  scoping: { threshold: number; fromPrice: number };
  baseHours: Record<ProjectType, Range>;
  includedPages: Record<'business' | 'cms', number>;
  extraPageHours: Range;
  includedRoles: number;
  extraRoleHours: Range;
  /** From `minVideos` on, `discount` (a share) comes off every video. */
  videoSeries: { minVideos: number; discount: number };
  featureHours: Record<FlatFeature, Range>;
  integrationHours: Range;
  contentPageHours: Range;
  /** Shares of the base hours. */
  customDesignShare: number;
  extraLanguageShare: number;
}
