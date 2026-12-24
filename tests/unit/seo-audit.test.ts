import { describe, expect, it } from 'vitest';

import { audit, crawl, internalPath, parsePage } from '../../scripts/checks/seo-audit';

const BASE = 'https://lejliczijad.com';
const DESCRIPTION = 'd'.repeat(150);

function page(path: string, links: string[], extra: { title?: string; robots?: string } = {}) {
  return `<head><title>${extra.title ?? `Page ${path}`}</title>
    <meta name="description" content="${DESCRIPTION}${path}">
    <meta name="robots" content="${extra.robots ?? 'index,follow'}">
    <link rel="canonical" href="${BASE}${path}"></head>
    <body><main>${path}${links.map((link) => `<a href="${link}">x</a>`).join('')}</main></body>`;
}

function site(pages: Record<string, string>, sitemap: string[], redirects = {}) {
  const redirect: Record<string, string> = redirects;
  return (url: string) => {
    const { pathname } = new URL(url);
    const xml = (locs: string[]) =>
      new Response(locs.map((loc) => `<loc>${BASE}${loc}</loc>`).join(''));
    if (pathname === '/sitemap-index.xml') return Promise.resolve(xml(['/sitemap-0.xml']));
    if (pathname === '/sitemap-0.xml') return Promise.resolve(xml(sitemap));
    const location = redirect[pathname];
    if (location)
      return Promise.resolve(new Response(null, { status: 301, headers: { location } }));
    const body = pages[pathname];
    return Promise.resolve(
      new Response(body ?? '', {
        status: body === undefined ? 404 : 200,
        headers: { 'content-type': 'text/html' },
      }),
    );
  };
}

const run = async (fetcher: ReturnType<typeof site>) => audit(await crawl(BASE, fetcher));

describe('internalPath', () => {
  it('keeps the path as written and drops external links and fragments', () => {
    expect(internalPath('/work/?a=1#b', '/', BASE)).toBe('/work/');
    expect(internalPath(`${BASE}/faq`, '/', 'http://localhost:4321')).toBe('/faq');
    expect(internalPath('https://github.com/x', '/', BASE)).toBeUndefined();
    expect(internalPath('mailto:a@b.co', '/', BASE)).toBeUndefined();
    expect(internalPath('#main', '/', BASE)).toBeUndefined();
  });
});

describe('parsePage', () => {
  it('decodes entities and ignores markup inside scripts', () => {
    const parsed = parsePage(
      '<head><title>A &amp; B</title></head><script>"<a href=/no>"</script><a href="/yes">y</a>',
      '/',
      BASE,
    );
    expect(parsed.titles).toEqual(['A & B']);
    expect(parsed.links).toEqual(['/yes']);
  });
});

describe('audit', () => {
  it('passes a sound site', async () => {
    const pages = {
      '/': page('/', ['/a', '/b']),
      '/a': page('/a', ['/', '/b']),
      '/b': page('/b', ['/', '/a']),
    };
    expect(await run(site(pages, ['/', '/a', '/b']))).toEqual({ errors: [], warnings: [] });
  });

  it('reports broken and redirecting links, orphans and sitemap gaps', async () => {
    const pages = {
      '/': page('/', ['/gone', '/old', '/a']),
      '/a': page('/a', []),
      '/orphan': page('/orphan', []),
    };
    const { errors } = await run(site(pages, ['/', '/orphan'], { '/old': '/a' }));
    expect(errors).toEqual(
      expect.arrayContaining([
        '/gone: status 404 (linked from /)',
        '/old: redirects to /a (linked from /)',
        '/a: indexable page is missing from the sitemap',
        '/orphan: orphan, no link path from /',
      ]),
    );
  });

  it('reports duplicate titles, long titles and noindex pages in the sitemap', async () => {
    const title = 't'.repeat(61);
    const pages = {
      '/': page('/', ['/a', '/b', '/c']),
      '/a': page('/a', [], { title }),
      '/b': page('/b', [], { title }),
      '/c': page('/c', [], { robots: 'noindex' }),
    };
    const { errors, warnings } = await run(site(pages, ['/', '/a', '/b', '/c']));
    expect(errors).toContain('duplicate title: /a, /b');
    expect(errors).toContain('/c: noindex page is in the sitemap');
    expect(warnings).toContain('/a: title is 61 characters');
  });
});
