import { describe, expect, it } from 'vitest';

import workflow from '../../../.github/workflows/deploy.yml?raw';
import astroConfig from '../../../astro.config.ts?raw';

describe('production smoke test', () => {
  it('expects the same short SHA that /api/health reports', () => {
    const reported = /sha\.slice\(0, (\d+)\)/.exec(astroConfig)?.[1];
    const expected = /--arg sha "\$\{GITHUB_SHA::(\d+)\}"/.exec(workflow)?.[1];

    expect(reported).toBeDefined();
    expect(expected).toBe(reported);
  });
});
