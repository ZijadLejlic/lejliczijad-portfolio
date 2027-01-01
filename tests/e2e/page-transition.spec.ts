// Imports `test` from Playwright directly: the stable fixture forces `?fx=off` and reduced motion,
// and this spec needs other tiers and motion on (tech.md §16).
import { expect, test, type Page } from '@playwright/test';

import { TRANSITION_ATTRIBUTE } from '@/fx/transitions/controller';

// P1.FX.15: the fallback page transition. The three modes:
// - high and medium tier with motion: the particle transition (tests/e2e/fx-transition.spec.ts);
// - low and static tier with motion: a short cross-fade of the root View Transition snapshots
//   (src/styles/page-transition.css), or of <main> and the footer without the API;
// - reduced motion: no animation at all.
// `?fx=low` falls to static without a hardware GPU (CI); both must cross-fade, so the assertions
// do not depend on the GPU.

/** --dur-fast; the cross-fade uses it for both halves. */
const FADE_MS = 200;

interface Recorded {
  /** The browser ran a real View Transition for this navigation. */
  viewTransition: boolean;
  /** Animations on the root View Transition pseudo-elements, or on <main> in Astro's fallback. */
  animations: { target: string; name: string; duration: number }[];
  /** Every value `data-fx-transition` took on <html>. */
  phases: (string | null)[];
}

async function navigate(page: Page, href: string): Promise<Recorded> {
  await page.evaluate((attribute) => {
    const recorded: Recorded = { viewTransition: false, animations: [], phases: [] };
    (window as unknown as { __recorded: Recorded }).__recorded = recorded;
    const collect = (): void => {
      for (const animation of document.getAnimations()) {
        const effect = animation.effect;
        if (!(effect instanceof KeyframeEffect)) continue;
        const pseudo = effect.pseudoElement ?? '';
        const target =
          pseudo || (effect.target instanceof Element ? effect.target.tagName.toLowerCase() : '');
        if (!/view-transition-(old|new)\(root\)|^main$/.test(target)) continue;
        const name = animation instanceof CSSAnimation ? animation.animationName : '';
        const duration = Number(effect.getComputedTiming().duration);
        if (!recorded.animations.some((a) => a.target === target && a.name === name)) {
          recorded.animations.push({ target, name, duration });
        }
      }
    };
    document.addEventListener(
      'astro:before-swap',
      (event) => {
        const transition = (event as Event & { viewTransition?: ViewTransition }).viewTransition;
        recorded.viewTransition = 'startViewTransition' in document;
        // Real API: the pseudo-elements animate once `ready` settles. Fallback: the `old` fade
        // runs right now, the `new` one starts after the swap.
        void transition?.ready.then(collect, () => undefined);
        collect();
        requestAnimationFrame(collect);
      },
      { once: true },
    );
    document.addEventListener('astro:after-swap', () => requestAnimationFrame(collect), {
      once: true,
    });
    const observer = new MutationObserver(() =>
      recorded.phases.push(document.documentElement.getAttribute(attribute)),
    );
    observer.observe(document.documentElement, { attributeFilter: [attribute] });
  }, TRANSITION_ATTRIBUTE);
  // Visible links only: on Home the header CTA hides next to the hero's own (P1.LAY.12). The call
  // buttons also point to /contact, but they open the calendar.
  await page.locator(`a[href="${href}"]:not([data-cal-embed]):visible`).first().click();
  await page.waitForURL(`**${href}`);
  await page.waitForTimeout(FADE_MS * 3);
  return page.evaluate(() => (window as unknown as { __recorded: Recorded }).__recorded);
}

async function bootFx(page: Page, url: string): Promise<void> {
  await page.goto(url);
  // `?fx=off` never boots the FX; any other tier settles on one of these.
  if (!url.includes('fx=off')) {
    await expect(page.locator('#fx')).toHaveAttribute(
      'data-fx-status',
      /^(running|static|failed)$/,
      { timeout: 20_000 },
    );
  }
}

test.describe('with motion', () => {
  // The project default is reduced motion (playwright.config.ts).
  test.use({ reducedMotion: 'no-preference' });

  for (const tier of ['off', 'low'] as const) {
    test(`cross-fades the page on the ${tier} tier`, async ({ page }) => {
      await bootFx(page, `/?fx=${tier}`);
      const canvas = await page.locator('#fx').elementHandle();

      const recorded = await navigate(page, '/contact');

      // The particle transition never takes over below the medium tier.
      expect(recorded.phases.filter(Boolean)).toEqual([]);
      const fades = recorded.animations.map(({ target, name }) => `${target} ${name}`);
      if (recorded.viewTransition) {
        expect(fades).toEqual(
          expect.arrayContaining([
            '::view-transition-old(root) page-fade-out',
            '::view-transition-new(root) page-fade-in',
          ]),
        );
      } else {
        expect(fades).toEqual(expect.arrayContaining(['main page-fade-out', 'main page-fade-in']));
      }
      for (const animation of recorded.animations) expect(animation.duration).toBe(FADE_MS);

      // The canvas is the same node and the new page has nothing left of the fade.
      expect(await page.locator('#fx').evaluate((element, old) => element === old, canvas)).toBe(
        true,
      );
      await expect(page.locator('#main-content')).toHaveCSS('opacity', '1');
      await expect(page.locator('#main-content h1')).toBeFocused();
    });
  }
});

test('does not animate the swap under reduced motion', async ({ page }) => {
  await bootFx(page, '/?fx=low');
  const recorded = await navigate(page, '/contact');
  expect(recorded.phases.filter(Boolean)).toEqual([]);
  // Astro sets `animation: none` on the pseudo-elements; motion.css cuts anything else to 0.01 ms.
  for (const animation of recorded.animations) expect(animation.duration).toBeLessThan(1);
  await expect(page.locator('#main-content')).toHaveCSS('opacity', '1');
});
