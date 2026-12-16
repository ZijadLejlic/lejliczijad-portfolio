import { describe, expect, it } from 'vitest';

import { absolutizeHtml, buildRssXml, cdata, escapeXml, type RssItem } from '@/lib/seo/rss';

const SITE = 'https://lejliczijad.com';

const item = (overrides: Partial<RssItem> = {}): RssItem => ({
  title: 'Costs & "quotes" <b>',
  path: '/blog/web-app-cost',
  description: 'What a custom web app costs.',
  html: '<p>Hello <a href="/work/avicena">Avicena</a></p>',
  publishedAt: new Date('2026-12-10T00:00:00Z'),
  tags: ['web-apps', 'pricing'],
  ...overrides,
});

const build = (items: RssItem[]) =>
  buildRssXml({ siteUrl: SITE, title: 'Blog', description: 'Desc', items });

describe('escapeXml and cdata', () => {
  it('escapes the five XML characters and drops invalid control characters', () => {
    expect(escapeXml(`a&b<c>"d"'e'\u0001`)).toBe('a&amp;b&lt;c&gt;&quot;d&quot;&apos;e&apos;');
  });

  it('splits a CDATA terminator so the body cannot end the section early', () => {
    expect(cdata('x]]>y')).toBe('<![CDATA[x]]]]><![CDATA[>y]]>');
  });
});

describe('absolutizeHtml', () => {
  it('makes root-relative href and src absolute and leaves other URLs alone', () => {
    const out = absolutizeHtml(
      '<a href="/a">1</a><img src="/_astro/x.avif"><a href="//cdn.test/y">2</a><a href="#top">3</a><a href="https://z.test/">4</a>',
      SITE,
    );
    expect(out).toContain(`href="${SITE}/a"`);
    expect(out).toContain(`src="${SITE}/_astro/x.avif"`);
    expect(out).toContain('href="//cdn.test/y"');
    expect(out).toContain('href="#top"');
    expect(out).toContain('href="https://z.test/"');
  });
});

describe('buildRssXml', () => {
  it('is an RSS 2.0 document with a self link and absolute item URLs', () => {
    const xml = build([item()]);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain(`<atom:link href="${SITE}/rss.xml" rel="self"`);
    expect(xml).toContain(`<link>${SITE}/blog/web-app-cost</link>`);
    expect(xml).toContain(`<guid isPermaLink="true">${SITE}/blog/web-app-cost</guid>`);
    expect(xml).toContain('<pubDate>Thu, 10 Dec 2026 00:00:00 GMT</pubDate>');
  });

  it('escapes the title and carries the full body in content:encoded with absolute links', () => {
    const xml = build([item()]);
    expect(xml).toContain('<title>Costs &amp; &quot;quotes&quot; &lt;b&gt;</title>');
    expect(xml).toContain(
      `<content:encoded><![CDATA[<p>Hello <a href="${SITE}/work/avicena">Avicena</a></p>]]></content:encoded>`,
    );
    expect(xml).toContain('<category>pricing</category>');
  });

  it('lists the newest post first and dates the channel by it', () => {
    const xml = build([
      item({ path: '/blog/old', publishedAt: new Date('2026-01-01T00:00:00Z') }),
      item({ path: '/blog/new', publishedAt: new Date('2026-12-10T00:00:00Z') }),
    ]);
    expect(xml.indexOf('/blog/new')).toBeLessThan(xml.indexOf('/blog/old'));
    expect(xml).toContain('<lastBuildDate>Thu, 10 Dec 2026 00:00:00 GMT</lastBuildDate>');
  });

  it('is still a valid, empty channel before the first post exists', () => {
    const xml = build([]);
    expect(xml).not.toContain('<item>');
    expect(xml).not.toContain('lastBuildDate');
    expect(xml).toContain('</channel>');
  });
});
