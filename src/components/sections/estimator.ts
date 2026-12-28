// Pure rules of the estimate calculator on /estimate (P2.EST.03, P2.EST.08, prd.md §7.9): meta,
// copy, which steps a project type has and how the answers are written to and read from the URL. No
// DOM and no prices (the server computes those, ADR-025); the behavior is in estimator-controller.ts.
//
// The state lives in the fragment (`/estimate#type=web-app&roles=3&step=features`), not the query.
// The client router treats a fragment change as the same page, so Back and Forward move between
// steps without fetching and swapping the page (work-filter-controller.ts has the query-string
// problem). The fragment also never reaches the server or the page view statistics.

import {
  ESTIMATE_LIMITS as LIMITS,
  FEATURES,
  PROJECT_TYPES,
  type Feature,
  type ProjectType,
} from '@/data/pricing';
import { site } from '@/data/site';
import { breadcrumbList, createGraph, person, webPage, webSite } from '@/lib/seo/schema';

import { ESTIMATE_PATH } from './final-cta';

export const ESTIMATE_META = {
  title: `Project Cost Calculator — ${site.name}`,
  description:
    'Estimate what your website, web shop, custom web app or video would cost. Answer a few short questions and get a price range and a timeline in weeks.',
} as const;

export const ESTIMATE_BREADCRUMBS = [{ name: 'Estimate', path: ESTIMATE_PATH }];

export function estimateGraph() {
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(ESTIMATE_BREADCRUMBS),
    webPage({
      path: ESTIMATE_PATH,
      name: ESTIMATE_META.title,
      description: ESTIMATE_META.description,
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
  lead: 'Answer a few short questions and get a price range and a timeline in weeks. You do not have to leave your email to see the result.',
  formLabel: 'Project estimate',
  typeLegend: 'Project type',
  typeRequired: 'Choose a project type to continue.',
  back: 'Back',
  next: 'Continue',
  /** Shown by the steps that P2.EST.04–07 will fill in; the page is not published before that. */
  unfinished: 'This step is not ready yet.',
} as const;

export const STEP_TITLES: Readonly<Record<EstimateStep, string>> = {
  type: 'What do you need?',
  scope: 'How big is it?',
  features: 'What should it do?',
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

type ScopeField = 'pages' | 'roles' | 'videos';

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

export function stepProgress({ step, draft }: EstimateState): {
  text: string;
  /** Share of the bar that is filled, 0–1. */
  ratio: number;
} {
  const steps = stepsFor(draft.type);
  const position = steps.indexOf(step) + 1;
  return { text: `Step ${position} of ${steps.length}`, ratio: position / steps.length };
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
] as const;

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

function isAsked(field: (typeof COUNTS)[number]['field'], type: ProjectType): boolean {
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
  if (hasFeatures(type)) {
    const listed = (params.get('features') ?? '').split(LIST_SEPARATOR);
    draft.features = FEATURES.filter((feature) => listed.includes(feature));
  }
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
  if (hasFeatures(type) && draft.features.length > 0) {
    params.set('features', draft.features.join(LIST_SEPARATOR));
  }
  if (draft.fastTrack) params.set('timeline', FAST_TRACK);
  if (step !== 'type') params.set('step', step);
  return `#${params.toString()}`;
}
