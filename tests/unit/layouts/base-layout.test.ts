import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import { FX_CANVAS_ID } from '@/components/layout/fx-canvas';
import { MAIN_CONTENT_ID } from '@/components/layout/skip-link';
import BaseLayout from '@/layouts/BaseLayout.astro';
import { FX_CANVAS_PERSIST } from '@/lib/view-transitions';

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
    expect(html).not.toContain('<script>alert(1)');
    expect(html).toContain('&lt;script&gt;');
  });
});
