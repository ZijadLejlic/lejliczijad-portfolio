import { site } from '@/data/site';

import { NO_TAB_TO_LINKS, tabKey, tabReachesLinks } from '../fixtures/keyboard';
import { expect, test } from '../fixtures/stable';

// P1.CONT.01: /contact shows the two call types, email, reply time, availability and local time,
// is reachable by keyboard, loads nothing from Cal.com, and never scrolls sideways.
test.describe('contact page', () => {
  test('renders the heading, breadcrumbs and both call types', async ({ page }) => {
    await page.goto('/contact');
    const main = page.getByRole('main');

    await expect(main.getByRole('heading', { level: 1 })).toHaveText(
      "Let's talk about your project",
    );
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Contact');
    await expect(main.getByRole('article', { name: 'Intro call' })).toContainText('15 min');
    await expect(main.getByRole('article', { name: 'Intro call' })).toContainText(
      'still exploring an idea',
    );
    await expect(main.getByRole('article', { name: 'Project consultation' })).toContainText(
      'already have a project in mind',
    );
    await expect(main.getByRole('article', { name: 'Project consultation' })).toContainText(
      '45 min',
    );
    await expect(main.getByRole('link', { name: /Book an intro call/ })).toHaveAttribute(
      'href',
      site.cal.intro,
    );
    await expect(main.getByRole('link', { name: /Book a consultation/ })).toHaveAttribute(
      'href',
      site.cal.consultation,
    );
  });

  test('shows email, reply time, availability and the live clock', async ({ page }) => {
    await page.goto('/contact');
    const main = page.getByRole('main');

    await expect(main.getByRole('link', { name: site.email })).toHaveAttribute(
      'href',
      `mailto:${site.email}`,
    );
    await expect(main.locator('.contact__reply-time')).toHaveText(
      'I reply within 24h on business days.',
    );
    await expect(main).toContainText('Available for new projects');
    await expect(main.locator('[data-local-clock]')).toBeVisible();
    await expect(main.locator('[data-local-time]')).toHaveText(/^\d{2}:\d{2}$/);
  });

  test('sends no request to Cal.com before a click', async ({ page }) => {
    const calRequests: string[] = [];
    page.on('request', (request) => {
      if (/(^|\.)cal\.com$/.test(new URL(request.url()).hostname)) calRequests.push(request.url());
    });
    await page.goto('/contact');
    await page.waitForLoadState('networkidle');
    expect(calRequests).toEqual([]);
  });

  // P1.CONT.02: the call cards open the booking calendar in a dialog, and only the click loads Cal.com.
  test('opens the booking calendar on click, loads Cal.com only then, and removes it on close', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name.includes('iphone') || testInfo.project.name.includes('pixel'),
      'Dialog flow is the same on touch; mouse and keyboard are covered here.',
    );
    const calRequests: string[] = [];
    await page.route(/^https:\/\/cal\.com\//, (route) => {
      calRequests.push(route.request().url());
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><title>stub</title>',
      });
    });
    await page.goto('/contact');
    await page.waitForLoadState('networkidle');
    expect(calRequests).toEqual([]);

    const trigger = page.getByRole('link', { name: /Book an intro call/ });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Book a call' });
    await expect(dialog).toBeVisible();
    const frame = dialog.locator('iframe');
    await expect(frame).toHaveCount(1);
    await expect(frame).toHaveAttribute('title', 'Intro call booking calendar');
    await expect(frame).toHaveAttribute(
      'src',
      /^https:\/\/cal\.com\/lejliczijad\/intro-15\?.*theme=dark/,
    );
    await expect.poll(() => calRequests.length).toBeGreaterThan(0);
    await expect(dialog.getByRole('link', { name: /Open on Cal\.com/ })).toHaveAttribute(
      'href',
      site.cal.intro,
    );

    await dialog.getByRole('button', { name: 'Close booking calendar' }).click();
    await expect(dialog).toBeHidden();
    await expect(frame).toHaveCount(0);
    await expect(trigger).toBeFocused();

    // The second card loads its own event type in the same dialog.
    await page.getByRole('link', { name: /Book a consultation/ }).click();
    await expect(dialog.locator('iframe')).toHaveAttribute('src', /consultation-45/);
    await expect(dialog.getByRole('link', { name: /Open on Cal\.com/ })).toHaveAttribute(
      'href',
      site.cal.consultation,
    );
  });

  test('a modified click still follows the link instead of opening the dialog', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'No modifier clicks on touch devices.');
    await page.route(/^https:\/\/cal\.com\//, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>stub</title>' }),
    );
    await page.goto('/contact');
    const opened = page.context().waitForEvent('page');
    await page.getByRole('link', { name: /Book an intro call/ }).click({ modifiers: ['Shift'] });
    await opened;
    await expect(page.getByRole('dialog', { name: 'Book a call' })).toBeHidden();
  });

  test('reaches the booking links by keyboard', async ({ page, browserName, isMobile }) => {
    test.skip(isMobile, 'No keyboard on touch devices.');
    test.skip(!tabReachesLinks(browserName), NO_TAB_TO_LINKS);
    await page.goto('/contact');
    const target = page.getByRole('link', { name: /Book an intro call/ });
    const tab = tabKey(browserName);
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press(tab);
      if (await target.evaluate((el) => el === document.activeElement)) break;
    }
    await expect(target).toBeFocused();
  });

  test('booking and form actions fill their available width on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/contact');
    const actions = page.locator('.call-card__cta, .contact-form__actions button');
    await expect(actions).toHaveCount(3);
    for (const action of await actions.all()) {
      await expect(action).toBeVisible();
      const remaining = await action.evaluate((element) => {
        const parent = element.parentElement;
        if (!parent) throw new Error('Expected action container.');
        const styles = getComputedStyle(parent);
        const contentWidth =
          parent.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight);
        return Math.abs(contentWidth - element.getBoundingClientRect().width);
      });
      expect(remaining).toBeLessThanOrEqual(1);
    }
  });

  test('does not scroll sideways on narrow and wide screens', async ({ page }) => {
    for (const width of [320, 375, 768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/contact');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `overflow at ${width}px`).toBeLessThanOrEqual(0);
    }
  });
});
