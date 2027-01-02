import AxeBuilder from '@axe-core/playwright';

import { expect, test } from '../fixtures/stable';

// P1.QA.03: every indexable page has no critical or serious axe violations (WCAG 2.2 AA tags,
// tech.md §16). Moderate and minor findings are reported in the test output but do not fail, so the
// gate stays on what actually blocks people.
//
// Add every new indexable page here (same list as tests/overflow/overflow.spec.ts). `/_dev/*`
// pages are not covered. One page per template is enough: `avicena` stands for the full case
// studies, `aligner` for the short ones and `web app service` for the service pages.
const PAGES = [
  { name: 'home', path: '/' },
  { name: 'about', path: '/about' },
  { name: 'contact', path: '/contact' },
  { name: 'estimate', path: '/estimate' },
  { name: 'guide', path: '/guide/web-app-cost' },
  { name: 'work', path: '/work' },
  { name: 'avicena', path: '/work/avicena' },
  { name: 'aligner', path: '/work/aligner' },
  { name: 'services', path: '/services' },
  { name: 'web app service', path: '/services/web-app-development' },
  { name: 'process', path: '/process' },
  { name: 'faq', path: '/faq' },
  { name: 'lab', path: '/lab' },
  { name: 'lab experiment', path: '/lab/face-scan-explained' },
  { name: 'privacy', path: '/privacy' },
  { name: 'terms', path: '/terms' },
  { name: 'impressum', path: '/impressum' },
  { name: 'home in Bosnian', path: '/bs' },
  { name: 'contact in Bosnian', path: '/bs/contact' },
  { name: 'services in Bosnian', path: '/bs/services' },
  { name: 'work in Bosnian', path: '/bs/work' },
  { name: 'avicena in Bosnian', path: '/bs/work/avicena' },
  { name: 'about in Bosnian', path: '/bs/about' },
  { name: 'process in Bosnian', path: '/bs/process' },
  { name: 'estimate in Bosnian', path: '/bs/estimate' },
  { name: 'web app service in Bosnian', path: '/bs/services/web-app-development' },
  { name: '404', path: '/this-page-does-not-exist' },
] as const;

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
// WCAG 2.5.3 (Label in Name): off by default in axe because it is marked experimental, but it is
// what caught the Next project link, whose name left out its visible text (P5.UP.22).
const EXTRA_RULES = { 'label-content-name-mismatch': { enabled: true } };
// Decorative and `aria-hidden` on purpose: the giant 404 glyphs are an ornament (WCAG 1.4.3 exempts
// pure decoration), their faint colour is the design, and the real message is in the heading.
const DECORATIVE = ['.not-found__digits'];
const BLOCKING_IMPACTS = new Set(['critical', 'serious']);

for (const { name, path } of PAGES) {
  test(`${name} has no critical or serious axe violations`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('load');

    const { violations } = await new AxeBuilder({ page })
      .options({ rules: EXTRA_RULES })
      .withTags(WCAG_TAGS)
      .exclude(DECORATIVE)
      .analyze();
    const blocking = violations.filter((v) => BLOCKING_IMPACTS.has(v.impact ?? ''));

    // One line per violation with the offending selectors, so a failure is readable in CI.
    const report = blocking.map(
      (v) =>
        `${v.impact}: ${v.id} (${v.helpUrl})\n` +
        v.nodes.map((n) => `  ${n.target.join(' ')}`).join('\n'),
    );
    expect(blocking, report.join('\n')).toEqual([]);
  });
}
