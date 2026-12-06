import { describe, expect, it } from 'vitest';

import { buildRobotsTxt } from '@/lib/seo/robots';

const siteUrl = 'https://lejliczijad.com';

describe('buildRobotsTxt', () => {
  it('allows crawling in production, keeps crawlers off /api and links the sitemap index', () => {
    const body = buildRobotsTxt({ production: true, siteUrl });
    expect(body).toContain('User-agent: *\nAllow: /\n');
    expect(body).toContain('Disallow: /api/');
    expect(body).toContain(`Sitemap: ${siteUrl}/sitemap-index.xml`);
    expect(body.endsWith('\n')).toBe(true);
  });

  it('blocks everything outside production and does not advertise a sitemap', () => {
    const body = buildRobotsTxt({ production: false, siteUrl });
    expect(body).toBe('User-agent: *\nDisallow: /\n');
    expect(body).not.toContain('Sitemap');
    expect(body).not.toContain('Allow');
  });
});
