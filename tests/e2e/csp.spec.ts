import { expect, test, type Page } from '@playwright/test';

import { BASE_DIRECTIVES } from '../../scripts/security/csp';
import { stubTurnstile } from '../fixtures/turnstile';

// P3.SEC.02: the page CSP from the built _headers (scripts/security/csp.ts) is enforced on every
// page and blocks nothing the site itself needs, on a full load and after a ClientRouter swap. Like
// public/_headers it only exists in the built site, not in `astro dev`.
const DEV_PORT = ':4321';

// Every indexable page (sitemap) plus the 404 page. /_dev pages are not in preview deploys.
// Add every new indexable page here.
const PAGES = [
  '/',
  '/about',
  '/contact',
  '/services',
  '/process',
  '/faq',
  '/work',
  '/work/avicena',
  '/work/aps-aluminium',
  '/work/promax-home',
  '/work/aligner',
  '/lab',
  '/lab/face-scan-explained',
  '/blog',
  '/privacy',
  '/terms',
  '/impressum',
  '/this-page-does-not-exist',
] as const;

interface Violation {
  directive: string;
  blocked: string;
  source: string;
}

// Collects securitypolicyviolation events from the first byte of every document.
async function recordViolations(page: Page): Promise<() => Promise<Violation[]>> {
  await page.addInitScript(() => {
    const seen: Violation[] = [];
    Object.defineProperty(window, '__cspViolations', { value: seen });
    document.addEventListener('securitypolicyviolation', (event) => {
      seen.push({
        directive: event.effectiveDirective,
        blocked: event.blockedURI,
        source: `${event.sourceFile}:${event.lineNumber}`,
      });
    });
  });
  return () =>
    page.evaluate(() => (window as unknown as { __cspViolations: Violation[] }).__cspViolations);
}

test.describe('content security policy', () => {
  test.skip(
    ({ baseURL }) => Boolean(baseURL?.includes(DEV_PORT)),
    'the CSP is written into _headers at build, so astro dev has none',
  );

  test('every page gets the policy, without unsafe-inline or unsafe-eval for scripts', async ({
    request,
  }) => {
    for (const path of PAGES) {
      const response = await request.get(path);
      const policy = response.headers()['content-security-policy'] ?? '';
      const scriptSrc = /(?:^|;\s*)script-src ([^;]*)/.exec(policy)?.[1] ?? '';

      expect(policy, path).toContain(`default-src ${BASE_DIRECTIVES['default-src'].join(' ')}`);
      expect(policy, path).toContain("frame-ancestors 'none'");
      expect(policy, path).toContain("object-src 'none'");
      expect(scriptSrc, path).not.toBe('');
      expect(scriptSrc, path).not.toContain("'unsafe-inline'");
      expect(scriptSrc, path).not.toContain("'unsafe-eval'");
      expect(scriptSrc, path).not.toContain('data:');
      // Violations are reported to the site's own Worker (P3.SEC.03).
      expect(policy, path).toContain('report-uri /api/csp-report');
      expect(policy, path).toContain('report-to csp-endpoint');
      expect(response.headers()['reporting-endpoints'], path).toBe(
        'csp-endpoint="/api/csp-report"',
      );
    }
  });

  for (const path of PAGES) {
    test(`${path} loads without a CSP violation`, async ({ page }) => {
      const violations = await recordViolations(page);

      await page.goto(path);
      await page.waitForLoadState('load');

      expect(await violations()).toStrictEqual([]);
    });
  }

  test('ClientRouter navigation to every page causes no CSP violation', async ({ page }) => {
    const violations = await recordViolations(page);
    await page.goto('/');

    for (const path of PAGES.slice(1)) {
      // A same-origin link click is what the router intercepts; the page itself may not link to
      // every path, so a temporary link is added.
      await page.evaluate((href) => {
        const link = Object.assign(document.createElement('a'), { href });
        document.body.append(link);
        link.click();
        link.remove();
      }, path);
      await page.waitForURL(`**${path}`);
      await page.waitForLoadState('load');
    }

    expect(await violations()).toStrictEqual([]);
  });

  test('the contact form validates and renders Turnstile without a CSP violation', async ({
    page,
  }) => {
    // The stub stands in for api.js on challenges.cloudflare.com (an allowed script host), so no
    // test contacts Cloudflare.
    await stubTurnstile(page);
    const violations = await recordViolations(page);
    await page.goto('/contact');

    // An empty submit runs the shared zod schema in the browser (no eval probe, P3.SEC.02) and
    // the first interaction loads Turnstile.
    await page.locator('#contact-name').focus();
    await page.locator('form[data-contact-form] button[type="submit"]').click();
    await expect(page.locator('#contact-name')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('[data-turnstile-slot]')).toHaveAttribute(
      'data-turnstile-state',
      'ready',
    );

    expect(await violations()).toStrictEqual([]);
  });
});
