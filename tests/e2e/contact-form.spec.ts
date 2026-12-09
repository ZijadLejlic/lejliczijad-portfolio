import type { Page, Route } from '@playwright/test';

import { site } from '@/data/site';

import { expect, test } from '../fixtures/stable';

// P1.CONT.03: the contact form on /contact. The API is mocked with page.route, so no email is sent
// and no Turnstile widget is needed; tests that need a token add the hidden input the widget
// would add (P1.CONT.04).

const ENDPOINT = '**/api/contact';

async function fillValid(page: Page): Promise<void> {
  await page.locator('#contact-name').fill('Ada Lovelace');
  await page.locator('#contact-email').fill('ada@example.com');
  await page.locator('#contact-project-type').selectOption('web-app');
  await page.locator('#contact-budget').selectOption('10-25k');
  await page.locator('#contact-message').fill('I need a booking system for three clinics.');
  // The real input sits under the drawn box; click the label text, as a visitor would.
  await page
    .locator('label[for="contact-consent"] .checkbox__text')
    .click({ position: { x: 4, y: 4 } });
  await expect(page.locator('#contact-consent')).toBeChecked();
}

async function addTurnstileToken(page: Page): Promise<void> {
  await page.locator('form[data-contact-form]').evaluate((form) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = 'cf-turnstile-response';
    input.value = 'test-token';
    form.append(input);
  });
}

function json(route: Route, status: number, body: unknown): Promise<void> {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
}

test.describe('contact form', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/contact');
    await expect(page.locator('form[data-contact-form]')).toBeVisible();
  });

  test('is named by its heading and labels every field', async ({ page }) => {
    const form = page.getByRole('form', { name: 'Send a message' });
    await expect(form).toBeVisible();
    const names = {
      name: 'Name',
      email: 'Email',
      company: 'Company',
      'project-type': 'Project type',
      budget: 'Budget',
      timeline: 'Timeline',
      message: 'Message',
    };
    for (const [id, name] of Object.entries(names)) {
      await expect(page.locator(`#contact-${id}`)).toHaveAccessibleName(name);
    }
    await expect(page.locator('#contact-consent')).toHaveAccessibleName(
      'I agree to the Privacy Policy',
    );
    await expect(page.locator('#contact-message')).toHaveAttribute('maxlength', '5000');
    await expect(form.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute(
      'href',
      '/privacy',
    );
    // The honeypot is out of the tab order and hidden from assistive tech.
    await expect(page.locator('#contact-website')).toHaveAttribute('tabindex', '-1');
    await expect(form.getByRole('textbox', { name: 'Leave this field empty' })).toHaveCount(0);
  });

  test('an empty submit shows errors, focuses the first field and sends nothing', async ({
    page,
  }) => {
    let requests = 0;
    await page.route(ENDPOINT, (route) => {
      requests += 1;
      return json(route, 200, { ok: true });
    });
    await page.getByRole('button', { name: 'Send message' }).click();

    const name = page.locator('#contact-name');
    await expect(name).toBeFocused();
    await expect(name).toHaveAttribute('aria-invalid', 'true');
    await expect(name).toHaveAccessibleDescription('Enter your name (2–100 characters).');
    await expect(page.locator('#contact-email')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#contact-consent')).toHaveAccessibleDescription(
      'Please agree to the Privacy Policy.',
    );
    // Optional fields stay valid; the error has an icon, not color alone.
    await expect(page.locator('#contact-company')).not.toHaveAttribute('aria-invalid', /.*/);
    await expect(page.locator('#contact-name-error svg')).toHaveCount(1);
    await expect(page.locator('[data-contact-status]')).toHaveText(
      'Please check the highlighted fields.',
    );
    expect(requests).toBe(0);
  });

  test('a corrected field drops its error while typing', async ({ page }) => {
    await page.getByRole('button', { name: 'Send message' }).click();
    const name = page.locator('#contact-name');
    await expect(name).toHaveAttribute('aria-invalid', 'true');
    await name.fill('Ada Lovelace');
    await expect(name).not.toHaveAttribute('aria-invalid', /.*/);
    await expect(page.locator('#contact-name-error')).toHaveCount(0);
    // The message hint is still the description of its textarea.
    await expect(page.locator('#contact-message')).toHaveAccessibleDescription(
      /What are you building.*Tell me a bit more/,
    );
  });

  test('without the security check the form asks for it instead of sending', async ({ page }) => {
    let requests = 0;
    await page.route(ENDPOINT, (route) => {
      requests += 1;
      return json(route, 200, { ok: true });
    });
    await fillValid(page);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.locator('[data-contact-status]')).toContainText(
      'Complete the security check.',
    );
    expect(requests).toBe(0);
  });

  test('sends JSON, shows the busy state, then success, and resets', async ({ page }) => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    let body: Record<string, unknown> = {};
    await page.route(ENDPOINT, async (route) => {
      const request = route.request();
      expect(request.method()).toBe('POST');
      expect(request.headers()['content-type']).toBe('application/json');
      body = request.postDataJSON() as Record<string, unknown>;
      await held;
      await json(route, 200, { ok: true });
    });

    await fillValid(page);
    await addTurnstileToken(page);
    const button = page.getByRole('button', { name: /Send message/ });
    await button.click();

    await expect(page.locator('form[data-contact-form]')).toHaveAttribute('aria-busy', 'true');
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('[data-contact-status]')).toContainText('Sending your message');
    release();

    const status = page.locator('[data-contact-status]');
    await expect(status).toContainText('Thanks, your message is on its way.');
    await expect(status).toBeFocused();
    await expect(button).not.toHaveAttribute('aria-disabled', /.*/);
    await expect(page.locator('#contact-name')).toHaveValue('');
    await expect(page.locator('#contact-consent')).not.toBeChecked();

    expect(body).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      projectType: 'web-app',
      budget: '10-25k',
      consent: true,
      website: '',
      turnstileToken: 'test-token',
    });
    expect(body).not.toHaveProperty('timeline');
    expect(typeof body['elapsedMs']).toBe('number');
  });

  test('a server validation error lands on its field', async ({ page }) => {
    await page.route(ENDPOINT, (route) =>
      json(route, 422, {
        ok: false,
        error: {
          code: 'validation_failed',
          message: 'Please check the highlighted fields.',
          fields: { email: 'Enter a valid email address.' },
        },
      }),
    );
    await fillValid(page);
    await addTurnstileToken(page);
    await page.getByRole('button', { name: 'Send message' }).click();
    const email = page.locator('#contact-email');
    await expect(email).toBeFocused();
    await expect(email).toHaveAccessibleDescription('Enter a valid email address.');
  });

  test('a delivery failure and a network failure show what to do next', async ({ page }) => {
    await page.route(ENDPOINT, (route) =>
      json(route, 502, {
        ok: false,
        error: {
          code: 'delivery_failed',
          message: 'Your message could not be sent. Please email me directly.',
        },
      }),
    );
    await fillValid(page);
    await addTurnstileToken(page);
    const status = page.locator('[data-contact-status]');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(status).toContainText('Please email me directly.');
    await expect(status).toHaveAttribute('data-state', 'error');
    // The form keeps what was typed, so nothing is lost.
    await expect(page.locator('#contact-name')).toHaveValue('Ada Lovelace');

    await page.unroute(ENDPOINT);
    await page.route(ENDPOINT, (route) => route.abort('failed'));
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(status).toContainText(`email me at ${site.email}`);
  });

  test('stays inside a 320 px viewport', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    // Load at that width, as a phone would; WebKit can keep a 1 px leftover after a live resize.
    await page.goto('/contact');
    await expect(page.locator('form[data-contact-form]')).toBeVisible();
    // Show every error, the widest state of the form.
    await page.locator('form[data-contact-form] button[type="submit"]').click();
    await expect(page.locator('#contact-name')).toHaveAttribute('aria-invalid', 'true');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});

test.describe('contact form without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('hides the form and offers the email address', async ({ page }) => {
    await page.goto('/contact');
    await expect(page.locator('form[data-contact-form]')).toBeHidden();
    await expect(page.locator('.contact-form__noscript a')).toHaveAttribute(
      'href',
      `mailto:${site.email}`,
    );
  });
});
