// Pure rules of the estimate calculator on /estimate (P2.EST.03–08, prd.md §7.9): meta, copy, which
// steps a project type has, how the answers are written to and read from the URL, and what is sent to
// and read from /api/estimate. No DOM and no prices (the server computes those, ADR-025); the behavior is in estimator-controller.ts.
//
// The state lives in the fragment (`/estimate#type=web-app&roles=3&step=features`), not the query.
// The client router treats a fragment change as the same page, so Back and Forward move between
// steps without fetching and swapping the page (work-filter-controller.ts has the query-string
// problem). The fragment also never reaches the server or the page view statistics.

import type { BreadcrumbItem } from '@/components/layout/breadcrumbs';
import {
  ESTIMATE_LIMITS as LIMITS,
  FEATURES,
  PROJECT_TYPES,
  type EstimateInput,
  type Feature,
  type ProjectType,
} from '@/data/pricing';
import { inLocale, type SiteLocale } from '@/lib/i18n';
import {
  countedBs,
  pluralBs,
  ESTIMATE_COPY_BS,
  TYPE_OPTIONS_BS,
  FEATURE_OPTIONS_BS,
  TIMELINE_OPTIONS_BS,
} from '@/i18n/bs/estimate';
import { site } from '@/data/site';
import type { EstimateResult } from '@/lib/estimate';
import { breadcrumbList, createGraph, person, webPage, webSite } from '@/lib/seo/schema';

import { ESTIMATE_PATH } from './final-cta';

export const ESTIMATE_META = {
  title: `Project Cost Calculator — ${site.name}`,
  description:
    'Estimate the cost of a website, online store, custom web app, or video. Get a price range with an estimated timeline, or a starting price for a larger project.',
} as const;

export const ESTIMATE_BREADCRUMBS = [{ name: 'Estimate', path: ESTIMATE_PATH }];

export function estimateGraph(
  path = ESTIMATE_PATH,
  meta: { title: string; description: string } = ESTIMATE_META,
  crumbs: readonly BreadcrumbItem[] = ESTIMATE_BREADCRUMBS,
) {
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(crumbs),
    webPage({
      path,
      name: meta.title,
      description: meta.description,
      breadcrumb: true,
    }),
  ]);
}

/** Every step in order. A project type skips the ones it has no questions for (`stepsFor`). */
export const ESTIMATE_STEPS = ['type', 'scope', 'features', 'timeline', 'result'] as const;
export type EstimateStep = (typeof ESTIMATE_STEPS)[number];

export const ESTIMATE_COPY = {
  eyebrow: 'Estimate',
  title: 'What would your project cost?',
  lead: 'Answer a few questions to get a price range or a starting price. A price range includes an estimated timeline. You can see the result without entering your email.',
  formLabel: 'Project estimate',
  typeLegend: 'Project type',
  typeRequired: 'Choose a project type to continue.',
  featuresLegend: 'Features',
  featuresHint: 'Select any features you need, or continue without selecting any.',
  timelineLegend: 'Timeline',
  back: 'Back',
  next: 'Continue',
  loading: 'Calculating your estimate…',
  includedTitle: 'What’s included',
  disclaimer: 'This is an estimate only. You get the final quote after a discovery call.',
  cta: 'Book a 45-min consultation',
  guideText: 'Want to see what moves the price? Get the free PDF guide.',
  retry: 'Try again',
  noscriptBefore: 'The calculator needs JavaScript. You can still tell me about your project:',
  noscriptLink: 'contact me',
  rateLimited: 'That was a lot of estimates in a short time. Wait a minute, then try again.',
  failed: `Your estimate could not be loaded. Try again, or email me at ${site.email}.`,
} as const;

export const STEP_TITLES: Readonly<Record<EstimateStep, string>> = {
  type: 'What do you need?',
  scope: 'Project size',
  features: 'Features and add-ons',
  timeline: 'When do you need it?',
  result: 'Your estimate',
};

export const TYPE_OPTIONS: Readonly<Record<ProjectType, { label: string; description: string }>> = {
  landing: {
    label: 'Landing page',
    description: 'One focused page for a product, a campaign or an event.',
  },
  business: {
    label: 'Business website',
    description: 'Several pages that present your company and what it offers.',
  },
  cms: {
    label: 'Website with CMS or blog',
    description: 'A website whose content you update yourself, without a developer.',
  },
  shop: {
    label: 'Web shop',
    description: 'Products, cart and checkout, so you can sell online.',
  },
  'web-app': {
    label: 'Custom web app (MVP)',
    description: 'The first working version of a tool built around your process.',
  },
  'complex-app': {
    label: 'Complex web app or SaaS',
    description: 'A larger platform with many features and kinds of users.',
  },
  'promo-video': {
    label: 'Promo video',
    description: 'A short video that presents your product or service.',
  },
  'edu-video': {
    label: 'Educational video series',
    description: 'Videos that teach a topic step by step.',
  },
};

export const FEATURE_OPTIONS: Readonly<Record<Feature, { label: string; hint: string }>> = {
  'custom-design': {
    label: 'Custom design',
    hint: 'A look designed from scratch for your brand.',
  },
  auth: {
    label: 'User accounts',
    hint: 'Sign-up, login and different access rights.',
  },
  payments: {
    label: 'Online payments',
    hint: 'Card payments, for example through Stripe.',
  },
  booking: {
    label: 'Booking or calendar',
    hint: 'People pick a free time and reserve it.',
  },
  admin: {
    label: 'Admin dashboard',
    hint: 'A private area where you manage your data.',
  },
  ai: {
    label: 'AI feature',
    hint: 'For example, a chat assistant for your customers.',
  },
  seo: {
    label: 'SEO setup',
    hint: 'The technical basics that help search engines find you.',
  },
  migration: {
    label: 'Data migration',
    hint: 'Moving content or data from your current system.',
  },
};

export type Timeline = 'standard' | 'fast';

export const TIMELINE_OPTIONS: Readonly<Record<Timeline, { label: string; description: string }>> =
  {
    standard: {
      label: 'Standard',
      description: 'The usual pace, at the regular price.',
    },
    fast: {
      label: 'Fast-track',
      description: 'A shorter timeline, at a higher price.',
    },
  };

/** What the visitor picked so far. Answers stay when the type changes, so switching back is free. */
export interface EstimateDraft {
  type: ProjectType | null;
  pages: number;
  roles: number;
  videos: number;
  features: Feature[];
  integrations: number;
  extraLanguages: number;
  contentPages: number;
  fastTrack: boolean;
}

export interface EstimateState {
  step: EstimateStep;
  draft: EstimateDraft;
}

export const EMPTY_DRAFT: Readonly<EstimateDraft> = {
  type: null,
  pages: LIMITS.pagesMin,
  roles: LIMITS.rolesMin,
  videos: LIMITS.videosMin,
  features: [],
  integrations: 0,
  extraLanguages: 0,
  contentPages: 0,
  fastTrack: false,
};

/** The scope step has a field for each of these and shows the one its type asks for. */
export const SCOPE_COUNTS = ['pages', 'roles', 'videos'] as const;
/** Number fields next to the feature checkboxes. */
export const EXTRA_COUNTS = ['integrations', 'extraLanguages', 'contentPages'] as const;

type ScopeField = (typeof SCOPE_COUNTS)[number];
export type CountField = ScopeField | (typeof EXTRA_COUNTS)[number];

export const COUNT_OPTIONS: Readonly<Record<CountField, { label: string; hint: string }>> = {
  pages: {
    label: 'Number of pages',
    hint: 'Count each separate page, such as Home, About and Contact.',
  },
  roles: {
    label: 'Kinds of users',
    hint: 'Groups with different access, such as customer, employee and admin.',
  },
  videos: {
    label: 'Number of videos',
    hint: 'A rough number is enough.',
  },
  integrations: {
    label: 'Integrations',
    hint: 'Other services to connect, such as a CRM.',
  },
  extraLanguages: {
    label: 'Extra languages',
    hint: 'On top of the main language.',
  },
  contentPages: {
    label: 'Pages of text to write',
    hint: 'Leave 0 if you bring the text.',
  },
};

/** The one number the scope step asks for; a landing page and a shop have none. */
const SCOPE_FIELDS: Readonly<Record<ProjectType, ScopeField | null>> = {
  landing: null,
  business: 'pages',
  cms: 'pages',
  shop: null,
  'web-app': 'roles',
  'complex-app': 'roles',
  'promo-video': 'videos',
  'edu-video': 'videos',
};

export function scopeField(type: ProjectType): ScopeField | null {
  return SCOPE_FIELDS[type];
}

export function hasFeatures(type: ProjectType): boolean {
  return scopeField(type) !== 'videos';
}

/** The feature checkboxes of a type. A web shop's base price already includes payments. */
export function featuresFor(type: ProjectType): readonly Feature[] {
  if (!hasFeatures(type)) return [];
  return type === 'shop' ? FEATURES.filter((feature) => feature !== 'payments') : FEATURES;
}

/** The steps of a project type. Before a type is picked, all of them. */
export function stepsFor(type: ProjectType | null): readonly EstimateStep[] {
  if (type === null) return ESTIMATE_STEPS;
  return ESTIMATE_STEPS.filter((step) => {
    if (step === 'scope') return scopeField(type) !== null;
    if (step === 'features') return hasFeatures(type);
    return true;
  });
}

/**
 * The closest step the visitor may see: the first one while no type is picked, and the next one that
 * exists when the type has no such step.
 */
export function reachableStep(step: EstimateStep, type: ProjectType | null): EstimateStep {
  if (type === null) return 'type';
  const wanted = ESTIMATE_STEPS.indexOf(step);
  return stepsFor(type).find((s) => ESTIMATE_STEPS.indexOf(s) >= wanted) ?? 'type';
}

/** The step before or after this one, or `null` at either end. */
export function neighborStep(
  { step, draft }: EstimateState,
  direction: 'previous' | 'next',
): EstimateStep | null {
  const steps = stepsFor(draft.type);
  return steps[steps.indexOf(step) + (direction === 'next' ? 1 : -1)] ?? null;
}

export function stepProgress(
  { step, draft }: EstimateState,
  locale: SiteLocale = 'en',
): {
  text: string;
  /** Share of the bar that is filled, 0–1. */
  ratio: number;
} {
  const steps = stepsFor(draft.type);
  const position = steps.indexOf(step) + 1;
  return {
    text: inLocale(
      locale,
      `Step ${position} of ${steps.length}`,
      `Korak ${position} od ${steps.length}`,
    ),
    ratio: position / steps.length,
  };
}

// --- URL ------------------------------------------------------------------------------------------

/** Counted answers: URL name, field and allowed range. */
const COUNTS = [
  { param: 'pages', field: 'pages', min: LIMITS.pagesMin, max: LIMITS.pagesMax },
  { param: 'roles', field: 'roles', min: LIMITS.rolesMin, max: LIMITS.rolesMax },
  { param: 'videos', field: 'videos', min: LIMITS.videosMin, max: LIMITS.videosMax },
  { param: 'integrations', field: 'integrations', min: 0, max: LIMITS.integrationsMax },
  { param: 'languages', field: 'extraLanguages', min: 0, max: LIMITS.extraLanguagesMax },
  { param: 'copy', field: 'contentPages', min: 0, max: LIMITS.contentPagesMax },
] as const satisfies readonly { param: string; field: CountField; min: number; max: number }[];

export function countRange(field: CountField): { min: number; max: number } {
  // COUNTS has an entry for every CountField.
  const { min, max } = COUNTS.find((count) => count.field === field) ?? { min: 0, max: 0 };
  return { min, max };
}

/** A typed number, or `null` when it is empty, not a whole number or out of range. */
export function readCount(field: CountField, value: string): number | null {
  const { min, max } = countRange(field);
  const trimmed = value.trim();
  if (!/^\d{1,6}$/.test(trimmed)) return null;
  const count = Number(trimmed);
  return count >= min && count <= max ? count : null;
}

export function countError(field: CountField, locale: SiteLocale = 'en'): string {
  const { min, max } = countRange(field);
  return inLocale(
    locale,
    `Enter a whole number from ${min} to ${max}.`,
    `Unesite cijeli broj od ${min} do ${max}.`,
  );
}

/** Between features in the URL; not a comma, which URLSearchParams would escape. */
const LIST_SEPARATOR = '.';
const FAST_TRACK = 'fast';

function oneOf<T extends string>(values: readonly T[], value: string | null): T | null {
  return values.find((candidate) => candidate === value) ?? null;
}

function parseCount(value: string | null, min: number, max: number): number {
  if (value === null || !/^\d{1,6}$/.test(value)) return min;
  return Math.min(max, Math.max(min, Number(value)));
}

function isAsked(field: CountField, type: ProjectType): boolean {
  if (field === 'pages' || field === 'roles' || field === 'videos') {
    return scopeField(type) === field;
  }
  return hasFeatures(type);
}

/** True for a fragment this calculator wrote, as opposed to an in-page anchor. */
export function isEstimateHash(hash: string): boolean {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  return params.has('type') || params.has('step');
}

/** Reads a shared link. Anything unknown, out of range or not asked for the type is ignored. */
export function parseEstimateHash(hash: string): EstimateState {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const type = oneOf(PROJECT_TYPES, params.get('type'));
  if (type === null) return { step: 'type', draft: { ...EMPTY_DRAFT } };

  const draft: EstimateDraft = { ...EMPTY_DRAFT, type };
  for (const { param, field, min, max } of COUNTS) {
    if (isAsked(field, type)) draft[field] = parseCount(params.get(param), min, max);
  }
  const listed = (params.get('features') ?? '').split(LIST_SEPARATOR);
  draft.features = featuresFor(type).filter((feature) => listed.includes(feature));
  draft.fastTrack = params.get('timeline') === FAST_TRACK;

  return { step: reachableStep(oneOf(ESTIMATE_STEPS, params.get('step')) ?? 'type', type), draft };
}

/** The fragment for a state, with only the answers that matter for its type; `''` when empty. */
export function estimateHash({ step, draft }: EstimateState): string {
  const { type } = draft;
  if (type === null) return '';

  const params = new URLSearchParams({ type });
  for (const { param, field, min } of COUNTS) {
    if (isAsked(field, type) && draft[field] !== min) params.set(param, String(draft[field]));
  }
  const features = featuresFor(type).filter((feature) => draft.features.includes(feature));
  if (features.length > 0) params.set('features', features.join(LIST_SEPARATOR));
  if (draft.fastTrack) params.set('timeline', FAST_TRACK);
  if (step !== 'type') params.set('step', step);
  return `#${params.toString()}`;
}

// --- Result ---------------------------------------------------------------------------------------

export const ESTIMATE_ENDPOINT = '/api/estimate';
export const ESTIMATE_TIMEOUT_MS = 15_000;

/** The 45-minute call on the contact page (contact.ts). */
export const CONSULTATION_PATH = '/contact#project-consultation';

/**
 * The body of the request: only the answers the type asks for. The draft also keeps answers given
 * for another type, and the server refuses a field that does not belong to the type.
 */
export function estimateRequest(draft: EstimateDraft): EstimateInput | null {
  const { type, fastTrack } = draft;
  if (type === null) return null;
  if (type === 'promo-video' || type === 'edu-video') {
    return { type, videos: draft.videos, fastTrack };
  }
  const selection = {
    fastTrack,
    features: featuresFor(type).filter((feature) => draft.features.includes(feature)),
    integrations: draft.integrations,
    extraLanguages: draft.extraLanguages,
    contentPages: draft.contentPages,
  };
  if (type === 'business' || type === 'cms') return { type, pages: draft.pages, ...selection };
  if (type === 'web-app' || type === 'complex-app') {
    return { type, roles: draft.roles, ...selection };
  }
  return { type, ...selection };
}

/** Singular and plural of a counted answer in the summary. */
const COUNT_NOUNS: Readonly<Record<CountField, readonly [one: string, many: string]>> = {
  pages: ['page', 'pages'],
  roles: ['kind of user', 'kinds of users'],
  videos: ['video', 'videos'],
  integrations: ['integration', 'integrations'],
  extraLanguages: ['extra language', 'extra languages'],
  contentPages: ['page of text written for you', 'pages of text written for you'],
};

const counted = (field: CountField, count: number): string =>
  `${count} ${COUNT_NOUNS[field][count === 1 ? 0 : 1]}`;

/**
 * What the price covers: exactly what the visitor picked, in the order of the steps. It promises
 * nothing else on purpose (Zijad, 2026-12-28).
 */
export function estimateSummary(draft: EstimateDraft, locale: SiteLocale = 'en'): string[] {
  const { type } = draft;
  if (type === null) return [];
  const scope = scopeField(type);
  const extras = hasFeatures(type) ? EXTRA_COUNTS.filter((field) => draft[field] > 0) : [];
  return [
    inLocale(locale, TYPE_OPTIONS, TYPE_OPTIONS_BS)[type].label,
    ...(scope
      ? [locale === 'bs' ? countedBs(scope, draft[scope]) : counted(scope, draft[scope])]
      : []),
    ...featuresFor(type)
      .filter((feature) => draft.features.includes(feature))
      .map((feature) => inLocale(locale, FEATURE_OPTIONS, FEATURE_OPTIONS_BS)[feature].label),
    ...extras.map((field) =>
      locale === 'bs' ? countedBs(field, draft[field]) : counted(field, draft[field]),
    ),
    inLocale(
      locale,
      `${TIMELINE_OPTIONS[draft.fastTrack ? 'fast' : 'standard'].label} timeline`,
      `${TIMELINE_OPTIONS_BS[draft.fastTrack ? 'fast' : 'standard'].label} rok`,
    ),
  ];
}

const euros = (amount: number): string => `€${amount.toLocaleString('en-US')}`;

/** The two lines of the result, e.g. `€4,500 – €7,000` and `4–7 weeks`. */
export function resultText(
  result: EstimateResult,
  locale: SiteLocale = 'en',
): { price: string; detail: string } {
  if (locale === 'bs') {
    const amount = (value: number) => `${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`;
    if (result.kind === 'scope')
      return { price: `Od ${amount(result.priceFrom)}`, detail: 'Definišimo obim zajedno.' };
    const { priceLow, priceHigh, weeksLow, weeksHigh } = result;
    const weeks = weeksLow === weeksHigh ? String(weeksLow) : `${weeksLow}–${weeksHigh}`;
    return {
      price:
        priceLow === priceHigh ? amount(priceLow) : `${amount(priceLow)} – ${amount(priceHigh)}`,
      detail: `${weeks} ${pluralBs(weeksHigh, ['sedmica', 'sedmice', 'sedmica'])}`,
    };
  }
  if (result.kind === 'scope') {
    return { price: `From ${euros(result.priceFrom)}`, detail: 'Let’s scope it together.' };
  }
  const { priceLow, priceHigh, weeksLow, weeksHigh } = result;
  const weeks = weeksLow === weeksHigh ? String(weeksLow) : `${weeksLow}–${weeksHigh}`;
  return {
    price: priceLow === priceHigh ? euros(priceLow) : `${euros(priceLow)} – ${euros(priceHigh)}`,
    detail: `${weeks} ${weeksHigh === 1 ? 'week' : 'weeks'}`,
  };
}

const RESULT_NUMBERS = {
  range: ['priceLow', 'priceHigh', 'weeksLow', 'weeksHigh'],
  scope: ['priceFrom'],
} as const;

function isEstimateResult(value: unknown): value is EstimateResult {
  if (typeof value !== 'object' || value === null || !('kind' in value)) return false;
  const { kind } = value;
  if (kind !== 'range' && kind !== 'scope') return false;
  const numbers = value as Record<string, unknown>;
  return RESULT_NUMBERS[kind].every((name) => Number.isFinite(numbers[name]));
}

export type EstimateOutcome = { ok: true; result: EstimateResult } | { ok: false; message: string };

/** Reads the server's answer. Anything unexpected is a failure the visitor can retry. */
export function estimateOutcome(
  status: number,
  body: unknown,
  locale: SiteLocale = 'en',
): EstimateOutcome {
  if (status === 429)
    return { ok: false, message: inLocale(locale, ESTIMATE_COPY, ESTIMATE_COPY_BS).rateLimited };
  const result =
    typeof body === 'object' && body !== null && 'estimate' in body ? body.estimate : null;
  return status === 200 && isEstimateResult(result)
    ? { ok: true, result }
    : { ok: false, message: inLocale(locale, ESTIMATE_COPY, ESTIMATE_COPY_BS).failed };
}
