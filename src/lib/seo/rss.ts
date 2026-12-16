// RSS 2.0 feed of the blog (P2.BLOG.03, tech.md §12). Pure: src/pages/rss.xml.ts gathers the posts
// and renders their bodies, everything below only turns data into XML so unit tests need no build.
// No feed package on purpose: the format is small and a dependency would need an ADR (AGENTS.md §11).

import { site } from '@/data/site';

export const RSS_PATH = '/rss.xml';
export const RSS_TITLE = `${site.name}: Blog`;
export const RSS_MIME = 'application/rss+xml; charset=utf-8';

export interface RssItem {
  title: string;
  /** Root-relative path, e.g. `/blog/my-post`. */
  path: string;
  description: string;
  /** Rendered article body (HTML); root-relative URLs are made absolute here. */
  html: string;
  publishedAt: Date;
  /** Category names (post tags). */
  tags: string[];
}

export interface RssInput {
  siteUrl: string;
  title: string;
  description: string;
  items: RssItem[];
}

const XML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

// XML 1.0 forbids most control characters, even escaped; they can only appear by accident.
// eslint-disable-next-line no-control-regex -- the point of the pattern is to match them
const XML_INVALID = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

export function escapeXml(value: string): string {
  return value.replace(XML_INVALID, '').replace(/[&<>"']/g, (char) => XML_ESCAPES[char] ?? char);
}

/** CDATA cannot contain its own terminator, so `]]>` is split across two sections. */
export function cdata(value: string): string {
  return `<![CDATA[${value.replace(XML_INVALID, '').replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;
}

/** RFC 822 date, always UTC (frontmatter dates are plain days). */
export function rfc822(date: Date): string {
  return date.toUTCString();
}

/**
 * Readers show the body outside the site, so `href="/x"` and `src="/_astro/y.avif"` must be
 * absolute. Protocol-relative (`//host`) and fragment-only links are left alone.
 */
export function absolutizeHtml(html: string, siteUrl: string): string {
  return html.replace(/(\s(?:href|src))="\/(?!\/)([^"]*)"/g, `$1="${siteUrl}/$2"`);
}

export function buildRssXml({ siteUrl, title, description, items }: RssInput): string {
  const ordered = [...items].sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  const newest = ordered[0];
  const body = ordered.map((item) => {
    const link = `${siteUrl}${item.path}`;
    return [
      '    <item>',
      `      <title>${escapeXml(item.title)}</title>`,
      `      <link>${escapeXml(link)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
      `      <pubDate>${rfc822(item.publishedAt)}</pubDate>`,
      `      <description>${escapeXml(item.description)}</description>`,
      ...item.tags.map((tag) => `      <category>${escapeXml(tag)}</category>`),
      `      <content:encoded>${cdata(absolutizeHtml(item.html, siteUrl))}</content:encoded>`,
      '    </item>',
    ].join('\n');
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">',
    '  <channel>',
    `    <title>${escapeXml(title)}</title>`,
    `    <link>${escapeXml(`${siteUrl}/blog`)}</link>`,
    `    <description>${escapeXml(description)}</description>`,
    '    <language>en-us</language>',
    ...(newest ? [`    <lastBuildDate>${rfc822(newest.publishedAt)}</lastBuildDate>`] : []),
    `    <atom:link href="${escapeXml(`${siteUrl}${RSS_PATH}`)}" rel="self" type="application/rss+xml" />`,
    ...body,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
