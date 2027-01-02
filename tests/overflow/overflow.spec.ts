import { expect, test } from '../fixtures/stable';

// P1.QA.01: no page may scroll sideways or push content past the viewport on any common width
// (prd.md §2.2, NFR-05). Two checks per page and width:
//   1. the document is not wider than the viewport (`scrollWidth <= clientWidth`);
//   2. no element that can widen the page sticks out of the viewport.
//
// Add every new indexable page here. Pages that only exist in dev (`/_dev/*`) are not covered.
// Case studies (`/work/<slug>`) join the list with the first real project (P1.WORK.08).
const PAGES = [
  { name: 'home', path: '/' },
  { name: 'about', path: '/about' },
  { name: 'contact', path: '/contact' },
  { name: 'estimate', path: '/estimate' },
  { name: 'guide', path: '/guide/web-app-cost' },
  { name: 'work', path: '/work' },
  { name: 'avicena', path: '/work/avicena' },
  { name: 'aligner', path: '/work/aligner' },
  { name: 'lab', path: '/lab' },
  { name: 'lab experiment', path: '/lab/face-scan-explained' },
  { name: 'privacy', path: '/privacy' },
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

// 280 px (folded phones) and 3440 px (ultrawide) are the P3.QA.03 extremes.
const WIDTHS = [280, 320, 360, 375, 390, 414, 768, 1024, 1280, 1440, 1920, 2560, 3440] as const;
const HEIGHT = 900;
// Touch emulation (Pixel 7, iPhone 15) only makes sense at phone widths; wider sizes are covered by
// the desktop projects, where resizing the window is what a real visitor does.
const MAX_PHONE_WIDTH = 430;

// Sub-pixel layout rounding is not an overflow a visitor can scroll to.
const TOLERANCE_PX = 1;

// Parked off-screen on purpose: the honeypot of the contact and guide forms is `aria-hidden`, out of
// the tab order and invisible, and sits left of the page where scrolling cannot reach it.
const INTENTIONALLY_OFFSCREEN = '.contact-form__trap, .guide-form__trap';

interface Offender {
  element: string;
  left: number;
  right: number;
}

interface OverflowReport {
  documentOverflow: number;
  bodyOverflow: number;
  offenders: Offender[];
}

function measureOverflow(args: { tolerance: number; ignore: string }): OverflowReport {
  const { tolerance, ignore } = args;
  const root = document.documentElement;
  const viewport = root.clientWidth;

  const describe = (el: Element): string => {
    const id = el.id ? `#${el.id}` : '';
    const classes = [...el.classList]
      .slice(0, 2)
      .map((name) => `.${name}`)
      .join('');
    return `${el.tagName.toLowerCase()}${id}${classes}`;
  };

  // An element inside a horizontally clipping or scrolling ancestor cannot widen the page, so it is
  // not an offender (the logo marquee and the hero face anchor are wider than the viewport on
  // purpose). `position: fixed` escapes the ancestors' clipping, so it is checked anyway.
  const isClipped = (el: Element): boolean => {
    if (getComputedStyle(el).position === 'fixed') return false;
    for (let parent = el.parentElement; parent && parent !== root; parent = parent.parentElement) {
      const { overflowX, position } = getComputedStyle(parent);
      if (overflowX !== 'visible') return true;
      if (position === 'fixed') return false;
    }
    return false;
  };

  const offenders: Offender[] = [];
  for (const el of document.body.querySelectorAll('*')) {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.display === 'contents') {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    if (rect.right <= viewport + tolerance && rect.left >= -tolerance) continue;
    if (el.closest(ignore) || isClipped(el)) continue;
    offenders.push({
      element: describe(el),
      left: Math.round(rect.left),
      right: Math.round(rect.right),
    });
  }

  return {
    documentOverflow: root.scrollWidth - viewport,
    bodyOverflow: document.body.scrollWidth - viewport,
    offenders: offenders.slice(0, 10),
  };
}

for (const { name, path } of PAGES) {
  test.describe(`${name} (${path})`, () => {
    for (const width of WIDTHS) {
      test(`no horizontal overflow at ${width}px`, async ({ page, isMobile }) => {
        test.skip(isMobile && width > MAX_PHONE_WIDTH, 'Wide sizes run in the desktop projects.');

        await page.setViewportSize({ width, height: HEIGHT });
        await page.goto(path);
        await page.waitForLoadState('load');
        // Fonts change line breaks, so measure after they are in.
        await page.evaluate(() => document.fonts.ready);

        const report = await page.evaluate(measureOverflow, {
          tolerance: TOLERANCE_PX,
          ignore: INTENTIONALLY_OFFSCREEN,
        });

        expect(report.documentOverflow, 'document scrolls sideways').toBeLessThanOrEqual(
          TOLERANCE_PX,
        );
        expect(report.bodyOverflow, 'body scrolls sideways').toBeLessThanOrEqual(TOLERANCE_PX);
        expect(report.offenders, 'elements outside the viewport').toEqual([]);
      });
    }
  });
}

// P3.QA.03: zoom (WCAG 1.4.10 reflow), a phone in landscape and a large browser font. Zoom is the
// same as a smaller viewport: 1280 x 1024 at 200 % and 400 %.
const EDGE_CASES = [
  { name: '200 % zoom', width: 640, height: 512, font: 16 },
  { name: '400 % zoom', width: 320, height: 256, font: 16 },
  { name: 'phone in landscape', width: 844, height: 390, font: 16 },
  { name: '32 px browser font on a phone', width: 375, height: 812, font: 32 },
] as const;

for (const { name, path } of PAGES) {
  test.describe(`${name} (${path}) edge cases`, () => {
    for (const edge of EDGE_CASES) {
      test(`no horizontal overflow: ${edge.name}`, async ({ page, browserName, isMobile }) => {
        // The font size is set over CDP, which only desktop Chromium takes the way a user setting
        // does; the other sizes are covered by the same CSS in every engine.
        test.skip(browserName !== 'chromium' || isMobile, 'Desktop Chromium only.');

        const session = await page.context().newCDPSession(page);
        await session.send('Page.enable');
        await session.send('Page.setFontSizes', { fontSizes: { standard: edge.font } });
        await page.setViewportSize({ width: edge.width, height: edge.height });
        await page.goto(path);
        await page.waitForLoadState('load');
        await page.evaluate(() => document.fonts.ready);

        const report = await page.evaluate(measureOverflow, {
          tolerance: TOLERANCE_PX,
          ignore: INTENTIONALLY_OFFSCREEN,
        });

        expect(report.documentOverflow, 'document scrolls sideways').toBeLessThanOrEqual(
          TOLERANCE_PX,
        );
        expect(report.offenders, 'elements outside the viewport').toEqual([]);
      });
    }
  });
}
