import { describe, expect, it } from 'vitest';

import { serviceEstimateHref } from '@/components/sections/estimate-promotion';
import { parseEstimateHash } from '@/components/sections/estimator';

describe('service estimate links', () => {
  it.each([
    ['web-app-development', 'web-app'],
    ['website-development', 'business'],
    ['promo-videos', 'promo-video'],
    ['educational-videos', 'edu-video'],
  ])('preselects the calculator type for %s without skipping type selection', (slug, type) => {
    const href = serviceEstimateHref(slug);
    expect(href).toBe(`/estimate#type=${type}`);
    const state = parseEstimateHash(new URL(href ?? '', 'https://example.test').hash);
    expect(state.step).toBe('type');
    expect(state.draft.type).toBe(type);
  });

  it.each(['seo', 'ai-integration', 'unknown', 'toString'])(
    'does not promote %s as a project type',
    (slug) => {
      expect(serviceEstimateHref(slug)).toBeNull();
    },
  );
});
