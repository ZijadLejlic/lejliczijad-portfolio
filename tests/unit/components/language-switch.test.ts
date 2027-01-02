import { describe, expect, it } from 'vitest';

import { switchHref } from '@/components/layout/language-switch';
import { filterSearch } from '@/components/sections/work-filter';

describe('switchHref', () => {
  it('adds the state to the same page in the other language, both ways', () => {
    expect(switchHref('/bs/work', '/work', '?type=video')).toBe('/bs/work?type=video');
    expect(switchHref('/estimate', '/bs/estimate', '#type=shop')).toBe('/estimate#type=shop');
  });

  it('leaves the link alone without state or when it leads to another page', () => {
    expect(switchHref('/bs/work', '/work', '')).toBe('/bs/work');
    expect(switchHref('/bs', '/faq', '?type=video')).toBe('/bs');
  });
});

describe('filterSearch', () => {
  it('holds only the filter', () => {
    expect(filterSearch('app')).toBe('?type=app');
    expect(filterSearch('all')).toBe('');
  });
});
