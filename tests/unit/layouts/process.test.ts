import { describe, expect, it } from 'vitest';

import { PROCESS_PHASES, PROCESS_PAGE_PATH, processGraph } from '@/layouts/process';

// /process (P2.PAGES.01): the six phases of prd.md §7.6, unique anchors and the page graph.
describe('process page data', () => {
  it('has the six phases in order', () => {
    expect(PROCESS_PHASES.map((phase) => phase.name)).toEqual([
      'Discovery call',
      'Proposal & estimate',
      'Design',
      'Development',
      'Launch',
      'Support',
    ]);
  });

  it('gives every phase a unique anchor and all four facts', () => {
    expect(new Set(PROCESS_PHASES.map((phase) => phase.id)).size).toBe(PROCESS_PHASES.length);
    for (const phase of PROCESS_PHASES) {
      expect(phase.happens && phase.gets && phase.duration).toBeTruthy();
      expect(phase.tools.length).toBeGreaterThan(0);
    }
  });

  it('builds a graph with a breadcrumbed WebPage', () => {
    const types = processGraph()['@graph'].map((node) => node['@type']);
    expect(types).toEqual(['WebSite', 'Person', 'BreadcrumbList', 'WebPage']);
    expect(JSON.stringify(processGraph())).toContain(`${PROCESS_PAGE_PATH}#`);
  });
});
