import { describe, expect, it } from 'vitest';

import { hasPublishedPost } from '@/lib/seo/blog-visibility';

describe('hasPublishedPost', () => {
  it('is false with no posts or only drafts', () => {
    expect(hasPublishedPost([])).toBe(false);
    expect(hasPublishedPost(['---\ntitle: A\ndraft: true\n---\n'])).toBe(false);
  });

  it('is true as soon as one post is not a draft', () => {
    expect(hasPublishedPost(['---\ndraft: true\n---\n', '---\r\ndraft: false\r\n---\r\n'])).toBe(
      true,
    );
  });
});
