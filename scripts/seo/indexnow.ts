// IndexNow ping after a production deploy (tech.md §12.3, P2.BLOG.09): tells Bing, Yandex and the
// other participating engines which pages were added, changed or removed. Google does not take part.
//
// What changed is read from the sitemap, whose `lastmod` comes from git (P1.SEO.01): `snapshot`
// saves the live sitemap before the deploy and `ping` compares it with the live one after it. A
// deploy that changes no page content therefore submits nothing.
//
// The key is public by design: it only proves that whoever submits can put a file on this host. It
// lives in `public/<key>.txt`, which is the single place it is written down.
//
// Usage: node scripts/seo/indexnow.ts snapshot|ping <file>

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { site } from '../../src/data/site.ts';

/** The shared endpoint: a submission here reaches every participating engine. */
const ENDPOINT = 'https://api.indexnow.org/indexnow';
/** Protocol limit per request. */
const MAX_URLS = 10_000;
const REQUEST_TIMEOUT_MS = 20_000;
/** 200 = accepted, 202 = accepted and the key is still being verified. */
const ACCEPTED_STATUS: ReadonlySet<number> = new Set([200, 202]);
/** 32 hex characters, so no other text file in `public/` can be mistaken for the key. */
const KEY_FILE = /^([0-9a-f]{32})\.txt$/;

/** Page URL → `lastmod` (empty when the sitemap gives none). */
export type Pages = Record<string, string>;

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const decodeXml = (value: string): string => value.replaceAll('&amp;', '&');

export function parseSitemap(xml: string): Pages {
  const pages: Pages = {};
  for (const [, entry = ''] of xml.matchAll(/<(?:url|sitemap)>([\s\S]*?)<\/(?:url|sitemap)>/g)) {
    const loc = /<loc>([^<]+)<\/loc>/.exec(entry)?.[1];
    if (loc) pages[decodeXml(loc)] = /<lastmod>([^<]+)<\/lastmod>/.exec(entry)?.[1] ?? '';
  }
  return pages;
}

/** Added, updated and removed pages: the protocol accepts all three. */
export function changedUrls(before: Pages, after: Pages): string[] {
  const addedOrUpdated = Object.keys(after).filter((url) => before[url] !== after[url]);
  const removed = Object.keys(before).filter((url) => !(url in after));
  return [...addedOrUpdated, ...removed].sort();
}

/** Every page of the live sitemap. Throws rather than return a partial list. */
export async function fetchPages(siteUrl: string, fetcher: Fetch = fetch): Promise<Pages> {
  const read = async (url: string): Promise<Pages> => {
    const response = await fetcher(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    const pages = parseSitemap(await response.text());
    if (Object.keys(pages).length === 0) throw new Error(`${url} lists no URLs`);
    return pages;
  };

  const parts = await read(new URL('/sitemap-index.xml', siteUrl).href);
  const pages: Pages = {};
  for (const part of Object.keys(parts)) Object.assign(pages, await read(part));
  return pages;
}

export function findKey(publicDir: string): string {
  const keys = readdirSync(publicDir).flatMap((name) => KEY_FILE.exec(name)?.[1] ?? []);
  const [key] = keys;
  if (!key || keys.length > 1) throw new Error(`Expected one key file in ${publicDir}`);
  return key;
}

export async function submit(
  urls: readonly string[],
  key: string,
  siteUrl: string,
  fetcher: Fetch = fetch,
): Promise<void> {
  const { host, origin } = new URL(siteUrl);
  for (let start = 0; start < urls.length; start += MAX_URLS) {
    const response = await fetcher(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host,
        key,
        keyLocation: `${origin}/${key}.txt`,
        urlList: urls.slice(start, start + MAX_URLS),
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!ACCEPTED_STATUS.has(response.status)) {
      throw new Error(`IndexNow answered ${response.status}`);
    }
  }
}

async function main([command, file]: string[]): Promise<void> {
  if ((command !== 'snapshot' && command !== 'ping') || !file) {
    throw new Error('Usage: node scripts/seo/indexnow.ts snapshot|ping <file>');
  }
  if (command === 'snapshot') {
    writeFileSync(file, JSON.stringify(await fetchPages(site.url)));
    return;
  }
  // No snapshot means "unknown", not "everything is new": the read throws and nothing is sent.
  const before = JSON.parse(readFileSync(file, 'utf8')) as Pages;
  const urls = changedUrls(before, await fetchPages(site.url));
  if (urls.length === 0) {
    console.log('IndexNow: no page changed, nothing to submit.');
    return;
  }
  const publicDir = fileURLToPath(new URL('../../public', import.meta.url));
  await submit(urls, findKey(publicDir), site.url);
  console.log(`IndexNow: submitted ${urls.length} URL(s):\n${urls.join('\n')}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2));
}
