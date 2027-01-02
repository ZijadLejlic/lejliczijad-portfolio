import { expect, test } from '../fixtures/stable';

test('makes experience and the case studies behind the stack easy to find', async ({ page }) => {
  await page.goto('/about');
  await expect(page.locator('.story')).toContainText('solo full-stack developer');
  await expect(page.getByRole('link', { name: 'Avicena clinic management' })).toHaveAttribute(
    'href',
    '/work/avicena',
  );
  await expect(page.getByRole('link', { name: 'Limont document management' })).toHaveAttribute(
    'href',
    '/work/limont',
  );
  await expect(page.locator('.track')).toContainText('IT systems, network, backups');
});

for (const [path, label] of [
  ['/', 'View experience'],
  ['/bs', 'Pogledajte iskustvo'],
] as const) {
  test(`shows both professional profiles on ${path}`, async ({ page }) => {
    await page.goto(path);
    const section = page.locator('.about-teaser');
    await expect(section.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/zijad-lejlic-7563a728a',
    );
    await expect(section.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/ZijadLejlic',
    );
    await expect(section.getByRole('link', { name: label })).toHaveAttribute(
      'href',
      `${path === '/bs' ? '/bs' : ''}/about#timeline-title`,
    );
  });
}

for (const [path, role, preview] of [
  ['/work/avicena', 'Solo full-stack developer', 'One codebase, role-based access'],
  ['/bs/work/avicena', 'Samostalni full-stack developer', 'Jedan kod, pristup po ulozi'],
] as const) {
  test(`shows role and architecture decision before expansion on ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(path);
    await expect(page.locator('.summary__item--role')).toContainText(role);
    const details = page.locator('.case-study-details').filter({ hasText: preview });
    await expect(details.locator('summary')).toContainText(preview);
    await expect(details.locator('.case-study-details__preview')).toBeVisible();
    await expect(details).not.toHaveAttribute('open', '');
    await details.locator('summary').press('Enter');
    await expect(details).toHaveAttribute('open', '');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
}
