import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import SkipLink from '@/components/layout/SkipLink.astro';
import {
  MAIN_CONTENT_ID,
  SKIP_LINK_LABEL,
  mainContentAttributes,
} from '@/components/layout/skip-link';

// Rendered output of SkipLink (P1.DS.25).
let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

describe('SkipLink', () => {
  it('links to the main content with the default label', async () => {
    const html = await container.renderToString(SkipLink);
    expect(html).toContain(`href="#${MAIN_CONTENT_ID}"`);
    expect(html).toContain(SKIP_LINK_LABEL);
    expect(html).toContain('class="skip-link');
  });

  it('accepts another target and a custom label', async () => {
    const html = await container.renderToString(SkipLink, {
      props: { target: 'results' },
      slots: { default: 'Skip to results' },
    });
    expect(html).toContain('href="#results"');
    expect(html).toContain('Skip to results');
    expect(html).not.toContain(SKIP_LINK_LABEL);
  });

  it('is a plain link: no tabindex, no aria-hidden', async () => {
    const html = await container.renderToString(SkipLink);
    expect(html).not.toContain('tabindex');
    expect(html).not.toContain('aria-hidden');
  });
});

describe('mainContentAttributes', () => {
  it('matches the link target and is focusable by script only', () => {
    expect(mainContentAttributes.id).toBe(MAIN_CONTENT_ID);
    expect(mainContentAttributes.tabindex).toBe(-1);
  });
});
