import { describe, expect, it } from 'vitest';

import { UMAMI_SCRIPT_SRC, umamiScript } from '@/lib/umami';

const ID = '5ffb4174-1d86-495f-97a7-7fca89f695d9';

describe('umamiScript (P1.ANL.02)', () => {
  it('loads nothing outside production, even with an ID', () => {
    expect(umamiScript('preview', ID)).toBeNull();
    expect(umamiScript('development', ID)).toBeNull();
    expect(umamiScript('preview', undefined)).toBeNull();
  });

  it('gives the Cloud script, the ID and the site domain in production', () => {
    expect(umamiScript('production', ` ${ID.toUpperCase()} `)).toEqual({
      src: UMAMI_SCRIPT_SRC,
      'data-website-id': ID,
      'data-domains': 'lejliczijad.com',
      'data-exclude-hash': 'true',
      'data-do-not-track': 'true',
    });
    expect(UMAMI_SCRIPT_SRC).toBe('https://cloud.umami.is/script.js');
  });

  it('fails a production build without a valid website ID', () => {
    for (const bad of [undefined, '', '   ', 'not-a-uuid', `${ID}x`]) {
      expect(() => umamiScript('production', bad)).toThrow(/PUBLIC_UMAMI_WEBSITE_ID/);
    }
  });
});
