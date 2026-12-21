// Pure rules behind the FAQ page /faq (P2.PAGES.02, prd.md §7.12): copy, meta, the order of the
// groups, size and anchor checks, and the JSON-LD graph. Kept out of the .astro files so unit tests
// cover them without rendering.

import type { BreadcrumbItem } from '@/components/layout/breadcrumbs';
import { site } from '@/data/site';
import { assertMeta, type PageMeta } from '@/layouts/lab';
import {
  breadcrumbList,
  createGraph,
  entityId,
  faqPage,
  person,
  webPage,
  webSite,
  type JsonLdGraph,
} from '@/lib/seo/schema';

export const FAQ_PATH = '/faq';

/** prd.md P2.PAGES.02: "25–35 questions in groups". */
export const FAQ_QUESTIONS_MIN = 25;
export const FAQ_QUESTIONS_MAX = 35;

export const FAQ_BREADCRUMBS: readonly BreadcrumbItem[] = [{ name: 'FAQ', path: FAQ_PATH }];

export const FAQ_COPY = {
  eyebrow: 'Answers',
  title: 'Frequently asked questions',
  lead: 'How a project runs, what it costs, how long it takes and how we work across time zones. Not here? Book a call or write to me.',
  groupsLabel: 'Question groups',
} as const;

export const FAQ_META: PageMeta = assertMeta(
  {
    title: `FAQ: Working With ${site.name}`,
    description:
      'Answers on working with freelance developer Zijad Lejlić: how a project starts, pricing and payment, timelines, technology and remote work from CET.',
  },
  'FAQ_META',
);

/**
 * Order of the groups on the page, by file name in `src/content/faq` (prd.md §7.12). A file that
 * is not listed fails the build, so a new group cannot silently stay off the page.
 */
export const FAQ_GROUP_ORDER = [
  'working-together',
  'pricing-payment',
  'timeline',
  'technical',
  'remote-time-zone',
] as const;

export interface FaqItem {
  id: string;
  q: string;
  a: string;
}

export interface FaqGroup {
  /** File name in `src/content/faq`, used as the anchor of the group. */
  id: string;
  /** Heading shown on the page. */
  group: string;
  items: readonly FaqItem[];
}

/** Puts the groups in `FAQ_GROUP_ORDER`; throws on a group that is unknown or missing. */
export function orderFaqGroups(groups: readonly FaqGroup[]): FaqGroup[] {
  const known: readonly string[] = FAQ_GROUP_ORDER;
  const unknown = groups.filter((group) => !known.includes(group.id));
  if (unknown.length > 0) {
    throw new Error(
      `FAQ group "${unknown[0]?.id}" is not in FAQ_GROUP_ORDER (src/layouts/faq.ts), so it would not show.`,
    );
  }
  return FAQ_GROUP_ORDER.map((id) => {
    const group = groups.find((entry) => entry.id === id);
    if (!group) throw new Error(`FAQ group "${id}" has no file in src/content/faq.`);
    return group;
  });
}

/**
 * Checks what the schema cannot see across files: the size of the whole page, and that every
 * anchor (group and question) is unique on it. Anchors are public links, so a clash would make
 * one of them jump to the wrong place.
 */
export function assertFaqPage(groups: readonly FaqGroup[]): void {
  const count = groups.reduce((total, group) => total + group.items.length, 0);
  if (count < FAQ_QUESTIONS_MIN || count > FAQ_QUESTIONS_MAX) {
    throw new Error(
      `FAQ has ${count} questions, needs ${FAQ_QUESTIONS_MIN}–${FAQ_QUESTIONS_MAX} (prd.md P2.PAGES.02).`,
    );
  }
  const seen = new Set<string>();
  const claim = (id: string): void => {
    if (seen.has(id)) throw new Error(`FAQ anchor "${id}" is used more than once on /faq.`);
    seen.add(id);
  };
  for (const group of groups) {
    claim(group.id);
    for (const item of group.items) claim(item.id);
  }
}

/** The question whose `<details>` a URL hash points at, or `null`. */
export function faqItemIdForHash(hash: string, groups: readonly FaqGroup[]): string | null {
  let id: string;
  try {
    id = decodeURIComponent(hash.replace(/^#/, ''));
  } catch {
    return null;
  }
  const found = groups.some((group) => group.items.some((item) => item.id === id));
  return found ? id : null;
}

export function faqGraph(groups: readonly FaqGroup[]): JsonLdGraph {
  return createGraph([
    webSite(),
    person(),
    breadcrumbList(FAQ_BREADCRUMBS),
    webPage({
      path: FAQ_PATH,
      name: FAQ_META.title,
      description: FAQ_META.description,
      breadcrumb: true,
      mainEntity: entityId(FAQ_PATH, 'faq'),
    }),
    faqPage({
      path: FAQ_PATH,
      questions: groups.flatMap((group) =>
        group.items.map((item) => ({ question: item.q, answer: item.a })),
      ),
    }),
  ]);
}
