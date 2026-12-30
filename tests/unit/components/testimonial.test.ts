import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import TestimonialCard from '@/components/ui/TestimonialCard.astro';
import TestimonialSlider from '@/components/ui/TestimonialSlider.astro';
import {
  QUOTE_MAX,
  originalLabel,
  overflows,
  scrollEdges,
  slideLabel,
  statusText,
  targetSlide,
  testimonialMeta,
  validateTestimonial,
  visibleRange,
  type SlideBox,
} from '@/components/ui/testimonial';

import avatar from '../../fixtures/case-study/images/avatar.png';

// Rules and server-rendered markup of TestimonialCard and TestimonialSlider (P1.DS.15). Scrolling,
// the buttons and the keyboard run in a real browser in tests/e2e/testimonial.spec.ts.
let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

const CARD = {
  quote: 'Demo quote.',
  author: 'Demo Person',
  position: 'Demo Role',
  company: 'Demo Company',
};

const BASE = {
  quote: 'Demo quote.',
  author: 'Demo Person',
  role: 'Demo Role',
  company: 'Demo Company',
};

describe('validateTestimonial', () => {
  it('trims the text and keeps the rest', () => {
    expect(validateTestimonial({ ...BASE, author: '  Demo Person ', rating: 4 })).toMatchObject({
      author: 'Demo Person',
      rating: 4,
    });
  });

  it('rejects empty required text', () => {
    expect(() => validateTestimonial({ ...BASE, quote: '   ' })).toThrow(/quote/);
    expect(() => validateTestimonial({ ...BASE, author: '' })).toThrow(/author/);
    expect(() => validateTestimonial({ ...BASE, role: '' })).toThrow(/role/);
    expect(() => validateTestimonial({ ...BASE, company: '' })).toThrow(/company/);
  });

  it('rejects a quote that is too long instead of cutting it', () => {
    expect(() => validateTestimonial({ ...BASE, quote: 'x'.repeat(QUOTE_MAX + 1) })).toThrow(
      /400 characters/,
    );
    expect(validateTestimonial({ ...BASE, quote: 'x'.repeat(QUOTE_MAX) }).quote).toHaveLength(
      QUOTE_MAX,
    );
  });

  it('rejects a rating that is not a whole number from 1 to 5', () => {
    for (const rating of [0, 6, 4.5, Number.NaN]) {
      expect(() => validateTestimonial({ ...BASE, rating })).toThrow(/rating/);
    }
  });
});

describe('translated testimonials', () => {
  const BOSNIAN = { ...BASE, quote: 'Izvorni citat.', lang: 'bs' as const, quoteEn: 'The quote.' };

  it('needs an English translation for a quote that is not in English', () => {
    expect(validateTestimonial(BOSNIAN).quoteEn).toBe('The quote.');
    expect(() => validateTestimonial({ ...BOSNIAN, quoteEn: ' ' })).toThrow(/quoteEn/);
    expect(() => validateTestimonial({ ...BASE, quoteEn: 'Extra.' })).toThrow(/quoteEn/);
  });

  it('labels the original by language', () => {
    expect(originalLabel('bs')).toBe('Original (Bosnian)');
  });

  it('renders the translation first and the original in a closed native disclosure', async () => {
    const html = await container.renderToString(TestimonialCard, {
      props: { ...CARD, quote: 'Izvorni citat.', lang: 'bs', quoteEn: 'The quote.' },
    });
    expect(html).toContain('Original (Bosnian)');
    expect(html).toContain('Read original');
    expect(html).toMatch(/<details(?![^>]*\bopen(?:=|\s|>))[^>]*>/);
    expect(html.indexOf('The quote.')).toBeLessThan(html.indexOf('Izvorni citat.'));
    expect(html).toContain('English translation');
    expect(html).toMatch(/<blockquote[^>]*lang="bs"[^>]*>\s*<p[^>]*>Izvorni citat\.<\/p>/);
    expect(html).toMatch(/<blockquote[^>]*lang="en"[^>]*>\s*<p[^>]*>The quote\.<\/p>/);
  });

  it('shows no labels for an English quote', async () => {
    const html = await container.renderToString(TestimonialCard, { props: CARD });
    expect(html).not.toContain('English translation');
    expect(html).not.toContain('<details');
  });
});

describe('testimonialMeta', () => {
  it('names the rating and the platform', () => {
    expect(testimonialMeta({ rating: 5, source: 'clutch' })).toBe(
      'Rated 5 out of 5 · Clutch review',
    );
    expect(testimonialMeta({ source: 'google' })).toBe('Google review');
    expect(testimonialMeta({ rating: 4 })).toBe('Rated 4 out of 5');
  });

  it('says nothing for a direct testimonial without a rating', () => {
    expect(testimonialMeta({ source: 'direct' })).toBeUndefined();
    expect(testimonialMeta({})).toBeUndefined();
  });
});

describe('slide helpers', () => {
  // Five cards 300 wide with a 20 px gap.
  const slides: SlideBox[] = Array.from({ length: 5 }, (_, i) => ({ left: i * 320, width: 300 }));

  it('labels slides from 1', () => {
    expect(slideLabel(0, 5)).toBe('1 of 5');
    expect(slideLabel(4, 5)).toBe('5 of 5');
  });

  it('finds the slides that are fully in view', () => {
    expect(visibleRange(slides, 0, 640)).toEqual({ first: 0, last: 1 });
    expect(visibleRange(slides, 320, 640)).toEqual({ first: 1, last: 2 });
    expect(visibleRange(slides, 960, 640)).toEqual({ first: 3, last: 4 });
  });

  it('falls back to the nearest slide when none fits the view', () => {
    expect(visibleRange(slides, 150, 200)).toEqual({ first: 0, last: 0 });
    expect(visibleRange(slides, 400, 200)).toEqual({ first: 1, last: 1 });
    expect(visibleRange([], 0, 100)).toEqual({ first: 0, last: 0 });
  });

  it('writes the position text', () => {
    expect(statusText({ first: 1, last: 1 }, 5)).toBe('Testimonial 2 of 5');
    expect(statusText({ first: 0, last: 1 }, 5)).toBe('Testimonials 1–2 of 5');
  });

  it('moves one slide per press and stays in range', () => {
    expect(targetSlide(slides, 0, 1)).toBe(1);
    expect(targetSlide(slides, 320, -1)).toBe(0);
    expect(targetSlide(slides, 0, -1)).toBe(0);
    expect(targetSlide(slides, 1280, 1)).toBe(4);
  });

  it('reports the scroll edges with sub-pixel tolerance', () => {
    expect(scrollEdges(0, 600, 1600)).toEqual({ atStart: true, atEnd: false });
    expect(scrollEdges(1, 600, 1600)).toEqual({ atStart: true, atEnd: false });
    expect(scrollEdges(500, 600, 1600)).toEqual({ atStart: false, atEnd: false });
    expect(scrollEdges(999.5, 600, 1600)).toEqual({ atStart: false, atEnd: true });
  });

  it('knows when everything fits', () => {
    expect(overflows(600, 600)).toBe(false);
    expect(overflows(600, 601)).toBe(false);
    expect(overflows(600, 1600)).toBe(true);
  });
});

describe('TestimonialCard markup', () => {
  it('renders the quote verbatim with the author, role and company', async () => {
    const html = await container.renderToString(TestimonialCard, { props: CARD });
    expect(html).toContain('<blockquote');
    expect(html).toContain('Demo quote.');
    expect(html).toContain('Demo Person');
    expect(html).toContain('Demo Role, Demo Company');
    expect(html).not.toContain('testimonial-card__meta');
  });

  it('shows rating and source as text', async () => {
    const html = await container.renderToString(TestimonialCard, {
      props: { ...CARD, rating: 5, source: 'clutch' },
    });
    expect(html).toContain('Rated 5 out of 5 · Clutch review');
  });

  it('treats the photo as decoration and escapes the text', async () => {
    const html = await container.renderToString(TestimonialCard, {
      props: { ...CARD, quote: '<script>alert(1)</script>', photo: avatar },
    });
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;');
    // Astro writes an empty alt as a bare attribute; any text in it would be an `alt="…"` value.
    expect(html).toMatch(/<img[^>]*\salt[\s>]/);
    expect(html).not.toMatch(/\salt="[^"]+"/);
  });

  it('has no link or button without optional project and translation', async () => {
    const html = await container.renderToString(TestimonialCard, { props: CARD });
    expect(html).not.toMatch(/<(a|button)\b/);
  });

  it('renders a supplied project link and decorative logo', async () => {
    const html = await container.renderToString(TestimonialCard, {
      props: { ...CARD, logo: avatar, projectHref: '/work/demo' },
    });
    expect(html).toContain('href="/work/demo"');
    expect(html).toContain('View project: Demo Company');
    expect(html).toMatch(/<img[^>]*\salt[\s>]/);
  });

  it('fails the build for an invalid testimonial', async () => {
    await expect(
      container.renderToString(TestimonialCard, { props: { ...CARD, quote: ' ' } }),
    ).rejects.toThrow(/quote/);
  });
});

describe('TestimonialSlider markup', () => {
  const items = [BASE, { ...BASE, quote: 'Second.' }, { ...BASE, quote: 'Third.' }];
  const render = (props: Record<string, unknown> = {}) =>
    container.renderToString(TestimonialSlider, {
      props: { label: 'Client testimonials', items, id: 'demo', ...props },
    });

  it('is a labelled carousel region with numbered slides', async () => {
    const html = await render();
    expect(html).toMatch(/^<section /);
    expect(html).toContain('aria-roledescription="carousel"');
    expect(html).toContain('aria-label="Client testimonials"');
    expect(html.match(/aria-roledescription="slide"/g)).toHaveLength(3);
    expect(html).toContain('aria-label="1 of 3"');
    expect(html).toContain('aria-label="3 of 3"');
  });

  it('passes the project and translation to the card', async () => {
    const html = await render({
      items: [
        {
          ...BASE,
          quote: 'Izvorni citat.',
          lang: 'bs',
          quoteEn: 'The quote.',
          projectHref: '/work/demo',
          logo: avatar,
        },
      ],
    });
    expect(html).toContain('href="/work/demo"');
    expect(html).toContain('Read original');
    expect(html).toContain('Izvorni citat.');
    expect(html).toContain('testimonial-card__logo');
  });

  it('ships a focusable, scrollable row that works without JavaScript', async () => {
    const html = await render();
    expect(html).toMatch(/<div[^>]*id="demo-track"[^>]*tabindex="0"/);
    expect(html).toContain('data-testimonial-track');
  });

  it('keeps the buttons hidden until the controller runs', async () => {
    const html = await render();
    expect(html).toMatch(/<div[^>]*class="[^"]*testimonial-slider__bar[^"]*"[^>]*hidden/);
    expect(html).toContain('aria-label="Previous testimonial"');
    expect(html).toContain('aria-label="Next testimonial"');
    expect(html).toContain('aria-controls="demo-track"');
  });

  it('starts with the position text of the first card', async () => {
    expect(await render()).toContain('Testimonial 1 of 3');
  });

  it('has no autoplay', async () => {
    const html = await render();
    expect(html).not.toMatch(/autoplay|aria-live="off"/i);
  });

  it('fails the build without items or a label', async () => {
    await expect(render({ items: [] })).rejects.toThrow(/items/);
    await expect(render({ label: ' ' })).rejects.toThrow(/label/);
  });
});
