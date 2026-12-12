import type { Page, Route } from '@playwright/test';

import { site } from '@/data/site';
import { CONTACT_LIMITS, contactSchema } from '@/server/schemas/contact';

import { expect, test } from '../fixtures/stable';

// P1.CONT.12: the contact form from a visitor's side, sending to a stand-in for POST /api/contact.
//
// The stand-in (`fakeContactApi`) follows the order of the real pipeline (tech.md §9.1): validation
// with the shared zod schema (422), the silent drop for a filled honeypot or a too-quick send
// (200, nothing sent), the per-minute rate limit (429 + Retry-After), the one-time Turnstile token
// (400), and then delivery. Delivery goes to a recorded mock instead of Resend, so the test can
// say exactly what would have been mailed, and no email is ever sent. What the Worker does with
// real Resend, siteverify and rate limiter bindings is covered in tests/api/contact.test.ts
// (workerd); this file covers what the visitor sees and what the browser sends.

const ENDPOINT = '**/api/contact';
const TOKEN_INPUT = 'form[data-contact-form] input[name="cf-turnstile-response"]';
const TOKEN_PATTERN = /^test-token-\d+$/;
const MIN_FILL_MS = 3000;
const PER_MINUTE_LIMIT = 5;

type Delivery = 'ok' | 'resend-down';

interface FakeApiOptions {
  /** Reject a send faster than the real server's minimum fill time (silent 200). Default off. */
  enforceFillTime?: boolean;
}

interface FakeApi {
  /** Bodies the mocked Resend accepted, in order. */
  sent: Array<Record<string, unknown>>;
  /** Every request that reached the API, whatever the answer. */
  requests: Array<Record<string, unknown>>;
  /** Makes the next sends fail the way the server does when Resend is down (502). */
  setDelivery(delivery: Delivery): void;
  /** The next send fails the security check once (400 captcha_failed). */
  failCaptchaOnce(): void;
  /** A new rate-limit minute begins. */
  openNewMinute(): void;
}

function json(
  route: Route,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<void> {
  return route.fulfill({
    status,
    headers,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

function failure(code: string, message: string, fields?: Record<string, string>): unknown {
  return { ok: false, error: { code, message, ...(fields ? { fields } : {}) } };
}

async function fakeContactApi(page: Page, options: FakeApiOptions = {}): Promise<FakeApi> {
  const api: FakeApi = {
    sent: [],
    requests: [],
    setDelivery: (value) => (delivery = value),
    failCaptchaOnce: () => (captchaFails = true),
    openNewMinute: () => (inThisMinute = 0),
  };
  let delivery: Delivery = 'ok';
  let captchaFails = false;
  let inThisMinute = 0;
  const spentTokens = new Set<string>();

  await page.route(ENDPOINT, async (route) => {
    const request = route.request();
    expect(request.method()).toBe('POST');
    expect(request.headers()['content-type']).toBe('application/json');
    const body = request.postDataJSON() as Record<string, unknown>;
    api.requests.push(body);

    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (typeof field === 'string' && !(field in fields)) fields[field] = issue.message;
      }
      return json(
        route,
        422,
        failure('validation_failed', 'Please check the highlighted fields.', fields),
      );
    }
    const input = parsed.data;

    const tooQuick = options.enforceFillTime === true && input.elapsedMs < MIN_FILL_MS;
    if (input.website !== '' || tooQuick) return json(route, 200, { ok: true });

    inThisMinute += 1;
    if (inThisMinute > PER_MINUTE_LIMIT) {
      return json(
        route,
        429,
        failure('rate_limited', 'Too many requests. Please try again later.'),
        { 'Retry-After': '60' },
      );
    }

    // A Turnstile token works once: a reused one, or one that was never issued, is refused.
    const token = input.turnstileToken;
    if (captchaFails || spentTokens.has(token) || !TOKEN_PATTERN.test(token)) {
      captchaFails = false;
      return json(
        route,
        400,
        failure('captcha_failed', 'The security check failed. Please try again.'),
      );
    }
    spentTokens.add(token);

    if (delivery === 'resend-down') {
      return json(
        route,
        502,
        failure('delivery_failed', 'Your message could not be sent. Please email me directly.'),
      );
    }
    api.sent.push({ ...input });
    return json(route, 200, { ok: true });
  });
  return api;
}

async function fillValid(page: Page, overrides: { email?: string; message?: string } = {}) {
  await page.locator('#contact-name').fill('Ada Lovelace');
  await page.locator('#contact-email').fill(overrides.email ?? 'ada@example.com');
  await page.locator('#contact-company').fill('Analytical Engines Ltd');
  await page.locator('#contact-project-type').selectOption('web-app');
  await page.locator('#contact-budget').selectOption('10-25k');
  await page.locator('#contact-timeline').selectOption('1-3-months');
  await page
    .locator('#contact-message')
    .fill(overrides.message ?? 'I need a booking system for three clinics.');
  // The real input sits under the drawn box; click the label text, as a visitor would.
  await page
    .locator('label[for="contact-consent"] .checkbox__text')
    .click({ position: { x: 4, y: 4 } });
  await expect(page.locator('#contact-consent')).toBeChecked();
}

/** Waits for a token the form did not hold before, as a visitor waits for the check to finish. */
async function freshToken(page: Page, previous = ''): Promise<string> {
  const input = page.locator(TOKEN_INPUT);
  await expect(input).toHaveValue(TOKEN_PATTERN);
  if (previous !== '') await expect(input).not.toHaveValue(previous);
  return input.inputValue();
}

const sendButton = (page: Page) => page.getByRole('button', { name: /Send message/ });
const status = (page: Page) => page.locator('[data-contact-status]');

test.describe('contact form: sending', () => {
  test('one valid message is delivered once, with what was typed, and the form starts over', async ({
    page,
  }) => {
    await page.goto('/contact');
    const api = await fakeContactApi(page);
    await fillValid(page);
    const token = await freshToken(page);
    await sendButton(page).click();

    await expect(status(page)).toContainText('Thanks, your message is on its way.');
    await expect(status(page)).toHaveAttribute('data-state', 'success');
    expect(api.requests).toHaveLength(1);
    expect(api.sent).toHaveLength(1);
    expect(api.sent[0]).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      company: 'Analytical Engines Ltd',
      projectType: 'web-app',
      budget: '10-25k',
      timeline: '1-3-months',
      message: 'I need a booking system for three clinics.',
      consent: true,
      website: '',
      turnstileToken: token,
    });
    await expect(page.locator('#contact-name')).toHaveValue('');
    await expect(page.locator('#contact-message')).toHaveValue('');
    await expect(page.locator('#contact-consent')).not.toBeChecked();
    // The spent token is replaced, so a second message is possible without reloading.
    await freshToken(page, token);
  });

  test('the accepted message is reported to analytics once, with no details', async ({ page }) => {
    await page.addInitScript(() => {
      const events: unknown[][] = [];
      (window as unknown as { __events: unknown[][] }).__events = events;
      (window as unknown as { umami: unknown }).umami = {
        track: (...args: unknown[]) => events.push(args),
      };
    });
    await page.goto('/contact');
    const api = await fakeContactApi(page);
    await fillValid(page);
    await freshToken(page);
    await sendButton(page).click();
    await expect(status(page)).toContainText('on its way');
    expect(api.sent).toHaveLength(1);
    const events = await page.evaluate(
      () => (window as unknown as { __events: unknown[][] }).__events,
    );
    expect(events).toEqual([['contact_submit_success', undefined]]);
  });

  test('a second message after the first goes through with a new token', async ({ page }) => {
    await page.goto('/contact');
    const api = await fakeContactApi(page);
    await fillValid(page);
    const first = await freshToken(page);
    await sendButton(page).click();
    await expect(status(page)).toContainText('on its way');

    const second = await freshToken(page, first);
    await fillValid(page, { message: 'A second question about hosting costs.' });
    await sendButton(page).click();
    await expect.poll(() => api.sent.length).toBe(2);
    expect(api.sent.map((body) => body['turnstileToken'])).toEqual([first, second]);
    expect(api.sent[1]).toMatchObject({ message: 'A second question about hosting costs.' });
  });

  test('pressing the button twice while sending delivers one message', async ({ page }) => {
    await page.goto('/contact');
    const api = await fakeContactApi(page);
    await fillValid(page);
    await freshToken(page);
    const button = sendButton(page);
    await button.dblclick();
    await expect(status(page)).toContainText('on its way');
    expect(api.requests).toHaveLength(1);
    expect(api.sent).toHaveLength(1);
  });

  test('a filled honeypot looks like a success to the sender, and nothing is delivered', async ({
    page,
  }) => {
    await page.goto('/contact');
    const api = await fakeContactApi(page);
    await fillValid(page);
    await freshToken(page);
    // A bot fills every input it finds; a visitor never reaches this one.
    await page.locator('#contact-website').evaluate((input: HTMLInputElement) => {
      input.value = 'https://spam.example';
    });
    await sendButton(page).click();
    await expect(status(page)).toContainText('on its way');
    expect(api.requests).toHaveLength(1);
    expect(api.requests[0]).toMatchObject({ website: 'https://spam.example' });
    expect(api.sent).toHaveLength(0);
  });

  test('a send faster than a person can type looks like a success, and nothing is delivered', async ({
    page,
  }) => {
    await page.goto('/contact');
    const api = await fakeContactApi(page, { enforceFillTime: true });
    await fillValid(page);
    await freshToken(page);
    await sendButton(page).click();
    await expect(status(page)).toContainText('on its way');
    const elapsed = api.requests[0]?.['elapsedMs'];
    expect(typeof elapsed).toBe('number');
    expect(elapsed as number).toBeLessThan(MIN_FILL_MS);
    expect(api.sent).toHaveLength(0);
  });

  test('a message sent after the minimum fill time is delivered', async ({ page }) => {
    await page.goto('/contact');
    const api = await fakeContactApi(page, { enforceFillTime: true });
    await fillValid(page);
    await freshToken(page);
    await page.waitForTimeout(MIN_FILL_MS + 200);
    await sendButton(page).click();
    await expect(status(page)).toContainText('on its way');
    expect(api.sent).toHaveLength(1);
    expect(api.sent[0]?.['elapsedMs'] as number).toBeGreaterThanOrEqual(MIN_FILL_MS);
  });
});

test.describe('contact form: validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/contact');
  });

  test('a bad email and a short message are caught in the browser, before anything is sent', async ({
    page,
  }) => {
    const api = await fakeContactApi(page);
    await fillValid(page, { email: 'ada-at-example', message: 'Too short.' });
    await freshToken(page);
    await sendButton(page).click();

    await expect(page.locator('#contact-email')).toBeFocused();
    await expect(page.locator('#contact-email')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#contact-email')).toHaveAccessibleDescription(/valid email/i);
    await expect(page.locator('#contact-message')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#contact-name')).not.toHaveAttribute('aria-invalid', /.*/);
    await expect(status(page)).toHaveText('Please check the highlighted fields.');
    expect(api.requests).toHaveLength(0);
  });

  test('the message field cannot take more than the limit', async ({ page }) => {
    const limit = CONTACT_LIMITS.messageMax;
    await expect(page.locator('#contact-message')).toHaveAttribute('maxlength', String(limit));
  });

  test('fixing the fields lets the same form go through', async ({ page }) => {
    const api = await fakeContactApi(page);
    await fillValid(page, { email: 'nope' });
    await freshToken(page);
    await sendButton(page).click();
    await expect(page.locator('#contact-email')).toHaveAttribute('aria-invalid', 'true');
    expect(api.requests).toHaveLength(0);

    await page.locator('#contact-email').fill('ada@example.com');
    await expect(page.locator('#contact-email')).not.toHaveAttribute('aria-invalid', /.*/);
    await sendButton(page).click();
    await expect(status(page)).toContainText('on its way');
    expect(api.sent).toHaveLength(1);
  });

  test('every field the server names gets its own error, and the first one takes focus', async ({
    page,
  }) => {
    // The server can disagree with the browser (a rule changed, a stale page), so its list wins.
    await page.route(ENDPOINT, (route) =>
      json(
        route,
        422,
        failure('validation_failed', 'Please check the highlighted fields.', {
          message: 'Tell me a bit more (20–5000 characters).',
          email: 'Enter a valid email address.',
          name: 'Enter your name (2–100 characters).',
        }),
      ),
    );
    await fillValid(page);
    const token = await freshToken(page);
    await sendButton(page).click();

    await expect(page.locator('#contact-name')).toBeFocused();
    for (const [id, text] of [
      ['name', 'Enter your name (2–100 characters).'],
      ['email', 'Enter a valid email address.'],
      ['message', 'Tell me a bit more (20–5000 characters).'],
    ] as const) {
      const control = page.locator(`#contact-${id}`);
      await expect(control).toHaveAttribute('aria-invalid', 'true');
      await expect(control).toHaveAccessibleDescription(
        new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
      );
    }
    await expect(page.locator('#contact-budget')).not.toHaveAttribute('aria-invalid', /.*/);
    // Nothing was spent, so the same token is still good and the typed text is still there.
    await expect(page.locator(TOKEN_INPUT)).toHaveValue(token);
    await expect(page.locator('#contact-company')).toHaveValue('Analytical Engines Ltd');
  });
});

test.describe('contact form: rate limit and failures', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/contact');
  });

  test('the sixth message in a minute is refused politely, keeps the text, and works later', async ({
    page,
  }) => {
    const api = await fakeContactApi(page);
    let token = '';
    for (let sent = 1; sent <= PER_MINUTE_LIMIT; sent += 1) {
      await fillValid(page, { message: `Message number ${sent} about a new web app.` });
      // The check starts once the visitor is in the form, so the first token comes after filling.
      token = await freshToken(page, token);
      await sendButton(page).click();
      await expect.poll(() => api.sent.length).toBe(sent);
      await expect(status(page)).toHaveAttribute('data-state', 'success');
    }
    token = await freshToken(page, token);

    await fillValid(page, { message: 'Message number six about a new web app.' });
    await sendButton(page).click();
    await expect(status(page)).toContainText('Too many requests. Please try again later.');
    await expect(status(page)).toHaveAttribute('data-state', 'error');
    // The visitor loses nothing, and the button is usable again.
    await expect(page.locator('#contact-message')).toHaveValue(
      'Message number six about a new web app.',
    );
    await expect(sendButton(page)).not.toHaveAttribute('aria-disabled', /.*/);
    expect(api.sent).toHaveLength(PER_MINUTE_LIMIT);
    expect(api.requests).toHaveLength(PER_MINUTE_LIMIT + 1);

    // The minute passes: the same text goes out with a token that was never used.
    api.openNewMinute();
    token = await freshToken(page, token);
    await sendButton(page).click();
    await expect.poll(() => api.sent.length).toBe(PER_MINUTE_LIMIT + 1);
    expect(api.sent.at(-1)).toMatchObject({
      message: 'Message number six about a new web app.',
      turnstileToken: token,
    });
    await expect(status(page)).toHaveAttribute('data-state', 'success');
  });

  test('a failed security check asks to try again and sends nothing until a new token is issued', async ({
    page,
  }) => {
    const api = await fakeContactApi(page);
    api.failCaptchaOnce();
    await fillValid(page);
    const token = await freshToken(page);
    await sendButton(page).click();

    await expect(status(page)).toContainText('The security check failed. Please try again.');
    await expect(status(page)).toHaveAttribute('data-state', 'error');
    expect(api.sent).toHaveLength(0);
    await expect(page.locator('#contact-name')).toHaveValue('Ada Lovelace');

    await freshToken(page, token);
    await sendButton(page).click();
    await expect(status(page)).toContainText('on its way');
    expect(api.sent).toHaveLength(1);
  });

  test('when delivery is down the visitor is told to email, and a retry works once it is up', async ({
    page,
  }) => {
    const api = await fakeContactApi(page);
    api.setDelivery('resend-down');
    await fillValid(page);
    const token = await freshToken(page);
    await sendButton(page).click();

    await expect(status(page)).toContainText('Please email me directly.');
    await expect(status(page)).toHaveAttribute('data-state', 'error');
    await expect(page.locator('#contact-message')).toHaveValue(
      'I need a booking system for three clinics.',
    );
    expect(api.sent).toHaveLength(0);

    api.setDelivery('ok');
    await freshToken(page, token);
    await sendButton(page).click();
    await expect(status(page)).toContainText('on its way');
    expect(api.sent).toHaveLength(1);
  });

  test('an unreadable answer from the server shows a generic error with the email address', async ({
    page,
  }) => {
    await page.route(ENDPOINT, (route) =>
      route.fulfill({ status: 500, contentType: 'text/html', body: '<h1>Oops</h1>' }),
    );
    await fillValid(page);
    await freshToken(page);
    await sendButton(page).click();
    await expect(status(page)).toHaveAttribute('data-state', 'error');
    await expect(status(page)).toContainText(site.email);
    await expect(status(page)).not.toContainText('Oops');
  });
});
