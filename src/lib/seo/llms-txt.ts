// llms.txt body (P1.SEO.08, tech.md §12.3): a short Markdown summary for AI search engines, in
// the llmstxt.org layout (H1, blockquote, link lists). Pure so it is unit-testable; the route in
// src/pages/llms.txt.ts supplies the site facts and the pages that exist at build time.

import { HOME_META } from '@/components/sections/hero';
import { KNOWS_ABOUT } from '@/lib/seo/home-graph';
import type { Site } from '@/data/site';

interface PageEntry {
  /** Root-relative path, no trailing slash ("/" for Home). */
  path: string;
  label: string;
  description: string;
}

/**
 * Pages from the site map (prd.md §5). Pages that ship in later tasks are listed too, but
 * `buildLlmsTxt` leaves out any whose route file does not exist yet, so a 404 is never advertised.
 */
const PAGES: readonly PageEntry[] = [
  { path: '/', label: 'Home', description: 'Who I am, what I build and for whom.' },
  {
    path: '/work',
    label: 'Work',
    description: 'Web apps, websites and videos, with case studies.',
  },
  {
    path: '/services',
    label: 'Services',
    description: 'What I offer and what each service includes.',
  },
  {
    path: '/about',
    label: 'About',
    description: 'Background, tech stack and how I work with clients abroad.',
  },
  {
    path: '/process',
    label: 'Process',
    description: 'How a project runs, from first call to support.',
  },
  { path: '/blog', label: 'Blog', description: 'Articles on building and buying web software.' },
  {
    path: '/estimate',
    label: 'Estimate',
    description: 'A price and timeline range for a project.',
  },
  {
    path: '/faq',
    label: 'FAQ',
    description: 'Answers on working together, pricing, timeline and remote work.',
  },
  {
    path: '/resume',
    label: 'Resume',
    description: 'CV with skills, experience and selected projects.',
  },
  {
    path: '/lab',
    label: 'Lab',
    description: 'Interactive experiments that show how parts of this site work.',
  },
  { path: '/contact', label: 'Contact', description: 'Book a call or send a message.' },
];

export interface LlmsTxtInput {
  site: Pick<Site, 'name' | 'url' | 'email' | 'cal'>;
  /** Route files under `src/pages` (e.g. `/src/pages/index.astro`), from `import.meta.glob`. */
  routeFiles: readonly string[];
}

/**
 * True when a page file serves `path`; `/work` matches `work.astro` and `work/index.astro`, and
 * `/blog` also matches the paginated `blog/[...page].astro`.
 */
export function pageExists(path: string, routeFiles: readonly string[]): boolean {
  const base = path === '/' ? '/src/pages/index' : `/src/pages${path}`;
  const candidates = path === '/' ? [base] : [base, `${base}/index`, `${base}/[...page]`];
  return routeFiles.some((file) => candidates.some((c) => file === `${c}.astro`));
}

export function buildLlmsTxt({ site, routeFiles }: LlmsTxtInput): string {
  const pages = PAGES.filter((page) => pageExists(page.path, routeFiles));
  const lines = [
    `# ${site.name}`,
    '',
    `> ${HOME_META.description}`,
    '',
    '## Services',
    '',
    ...KNOWS_ABOUT.map((service) => `- ${service}`),
    '',
  ];
  if (pages.length > 0) {
    lines.push(
      '## Pages',
      '',
      ...pages.map(
        (page) =>
          `- [${page.label}](${site.url}${page.path === '/' ? '' : page.path}): ${page.description}`,
      ),
      '',
    );
  }
  lines.push(
    '## Contact',
    '',
    `- Email: ${site.email}`,
    `- [Intro call, 15 minutes, free](${site.cal.intro})`,
    `- [Project consultation, 45 minutes](${site.cal.consultation})`,
    '',
  );
  return lines.join('\n');
}
