// The estimate calculation (tech.md §11.2). Pure and deterministic. It runs on the server, with
// the price list passed in, and only its result goes to the browser (ADR-025).

import type { EstimateInput, PricingConfig, Range } from '@/data/pricing';

export type EstimateResult =
  | { kind: 'range'; priceLow: number; priceHigh: number; weeksLow: number; weeksHigh: number }
  // Too big to quote a range for: the page shows "From …" and offers a consultation.
  | { kind: 'scope'; priceFrom: number };

// Binary fractions turn exact results into 3.0000000000000004, which would round up a whole week or
// price step. Snapping to six decimals first removes that noise.
const snap = (value: number): number => Math.round(value * 1e6) / 1e6;

const times = ([low, high]: Range, factor: number): Range => [low * factor, high * factor];

const sum = (ranges: Range[]): Range =>
  ranges.reduce<Range>(([low, high], range) => [low + range[0], high + range[1]], [0, 0]);

function estimateHours(input: EstimateInput, pricing: PricingConfig): Range {
  const base = pricing.baseHours[input.type];

  if ('videos' in input) {
    const { minVideos, discount } = pricing.videoSeries;
    const share = input.videos >= minVideos ? 1 - discount : 1;
    return times(base, input.videos * share);
  }

  const parts: Range[] = [base];

  if ('pages' in input) {
    const extraPages = Math.max(0, input.pages - pricing.includedPages[input.type]);
    parts.push(times(pricing.extraPageHours, extraPages));
  }
  if ('roles' in input) {
    const extraRoles = Math.max(0, input.roles - pricing.includedRoles);
    parts.push(times(pricing.extraRoleHours, extraRoles));
  }

  // A repeated checkbox value must not be charged twice.
  for (const feature of new Set(input.features)) {
    parts.push(
      feature === 'custom-design'
        ? times(base, pricing.customDesignShare)
        : pricing.featureHours[feature],
    );
  }

  parts.push(
    times(pricing.integrationHours, input.integrations),
    times(base, pricing.extraLanguageShare * input.extraLanguages),
    times(pricing.contentPageHours, input.contentPages),
  );

  return sum(parts);
}

export function estimate(input: EstimateInput, pricing: PricingConfig): EstimateResult {
  const [hoursLow, hoursHigh] = estimateHours(input, pricing);
  const { priceStep, minPrice, hoursPerWeek, scoping } = pricing;
  const priceMultiplier = input.fastTrack ? pricing.fastTrack.priceMultiplier : 1;
  const weeksMultiplier = input.fastTrack ? pricing.fastTrack.weeksMultiplier : 1;

  const price = (hours: number, rate: number, round: (value: number) => number) =>
    round(snap((hours * rate * priceMultiplier) / priceStep)) * priceStep;
  const priceLow = Math.max(price(hoursLow, pricing.rate[0], Math.floor), minPrice);
  // The minimum can lift the low end past a very small high end.
  const priceHigh = Math.max(price(hoursHigh, pricing.rate[1], Math.ceil), priceLow);

  if (input.type === 'complex-app' || priceHigh > scoping.threshold) {
    return { kind: 'scope', priceFrom: scoping.fromPrice };
  }

  const [slowestPace, fastestPace] = hoursPerWeek;
  const weeks = (hours: number, pace: number) => Math.ceil(snap((hours / pace) * weeksMultiplier));

  return {
    kind: 'range',
    priceLow,
    priceHigh,
    weeksLow: weeks(hoursLow, fastestPace),
    weeksHigh: weeks(hoursHigh, slowestPace),
  };
}
