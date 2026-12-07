import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import Breadcrumbs from '@/components/layout/Breadcrumbs.astro';
import { breadcrumbTrail } from '@/components/layout/breadcrumbs';
import { breadcrumbList } from '@/lib/seo/schema';

// Breadcrumbs (P1.DS.22): the trail rules, the rendered markup, and that the visible trail and
// the JSON-LD BreadcrumbList describe the same path.
const ITEMS = [
  { name: 'Work', path: '/work' },
  { name: 'Avicena', path: '/work/avicena' },
];

describe('breadcrumbTrail', () => {
  it('starts at Home and marks only the last crumb as current', () => {
    expect(breadcrumbTrail(ITEMS)).toEqual([
      { name: 'Home', path: '/', current: false },
      { name: 'Work', path: '/work', current: false },
      { name: 'Avicena', path: '/work/avicena', current: true },
    ]);
  });

  it('trims names', () => {
    expect(breadcrumbTrail([{ name: '  Work ', path: '/work' }]).at(-1)?.name).toBe('Work');
  });

  it('rejects an empty list: Home has no breadcrumbs', () => {
    expect(() => breadcrumbTrail([])).toThrow(/at least one item/);
  });

  it('rejects a blank name', () => {
    expect(() => breadcrumbTrail([{ name: '  ', path: '/work' }])).toThrow(/empty name/);
  });

  it.each(['work', 'https://evil.example/', '//evil.example'])('rejects the path "%s"', (path) => {
    expect(() => breadcrumbTrail([{ name: 'X', path }])).toThrow(/root-relative/);
  });
});

describe('Breadcrumbs markup', () => {
  let html = '';
  beforeAll(async () => {
    const container = await AstroContainer.create();
    html = await container.renderToString(Breadcrumbs, { props: { items: ITEMS } });
  });

  it('is a labelled nav with an ordered list', () => {
    expect(html).toMatch(/<nav[^>]*aria-label="Breadcrumb"/);
    expect(html).toContain('<ol');
    expect(html.match(/<li/g)).toHaveLength(3);
  });

  it('links every crumb except the current page', () => {
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/work"');
    expect(html).not.toContain('href="/work/avicena"');
  });

  it('marks the current page with aria-current and no link', () => {
    expect(html).toMatch(/<span[^>]*aria-current="page"[^>]*>\s*Avicena\s*<\/span>/);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it('hides the separators from assistive tech', () => {
    const separators = html.match(/<svg[^>]*breadcrumbs__separator[^>]*>/g) ?? [];
    expect(separators).toHaveLength(2);
    for (const svg of separators) expect(svg).toContain('aria-hidden="true"');
  });

  it('shields the trail from the canvas behind it', () => {
    expect(html).toContain('data-fx-shield="muted"');
  });
});

describe('JSON-LD from the same items', () => {
  it('lists Home first and the current page last, in the order shown', () => {
    const node = breadcrumbList(ITEMS);
    const trail = breadcrumbTrail(ITEMS);
    const list = node.itemListElement as { position: number; name: string; item: string }[];

    expect(list.map((entry) => entry.name)).toEqual(trail.map((crumb) => crumb.name));
    expect(list.map((entry) => entry.position)).toEqual([1, 2, 3]);
    expect(list.map((entry) => new URL(entry.item).pathname)).toEqual(
      trail.map((crumb) => crumb.path),
    );
  });
});
