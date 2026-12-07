import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';

import {
  LOGO_HEIGHT_PX,
  logoSize,
  validateLogos,
  type MarqueeLogo,
} from '@/components/ui/logo-marquee';
import LogoMarquee from '@/components/ui/LogoMarquee.astro';
import wide from '../../fixtures/logos/demo-one.svg';
import square from '../../fixtures/logos/demo-four.svg';

const logos: MarqueeLogo[] = [
  { name: 'Demo One', src: wide },
  { name: 'Demo Four', src: square, href: 'https://example.com' },
];

describe('logo-marquee helpers', () => {
  it('keeps the logo ratio at a fixed rendered height', () => {
    expect(logoSize({ width: 150, height: 40 }, 'a')).toEqual({
      width: 150,
      height: LOGO_HEIGHT_PX,
    });
    expect(logoSize({ width: 40, height: 40 }, 'a')).toEqual({ width: 40, height: LOGO_HEIGHT_PX });
    expect(logoSize({ width: 300, height: 100 }, 'a').width).toBe(120);
    expect(() => logoSize({ width: 0, height: 40 }, 'a')).toThrow(/usable width/);
  });

  it('rejects an empty list, a nameless or repeated logo and a non-https link', () => {
    expect(() => validateLogos([])).toThrow(/at least one/);
    expect(() => validateLogos([{ name: ' ', src: wide }])).toThrow(/name/);
    expect(() =>
      validateLogos([
        { name: 'Acme', src: wide },
        { name: 'acme', src: square },
      ]),
    ).toThrow(/twice/);
    expect(() => validateLogos([{ name: 'Acme', src: wide, href: 'http://acme.com' }])).toThrow(
      /https/,
    );
    // Built at runtime so the no-script-url lint rule does not flag the fixture.
    const scriptUrl = `${'java'}script:alert(1)`;
    expect(() => validateLogos([{ name: 'Acme', src: wide, href: scriptUrl }])).toThrow(/https/);
    expect(validateLogos(logos)).toBe(logos);
  });
});

describe('LogoMarquee', () => {
  async function render(props: Record<string, unknown> = {}): Promise<string> {
    const container = await AstroContainer.create();
    return container.renderToString(LogoMarquee, {
      props: { logos, label: 'Clients', ...props },
    });
  }

  it('renders the real list first and a hidden, inert copy second', async () => {
    const html = await render();
    const groups = html.split('<ul').slice(1);

    expect(groups).toHaveLength(2);
    expect(groups[0]).toContain('aria-label="Clients"');
    expect(groups[0]).not.toContain('aria-hidden');
    expect(groups[1]).toContain('aria-hidden="true"');
    expect(groups[1]).toMatch(/\binert\b/);
  });

  it('names logos by client in the list and leaves the copy decorative and link-free', async () => {
    const html = await render();
    const [, list = '', copy = ''] = html.split('<ul');

    expect(list).toContain('alt="Demo One"');
    expect(list).toContain('alt="Demo Four"');
    expect(copy).not.toContain('alt="Demo');
    expect((copy.match(/\balt(?:="")?(?=[\s>])/g) ?? []).length).toBe(logos.length);
    expect(copy).not.toContain('<a ');
  });

  it('opens a linked logo safely in a new tab with a spoken hint', async () => {
    const html = await render();

    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('(opens in a new tab)');
    expect((html.match(/<a /g) ?? []).length).toBe(1);
  });

  it('reserves the real size of every logo and has no script', async () => {
    const html = await render();

    expect(html).toContain(`height="${LOGO_HEIGHT_PX}"`);
    expect(html).toContain('width="150"');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('style=');
  });

  it('fails the build without a label', async () => {
    await expect(render({ label: '  ' })).rejects.toThrow(/label/);
  });
});
