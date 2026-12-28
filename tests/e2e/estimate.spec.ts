import { expect, test, type Page } from '@playwright/test';

// /estimate (P2.EST.03, P2.EST.08): served in dev and previews only, until every step is built.
const PATH = '/estimate';

const heading = (page: Page, name: string) => page.getByRole('heading', { level: 2, name });
const next = (page: Page) => page.getByRole('button', { name: 'Continue' });
const hash = (page: Page) => new URL(page.url()).hash;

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
  await expect(heading(page, 'How big is it?')).toBeFocused();
  await expect(heading(page, 'How big is it?')).toHaveAccessibleDescription('Step 2 of 5');
});

test('Back and Forward move between steps without reloading the page', async ({ page }) => {
  await page.goto(PATH);
  await page.evaluate(() => document.querySelector('h1')?.setAttribute('data-same-page', ''));
  await page.getByRole('radio', { name: 'Custom web app (MVP)' }).check();
  expect(hash(page)).toBe('#type=web-app');
  await next(page).click();
  await next(page).click();
  await expect(heading(page, 'What should it do?')).toBeVisible();
  expect(hash(page)).toBe('#type=web-app&step=features');

  await page.goBack();
  await expect(heading(page, 'How big is it?')).toBeFocused();
  await page.goBack();
  await expect(heading(page, 'What do you need?')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Custom web app (MVP)' })).toBeChecked();
  await page.goForward();
  await expect(heading(page, 'How big is it?')).toBeVisible();
  await expect(page.locator('h1[data-same-page]')).toHaveCount(1);
});

test('Forward keeps a type that was changed after going back', async ({ page }) => {
  await page.goto(PATH);
  await page.getByRole('radio', { name: 'Custom web app (MVP)' }).check();
  await next(page).click();
  await expect(heading(page, 'How big is it?')).toBeVisible();
  await page.goBack();
  await page.getByRole('radio', { name: 'Landing page' }).check();
  await page.goForward();
  await expect(heading(page, 'What should it do?')).toBeVisible();
  await expect.poll(() => hash(page)).toBe('#type=landing&step=features');
});

test('the Back button returns to the previous step', async ({ page }) => {
  await page.goto(`${PATH}#type=promo-video&videos=3&step=timeline`);
  await expect(heading(page, 'When do you need it?')).toBeVisible();
  await expect(page.getByText('Step 3 of 4')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(heading(page, 'How big is it?')).toBeVisible();
  expect(hash(page)).toBe('#type=promo-video&videos=3&step=scope');
});

test('keeps the step after a visit to another page', async ({ page }) => {
  await page.goto(PATH);
  await page.getByRole('radio', { name: 'Web shop' }).check();
  await next(page).click();
  await expect(heading(page, 'What should it do?')).toBeVisible();
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).first().click();
  await expect(page).toHaveURL(/\/privacy$/);
  await page.goBack();
  await expect(heading(page, 'What should it do?')).toBeVisible();
  expect(hash(page)).toBe('#type=shop&step=features');
});

test('follows a link pasted into the same tab and ignores a broken one', async ({ page }) => {
  await page.goto(`${PATH}#type=yacht&step=result`);
  await expect(heading(page, 'What do you need?')).toBeVisible();
  await page.goto(`${PATH}#type=cms&pages=12&step=result`);
  await expect(heading(page, 'Your estimate')).toBeVisible();
  await expect(next(page)).toBeHidden();
});
