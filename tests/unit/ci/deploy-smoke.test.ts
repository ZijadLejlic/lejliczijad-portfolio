import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import workflow from '../../../.github/workflows/deploy.yml?raw';
import astroConfig from '../../../astro.config.ts?raw';

// Read from disk: Vite refuses to serve wrangler.jsonc as a `?raw` module.
const wranglerConfig = readFileSync(new URL('../../../wrangler.jsonc', import.meta.url), 'utf8');

describe('production smoke test', () => {
  it('expects the same short SHA that /api/health reports', () => {
    const reported = /sha\.slice\(0, (\d+)\)/.exec(astroConfig)?.[1];
    const expected = /--arg sha "\$\{GITHUB_SHA::(\d+)\}"/.exec(workflow)?.[1];

    expect(reported).toBeDefined();
    expect(expected).toBe(reported);
  });

  // With workers.dev off, `wrangler deploy` prints no URL, so the check must know the address.
  it('checks the custom domain, the only production address (P1.QA.10)', () => {
    expect(wranglerConfig).toMatch(/^\s*"workers_dev": false,$/m);
    expect(wranglerConfig).toMatch(/^\s*"preview_urls": true,$/m);
    expect(workflow).toContain('PUBLIC_SITE_URL: https://lejliczijad.com');
    expect(workflow).toContain('BASE_URL: ${{ env.PUBLIC_SITE_URL }}');
  });
});
