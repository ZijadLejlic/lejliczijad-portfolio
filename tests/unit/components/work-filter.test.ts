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

describe('projectWorkTypes', () => {
  it('derives both web categories from the project services without changing the primary type', () => {
    expect(
      projectWorkTypes({
        type: 'app',
        services: ['web-app-development', 'website-development', 'promo-videos'],
      }),
    ).toEqual(['app', 'website']);
    expect(projectWorkTypes({ type: 'website', services: ['web-app-development'] })).toEqual([
      'app',
      'website',
    ]);
  });

  it('preserves primary types and leaves attached videos in the separate video listing', () => {
    expect(projectWorkTypes({ type: 'app', services: ['seo'] })).toEqual(['app']);
    expect(
      projectWorkTypes({ type: 'website', services: ['website-development', 'promo-videos'] }),
    ).toEqual(['website']);
    expect(projectWorkTypes({ type: 'video', services: ['promo-videos'] })).toEqual(['video']);
  });
});

describe('matchesFilter', () => {
  it('matches everything for all and exact category tokens otherwise', () => {
    expect(matchesFilter('all', 'video')).toBe(true);
    expect(matchesFilter('app', 'app')).toBe(true);
    expect(matchesFilter('app', 'website')).toBe(false);
    expect(matchesFilter('app', undefined)).toBe(false);
    expect(matchesFilter('app', 'app website')).toBe(true);
    expect(matchesFilter('website', 'app website')).toBe(true);
    expect(matchesFilter('video', 'app website')).toBe(false);
    expect(matchesFilter('app', 'webapp')).toBe(false);
  });
});

describe('resultText', () => {
  it('names the count and the type, singular or plural', () => {
    const count = (projects: number, videos = 0) => ({ projects, videos });
    expect(resultText('all', count(5))).toBe('Showing all 5 projects.');
    expect(resultText('all', count(1))).toBe('Showing all 1 project.');
    expect(resultText('all', count(5, 1))).toBe('Showing all 5 projects and 1 video.');
    expect(resultText('app', count(2))).toBe('Showing 2 web apps.');
    expect(resultText('website', count(1))).toBe('Showing 1 website.');
    expect(resultText('video', count(0, 3))).toBe('Showing 3 videos.');
    expect(resultText('video', count(1, 3))).toBe('Showing 4 videos.');
  });
});

it('keeps the rearrangement within 500 ms (tech.md §8)', () => {
  expect(WORK_FLIP_DURATION_S).toBeLessThanOrEqual(0.5);
});
