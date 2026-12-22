import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import Picture from '@/components/media/Picture.astro';
import {
  resolveFallbackFormat,
  PICTURE_WIDTHS,
  resolveAlt,
  resolveLoading,
  resolveSizing,
} from '@/components/media/picture';

import avatar from '../../fixtures/case-study/images/avatar.png';
import dashboard from '../../fixtures/case-study/images/screen-dashboard.png';
import logo from '../../fixtures/logos/demo-one.svg';

// Shared Picture wrapper (P1.DS.23): the rules that fail the build, and the markup it renders.
const NAME = 'Picture "test"';
const SIZES = '(min-width: 48em) 50vw, 100vw';

describe('resolveAlt', () => {
  it('returns trimmed descriptive alt text', () => {
    expect(resolveAlt({ alt: '  Booking calendar  ' }, NAME)).toBe('Booking calendar');
  });

  it('rejects a missing or blank alt unless the image is decorative', () => {
    expect(() => resolveAlt({ alt: '' }, NAME)).toThrow(/alt is required/);
    expect(() => resolveAlt({ alt: '   ' }, NAME)).toThrow(/alt is required/);
  });

  it('accepts an empty alt only for a decorative image', () => {
    expect(resolveAlt({ alt: '', decorative: true }, NAME)).toBe('');
    expect(() => resolveAlt({ alt: 'A dot', decorative: true }, NAME)).toThrow(/alt=""/);
  });

  it('rejects alt that announces the image or is a file name', () => {
    expect(() => resolveAlt({ alt: 'Image of a dashboard' }, NAME)).toThrow(/image of/);
    expect(() => resolveAlt({ alt: 'a picture showing the form' }, NAME)).toThrow(/picture of/);
    expect(() => resolveAlt({ alt: 'screen-dashboard.png' }, NAME)).toThrow(/file name/);
  });

  it('allows words that only contain the banned ones', () => {
    expect(resolveAlt({ alt: 'Imagery from the booking flow' }, NAME)).toContain('Imagery');
  });
});

describe('resolveSizing', () => {
  it('requires sizes for a fluid image', () => {
    expect(() => resolveSizing({}, NAME)).toThrow(/sizes is required/);
    expect(() => resolveSizing({ sizes: '  ' }, NAME)).toThrow(/sizes is required/);
  });

  it('defaults to the standard widths, sorted', () => {
    expect(resolveSizing({ sizes: SIZES }, NAME)).toEqual({
      kind: 'fluid',
      widths: [...PICTURE_WIDTHS],
      sizes: SIZES,
    });
    expect(resolveSizing({ sizes: SIZES, widths: [800, 400] }, NAME)).toMatchObject({
      widths: [400, 800],
    });
  });

  it('rejects invalid widths', () => {
    expect(() => resolveSizing({ sizes: SIZES, widths: [] }, NAME)).toThrow(/widths/);
    expect(() => resolveSizing({ sizes: SIZES, widths: [0] }, NAME)).toThrow(/widths/);
    expect(() => resolveSizing({ sizes: SIZES, widths: [480.5] }, NAME)).toThrow(/widths/);
  });

  it('resolves a fixed-size image with default densities', () => {
    expect(resolveSizing({ width: 56, height: 56 }, NAME)).toEqual({
      kind: 'fixed',
      width: 56,
      height: 56,
      densities: [1, 2],
    });
  });

  it('rejects half a fixed size and mixed modes', () => {
    expect(() => resolveSizing({ width: 56 }, NAME)).toThrow(/together/);
    expect(() => resolveSizing({ width: 56, height: 56, sizes: SIZES }, NAME)).toThrow(/densities/);
    expect(() => resolveSizing({ width: 56, height: 56, widths: [56] }, NAME)).toThrow(/densities/);
    expect(() => resolveSizing({ sizes: SIZES, densities: [1] }, NAME)).toThrow(/fixed/);
    expect(() => resolveSizing({ width: -1, height: 56 }, NAME)).toThrow(/positive/);
  });
});

describe('resolveLoading', () => {
  it('is lazy by default and eager with high priority for the LCP image', () => {
    expect(resolveLoading({})).toEqual({
      loading: 'lazy',
      decoding: 'async',
      fetchpriority: 'auto',
    });
    expect(resolveLoading({ priority: true })).toEqual({
      loading: 'eager',
      decoding: 'sync',
      fetchpriority: 'high',
    });
  });
});

describe('Picture component', () => {
  let container: AstroContainer;

  beforeAll(async () => {
    container = await AstroContainer.create();
  });

  it('renders AVIF and WebP sources, alt, lazy loading, sizes and the placeholder hook', async () => {
    const html = await container.renderToString(Picture, {
      props: { src: dashboard, alt: 'Booking screen', sizes: SIZES },
    });
    expect(html).toContain('type="image/avif"');
    expect(html).toContain('type="image/webp"');
    expect(html).toContain('alt="Booking screen"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
    expect(html).toContain(`sizes="${SIZES}"`);
    expect(html).toContain('class="picture"');
    expect(html).toContain('data-placeholder');
    expect(html).toMatch(/width="\d+"/);
    expect(html).toMatch(/height="\d+"/);
  });

  it('marks the LCP image eager and high priority', async () => {
    const html = await container.renderToString(Picture, {
      props: { src: dashboard, alt: 'Booking screen', sizes: SIZES, priority: true },
    });
    expect(html).toContain('loading="eager"');
    expect(html).toContain('fetchpriority="high"');
    expect(html).not.toContain('loading="lazy"');
  });

  it('can switch the placeholder off and keeps a caller class', async () => {
    const html = await container.renderToString(Picture, {
      props: {
        src: dashboard,
        alt: 'Booking screen',
        sizes: SIZES,
        placeholder: false,
        class: 'x',
      },
    });
    expect(html).not.toContain('data-placeholder');
    expect(html).toContain('picture x');
  });

  it('renders a decorative fixed-size image with an empty alt', async () => {
    const html = await container.renderToString(Picture, {
      props: { src: avatar, alt: '', decorative: true, width: 56, height: 56 },
    });
    // Astro serializes an empty alt as a bare attribute, which HTML reads as alt="".
    expect(html).toMatch(/ alt (?!=)/);
    expect(html).toContain('width="56"');
    expect(html).toContain('height="56"');
  });

  it('passes an SVG through unchanged: a plain img, no AVIF or WebP sources', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Picture, {
      props: { src: logo, alt: 'Demo One', width: 150, height: 40, placeholder: false },
    });

    expect(html).toContain('alt="Demo One"');
    expect(html).toContain('width="150"');
    expect(html).toContain('height="40"');
    expect(html).toContain('.svg');
    expect(html).not.toContain('<picture');
    expect(html).not.toMatch(/avif|webp/);
  });

  it('fails the build when alt is missing, blank or sizes is absent', async () => {
    // Props are cast on purpose: the types already forbid these, the runtime check is the backstop.
    const render = (props: Record<string, unknown>) =>
      container.renderToString(Picture, { props: { src: dashboard, ...props } as never });
    await expect(render({ sizes: SIZES })).rejects.toThrow();
    await expect(render({ alt: '', sizes: SIZES })).rejects.toThrow(/alt is required/);
    await expect(render({ alt: 'Booking screen' })).rejects.toThrow(/sizes is required/);
  });
});

describe('resolveFallbackFormat', () => {
  it('keeps WebP sources as WebP and leaves the others to Astro', () => {
    expect(resolveFallbackFormat('webp')).toBe('webp');
    expect(resolveFallbackFormat('png')).toBeUndefined();
    expect(resolveFallbackFormat('jpg')).toBeUndefined();
  });
});
