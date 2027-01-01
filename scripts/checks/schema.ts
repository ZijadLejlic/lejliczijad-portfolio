// Structured data audit (P3.SEO.02, tech.md §12.2): on real build output, every page ships one
// JSON-LD `@graph` whose types, properties and references are sound, and carries the types its kind
// of page promises. The builders in src/lib/seo/schema.ts guard their own input; this catches what
// they cannot see: a page with no graph or the wrong nodes, and hand-written nodes or properties.
// It does not replace Google's Rich Results Test (docs/seo/schema-audit.md).
//
// Usage: node scripts/checks/schema.ts [dir]   (run after `pnpm build`)
// Exit codes: 0 = clean, 1 = problems found, 2 = no build output.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { splitLocale } from '../../src/lib/i18n.ts';

import { CLIENT_DIR } from './build-output.ts';
import { routeOf } from './headings.ts';

/** Not content: the 404 page and the /_dev pages. */
const EXCLUDED_ROUTE = /^\/(404$|_dev(\/|$))/;

const SCRIPT = /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;

interface TypeRule {
  required: string[];
  optional?: string[];
}

const PAGE_RULE: TypeRule = {
  required: ['url', 'name', 'description', 'isPartOf'],
  optional: ['inLanguage', 'breadcrumb', 'mainEntity', 'datePublished', 'dateModified'],
};

const WORK_RULE: TypeRule = {
  required: ['name', 'description', 'url', 'image', 'datePublished', 'creator'],
  optional: ['dateModified', 'keywords'],
};

/**
 * The types the site emits, each with the properties schema.org defines for it. A new type or
 * property is added here after checking it on schema.org, so a typo cannot ship unnoticed.
 */
const RULES: Record<string, TypeRule> = {
  WebSite: { required: ['name', 'url'], optional: ['description', 'inLanguage', 'publisher'] },
  Person: {
    required: ['name'],
    optional: ['url', 'jobTitle', 'email', 'description', 'image', 'sameAs', 'knowsAbout'],
  },
  BreadcrumbList: { required: ['itemListElement'] },
  ListItem: { required: ['position', 'name', 'item'] },
  WebPage: PAGE_RULE,
  ContactPage: PAGE_RULE,
  CollectionPage: PAGE_RULE,
  ProfilePage: { ...PAGE_RULE, required: [...PAGE_RULE.required, 'mainEntity'] },
  FAQPage: { required: ['mainEntity'] },
  Question: { required: ['name', 'acceptedAnswer'] },
  Answer: { required: ['text'] },
  ProfessionalService: {
    required: ['name', 'url'],
    optional: ['description', 'founder', 'areaServed'],
  },
  Country: { required: ['name'] },
  Service: { required: ['name', 'provider'], optional: ['description', 'url', 'serviceType'] },
  CreativeWork: WORK_RULE,
  SoftwareApplication: {
    ...WORK_RULE,
    optional: [...(WORK_RULE.optional ?? []), 'applicationCategory'],
  },
  VideoObject: {
    required: ['name', 'description', 'thumbnailUrl', 'uploadDate'],
    optional: ['duration', 'contentUrl', 'embedUrl'],
  },
  Review: {
    required: ['itemReviewed', 'author', 'reviewBody'],
    optional: ['inLanguage', 'reviewRating', 'datePublished'],
  },
  Rating: { required: ['ratingValue'], optional: ['bestRating', 'worstRating'] },
  BlogPosting: {
    required: ['headline', 'image', 'datePublished', 'author'],
    optional: [
      'description',
      'url',
      'dateModified',
      'inLanguage',
      'keywords',
      'mainEntityOfPage',
      'isPartOf',
      'publisher',
    ],
  },
};

const URL_PROPERTIES = new Set([
  'url',
  'item',
  'image',
  'thumbnailUrl',
  'contentUrl',
  'embedUrl',
  'sameAs',
]);
const DATE_PROPERTIES = new Set(['datePublished', 'dateModified', 'uploadDate']);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;

/** Types a page must have, by route: each entry is satisfied by any one of its alternatives. */
export function expectedTypes(url: string): string[][] {
  const route = splitLocale(url).path;
  const expected = [['WebSite'], ['Person']];
  if (route === '/') return [...expected, ['ProfessionalService']];
  expected.push(['BreadcrumbList']);
  if (route === '/about') expected.push(['ProfilePage']);
  if (route === '/faq') expected.push(['FAQPage']);
  if (/^\/work\/[^/]+$/.test(route)) expected.push(['CreativeWork', 'SoftwareApplication']);
  if (/^\/services\/[^/]+$/.test(route)) expected.push(['Service'], ['FAQPage']);
  // `/blog/2` is a listing page and `/blog/tag/x` has one segment more, so neither is an article.
  if (/^\/blog\/(?!\d+$)[^/]+$/.test(route)) expected.push(['BlogPosting']);
  return expected;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function checkValue(key: string, value: unknown, where: string, problems: string[]): void {
  if (Array.isArray(value)) {
    if (value.length === 0) problems.push(`${where} is an empty list`);
    for (const item of value) checkValue(key, item, where, problems);
  } else if (isObject(value)) {
    return;
  } else if (value === null || (typeof value === 'string' && value.trim() === '')) {
    problems.push(`${where} is empty`);
  } else if (URL_PROPERTIES.has(key) && !String(value).startsWith('https://')) {
    problems.push(`${where} is not an absolute https URL: ${String(value)}`);
  } else if (DATE_PROPERTIES.has(key) && !ISO_DATE.test(String(value))) {
    problems.push(`${where} is not an ISO 8601 date: ${String(value)}`);
  }
}

/** Problems with one page's graph; empty when it is sound. */
export function graphProblems(route: string, html: string): string[] {
  const scripts = [...html.matchAll(SCRIPT)];
  if (scripts.length !== 1) return [`expected exactly one JSON-LD script, found ${scripts.length}`];

  let data: unknown;
  try {
    data = JSON.parse(scripts[0]?.[1] ?? '');
  } catch {
    return ['JSON-LD is not valid JSON'];
  }
  if (!isObject(data) || data['@context'] !== 'https://schema.org') {
    return ['JSON-LD @context is not https://schema.org'];
  }
  const nodes = data['@graph'];
  if (!Array.isArray(nodes) || !nodes.every(isObject)) return ['JSON-LD has no @graph of nodes'];

  const problems: string[] = [];
  const defined = new Set<string>();
  const referenced = new Set<string>();

  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!isObject(value)) return;
    const type = value['@type'];
    if (type === undefined) {
      if (typeof value['@id'] === 'string') referenced.add(value['@id']);
      else problems.push('node without @type or @id');
      return;
    }
    const rule = typeof type === 'string' && Object.hasOwn(RULES, type) ? RULES[type] : undefined;
    if (!rule) {
      problems.push(`unknown type ${String(type)}`);
      return;
    }
    const allowed = new Set([...rule.required, ...(rule.optional ?? [])]);
    for (const key of rule.required) {
      if (value[key] === undefined) problems.push(`${String(type)} is missing ${key}`);
    }
    for (const [key, child] of Object.entries(value)) {
      if (key.startsWith('@')) continue;
      if (!allowed.has(key)) problems.push(`${String(type)} has unexpected property ${key}`);
      checkValue(key, child, `${String(type)}.${key}`, problems);
      visit(child);
    }
  };

  for (const node of nodes) {
    const id = node['@id'];
    if (typeof id !== 'string') problems.push('top-level node without @id');
    else if (defined.has(id)) problems.push(`duplicate @id ${id}`);
    else defined.add(id);
    visit(node);
  }
  for (const id of referenced) {
    if (!defined.has(id)) problems.push(`reference to undefined @id ${id}`);
  }

  const types = new Set(nodes.map((node) => node['@type']));
  for (const alternatives of expectedTypes(route)) {
    if (!alternatives.some((type) => types.has(type))) {
      problems.push(`no ${alternatives.join(' or ')} node`);
    }
  }
  return problems;
}

/** Built HTML files under `dir`, relative with `/` separators. */
function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.html'))
    .map((file) => relative(dir, join(dir, file)).split(sep).join('/'));
}

/** Number of audited pages and all their problems, as readable lines. */
export function auditBuild(dir: string): { pages: number; problems: string[] } {
  const problems: string[] = [];
  let pages = 0;
  for (const file of htmlFiles(dir)) {
    const route = routeOf(file);
    if (EXCLUDED_ROUTE.test(route)) continue;
    pages += 1;
    for (const problem of graphProblems(route, readFileSync(join(dir, file), 'utf8'))) {
      problems.push(`${route}: ${problem}`);
    }
  }
  return { pages, problems };
}

function main(): number {
  const dir = resolve(process.argv[2] ?? CLIENT_DIR);
  if (!existsSync(dir)) {
    console.error(`No build output at ${dir}. Run pnpm build first.`);
    return 2;
  }
  const { pages, problems } = auditBuild(dir);
  if (problems.length === 0) {
    console.log(`Structured data check: ${pages} pages, no problems.`);
    return 0;
  }
  console.error(`Structured data check failed (${problems.length}):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  return 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main());
}
