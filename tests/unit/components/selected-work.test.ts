import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import SelectedWork from '@/components/sections/SelectedWork.astro';
import { SELECTED_WORK_MAX, selectWork } from '@/components/sections/selected-work';

import thumb from '../../fixtures/case-study/images/screen-dashboard.png';

// Home Selected work (P1.HOME.05): featured projects first, at most five, linking to case studies.
let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

const project = (slug: string, featured = true, order = 1) => ({
  slug,
  title: slug,
  client: { name: 'Demo Client' },
  type: 'app' as const,
  format: 'full' as const,
  year: 2026,
  order,
  featured,
  stack: ['Astro'],
  outcome: 'A demo outcome.',
  thumb,
  thumbAlt: 'Demo thumbnail',
});

describe('selectWork', () => {
  it('ranks featured projects first, in listing order, at most five', () => {
    const projects = [
      project('hidden', false),
      ...[6, 5, 4, 3, 2, 1].map((order) => project(`p${order}`, true, order)),
    ];
    expect(selectWork(projects).map((item) => item.slug)).toEqual(
      ['p1', 'p2', 'p3', 'p4', 'p5'].slice(0, SELECTED_WORK_MAX),
    );
  });
});

describe('SelectedWork', () => {
  it('links each row to its case study', async () => {
    const html = await container.renderToString(SelectedWork, {
      props: { projects: [project('one'), project('two'), project('three', false)] },
    });
    expect(html.match(/<h2/g)).toHaveLength(1);
    expect(html.match(/<h3/g)).toHaveLength(3);
    expect(html).toContain('href="/work/one"');
    expect(html).toContain('href="/work/two"');
    expect(html).toContain('href="/work/three"');
    expect(html).toContain('href="/work"');
  });

  it('shields the title of each transparent row', async () => {
    const html = await container.renderToString(SelectedWork, {
      props: { projects: [project('one')] },
    });
    expect(html).toMatch(/<h3[^>]*data-fx-shield/);
  });

  it('renders nothing without a published project', async () => {
    const html = await container.renderToString(SelectedWork, {
      props: { projects: [] },
    });
    expect(html).not.toContain('<section');
  });
});
