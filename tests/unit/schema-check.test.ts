import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { auditBuild, expectedTypes, graphProblems } from '../../scripts/checks/schema';
import { breadcrumbList, createGraph, person, serializeJsonLd, webSite } from '@/lib/seo/schema';

const page = (json: string): string => `<script type="application/ld+json">${json}</script>`;
const graph = (...extra: object[]): string =>
  page(
    JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [...createGraph([webSite(), person()])['@graph'], ...extra],
    }),
  );
const crumbs = breadcrumbList([{ name: 'Contact', path: '/contact' }]);

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('graphProblems', () => {
  it('accepts a graph made by the site builders', () => {
    const json = serializeJsonLd(createGraph([webSite(), person(), crumbs]));
    expect(graphProblems('/contact', page(json))).toEqual([]);
  });

  it('wants exactly one parsable script', () => {
    expect(graphProblems('/', '<p>none</p>')).toEqual([
      'expected exactly one JSON-LD script, found 0',
    ]);
    expect(graphProblems('/', page('{'))).toEqual(['JSON-LD is not valid JSON']);
  });

  it('reports unknown types and properties, missing properties and bad values', () => {
    const problems = graphProblems(
      '/contact',
      graph(
        crumbs,
        { '@type': 'Webpage', '@id': 'https://x.test/#a' },
        {
          '@type': 'VideoObject',
          '@id': 'https://x.test/#v',
          name: ' ',
          thumbnailUrl: ['/poster.jpg'],
          uploadDate: 'yesterday',
          lenght: 'PT1S',
        },
      ),
    );
    expect(problems).toEqual([
      'unknown type Webpage',
      'VideoObject is missing description',
      'VideoObject.name is empty',
      'VideoObject.thumbnailUrl is not an absolute https URL: /poster.jpg',
      'VideoObject.uploadDate is not an ISO 8601 date: yesterday',
      'VideoObject has unexpected property lenght',
    ]);
  });

  it('reports dangling references and duplicate ids', () => {
    const service = {
      '@type': 'Service',
      '@id': 'https://x.test/#s',
      name: 'S',
      provider: { '@id': 'https://x.test/#nobody' },
    };
    expect(graphProblems('/contact', graph(crumbs, service, service))).toEqual([
      'duplicate @id https://x.test/#s',
      'reference to undefined @id https://x.test/#nobody',
    ]);
  });

  it('reports a page without the type its route promises', () => {
    expect(graphProblems('/work/avicena', graph(crumbs))).toEqual([
      'no CreativeWork or SoftwareApplication node',
    ]);
  });
});

describe('expectedTypes', () => {
  it('asks the same of a Bosnian page as of the English one', () => {
    expect(expectedTypes('/bs')).toEqual(expectedTypes('/'));
    expect(expectedTypes('/bs/work/avicena')).toEqual(expectedTypes('/work/avicena'));
  });

  it('asks for BlogPosting on articles, not on listing or tag pages', () => {
    const wantsPost = (route: string): boolean =>
      expectedTypes(route).flat().includes('BlogPosting');
    expect(wantsPost('/blog/web-app-cost')).toBe(true);
    expect(['/blog', '/blog/2', '/blog/tag/booking'].some(wantsPost)).toBe(false);
  });
});

describe('auditBuild', () => {
  it('audits content pages and skips the 404 and dev pages', () => {
    const dir = mkdtempSync(join(tmpdir(), 'schema-'));
    dirs.push(dir);
    mkdirSync(join(dir, '_dev'));
    writeFileSync(join(dir, '404.html'), '');
    writeFileSync(join(dir, '_dev', 'ui.html'), '');
    writeFileSync(join(dir, 'contact.html'), '');
    expect(auditBuild(dir)).toEqual({
      pages: 1,
      problems: ['/contact: expected exactly one JSON-LD script, found 0'],
    });
  });
});
