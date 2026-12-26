// Validation for the estimate calculator: what a visitor picks, and the price list read from the
// ESTIMATE_PRICING secret (ADR-025). Both reject unknown keys.

import { z } from 'astro/zod';

import {
  ESTIMATE_LIMITS as LIMITS,
  FEATURES,
  type EstimateInput,
  type PricingConfig,
} from '@/data/pricing';

z.config({ jitless: true });

const count = (min: number, max: number) => z.number().int().min(min).max(max);

const featureSelection = {
  fastTrack: z.boolean(),
  features: z.array(z.enum(FEATURES)).max(FEATURES.length),
  integrations: count(0, LIMITS.integrationsMax),
  extraLanguages: count(0, LIMITS.extraLanguagesMax),
  contentPages: count(0, LIMITS.contentPagesMax),
};

export const estimateInputSchema = z.discriminatedUnion('type', [
  z.object({ type: z.enum(['landing', 'shop']), ...featureSelection }).strict(),
  z
    .object({
      type: z.enum(['business', 'cms']),
      pages: count(LIMITS.pagesMin, LIMITS.pagesMax),
      ...featureSelection,
    })
    .strict(),
  z
    .object({
      type: z.enum(['web-app', 'complex-app']),
      roles: count(LIMITS.rolesMin, LIMITS.rolesMax),
      ...featureSelection,
    })
    .strict(),
  z
    .object({
      type: z.enum(['promo-video', 'edu-video']),
      videos: count(LIMITS.videosMin, LIMITS.videosMax),
      fastTrack: z.boolean(),
    })
    .strict(),
]) satisfies z.ZodType<EstimateInput>;

const positive = z.number().positive();
const share = z.number().min(0).max(1);
const included = z.number().int().min(0);
const range = z
  .tuple([positive, positive])
  .refine(([low, high]) => low <= high, 'low must not be above high');

export const pricingConfigSchema = z
  .object({
    rate: range,
    priceStep: positive,
    minPrice: positive,
    hoursPerWeek: range,
    fastTrack: z.object({ priceMultiplier: positive, weeksMultiplier: positive }).strict(),
    scoping: z.object({ threshold: positive, fromPrice: positive }).strict(),
    baseHours: z
      .object({
        landing: range,
        business: range,
        cms: range,
        shop: range,
        'web-app': range,
        'complex-app': range,
        'promo-video': range,
        'edu-video': range,
      })
      .strict(),
    includedPages: z.object({ business: included, cms: included }).strict(),
    extraPageHours: range,
    includedRoles: included,
    extraRoleHours: range,
    videoSeries: z.object({ minVideos: z.number().int().min(2), discount: share }).strict(),
    featureHours: z
      .object({
        auth: range,
        payments: range,
        booking: range,
        admin: range,
        ai: range,
        seo: range,
        migration: range,
      })
      .strict(),
    integrationHours: range,
    contentPageHours: range,
    customDesignShare: share,
    extraLanguageShare: share,
  })
  .strict() satisfies z.ZodType<PricingConfig>;

/**
 * Reads the ESTIMATE_PRICING secret. `null` for a missing or broken value, so the caller fails
 * closed. No error detail is returned, because it could carry the numbers into a log.
 */
export function parsePricingConfig(secret: string | undefined): PricingConfig | null {
  if (!secret) return null;
  try {
    const parsed = pricingConfigSchema.safeParse(JSON.parse(secret));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
