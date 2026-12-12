import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import { FX_CANVAS_ID } from '@/components/layout/fx-canvas';
import { MAIN_CONTENT_ID } from '@/components/layout/skip-link';
import BaseLayout from '@/layouts/BaseLayout.astro';
import { DEPLOY_ENV } from '@/lib/deploy-env';
import { FX_CANVAS_PERSIST, FX_POSTER_PERSIST } from '@/lib/view-transitions';
import { createGraph } from '@/lib/seo/schema';

// Rendered output of BaseLayout (P1.LAY.01).
let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

const render = (props: Record<string, unknown>, slots: Record<string, string> = {}) =>
  container.renderToString(BaseLayout, { props, slots, partial: false });

describe('BaseLayout', () => {
  it('renders the document shell with lang, charset, viewport and title', async () => {
    const html = await render({ title: 'Test page' }, { default: '<h1>Hi</h1>' });
    expect(html.toLowerCase()).toContain('<!doctype html>');
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<meta charset="utf-8">');
    expect(html).toContain('name="viewport"');
    expect(html).toContain('<title>Test page</title>');
    expect(html).toContain('<h1>Hi</h1>');
  });

  it('puts the skip link first in the body and main carries the skip target contract', async () => {
    const html = await render({ title: 'T' });
    const body = html.slice(html.indexOf('<body'));
    expect(body.indexOf('skip-link')).toBeLessThan(body.indexOf('<main'));
    expect(html).toContain(`id="${MAIN_CONTENT_ID}"`);
    expect(html).toMatch(/<main[^>]*tabindex="-1"/);
    expect(html).toContain(`href="#${MAIN_CONTENT_ID}"`);
  });

  it('renders the FX canvas once, decorative and persisted, after the skip link and before main', async () => {
    const html = await render({ title: 'T' });
    const canvases = html.match(/<canvas[^>]*>/g) ?? [];
    expect(canvases).toHaveLength(1);
    const canvas = canvases[0] ?? '';
    expect(canvas).toContain(`id="${FX_CANVAS_ID}"`);
    expect(canvas).toContain('aria-hidden="true"');
    expect(canvas).toContain(`data-astro-transition-persist="${FX_CANVAS_PERSIST}"`);
    expect(canvas).not.toContain('tabindex');
    const body = html.slice(html.indexOf('<body'));
    expect(body.indexOf('skip-link')).toBeLessThan(body.indexOf('<canvas'));
    expect(body.indexOf('<canvas')).toBeLessThan(body.indexOf('<main'));
  });

  it('renders the static FX poster once, decorative, persisted and right before the canvas (P1.FX.03)', async () => {
    const html = await render({ title: 'T' });
    const posters = html.match(/<div[^>]*data-fx-poster[^>]*>/g) ?? [];
    expect(posters).toHaveLength(1);
    const poster = posters[0] ?? '';
    expect(poster).toContain('aria-hidden="true"');
    expect(poster).toContain('data-state="visible"');
    expect(poster).toContain(`data-astro-transition-persist="${FX_POSTER_PERSIST}"`);
    expect(poster).not.toContain('tabindex');
    // The canvas comes later in the DOM, so it paints over the poster on the same layer.
    const body = html.slice(html.indexOf('<body'));
    expect(body.indexOf('skip-link')).toBeLessThan(body.indexOf('data-fx-poster'));
    expect(body.indexOf('data-fx-poster')).toBeLessThan(body.indexOf('<canvas'));
  });

  it('renders the description only when given', async () => {
    expect(await render({ title: 'T' })).not.toContain('name="description"');
    const html = await render({ title: 'T', description: 'About this page.' });
    expect(html).toContain('<meta name="description" content="About this page.">');
  });

  it('forces noindex when asked', async () => {
    const html = await render({ title: 'T', noindex: true });
    expect(html).toContain('<meta name="robots" content="noindex,nofollow">');
  });

  it('places the head, header and footer slots around main', async () => {
    const html = await render(
      { title: 'T' },
      {
        head: '<meta name="x-head">',
        header: '<header id="h"></header>',
        footer: '<footer id="f"></footer>',
      },
    );
    expect(html.indexOf('x-head')).toBeLessThan(html.indexOf('</head>'));
    expect(html.indexOf('id="h"')).toBeLessThan(html.indexOf('<main'));
    expect(html.indexOf('id="f"')).toBeGreaterThan(html.indexOf('</main>'));
  });

  it('enables the client router for View Transitions (P1.LAY.07)', async () => {
    const html = await render({ title: 'T' });
    const head = html.slice(0, html.indexOf('</head>'));
    expect(head).toContain('<meta name="astro-view-transitions-enabled" content="true">');
    expect(head).toContain('<meta name="astro-view-transitions-fallback" content="animate">');
  });

  it('escapes the title', async () => {
    const html = await render({ title: '<script>alert(1)</script>' });
    expect(html).toContain('<title>&lt;script&gt;alert(1)&lt;/script&gt;</title>');
    // Attribute values (og:title, twitter:title) keep a literal "<", which is inert inside quotes;
    // the only way it could be dangerous is outside an attribute, i.e. not followed by a quote.
    expect(html).not.toMatch(/<script>alert\(1\)<\/script>(?!")/);
  });
});

describe('BaseLayout SEO block (P1.LAY.02)', () => {
  it('renders the canonical, hreflang, Open Graph and Twitter tags for an indexable page', async () => {
    const html = await render({
      title: 'Home',
      description: 'I build web apps.',
      path: '/work/',
      image: { src: '/og/work.png', alt: 'Work', width: 1200, height: 630 },
    });
    expect(html).toContain('<link rel="canonical" href="https://lejliczijad.com/work">');
    expect(html).toContain('hreflang="x-default"');
    expect(html).toContain('<meta property="og:title" content="Home">');
    expect(html).toContain(
      '<meta property="og:image" content="https://lejliczijad.com/og/work.png">',
    );
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html.match(/name="robots"/g)).toHaveLength(1);
  });

  it('points og:image at the generated card when the page passes no image (P1.SEO.03)', async () => {
    const html = await render({ title: 'Contact — Zijad Lejlić', path: '/contact' });
    expect(html).toContain(
      '<meta property="og:image" content="https://lejliczijad.com/og/contact.png">',
    );
    expect(html).toContain('<meta property="og:image:width" content="1200">');
    expect(html).toContain('<meta property="og:image:height" content="630">');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
  });

  it('skips canonical and social tags on a noindex page', async () => {
    const html = await render({ title: '404', noindex: true });
    expect(html).toContain('<meta name="robots" content="noindex,nofollow">');
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain('og:title');
  });

  it('renders the JSON-LD graph escaped, inside one script tag', async () => {
    const jsonLd = createGraph([
      { '@id': 'https://lejliczijad.com/#thing', '@type': 'Thing', name: '</script><b>' },
    ]);
    const html = await render({ title: 'T', jsonLd });
    expect(html.match(/application\/ld\+json/g)).toHaveLength(1);
    expect(html).toContain('\\u003c/script\\u003e');
    expect(html).not.toContain('</script><b>');
  });
});

describe('BaseLayout icons (P1.SEO.04)', () => {
  it('adds favicon, manifest and theme-color to indexable and noindex pages', async () => {
    for (const noindex of [false, true]) {
      const html = await render({ title: 'T', noindex });
      expect(html).toContain(
        '<link rel="icon" href="/favicon.svg" type="image/svg+xml" sizes="any">',
      );
      expect(html).toContain('<link rel="icon" href="/favicon.ico" sizes="32x32">');
      expect(html).toContain(
        '<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180">',
      );
      expect(html).toContain('<link rel="manifest" href="/site.webmanifest">');
      expect(html).toContain('<meta name="theme-color" content="#050507">');
    }
  });

  it('has no analytics script outside production (P1.ANL.02)', async () => {
    const html = await render({ title: 'T' });
    if (DEPLOY_ENV !== 'production') expect(html).not.toContain('umami');
  });
});
