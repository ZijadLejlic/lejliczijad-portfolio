import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import FinalCta from '@/components/sections/FinalCta.astro';
import { estimatePageExists } from '@/components/sections/final-cta';

// Home final CTA (P1.HOME.10): Book a call reports its location; the Estimate link since /estimate exists.
let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

describe('estimatePageExists', () => {
  it('is true only when the /estimate page file exists', () => {
    expect(estimatePageExists(['/src/pages/index.astro'])).toBe(false);
    expect(estimatePageExists(['/src/pages/estimate.astro'])).toBe(true);
    expect(estimatePageExists(['/src/pages/estimate/index.astro'])).toBe(true);
  });
});

describe('FinalCta', () => {
  it('renders one h2 and a tracked Book a call link, and a link to the calculator', async () => {
    const html = await container.renderToString(FinalCta);
    expect(html.match(/<h2/g)).toHaveLength(1);
    expect(html).toContain('data-track="cta_book_call_click"');
    expect(html).toContain('data-track-location="final-cta"');
    expect(html.match(/<a /g)).toHaveLength(2);
    expect(html).toContain('href="/estimate"');
  });
});
