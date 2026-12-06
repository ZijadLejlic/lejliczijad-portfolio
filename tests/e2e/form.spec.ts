import { expect, test } from '../fixtures/stable';

// Form fields (P1.DS.21) on the component gallery (/_dev/ui exists in dev and preview builds only):
// label wiring, error exposure, counter, and keyboard behavior. Runs in all 5 Playwright projects;
// tests that need a physical keyboard skip the touch projects.

test.describe('Form fields', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/_dev/ui#input');
  });

  test('a click on the label focuses the field, and its name is the label', async ({ page }) => {
    const name = page.locator('#demo-name');
    await expect(name).toHaveAccessibleName('Name');
    await expect(name).toHaveAccessibleDescription('The name I should use when I reply.');
    await page.locator('label[for="demo-name"]').click();
    await expect(name).toBeFocused();
  });

  test('an error is announced as the description and marks the field invalid', async ({ page }) => {
    const email = page.locator('#demo-email');
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await expect(email).toHaveAccessibleDescription('Enter a valid email address.');
    // Text and icon, not color alone.
    const error = page.locator('#demo-email-error');
    await expect(error).toContainText('Enter a valid email address.');
    await expect(error.locator('svg')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('#demo-name')).not.toHaveAttribute('aria-invalid', /.*/);
  });

  test('controls are at least 44 px tall and stay inside a 320 px viewport', async ({ page }) => {
    for (const id of ['#demo-name', '#demo-email']) {
      const box = await page.locator(id).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    await page.setViewportSize({ width: 320, height: 800 });
    for (const section of [
      'input',
      'textarea',
      'select',
      'checkbox',
      'radio-card',
      'form-status',
    ]) {
      await page.goto(`/_dev/ui#${section}`);
      // Measures the fields themselves, not the whole page: the footer's heading is a different
      // lane's concern. Web fonts change text widths when they arrive, so wait for them.
      const outside = await page.evaluate(async () => {
        await document.fonts.ready;
        const limit = document.documentElement.clientWidth;
        return [
          ...document.querySelectorAll<HTMLElement>(
            '.field, .field__input, .checkbox, .radio-card, .form-status',
          ),
        ]
          .filter((el) => el.getBoundingClientRect().right > limit + 0.5)
          .map((el) => el.className);
      });
      expect(outside, section).toEqual([]);
    }
  });

  test('textarea counter follows the text and speaks only at the thresholds', async ({ page }) => {
    await page.goto('/_dev/ui#textarea');
    const area = page.locator('#demo-message');
    const counter = page.locator('#textarea [data-counter]').first();
    const status = counter.locator('[data-counter-status]');

    await expect(counter).toBeVisible();
    await expect(counter.locator('[data-counter-text]')).toHaveText('0 / 200');

    await area.fill('Hello');
    await expect(counter.locator('[data-counter-text]')).toHaveText('5 / 200');
    await expect(status).toHaveText('');

    await area.fill('x'.repeat(180));
    await expect(status).toHaveText('20 characters left.');
    await expect(counter).toHaveAttribute('data-level', 'near');

    // Still near: no new announcement text is written for every character.
    await area.fill('x'.repeat(185));
    await expect(counter.locator('[data-counter-text]')).toHaveText('185 / 200');

    await area.fill('x'.repeat(200));
    await expect(status).toHaveText('Character limit reached (200).');
    await expect(counter).toHaveAttribute('data-level', 'limit');

    // The browser enforces the limit itself.
    await area.pressSequentially('more');
    await expect(area).toHaveValue('x'.repeat(200));

    await area.fill('short');
    await expect(status).toHaveText('');
    await expect(counter).toHaveAttribute('data-level', 'ok');
  });

  test('textarea counter is exposed as text for assistive tech only through its live region', async ({
    page,
  }) => {
    await page.goto('/_dev/ui#textarea');
    const counter = page.locator('#textarea [data-counter]').first();
    await expect(counter.locator('[data-counter-text]')).toHaveAttribute('aria-hidden', 'true');
    await expect(counter.locator('[data-counter-status]')).toHaveAttribute('role', 'status');
  });

  test('select keeps the native control and fails required until a choice is made', async ({
    page,
  }) => {
    await page.goto('/_dev/ui#select');
    const select = page.locator('#demo-type');
    await expect(select).toHaveAccessibleName('Project type');
    await expect(select).toHaveValue('');
    expect(await select.evaluate((el: HTMLSelectElement) => el.validity.valueMissing)).toBe(true);
    await select.selectOption('web-app');
    expect(await select.evaluate((el: HTMLSelectElement) => el.validity.valueMissing)).toBe(false);
    await expect(page.locator('#demo-budget')).toHaveAccessibleDescription(
      'Choose a budget range.',
    );
  });

  test('checkbox toggles from its label, and a link inside the label does not toggle it', async ({
    page,
  }) => {
    await page.goto('/_dev/ui#checkbox');
    const consent = page.locator('#demo-consent');
    await expect(consent).toHaveAccessibleName(/I agree to the Privacy Policy/);
    await expect(consent).toHaveAccessibleDescription('Required to send the form.');
    await expect(consent).not.toBeChecked();

    await page
      .locator('label[for="demo-consent"] .checkbox__text')
      .click({ position: { x: 4, y: 4 } });
    await expect(consent).toBeChecked();
    await page.locator('label[for="demo-consent"] a').click();
    await expect(consent).toBeChecked();

    await expect(page.locator('#demo-consent-error')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#demo-consent-error')).toHaveAccessibleDescription(
      'Please accept to continue.',
    );
  });

  test('checkbox toggles with Space and shows a visible focus ring', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Needs a physical keyboard.');
    await page.goto('/_dev/ui#checkbox');
    const newsletter = page.locator('#demo-newsletter');
    await expect(newsletter).toBeChecked();
    await newsletter.focus();
    await page.keyboard.press('Space');
    await expect(newsletter).not.toBeChecked();
    const outline = await page
      .locator('label[for="demo-newsletter"] .checkbox__box')
      .evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).toBe('solid');
  });

  test('radio cards behave as a radio group: arrow keys move, a check mark shows the choice', async ({
    page,
    isMobile,
    browserName,
  }) => {
    test.skip(isMobile, 'Needs a physical keyboard.');
    await page.goto('/_dev/ui#radio-card');
    const group = page.getByRole('radiogroup', { name: 'Project type' });
    await expect(group).toHaveAccessibleDescription('Pick the closest match.');

    const app = page.getByRole('radio', { name: 'Custom web app' });
    const site = page.getByRole('radio', { name: 'Business website' });
    await expect(app).toBeChecked();
    await expect(app).toHaveAccessibleDescription('Accounts, roles, dashboards.');

    await app.focus();
    await page.keyboard.press('ArrowDown');
    await expect(site).toBeChecked();
    await expect(site).toBeFocused();
    await expect(app).not.toBeChecked();

    const card = page.locator('.radio-card', { has: site });
    // WebKit does not match :focus-visible for a radio focused from script, and Safari skips radios
    // with Tab unless Full Keyboard Access is on, so the ring is asserted in the other engines.
    if (browserName !== 'webkit') {
      expect(await card.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');
    }
    const tick = card.locator('.radio-card__mark svg');
    await expect(tick).toHaveCSS('opacity', '1');
    const other = page.locator('.radio-card', { has: app }).locator('.radio-card__mark svg');
    await expect(other).toHaveCSS('opacity', '0');
  });

  test('a clicked radio card selects, and an error is exposed on the group', async ({ page }) => {
    await page.goto('/_dev/ui#radio-card');
    await page.locator('.radio-card', { hasText: 'Promo video' }).click();
    await expect(page.getByRole('radio', { name: 'Promo video' })).toBeChecked();

    const speed = page.getByRole('radiogroup', { name: 'Timeline (error)' });
    await expect(speed).toHaveAttribute('aria-invalid', 'true');
    await expect(speed).toHaveAccessibleDescription('Choose a timeline.');
  });

  test('form status is a polite live region that is present while empty', async ({ page }) => {
    await page.goto('/_dev/ui#form-status');
    const live = page.locator('#demo-status-live');
    await expect(live).toHaveAttribute('role', 'status');
    await expect(live).toHaveAttribute('aria-live', 'polite');
    await expect(live).toBeEmpty();
    await expect(page.locator('.form-status[data-state="error"]')).toContainText(
      'email me directly',
    );
  });
});
