import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import ProcessTeaser from '@/components/sections/ProcessTeaser.astro';
import { PROCESS_STEPS, processPageExists } from '@/components/sections/process-teaser';

// Home Process teaser (P1.HOME.09): five steps, and a link only once /process exists.
let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

describe('PROCESS_STEPS', () => {
  it('has five steps with a description each', () => {
    expect(PROCESS_STEPS).toHaveLength(5);
    for (const step of PROCESS_STEPS) expect(step.description.length).toBeGreaterThan(20);
  });
});

describe('processPageExists', () => {
  it('is true only when the /process page file exists', () => {
    expect(processPageExists(['/src/pages/index.astro'])).toBe(false);
    expect(processPageExists(['/src/pages/process.astro'])).toBe(true);
    expect(processPageExists(['/src/pages/process/index.astro'])).toBe(true);
  });
});

describe('ProcessTeaser', () => {
  it('renders an h2 and five numbered steps, with no link while /process is missing', async () => {
    const html = await container.renderToString(ProcessTeaser);
    expect(html.match(/<h2/g)).toHaveLength(1);
    expect(html.match(/<h3/g)).toHaveLength(5);
    expect(html).not.toContain('<a ');
  });
});
