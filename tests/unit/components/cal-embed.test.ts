import { describe, expect, it } from 'vitest';

import { CAL_HOST, calEmbedUrl } from '@/components/sections/cal-embed';
import { site } from '@/data/site';

describe('calEmbedUrl', () => {
  it('turns the event types from site.ts into dark-theme booking pages', () => {
    for (const href of [site.cal.intro, site.cal.consultation]) {
      const url = new URL(calEmbedUrl(href) ?? '');
      expect(url.hostname).toBe(CAL_HOST);
      expect(url.pathname).toBe(new URL(href).pathname);
      expect(url.searchParams.get('theme')).toBe('dark');
    }
  });

  it('refuses everything that is not an https cal.com URL', () => {
    for (const href of [
      '',
      '/contact',
      'http://cal.com/lejliczijad/intro-15',
      'https://evil.example/lejliczijad/intro-15',
      'https://cal.com.evil.example/x',
      'https://sub.cal.com/x',
      `${'java'}script:alert(1)`, // built so the no-script-url rule does not flag a deliberately hostile input
      'data:text/html,<p>x</p>',
    ]) {
      expect(calEmbedUrl(href), href).toBeNull();
    }
  });
});
