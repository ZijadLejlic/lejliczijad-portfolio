import type { Page, Route } from '@playwright/test';

import { SEND_TIMEOUT_MS } from '@/components/sections/contact-form';
import { site } from '@/data/site';

import { expect, test } from '../fixtures/stable';
import { TURNSTILE_HOST, fulfillTurnstile, stubTurnstile } from '../fixtures/turnstile';

// P1.CONT.03 and P1.CONT.04: the contact form on /contact. The API is mocked with page.route, so no
// email is sent, and Turnstile is the local stub from the shared fixture (tokens test-token-1, -2…).

const ENDPOINT = '**/api/contact';
const TOKEN_INPUT = 'form[data-contact-form] input[name="cf-turnstile-response"]';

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

/** Waits until the widget (stub) has put a token in the form, as a visitor waits for the check. */
async function waitForToken(
  page: Page,
  token: string | RegExp = /^test-token-\d+$/,
): Promise<void> {
  await expect(page.locator(TOKEN_INPUT)).toHaveValue(token);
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
      company: 'Company (optional)',
      'project-type': 'Project type',
      budget: 'Budget',
      timeline: 'Timeline (optional)',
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

  test('accepts an inquiry without a fixed budget, company or timeline', async ({ page }) => {
    let body: Record<string, unknown> = {};
    await page.route(ENDPOINT, (route) => {
      body = route.request().postDataJSON() as Record<string, unknown>;
      return json(route, 200, { ok: true });
    });
    const form = page.getByRole('form', { name: 'Send a message' });
    await expect(form.locator('[required]')).toHaveCount(6);
    await expect(page.locator('#contact-company')).not.toHaveAttribute('required', /.*/);
    await expect(page.locator('#contact-timeline')).not.toHaveAttribute('required', /.*/);
    await expect(form.getByRole('link', { name: 'Email me instead' })).toHaveAttribute(
      'href',
      `mailto:${site.email}`,
    );
    await fillValid(page);
    await page.locator('#contact-project-type').selectOption('other');
    await page.locator('#contact-budget').selectOption('not-sure');
    await waitForToken(page);
    await form.getByRole('button', { name: 'Send message' }).click();
    await expect(page.locator('[data-contact-status]')).toHaveAttribute('data-state', 'success');
    expect(body).toMatchObject({ projectType: 'other', budget: 'not-sure', company: '' });
    expect(body).not.toHaveProperty('timeline');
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
    // A widget that renders but never solves, like an unanswered interactive check.
    await stubTurnstile(page, { issueTokens: false });
    await page.goto('/contact');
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
    await waitForToken(page);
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
      turnstileToken: 'test-token-1',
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
    await waitForToken(page);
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
    await waitForToken(page);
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

  test('offline says so, keeps the text and sends once the network is back', async ({
    page,
    context,
  }) => {
    await fillValid(page);
    await waitForToken(page);
    await page.route(ENDPOINT, (route) => route.abort('internetdisconnected'));
    await context.setOffline(true);
    const status = page.locator('[data-contact-status]');
    const button = page.getByRole('button', { name: /Send message/ });
    await button.click();
    await expect(status).toContainText("You're offline, so your message was not sent.");
    await expect(status).toContainText(site.email);
    await expect(status).toHaveAttribute('data-state', 'error');
    await expect(page.locator('#contact-name')).toHaveValue('Ada Lovelace');
    await expect(button).not.toHaveAttribute('aria-disabled', /.*/);

    await page.unroute(ENDPOINT);
    await page.route(ENDPOINT, (route) => json(route, 200, { ok: true }));
    await context.setOffline(false);
    await expect(status).toHaveAttribute('data-state', 'idle');
    await waitForToken(page);
    await button.click();
    await expect(status).toContainText('on its way');
  });

  test('a check that could not load offline loads again once the network is back', async ({
    page,
    context,
  }) => {
    await page.route(TURNSTILE_HOST, (route) => route.abort('internetdisconnected'));
    await page.goto('/contact');
    await context.setOffline(true);
    await fillValid(page);
    const slot = page.locator('[data-turnstile-slot]');
    await expect(slot).toHaveAttribute('data-turnstile-state', 'failed');
    const status = page.locator('[data-contact-status]');
    const button = page.getByRole('button', { name: /Send message/ });
    await button.click();
    await expect(status).toContainText("You're offline");
    await expect(status).not.toContainText('Reload');

    await stubTurnstile(page);
    await page.route(ENDPOINT, (route) => json(route, 200, { ok: true }));
    await context.setOffline(false);
    await waitForToken(page);
    await button.click();
    await expect(status).toContainText('on its way');
  });

  test('a server that never answers ends in a clear message, not an endless spinner', async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto('/contact');
    await page.route(ENDPOINT, () => undefined);
    await fillValid(page);
    await waitForToken(page);
    const status = page.locator('[data-contact-status]');
    await page.getByRole('button', { name: /Send message/ }).click();
    await expect(status).toContainText('Sending your message');
    await page.clock.fastForward(SEND_TIMEOUT_MS);
    await expect(status).toContainText('The server took too long to answer');
    await expect(status).toHaveAttribute('data-state', 'error');
    await expect(page.locator('#contact-name')).toHaveValue('Ada Lovelace');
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

test.describe('contact form: Turnstile', () => {
  test('loads the check only when the form comes near, then renders it dark and flexible', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    const scripts: string[] = [];
    page.on('request', (request) => {
      if (request.url().startsWith('https://challenges.cloudflare.com/')) {
        scripts.push(request.url());
      }
    });
    await page.goto('/contact');
    const form = page.locator('form[data-contact-form]');
    await expect(form).toBeVisible();
    const slot = form.locator('[data-turnstile-slot]');

    // On a phone the form starts well below the first screen and the preload margin.
    const distance = await form.evaluate((element) => {
      return element.getBoundingClientRect().top - window.innerHeight;
    });
    expect(distance).toBeGreaterThan(400);
    await page.waitForLoadState('load');
    await expect(slot).toHaveAttribute('data-turnstile-state', 'idle');
    expect(scripts).toHaveLength(0);

    // Focus anywhere in the form starts it.
    await page.locator('#contact-name').focus();
    await expect(slot).toHaveAttribute('data-turnstile-state', 'ready');
    await waitForToken(page, 'test-token-1');
    expect(scripts).toHaveLength(1);
    expect(scripts[0]).toBe(
      'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad',
    );

    const renders = await page.evaluate(
      () =>
        (window as unknown as { __turnstileStub: { renders: unknown[] } }).__turnstileStub.renders,
    );
    expect(renders).toEqual([
      {
        sitekey: expect.stringMatching(/^[0-3]x/) as unknown,
        action: 'contact',
        theme: 'dark',
        size: 'flexible',
        'response-field-name': 'cf-turnstile-response',
        'refresh-expired': 'auto',
      },
    ]);
    // The widget sits inside the form, so its token travels with the other fields.
    await expect(slot.locator('input[name="cf-turnstile-response"]')).toHaveCount(1);
  });

  test('scrolling near the form starts the check without any focus', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/contact');
    const slot = page.locator('[data-turnstile-slot]');
    await expect(slot).toHaveAttribute('data-turnstile-state', 'idle');
    await page.locator('form[data-contact-form] button[type="submit"]').scrollIntoViewIfNeeded();
    await expect(slot).toHaveAttribute('data-turnstile-state', 'ready');
  });

  test('every send that spent the token gets a fresh one; a 422 keeps it', async ({ page }) => {
    const tokens: unknown[] = [];
    let answer = 422;
    await page.route(ENDPOINT, (route) => {
      tokens.push((route.request().postDataJSON() as Record<string, unknown>)['turnstileToken']);
      return answer === 422
        ? json(route, 422, {
            ok: false,
            error: {
              code: 'validation_failed',
              message: 'Please check the highlighted fields.',
              fields: { email: 'Enter a valid email address.' },
            },
          })
        : json(route, 200, { ok: true });
    });
    await page.goto('/contact');
    const resets = (): Promise<number> =>
      page.evaluate(
        () => (window as unknown as { __turnstileStub: { resets: number } }).__turnstileStub.resets,
      );

    await fillValid(page);
    await waitForToken(page, 'test-token-1');
    const button = page.getByRole('button', { name: 'Send message' });
    await button.click();
    await expect(page.locator('#contact-email')).toBeFocused();
    expect(await resets()).toBe(0);

    answer = 200;
    await button.click();
    await expect(page.locator('[data-contact-status]')).toContainText('on its way');
    expect(await resets()).toBe(1);
    await waitForToken(page, 'test-token-2');

    await fillValid(page);
    await button.click();
    await expect.poll(() => tokens.length).toBe(3);
    expect(tokens).toEqual(['test-token-1', 'test-token-1', 'test-token-2']);
  });

  test('a blocked check says so and offers email instead of a dead end', async ({ page }) => {
    await page.route(TURNSTILE_HOST, (route) => route.abort('blockedbyclient'));
    let requests = 0;
    await page.route(ENDPOINT, (route) => {
      requests += 1;
      return json(route, 200, { ok: true });
    });
    await page.goto('/contact');
    const slot = page.locator('[data-turnstile-slot]');
    await page.locator('#contact-name').focus();
    await expect(slot).toHaveAttribute('data-turnstile-state', 'failed');
    await expect(slot).toBeHidden();
    const status = page.locator('[data-contact-status]');
    await expect(status).toContainText('The security check could not load.');
    await expect(status).toContainText(site.email);

    await fillValid(page);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(status).toContainText('The security check could not load.');
    expect(requests).toBe(0);
  });

  test('a late script still renders the widget once', async ({ page }) => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(TURNSTILE_HOST, async (route) => {
      await held;
      await fulfillTurnstile(route);
    });
    await page.goto('/contact');
    const slot = page.locator('[data-turnstile-slot]');
    await page.locator('#contact-name').focus();
    await expect(slot).toHaveAttribute('data-turnstile-state', 'loading');
    // Leaving and re-entering the form while it loads must not start a second load.
    await page.locator('#contact-email').focus();
    release();
    await expect(slot).toHaveAttribute('data-turnstile-state', 'ready');
    await expect(slot.locator('[data-turnstile-stub]')).toHaveCount(1);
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
