import { test as base } from '@playwright/test';

import { withFxOff } from './fx-off';
import { stubTurnstile } from './turnstile';

// Default test for e2e, visual, a11y and overflow specs: every `page.goto` gets `?fx=off`, so no
// spec can forget it, and Turnstile is served by a local stub, so no spec contacts Cloudflare's
// challenge host (P1.CONT.04). Specs that exercise FX itself import `test` from
// '@playwright/test' instead.
export const test = base.extend({
  page: async ({ page }, use) => {
    await stubTurnstile(page);
    const goto = page.goto.bind(page);
    page.goto = (url, options) => goto(withFxOff(url), options);
    await use(page);
  },
});

export { expect } from '@playwright/test';
