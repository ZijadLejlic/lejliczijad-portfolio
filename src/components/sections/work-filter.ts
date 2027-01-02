// Pure rules behind the Work filter tabs (P1.WORK.02, prd.md §7.2, tech.md §5.7): which tabs exist,
// how the choice is read from and written to the URL (`?type=app`), which cards match and what the
// live region says. Kept DOM-free so unit tests cover it; work-filter-controller.ts does the rest.
import { inLocale, type SiteLocale } from '@/lib/i18n';

export const WORK_FILTER_PARAM = 'type';

export const WORK_TYPES = ['app', 'website', 'video'] as const;
export type WorkType = (typeof WORK_TYPES)[number];
export type WorkFilter = 'all' | WorkType;

/** Root of the tab bar. */
export const WORK_FILTER_ATTR = 'data-work-filter';
/** Set by the controller. Until then the bar is invisible but keeps its place, so no card moves. */
export const WORK_FILTER_READY_ATTR = 'data-work-filter-ready';
/** On each tab button: the filter it selects. */
export const WORK_FILTER_VALUE_ATTR = 'data-work-filter-value';
/** On the list: the active filter, for tests and styling. */
export const WORK_FILTER_ACTIVE_ATTR = 'data-work-filter-active';
/** On a card's list item while the filter hides it (a class-like attribute, not `hidden`, so the
 * FLIP animation can show it while it fades out; `[hidden]` is `display: none !important`). */
export const WORK_ITEM_HIDDEN_ATTR = 'data-work-hidden';
/** The polite live region that announces the number of results. */
export const WORK_FILTER_STATUS_ATTR = 'data-work-filter-status';

/** On the Videos section: how many videos it holds, for the announced count. */
export const WORK_VIDEO_COUNT_ATTR = 'data-work-video-count';

export const WORK_FILTER_LABELS: Readonly<Record<WorkFilter, string>> = {
  all: 'All',
  app: 'Web apps',
  website: 'Websites',
  video: 'Videos',
};

export const WORK_FILTER_GROUP_LABEL = 'Filter projects by type';

export function workFilterLabels(locale: SiteLocale) {
  return inLocale(locale, WORK_FILTER_LABELS, {
    all: 'Sve',
    app: 'Web aplikacije',
    website: 'Web stranice',
    video: 'Videi',
  });
}

export function workFilterGroupLabel(locale: SiteLocale): string {
  return inLocale(locale, WORK_FILTER_GROUP_LABEL, 'Filtrirajte projekte po vrsti');
}

/** Longest the rearrangement may take (tech.md §8: at most 500 ms). */
export const WORK_FLIP_DURATION_S = 0.45;

function counted(count: number, [one, many]: readonly [string, string]): string {
  return `${count} ${count === 1 ? one : many}`;
}

const NOUNS: Readonly<Record<WorkType, readonly [string, string]>> = {
  app: ['web app', 'web apps'],
  website: ['website', 'websites'],
  video: ['video', 'videos'],
};

function isWorkType(value: string | null | undefined): value is WorkType {
  return (WORK_TYPES as readonly string[]).includes(value ?? '');
}

/**
 * The tabs to show: "All" plus every type that has at least one project, in a fixed order. With
 * fewer than two types there is nothing to filter, so no tabs at all.
 */
export function availableFilters(types: readonly string[]): WorkFilter[] {
  const present = WORK_TYPES.filter((type) => types.includes(type));
  return present.length < 2 ? [] : ['all', ...present];
}

/** Reads `?type=` from a query string; anything unknown or not offered means "all". */
export function parseFilter(search: string, available: readonly WorkFilter[]): WorkFilter {
  const value = new URLSearchParams(search).get(WORK_FILTER_PARAM);
  return isWorkType(value) && available.includes(value) ? value : 'all';
}

/** The URL for a filter: `?type=` set or removed; every other part of the URL is kept. */
export function filterUrl(filter: WorkFilter, current: URL | string): string {
  const url = new URL(current);
  if (filter === 'all') url.searchParams.delete(WORK_FILTER_PARAM);
  else url.searchParams.set(WORK_FILTER_PARAM, filter);
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Only the filter as a query string, for the same page in another language; `''` for "all". */
export function filterSearch(filter: WorkFilter): string {
  return filter === 'all' ? '' : `?${WORK_FILTER_PARAM}=${filter}`;
}

/**
 * A project's primary type still describes the case study. Web categories also reflect the
 * services delivered; attached videos have their own cards in the Videos section.
 */
export function projectWorkTypes(project: {
  type: WorkType;
  services: readonly string[];
}): WorkType[] {
  return WORK_TYPES.filter(
    (type) =>
      type === project.type ||
      (type === 'app' && project.services.includes('web-app-development')) ||
      (type === 'website' && project.services.includes('website-development')),
  );
}

export function matchesFilter(filter: WorkFilter, types: string | null | undefined): boolean {
  return filter === 'all' || (types?.split(/\s+/).includes(filter) ?? false);
}

/** How many shown projects and how many videos in the Videos section. */
export interface ResultCount {
  projects: number;
  videos: number;
}

/** Bosnian nouns after 1, after 2–4 and after 5 or more. */
type BosnianForms = readonly [string, string, string];

const PROJECT_BS: BosnianForms = ['projekat', 'projekta', 'projekata'];
const NOUNS_BS: Readonly<Record<WorkType, BosnianForms>> = {
  app: ['web aplikacija', 'web aplikacije', 'web aplikacija'],
  website: ['web stranica', 'web stranice', 'web stranica'],
  video: ['video', 'videa', 'videa'],
};

function countedBs(count: number, [one, few, many]: BosnianForms): string {
  const isTeen = count % 100 >= 11 && count % 100 <= 14;
  const lastDigit = isTeen ? 0 : count % 10;
  if (lastDigit === 1) return `${count} ${one}`;
  return `${count} ${lastDigit >= 2 && lastDigit <= 4 ? few : many}`;
}

function resultTextBs(filter: WorkFilter, { projects, videos }: ResultCount): string {
  if (filter !== 'all') return `Prikazano: ${countedBs(projects + videos, NOUNS_BS[filter])}.`;
  const all = `Prikazano sve: ${countedBs(projects, PROJECT_BS)}`;
  return videos === 0 ? `${all}.` : `${all} i ${countedBs(videos, NOUNS_BS.video)}.`;
}

/** What the live region says after a change: "Showing 2 web apps." */
export function resultText(
  filter: WorkFilter,
  { projects, videos }: ResultCount,
  locale: SiteLocale = 'en',
): string {
  if (locale === 'bs') return resultTextBs(filter, { projects, videos });
  if (filter !== 'all') return `Showing ${counted(projects + videos, NOUNS[filter])}.`;
  const all = `Showing all ${counted(projects, ['project', 'projects'])}`;
  return videos === 0 ? `${all}.` : `${all} and ${counted(videos, NOUNS.video)}.`;
}
