import { describe, expect, it } from 'vitest';

import { site } from '@/data/site';
import { buildLlmsTxt, pageExists } from '@/lib/seo/llms-txt';
import { buildSecurityTxt, SECURITY_ADVISORY_URL } from '@/lib/seo/security-txt';

describe('buildSecurityTxt', () => {
  const body = buildSecurityTxt({
    siteUrl: site.url,
    email: site.email,
    now: new Date('2026-12-08T10:20:30.456Z'),
  });

  it('has the RFC 9116 required fields and a canonical URL', () => {
    expect(body).toContain(`Contact: mailto:${site.email}\n`);
    expect(body).toContain(`Contact: ${SECURITY_ADVISORY_URL}\n`);
    expect(body).toContain(`Canonical: ${site.url}/.well-known/security.txt\n`);
    expect(body.endsWith('\n')).toBe(true);
  });

  it('expires 364 days after the build, in UTC without milliseconds', () => {
    expect(body).toContain('Expires: 2027-12-07T10:20:30Z\n');
  });
});

describe('pageExists', () => {
  const files = ['/src/pages/index.astro', '/src/pages/work/index.astro', '/src/pages/about.astro'];

  it('matches flat and folder pages and ignores everything else', () => {
    expect(pageExists('/', files)).toBe(true);
    expect(pageExists('/work', files)).toBe(true);
    expect(pageExists('/about', files)).toBe(true);
    expect(pageExists('/blog', files)).toBe(false);
    expect(pageExists('/work/avicena', ['/src/pages/work/[slug].astro'])).toBe(false);
  });
});

describe('buildLlmsTxt', () => {
  it('lists only pages that exist and always gives the contact options', () => {
    const body = buildLlmsTxt({ site, routeFiles: ['/src/pages/index.astro'] });
    expect(body.startsWith(`# ${site.name}\n\n> `)).toBe(true);
    expect(body).toContain(`- [Home](${site.url}): `);
    expect(body).not.toContain('/work');
    expect(body).toContain(`- Email: ${site.email}`);
    expect(body).toContain(site.cal.intro);
    expect(body.endsWith('\n')).toBe(true);
  });

  it('omits the pages section when no page exists', () => {
    expect(buildLlmsTxt({ site, routeFiles: [] })).not.toContain('## Pages');
  });
});
