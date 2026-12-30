import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  changedUrls,
  fetchPages,
  findKey,
  parseSitemap,
  submit,
  type Fetch,
} from '../../scripts/seo/indexnow.ts';
import workflow from '../../.github/workflows/deploy.yml?raw';

const SITE = 'https://example.com';
const KEY = 'a'.repeat(32);
const publicDir = fileURLToPath(new URL('../../public', import.meta.url));

const urlset = (entries: string): string => `<?xml version="1.0"?><urlset>${entries}</urlset>`;

describe('parseSitemap', () => {
  it('reads each URL with its lastmod, or an empty one', () => {
    const xml = urlset(
      '<url><loc>https://example.com/a?x=1&amp;y=2</loc><lastmod>2027-01-01T00:00:00.000Z</lastmod></url>' +
        '<url><loc>https://example.com/b</loc></url>',
    );

    expect(parseSitemap(xml)).toEqual({
      'https://example.com/a?x=1&y=2': '2027-01-01T00:00:00.000Z',
      'https://example.com/b': '',
    });
  });
});

describe('changedUrls', () => {
  it('lists added, updated and removed pages, not unchanged ones', () => {
    const before = { '/same': '1', '/updated': '1', '/removed': '1', '/undated': '' };
    const after = { '/same': '1', '/updated': '2', '/added': '', '/undated': '' };

    expect(changedUrls(before, after)).toEqual(['/added', '/removed', '/updated']);
  });
});

describe('fetchPages', () => {
  const answer =
    (files: Record<string, string>): Fetch =>
    (url) =>
      Promise.resolve(url in files ? new Response(files[url]) : new Response('', { status: 404 }));
  const index = `<sitemapindex><sitemap><loc>${SITE}/sitemap-0.xml</loc></sitemap></sitemapindex>`;

  it('follows the sitemap index', async () => {
    const fetcher = answer({
      [`${SITE}/sitemap-index.xml`]: index,
      [`${SITE}/sitemap-0.xml`]: urlset(`<url><loc>${SITE}/</loc></url>`),
    });

    await expect(fetchPages(SITE, fetcher)).resolves.toEqual({ [`${SITE}/`]: '' });
  });

  it('throws when a part is missing or empty, so nothing looks removed', async () => {
    const missing = answer({ [`${SITE}/sitemap-index.xml`]: index });
    const empty = answer({
      [`${SITE}/sitemap-index.xml`]: index,
      [`${SITE}/sitemap-0.xml`]: urlset(''),
    });

    await expect(fetchPages(SITE, missing)).rejects.toThrow('answered 404');
    await expect(fetchPages(SITE, empty)).rejects.toThrow('lists no URLs');
  });
});

describe('submit', () => {
  const record = (status: number) => {
    const bodies: unknown[] = [];
    const fetcher: Fetch = (_url, init) => {
      bodies.push(JSON.parse(init?.body as string));
      return Promise.resolve(new Response(null, { status }));
    };
    return { bodies, fetcher };
  };

  it('posts the host, the key and where to verify it', async () => {
    const { bodies, fetcher } = record(202);

    await submit([`${SITE}/blog/new`], KEY, SITE, fetcher);

    expect(bodies).toEqual([
      {
        host: 'example.com',
        key: KEY,
        keyLocation: `${SITE}/${KEY}.txt`,
        urlList: [`${SITE}/blog/new`],
      },
    ]);
  });

  it('splits a list over the protocol limit', async () => {
    const { bodies, fetcher } = record(200);

    await submit(Array.from({ length: 10_001 }, String), KEY, SITE, fetcher);

    expect(bodies).toHaveLength(2);
  });

  it('fails when the submission is refused', async () => {
    await expect(submit([SITE], KEY, SITE, record(403).fetcher)).rejects.toThrow('403');
  });
});

describe('key file', () => {
  it('is served from the site root and contains its own name', () => {
    const key = findKey(publicDir);

    expect(readFileSync(`${publicDir}/${key}.txt`, 'utf8')).toBe(key);
  });
});

describe('deploy workflow', () => {
  it('snapshots before the deploy and pings after the smoke test, without failing it', () => {
    const positions = [
      'indexnow.ts snapshot',
      'cf deploy --prebuilt --message',
      'name: Smoke test production',
      'indexnow.ts ping',
    ].map((step) => workflow.indexOf(step));

    expect(positions).not.toContain(-1);
    expect(positions).toEqual(positions.toSorted((a, b) => a - b));
    expect(workflow.match(/continue-on-error: true/g)).toHaveLength(2);
  });
});
