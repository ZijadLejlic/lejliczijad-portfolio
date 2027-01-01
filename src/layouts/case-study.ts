// Pure rules behind CaseStudyLayout (P1.WORK.03, prd.md §7.3). Kept out of the .astro files so unit
// tests cover them without rendering.
//
// A full case study has 12 sections. The layout owns the ones built from frontmatter and other
// collections (1 hero, 2 summary, 11 testimonial, 12 next project + CTA); the MDX body owns the
// story in between (3–10) as `##` sections with fixed headings, in this order. The build fails if
// a required section is missing or the order is wrong, so every case study reads the same way.

import type { SERVICE_SLUGS } from '@/content/schemas/projects';
import { SERVICE_LABELS_BS } from '@/i18n/bs/work';
import { inLocale, localePath, type SiteLocale } from '@/lib/i18n';
import { videoUrl } from '@/lib/video';
import {
  breadcrumbList,
  createGraph,
  creativeWork,
  entityId,
  person,
  review,
  videoObject,
  webPage,
  webSite,
  type BreadcrumbItem,
  type IsoDateInput,
  type JsonLdGraph,
  type JsonLdNode,
} from '@/lib/seo/schema';

export type ServiceSlug = (typeof SERVICE_SLUGS)[number];

export interface CaseStudySection {
  heading: string;
  required: boolean;
}

/** Button under the call question, between the testimonial and Next project (P5.UP.06). */
export const CASE_STUDY_CALL_LABEL = 'Book a free intro call';

export function caseStudyCallLabel(locale: SiteLocale): string {
  return inLocale(locale, CASE_STUDY_CALL_LABEL, 'Zakažite besplatan uvodni poziv');
}

/** Sections 3–10 of prd.md §7.3, as `##` headings in the MDX body. */
export const CASE_STUDY_SECTIONS: readonly CaseStudySection[] = [
  { heading: 'The challenge', required: true },
  { heading: 'Who uses it and how', required: true },
  { heading: 'The solution', required: true },
  { heading: 'Architecture', required: true },
  { heading: 'Process', required: true },
  // Old screens do not always exist, and not every project has a recorded walkthrough.
  { heading: 'Before and after', required: false },
  { heading: 'Results', required: true },
  { heading: 'Video walkthrough', required: false },
];

/** The same sections in `bs.mdx`, in the same order. */
export const CASE_STUDY_SECTIONS_BS: readonly CaseStudySection[] = [
  { heading: 'Izazov', required: true },
  { heading: 'Ko koristi sistem i kako', required: true },
  { heading: 'Rješenje', required: true },
  { heading: 'Arhitektura', required: true },
  { heading: 'Proces', required: true },
  { heading: 'Prije i poslije', required: false },
  { heading: 'Rezultati', required: true },
  { heading: 'Video prikaz', required: false },
];

/** The part of Astro's `MarkdownHeading` the check needs. */
export interface BodyHeading {
  depth: number;
  text: string;
}

/**
 * Throws unless the body's `##` headings are exactly the case-study sections, in order, with every
 * required one present. `###` and deeper are free. `where` names the file in the error.
 */
export function assertCaseStudySections(
  headings: readonly BodyHeading[],
  where: string,
  locale: SiteLocale = 'en',
): void {
  const sections = inLocale(locale, CASE_STUDY_SECTIONS, CASE_STUDY_SECTIONS_BS);
  const found = headings.filter((h) => h.depth === 2).map((h) => h.text.trim());
  const known = sections.map((s) => s.heading);
  const fail = (problem: string): never => {
    throw new Error(
      `${where}: ${problem} Use these ## headings in this order: ${known.join(' · ')} (optional: ${sections
        .filter((s) => !s.required)
        .map((s) => s.heading)
        .join(', ')}).`,
    );
  };

  let cursor = 0;
  for (const text of found) {
    const index = known.indexOf(text);
    if (index === -1) fail(`unknown section "## ${text}".`);
    if (index < cursor) fail(`section "## ${text}" is out of order.`);
    cursor = index + 1;
  }
  for (const section of sections) {
    if (section.required && !found.includes(section.heading)) {
      fail(`missing section "## ${section.heading}".`);
    }
  }
  if (new Set(found).size !== found.length) fail('a section heading appears twice.');
}

/**
 * A short case study (P1.WORK.04, prd.md §7.3) is one or two paragraphs plus a gallery or video, so
 * its MDX body has no `##` sections: the full-case-study structure is not forced on it, and a
 * `##` heading is almost certainly a full case study filed under the wrong `format`.
 */
export function assertShortCaseStudyBody(headings: readonly BodyHeading[], where: string): void {
  const section = headings.find((h) => h.depth === 2);
  if (section) {
    throw new Error(
      `${where}: a short case study has no "##" sections, found "## ${section.text.trim()}". ` +
        'Write one or two paragraphs plus a Gallery, or set `format: full` and use the full sections.',
    );
  }
}

/**
 * The video a project leads with: the player replaces the cover in the hero, so a video case study
 * shows the video first (flow F1, prd.md §7.3). Only `type: video` does this; an app or website may
 * still carry a `youtubeId` for a walkthrough inside the body.
 */
export function heroVideoId(project: {
  type: string;
  youtubeId?: string | undefined;
}): string | undefined {
  return project.type === 'video' ? project.youtubeId : undefined;
}

const SERVICE_LABELS: Record<ServiceSlug, string> = {
  'web-app-development': 'Web app development',
  'website-development': 'Website development',
  'promo-videos': 'Promo videos',
  'educational-videos': 'Educational videos',
  seo: 'SEO',
  'ai-integration': 'AI integration',
};

/** Service names as shown to visitors, e.g. "Web app development". */
export function serviceLabels(slugs: readonly ServiceSlug[], locale: SiteLocale = 'en'): string[] {
  const labels = inLocale(locale, SERVICE_LABELS, SERVICE_LABELS_BS);
  return slugs.map((slug) => labels[slug]);
}

/** Case study URL for a project slug. */
export function caseStudyPath(slug: string, locale: SiteLocale = 'en'): string {
  return localePath(`/work/${slug}`, locale);
}

/** Work › Project, the same list for the visible trail and the JSON-LD BreadcrumbList. */
export function caseStudyBreadcrumbs(
  title: string,
  slug: string,
  locale: SiteLocale = 'en',
): BreadcrumbItem[] {
  return [
    { name: inLocale(locale, 'Work', 'Radovi'), path: localePath('/work', locale) },
    { name: title, path: caseStudyPath(slug, locale) },
  ];
}

/** Timeline in the summary card: the duration when known, otherwise the year. */
export function summaryTimeline(duration: string | undefined, year: number): string {
  return duration ?? String(year);
}

/**
 * Drafts never reach production; dev and preview show them so a case study can be reviewed on the
 * PR preview before it is published (tech.md §5.1).
 */
export function isPublished(project: { draft: boolean }, production: boolean): boolean {
  return !production || !project.draft;
}

export interface CaseStudyGraphVideo {
  file: string;
  title: string;
  description: string;
  posterSrc: string;
  durationSeconds: number;
  addedAt: IsoDateInput;
}

export interface CaseStudyGraphProject {
  slug: string;
  title: string;
  /** Short visible project name, also used for the breadcrumb. */
  breadcrumbTitle?: string;
  summary: string;
  type: 'app' | 'website' | 'video';
  /** Cover URL as Astro serves it; a dev-only query string is stripped (JSON-LD URLs have none). */
  coverSrc: string;
  liveUrl?: string | undefined;
  youtubeId?: string | undefined;
  /** Videos hosted on this site, in page order. */
  videos?: readonly CaseStudyGraphVideo[] | undefined;
  keywords: readonly string[];
  publishedAt: IsoDateInput;
  updatedAt?: IsoDateInput | undefined;
}

export interface CaseStudyGraphTestimonial {
  quote: string;
  author: string;
  role: string;
  rating?: number | undefined;
  date?: IsoDateInput | undefined;
  /** Language of `quote` (BCP 47 code), e.g. `bs`; the review text is published verbatim. */
  lang?: string | undefined;
}

/** Drops the dev-only query string Astro adds to image URLs. */
function withoutQuery(src: string): string {
  return src.split(/[?#]/)[0] ?? src;
}

/**
 * The page's JSON-LD (P1.WORK.06, tech.md §12.2): WebSite, Person, BreadcrumbList, a WebPage whose
 * main entity is the project, the project itself (SoftwareApplication for apps, CreativeWork for
 * sites and videos), a VideoObject per video, and a Review when it has a testimonial. Nothing is
 * invented: a YouTube video has no duration (unknown) and takes the case study's publish date, one
 * hosted here has its own of both, and the review text is the testimonial verbatim.
 */
export function caseStudyGraph(
  project: CaseStudyGraphProject,
  testimonial?: CaseStudyGraphTestimonial,
  locale: SiteLocale = 'en',
): JsonLdGraph {
  const path = caseStudyPath(project.slug, locale);
  const image = withoutQuery(project.coverSrc);
  const projectId = entityId(path, 'project');

  const nodes: JsonLdNode[] = [
    webSite(),
    person(),
    breadcrumbList(
      caseStudyBreadcrumbs(project.breadcrumbTitle ?? project.title, project.slug, locale),
    ),
    webPage({
      path,
      name: project.title,
      description: project.summary,
      breadcrumb: true,
      mainEntity: projectId,
      datePublished: project.publishedAt,
      ...(project.updatedAt === undefined ? {} : { dateModified: project.updatedAt }),
    }),
    creativeWork({
      path,
      type: project.type === 'app' ? 'SoftwareApplication' : 'CreativeWork',
      name: project.title,
      description: project.summary,
      image,
      datePublished: project.publishedAt,
      ...(project.updatedAt === undefined ? {} : { dateModified: project.updatedAt }),
      ...(project.liveUrl === undefined ? {} : { liveUrl: project.liveUrl }),
      keywords: [...project.keywords],
    }),
  ];

  if (project.youtubeId !== undefined) {
    nodes.push(
      videoObject({
        path,
        source: { youtubeId: project.youtubeId },
        name:
          project.type === 'video'
            ? project.title
            : `${project.title}: ${inLocale(locale, 'video walkthrough', 'video prikaz')}`,
        description: project.summary,
        thumbnailUrl: image,
        uploadDate: project.publishedAt,
      }),
    );
  }

  for (const video of project.videos ?? []) {
    nodes.push(
      videoObject({
        path,
        source: { url: videoUrl(video.file) },
        name: `${project.title}: ${video.title}`,
        description: video.description,
        thumbnailUrl: withoutQuery(video.posterSrc),
        uploadDate: video.addedAt,
        durationSeconds: video.durationSeconds,
      }),
    );
  }

  if (testimonial !== undefined) {
    nodes.push(
      review({
        path,
        itemReviewed: projectId,
        authorName: testimonial.author,
        authorRole: testimonial.role,
        quote: testimonial.quote,
        ...(testimonial.lang === undefined ? {} : { language: testimonial.lang }),
        ...(testimonial.rating === undefined ? {} : { rating: testimonial.rating }),
        ...(testimonial.date === undefined ? {} : { datePublished: testimonial.date }),
      }),
    );
  }

  return createGraph(nodes);
}
