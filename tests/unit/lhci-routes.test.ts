import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { isSitemapPage } from '@/lib/seo/sitemap';

import { auditedRoutes } from '../../scripts/checks/lhci';

const dir = mkdtempSync(join(tmpdir(), 'lhci-'));
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('auditedRoutes', () => {
  it('audits every page except 404, dev pages and an empty blog, which are noindex', () => {
    for (const file of [
      'index.html',
      '404.html',
      'blog.html',
      '_dev/ui.html',
      'work/limont.html',
    ]) {
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), '');
    }
    const blog = isSitemapPage('https://example.com/blog') ? ['/blog'] : [];
    expect(auditedRoutes(dir)).toEqual([...blog, '/', '/work/limont']);
  });
});
