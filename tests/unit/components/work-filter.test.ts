import { describe, expect, it } from 'vitest';

import {
  WORK_FLIP_DURATION_S,
  availableFilters,
  filterUrl,
  matchesFilter,
  parseFilter,
  projectWorkTypes,
  resultText,
} from '@/components/sections/work-filter';

describe('projectWorkTypes', () => {
  it('includes both web categories for combined projects, without duplicates', () => {
    expect(
      projectWorkTypes({ type: 'app', services: ['web-app-development', 'website-development'] }),
    ).toEqual(['app', 'website']);
    expect(
      projectWorkTypes({
        type: 'website',
        services: ['web-app-development', 'website-development'],
      }),
    ).toEqual(['app', 'website']);
  });

  it('includes client videos independently of the primary category', () => {
    expect(
      projectWorkTypes({
        type: 'app',
        services: ['website-development'],
        videos: [{ file: 'demo.mp4' }, { file: 'demo-2.mp4' }],
      }),
    ).toEqual(['app', 'website', 'video']);
    expect(projectWorkTypes({ type: 'website', services: [], videos: [] })).toEqual(['website']);
    expect(projectWorkTypes({ type: 'video', services: [] })).toEqual(['video']);
  });

  it('keeps categories independent of unrelated services', () => {
    expect(projectWorkTypes({ type: 'app', services: ['seo', 'ai-integration'] })).toEqual(['app']);
  });
});

describe('availableFilters', () => {
  it('offers All plus every present type, in a fixed order', () => {
    expect(availableFilters(['video', 'app', 'app', 'website'])).toEqual([
      'all',
      'app',
      'website',
      'video',
    ]);
    expect(availableFilters(['website', 'app'])).toEqual(['all', 'app', 'website']);
  });

  it('offers nothing when there is only one type or none', () => {
    expect(availableFilters([])).toEqual([]);
    expect(availableFilters(['app', 'app'])).toEqual([]);
  });
});

describe('parseFilter', () => {
  const available = availableFilters(['app', 'website']);

  it('reads ?type= when that tab exists', () => {
    expect(parseFilter('?type=app', available)).toBe('app');
    expect(parseFilter('?ref=x&type=website', available)).toBe('website');
  });

  it('falls back to all for a missing, unknown or unavailable type', () => {
    expect(parseFilter('', available)).toBe('all');
    expect(parseFilter('?type=APP', available)).toBe('all');
    expect(parseFilter('?type=<script>', available)).toBe('all');
    expect(parseFilter('?type=video', available)).toBe('all');
    expect(parseFilter('?type=all', available)).toBe('all');
  });
});

describe('filterUrl', () => {
  it('sets and removes the type parameter and keeps the rest', () => {
    expect(filterUrl('app', 'https://lejliczijad.com/work')).toBe('/work?type=app');
    expect(filterUrl('video', 'https://lejliczijad.com/work?type=app&ref=x#top')).toBe(
      '/work?type=video&ref=x#top',
    );
    expect(filterUrl('all', 'https://lejliczijad.com/work?type=app&ref=x')).toBe('/work?ref=x');
    expect(filterUrl('all', 'https://lejliczijad.com/work?type=app')).toBe('/work');
  });
});

describe('matchesFilter', () => {
  it('matches everything for all and any listed category otherwise', () => {
    expect(matchesFilter('all', 'video')).toBe(true);
    expect(matchesFilter('app', 'app')).toBe(true);
    expect(matchesFilter('app', 'website')).toBe(false);
    expect(matchesFilter('app', 'app website')).toBe(true);
    expect(matchesFilter('website', 'app website')).toBe(true);
    expect(matchesFilter('video', 'app website')).toBe(false);
    expect(matchesFilter('video', 'app website video')).toBe(true);
    expect(matchesFilter('app', 'web-app')).toBe(false);
    expect(matchesFilter('app', undefined)).toBe(false);
  });
});

describe('resultText', () => {
  it('names the count and the type, singular or plural', () => {
    expect(resultText('all', 5)).toBe('Showing all 5 projects.');
    expect(resultText('all', 1)).toBe('Showing all 1 project.');
    expect(resultText('app', 2)).toBe('Showing 2 web apps.');
    expect(resultText('website', 1)).toBe('Showing 1 website.');
    expect(resultText('video', 3)).toBe('Showing 3 projects with videos.');
    expect(resultText('video', 1)).toBe('Showing 1 project with videos.');
  });
});

it('keeps the rearrangement within 500 ms (tech.md §8)', () => {
  expect(WORK_FLIP_DURATION_S).toBeLessThanOrEqual(0.5);
});
