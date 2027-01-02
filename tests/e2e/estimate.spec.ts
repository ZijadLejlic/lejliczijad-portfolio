import { expect, test, type Page } from '@playwright/test';

import { stubTurnstile } from '../fixtures/turnstile';

// /estimate (P2.EST.03–10): the calculator page. The server's
// answer is stubbed, because the price list is a secret that a preview may not have; the endpoint
// itself is covered by tests/api/estimate.test.ts.
const PATH = '/estimate';
const API = '**/api/estimate';
const RANGE = { kind: 'range', priceLow: 4500, priceHigh: 7000, weeksLow: 4, weeksHigh: 7 };

const heading = (page: Page, name: string) => page.getByRole('heading', { level: 2, name });
const next = (page: Page) => page.getByRole('button', { name: 'Continue' });
const hash = (page: Page) => new URL(page.url()).hash;

/** Answers every request with `estimate` and returns the bodies that were sent. */
async function stubApi(page: Page, estimate: object = RANGE): Promise<unknown[]> {
  const sent: unknown[] = [];
  await page.route(API, (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ json: { ok: true, estimate } });
  });
  return sent;
}

test.beforeEach(async ({ page }) => {
  await stubApi(page);
});

test('offers eight project types and fits the screen', async ({ page }) => {
  await page.goto(PATH);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What would your project cost?');
  const types = page.getByRole('radiogroup', { name: 'Project type' });
  await expect(types.getByRole('radio')).toHaveCount(8);
  await expect(page.getByText('Step 1 of 5')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back' })).toBeHidden();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test('asks for a type before moving on', async ({ page }) => {
  await page.goto(PATH);
  await next(page).click();
  const types = page.getByRole('radiogroup', { name: 'Project type' });
  await expect(types).toHaveAttribute('aria-invalid', 'true');
  await expect(types).toHaveAccessibleDescription('Choose a project type to continue.');
  await expect(page.getByRole('radio', { name: 'Landing page' })).toBeFocused();
  expect(hash(page)).toBe('');

  await page.getByRole('radio', { name: 'Web shop' }).check();
  await expect(types).not.toHaveAttribute('aria-invalid');
  await expect(page.getByText('Choose a project type to continue.')).toHaveCount(0);
});

test('works with the keyboard and announces the new step', async ({ page }) => {
  await page.goto(PATH);
  await page.getByRole('radio', { name: 'Landing page' }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: 'Business website' })).toBeChecked();
  await page.keyboard.press('Enter');
  await expect(heading(page, 'Project size')).toBeFocused();
  await expect(heading(page, 'Project size')).toHaveAccessibleDescription('Step 2 of 5');
});

test('Back and Forward move between steps without reloading the page', async ({ page }) => {
  await page.goto(PATH);
  await page.evaluate(() => document.querySelector('h1')?.setAttribute('data-same-page', ''));
  await page.getByRole('radio', { name: 'Custom web app (MVP)' }).check();
  expect(hash(page)).toBe('#type=web-app');
  await next(page).click();
  await next(page).click();
  await expect(heading(page, 'Features and add-ons')).toBeVisible();
  expect(hash(page)).toBe('#type=web-app&step=features');

  await page.goBack();
  await expect(heading(page, 'Project size')).toBeFocused();
  await page.goBack();
  await expect(heading(page, 'What do you need?')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Custom web app (MVP)' })).toBeChecked();
  await page.goForward();
  await expect(heading(page, 'Project size')).toBeVisible();
  await expect(page.locator('h1[data-same-page]')).toHaveCount(1);
});

test('Forward keeps a type that was changed after going back', async ({ page }) => {
  await page.goto(PATH);
  await page.getByRole('radio', { name: 'Custom web app (MVP)' }).check();
  await next(page).click();
  await expect(heading(page, 'Project size')).toBeVisible();
  await page.goBack();
  await page.getByRole('radio', { name: 'Landing page' }).check();
  await page.goForward();
  await expect(heading(page, 'Features and add-ons')).toBeVisible();
  await expect.poll(() => hash(page)).toBe('#type=landing&step=features');
});

test('the Back button returns to the previous step', async ({ page }) => {
  await page.goto(`${PATH}#type=promo-video&videos=3&step=timeline`);
  await expect(heading(page, 'When do you need it?')).toBeVisible();
  await expect(page.getByText('Step 3 of 4')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(heading(page, 'Project size')).toBeVisible();
  expect(hash(page)).toBe('#type=promo-video&videos=3&step=scope');
});

test('keeps the step after a visit to another page', async ({ page }) => {
  await page.goto(PATH);
  await page.getByRole('radio', { name: 'Web shop' }).check();
  await next(page).click();
  await expect(heading(page, 'Features and add-ons')).toBeVisible();
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).first().click();
  await expect(page).toHaveURL(/\/privacy$/);
  await page.goBack();
  await expect(heading(page, 'Features and add-ons')).toBeVisible();
  expect(hash(page)).toBe('#type=shop&step=features');
});

test('follows a link pasted into the same tab and ignores a broken one', async ({ page }) => {
  await page.goto(`${PATH}#type=yacht&step=result`);
  await expect(heading(page, 'What do you need?')).toBeVisible();
  await page.goto(`${PATH}#type=cms&pages=12&step=result`);
  await expect(heading(page, 'Your estimate')).toBeVisible();
  await expect(next(page)).toBeHidden();
});

test('the scope step asks one question, chosen by the project type', async ({ page }) => {
  await page.goto(`${PATH}#type=cms&pages=12&step=scope`);
  const numbers = page.getByRole('spinbutton');
  await expect(numbers).toHaveCount(1);
  await expect(page.getByRole('spinbutton', { name: 'Number of pages' })).toHaveValue('12');

  await page.goto(`${PATH}#type=web-app&step=scope`);
  await expect(numbers).toHaveCount(1);
  const roles = page.getByRole('spinbutton', { name: 'Kinds of users' });
  await expect(roles).toHaveValue('1');
  await roles.fill('3');
  await next(page).click();
  await expect(heading(page, 'Features and add-ons')).toBeFocused();
  expect(hash(page)).toBe('#type=web-app&roles=3&step=features');

  await page.goto(`${PATH}#type=edu-video&step=scope`);
  await expect(numbers).toHaveCount(1);
  await expect(page.getByRole('spinbutton', { name: 'Number of videos' })).toBeVisible();
});

test('a wrong number stops the step until it is fixed', async ({ page }) => {
  await page.goto(`${PATH}#type=business&pages=4&step=scope`);
  const pages = page.getByRole('spinbutton', { name: 'Number of pages' });
  await pages.fill('500');
  await next(page).click();
  await expect(heading(page, 'Project size')).toBeVisible();
  await expect(pages).toBeFocused();
  await expect(pages).toHaveAttribute('aria-invalid', 'true');
  await expect(pages).toHaveAccessibleDescription(/Enter a whole number from 1 to 100\.$/);
  expect(hash(page)).toBe('#type=business&pages=4&step=scope');

  await pages.fill('8');
  await expect(pages).not.toHaveAttribute('aria-invalid');
  await pages.press('Enter');
  await expect(heading(page, 'Features and add-ons')).toBeVisible();
  expect(hash(page)).toBe('#type=business&pages=8&step=features');
});

test('features and timeline end up in the link and come back from it', async ({ page }) => {
  await page.goto(`${PATH}#type=landing&step=features`);
  const features = page.getByRole('group', { name: 'Features' });
  await expect(features.getByRole('checkbox')).toHaveCount(8);
  // The label is the click target: the drawn box covers the native checkbox.
  await features.getByText('SEO setup', { exact: true }).click();
  await features.getByText('Custom design', { exact: true }).click();
  await page.getByRole('spinbutton', { name: 'Extra languages' }).fill('2');
  await next(page).click();

  const timeline = page.getByRole('radiogroup', { name: 'Timeline' });
  await expect(timeline.getByRole('radio', { name: 'Standard' })).toBeChecked();
  await timeline.getByRole('radio', { name: 'Fast-track' }).check();
  await next(page).click();
  await expect(heading(page, 'Your estimate')).toBeVisible();
  const answers = '#type=landing&languages=2&features=custom-design.seo&timeline=fast';
  expect(hash(page)).toBe(`${answers}&step=result`);

  await page.reload();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(timeline.getByRole('radio', { name: 'Fast-track' })).toBeChecked();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(features.getByRole('checkbox', { name: 'Custom design' })).toBeChecked();
  await expect(features.getByRole('checkbox', { name: 'SEO setup' })).toBeChecked();
  await expect(features.getByRole('checkbox', { name: 'AI feature' })).not.toBeChecked();
  await expect(page.getByRole('spinbutton', { name: 'Extra languages' })).toHaveValue('2');
});

test('a web shop is not offered payments, which it already includes', async ({ page }) => {
  await page.goto(`${PATH}#type=shop&step=features`);
  const features = page.getByRole('group', { name: 'Features' });
  await expect(features.getByRole('checkbox')).toHaveCount(7);
  await expect(features.getByRole('checkbox', { name: 'Online payments' })).toBeHidden();
});

test('the result shows the range, what it covers and the consultation', async ({ page }) => {
  const sent = await stubApi(page);
  await page.goto(`${PATH}#type=business&pages=8&languages=1&features=seo&step=timeline`);
  await expect(page.getByRole('link', { name: 'Book a 45-min consultation' })).toBeHidden();
  await expect(page.getByRole('link', { name: 'Get the guide' })).toBeHidden();
  await next(page).click();

  await expect(heading(page, 'Your estimate')).toBeFocused();
  const answer = page.locator('[data-estimate-answer]');
  await expect(answer).toHaveAttribute('aria-live', 'polite');
  await expect(answer).toContainText('€4,500 – €7,000');
  await expect(answer).toContainText('4–7 weeks');
  await expect(page.locator('[data-estimate-summary]').getByRole('listitem')).toHaveText([
    'Business website',
    '8 pages',
    'SEO setup',
    '1 extra language',
    'Standard timeline',
  ]);
  await expect(page.getByText('This is an estimate only.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Book a 45-min consultation' })).toHaveAttribute(
    'href',
    '/contact#project-consultation',
  );
  await expect(page.getByRole('link', { name: 'Get the guide' })).toHaveAttribute(
    'href',
    '/guide/web-app-cost',
  );
  expect(sent).toEqual([
    {
      type: 'business',
      pages: 8,
      fastTrack: false,
      features: ['seo'],
      integrations: 0,
      extraLanguages: 1,
      contentPages: 0,
    },
  ]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test('asks the server again only when an answer changed', async ({ page }) => {
  const sent = await stubApi(page);
  await page.goto(`${PATH}#type=promo-video&videos=3&step=result`);
  const answer = page.locator('[data-estimate-answer]');
  await expect(answer).toContainText('€4,500');
  await page.getByRole('button', { name: 'Back' }).click();
  await next(page).click();
  await expect(answer).toContainText('€4,500');
  expect(sent).toHaveLength(1);

  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('radio', { name: 'Fast-track' }).check();
  await next(page).click();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]).toEqual({ type: 'promo-video', videos: 3, fastTrack: true });
});

test('a project that needs scoping shows a starting price', async ({ page }) => {
  await stubApi(page, { kind: 'scope', priceFrom: 9999 });
  await page.goto(`${PATH}#type=complex-app&step=result`);
  const answer = page.locator('[data-estimate-answer]');
  await expect(answer).toContainText('From €9,999');
  await expect(answer).toContainText('Let’s scope it together.');
});

test('a failed estimate says so and can be tried again', async ({ page }) => {
  let status = 503;
  await page.route(API, (route) =>
    status === 200
      ? route.fulfill({ json: { ok: true, estimate: RANGE } })
      : route.fulfill({ status, json: { ok: false, error: { code: 'internal_error' } } }),
  );
  await page.goto(`${PATH}#type=landing&step=result`);
  const answer = page.locator('[data-estimate-answer]');
  await expect(answer).toContainText('Your estimate could not be loaded.');
  const retry = page.getByRole('button', { name: 'Try again' });
  status = 429;
  await retry.click();
  await expect(answer).toContainText('Wait a minute');
  status = 200;
  await retry.click();
  await expect(answer).toContainText('€4,500 – €7,000');
  await expect(retry).toBeHidden();
  await expect(heading(page, 'Your estimate')).toBeFocused();
});

test('emails the estimate with the answers, never a price', async ({ page }) => {
  await stubTurnstile(page);
  const sent: Record<string, unknown>[] = [];
  await page.route('**/api/estimate/email', (route) => {
    sent.push(route.request().postDataJSON() as Record<string, unknown>);
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto(`${PATH}#type=promo-video&videos=3&step=timeline`);
  const open = page.getByRole('button', { name: 'Email me this estimate' });
  await expect(open).toBeHidden();
  await next(page).click();

  await expect(open).toHaveAttribute('aria-expanded', 'false');
  // The result alone must not contact Cloudflare's challenge host (ADR-028).
  await expect(page.locator('script[src*="challenges.cloudflare.com"]')).toHaveCount(0);
  await open.click();
  await expect(open).toHaveAttribute('aria-expanded', 'true');
  const form = page.getByRole('form', { name: 'Email me this estimate' });
  const name = form.getByLabel(/^Name/);
  await expect(name).toBeFocused();

  const submit = form.getByRole('button', { name: 'Send the estimate' });
  await submit.click();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toBeFocused();
  expect(sent).toHaveLength(0);

  await name.fill('Ada Lovelace');
  await form.getByLabel(/^Email/).fill('ada@example.com');
  // The top left corner of the label, clear of the Privacy Policy link in it.
  await form
    .locator('label[for="estimate-email-consent"] .checkbox__text')
    .click({ position: { x: 5, y: 5 } });
  await expect(form.locator('input[name="cf-turnstile-response"]')).toHaveValue(/^test-token/);
  await submit.click();
  await expect(form.getByRole('status')).toContainText('your estimate is on its way');
  await expect(form.getByRole('status')).toBeFocused();
  expect(sent).toEqual([
    {
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      consent: true,
      website: '',
      turnstileToken: expect.stringMatching(/^test-token/),
      elapsedMs: expect.any(Number),
      answers: { type: 'promo-video', videos: 3, fastTrack: false },
    },
  ]);

  // Another step has nothing to email, and a new estimate does not look already sent.
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(form).toBeHidden();
  await page.getByRole('radio', { name: 'Fast-track' }).check();
  await next(page).click();
  await expect(form).toBeVisible();
  await expect(form.getByText('your estimate is on its way')).toBeHidden();
});

for (const { outcome, status, json } of [
  { outcome: 'success', status: 200, json: { ok: true } },
  { outcome: 'error', status: 500, json: { ok: false } },
]) {
  test(`a late ${outcome} is not shown next to another estimate`, async ({ page }) => {
    await stubTurnstile(page);
    let answer = (): void => undefined;
    const held = new Promise<void>((resolve) => (answer = resolve));
    await page.route('**/api/estimate/email', async (route) => {
      await held;
      await route.fulfill({ status, json });
    });
    await page.goto(`${PATH}#type=promo-video&videos=3&step=result`);
    await page.getByRole('button', { name: 'Email me this estimate' }).click();
    const form = page.getByRole('form', { name: 'Email me this estimate' });
    const name = form.getByLabel(/^Name/);
    await name.fill('Ada Lovelace');
    await form.getByLabel(/^Email/).fill('ada@example.com');
    await form.locator('input[name="consent"]').setChecked(true, { force: true });
    await expect(form.locator('input[name="cf-turnstile-response"]')).toHaveValue(/^test-token/);
    await form.getByRole('button', { name: 'Send the estimate' }).click();
    await expect(form.getByRole('status')).toContainText('Sending');

    await page.getByRole('button', { name: 'Back' }).click();
    await page.getByRole('radio', { name: 'Fast-track' }).check();
    await next(page).click();
    await expect(form).toBeVisible();
    const received = page.waitForResponse('**/api/estimate/email');
    answer();
    await received;

    // The form is free again for the new estimate, with what was typed and no message.
    await expect(form.getByRole('button', { name: 'Send the estimate' })).toBeEnabled();
    await expect(form.locator('[data-estimate-email-status]')).toHaveText('');
    await expect(name).toHaveValue('Ada Lovelace');
  });
}

test('a failed estimate cannot be emailed', async ({ page }) => {
  await page.route(API, (route) => route.fulfill({ status: 503, json: { ok: false } }));
  await page.goto(`${PATH}#type=landing&step=result`);
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Email me this estimate' })).toBeHidden();
});

const noOverflow = async (page: Page) =>
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);

// Every project type, from the first question to the result: the steps it is asked, and what is sent.
const WEB = { features: [], integrations: 0, extraLanguages: 0, contentPages: 0, fastTrack: false };
const VIDEO = { fastTrack: false };
const FLOWS = [
  { type: 'landing', label: 'Landing page', scope: null, features: true, body: WEB },
  {
    type: 'business',
    label: 'Business website',
    scope: ['Number of pages', 'pages'],
    features: true,
    body: WEB,
  },
  {
    type: 'cms',
    label: 'Website with CMS or blog',
    scope: ['Number of pages', 'pages'],
    features: true,
    body: WEB,
  },
  {
    type: 'web-app',
    label: 'Custom web app (MVP)',
    scope: ['Kinds of users', 'roles'],
    features: true,
    body: WEB,
  },
  {
    type: 'complex-app',
    label: 'Complex web app or SaaS',
    scope: ['Kinds of users', 'roles'],
    features: true,
    body: WEB,
  },
  { type: 'shop', label: 'Web shop', scope: null, features: true, body: WEB },
  {
    type: 'promo-video',
    label: 'Promo video',
    scope: ['Number of videos', 'videos'],
    features: false,
    body: VIDEO,
  },
  {
    type: 'edu-video',
    label: 'Educational video series',
    scope: ['Number of videos', 'videos'],
    features: false,
    body: VIDEO,
  },
] as const;

// Runs in every project, so the phone ones (pixel-7, iphone-15) cover each step on a small screen.
for (const { type, label, scope, features, body } of FLOWS) {
  test(`${type}: from the first question to the result`, async ({ page }) => {
    const sent = await stubApi(page);
    await page.goto(PATH);
    await page.getByRole('radio', { name: label, exact: true }).check();
    await next(page).click();

    if (scope) {
      await expect(heading(page, 'Project size')).toBeVisible();
      await noOverflow(page);
      await page.getByRole('spinbutton', { name: scope[0] }).fill('2');
      await next(page).click();
    }
    if (features) {
      await expect(heading(page, 'Features and add-ons')).toBeVisible();
      await noOverflow(page);
      await next(page).click();
    }
    await expect(heading(page, 'When do you need it?')).toBeVisible();
    await noOverflow(page);
    await next(page).click();

    await expect(page.locator('[data-estimate-answer]')).toContainText('€4,500 – €7,000');
    await noOverflow(page);
    expect(sent).toEqual([{ type, ...(scope ? { [scope[1]]: 2 } : {}), ...body }]);
  });
}

test('a whole estimate can be made with the keyboard alone', async ({ page }) => {
  const sent = await stubApi(page);
  await page.goto(PATH);
  // Focus is placed once; every later move is a key press.
  await page.getByRole('radio', { name: 'Landing page' }).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');

  await expect(heading(page, 'Features and add-ons')).toBeFocused();
  await page.keyboard.press('Tab');
  const first = page.getByRole('group', { name: 'Features' }).getByRole('checkbox').first();
  await expect(first).toBeFocused();
  await page.keyboard.press('Space');
  await expect(first).toBeChecked();
  await page.keyboard.press('Enter');

  await expect(heading(page, 'When do you need it?')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('radio', { name: 'Standard' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: 'Fast-track' })).toBeChecked();
  await page.keyboard.press('Enter');

  await expect(heading(page, 'Your estimate')).toBeFocused();
  await expect(page.locator('[data-estimate-answer]')).toContainText('€4,500 – €7,000');
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ type: 'landing', fastTrack: true });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('says why there is no calculator and links to the contact page', async ({ page }) => {
    await page.goto(PATH);
    // Playwright's text and role queries skip <noscript>, so the line is found by its class.
    const line = page.locator('.estimator__noscript');
    await expect(line).toBeVisible();
    await expect(line).toContainText('The calculator needs JavaScript.');
    // The hidden form takes no room: nothing to fill in, and no gap where it would have been.
    await expect(page.locator('form[data-estimator]')).toHaveCSS('display', 'none');
    await noOverflow(page);
    await line.locator('a').click();
    await expect(page).toHaveURL(/\/contact$/);
  });
});

/** A stand-in for Umami, which only loads in production; returns what the page sent so far. */
async function recordEvents(page: Page): Promise<() => Promise<unknown[]>> {
  await page.addInitScript(() => {
    const events: unknown[] = [];
    Object.assign(window, {
      __events: events,
      umami: { track: (event: string, data?: unknown) => events.push({ event, data }) },
    });
  });
  return () => page.evaluate(() => (window as unknown as { __events: unknown[] }).__events);
}

test('reports the start, each step, the result and the email, once each', async ({ page }) => {
  const events = await recordEvents(page);
  await stubTurnstile(page);
  await page.route('**/api/estimate/email', (route) => route.fulfill({ json: { ok: true } }));
  await page.goto(PATH);

  await page.getByRole('radio', { name: 'Landing page' }).check();
  await next(page).click();
  await next(page).click();
  await next(page).click();
  await expect(page.locator('[data-estimate-answer]')).toContainText('€4,500');
  // Back and Continue again is the same estimate.
  await page.getByRole('button', { name: 'Back' }).click();
  await next(page).click();

  await page.getByRole('button', { name: 'Email me this estimate' }).click();
  const form = page.getByRole('form', { name: 'Email me this estimate' });
  await form.getByLabel(/^Name/).fill('Ada Lovelace');
  await form.getByLabel(/^Email/).fill('ada@example.com');
  await form
    .locator('label[for="estimate-email-consent"] .checkbox__text')
    .click({ position: { x: 5, y: 5 } });
  await expect(form.locator('input[name="cf-turnstile-response"]')).toHaveValue(/^test-token/);
  await form.getByRole('button', { name: 'Send the estimate' }).click();
  await expect(form.getByRole('status')).toContainText('your estimate is on its way');

  // Fixed labels only: no answers, prices, names or addresses.
  expect(await events()).toEqual([
    { event: 'estimate_started' },
    { event: 'estimate_step', data: { step: 'features' } },
    { event: 'estimate_step', data: { step: 'timeline' } },
    { event: 'estimate_step', data: { step: 'result' } },
    { event: 'estimate_completed' },
    { event: 'estimate_email_sent' },
  ]);
});

test('a shared result link reports nothing', async ({ page }) => {
  const events = await recordEvents(page);
  await page.goto(`${PATH}#type=landing&step=result`);
  await expect(page.locator('[data-estimate-answer]')).toContainText('€4,500');
  expect(await events()).toEqual([]);
});

test('estimate consultation click is intent, not a completed booking', async ({ page }) => {
  const events = await recordEvents(page);
  await page.goto(`${PATH}#type=landing&step=result`);
  await expect(page.locator('[data-estimate-answer]')).toContainText('€4,500');
  await page.locator('[data-estimate-cta]').click();
  await expect(page).toHaveURL(/\/contact#project-consultation$/);
  expect(await events()).toEqual([
    { event: 'cta_book_call_click', data: { location: 'estimate' } },
    { event: 'estimate_contact_click' },
  ]);
});
