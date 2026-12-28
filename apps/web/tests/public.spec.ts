import { test, expect } from '@playwright/test';

test('Desktop home, menu filtering, food introduction controls and navigation', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('NHATLEE');
  await expect(page.locator('.signature-grid .signature')).toHaveCount(3);
  await page.getByRole('button', { name: 'Không cay', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Không cay', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('.signature-grid .signature').first()).toBeVisible();
  const hero = page.locator('.bowl-hero');
  await hero.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
  await expect(hero).toHaveAttribute('data-paused', 'true');
  await hero.getByRole('button', { name: 'Ảnh món' }).click();
  const miso = hero.locator('.photo-choices').getByRole('button', { name: /Miso/ });
  await miso.click();
  await expect(miso).toHaveAttribute('aria-pressed', 'true');
  await expect(hero.locator('.bowl-photo')).toHaveAttribute('src', /miso/);
  expect(
    await page.locator('.bowl-photo').evaluate((image: HTMLImageElement) => image.naturalWidth),
  ).toBeGreaterThan(0);
  await page.evaluate(() => {
    (document.activeElement as HTMLElement)?.blur();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await expect(page.locator('.public-header')).toBeInViewport();
  await page.screenshot({ path: 'test-results/home-desktop.png', fullPage: true });
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Thực đơn', exact: true })
    .click();
  await expect(page).toHaveURL(/\/thuc-don$/);
  expect(errors).toEqual([]);
});

test('Mobile navigation, reduced motion and no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.bowl-hero')).toHaveAttribute('data-paused', 'true');
  await expect(page.locator('.bowl-controls').getByText('Tạm dừng')).toHaveCount(0);
  await page.getByRole('button', { name: 'Mở không gian 3D' }).click();
  await expect(page.locator('.restaurant-canvas')).toHaveAttribute('data-rendered', 'true');
  await expect(page.locator('.restaurant-scene')).toHaveAttribute('data-motion', 'off');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await expect(
    page.getByRole('navigation').getByRole('link', { name: 'Ghé quán', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
  await page.locator('.craft-journey').scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      page.locator('.craft-journey img').evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.evaluate(() => {
    (document.activeElement as HTMLElement)?.blur();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.screenshot({ path: 'test-results/home-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('navigation').getByRole('link', { name: 'Ghé quán', exact: true }).click();
  await expect(page).toHaveURL(/\/ghe-quan$/);
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
});

test('Menu failure can be retried without reloading the page', async ({ page }) => {
  await page.route('**/api/v1/public/menu', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({
        error: { code: 'UNAVAILABLE', message: 'Thực đơn tạm thời gián đoạn.' },
      }),
    }),
  );
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Tải lại thực đơn' })).toBeVisible();
  await page.unroute('**/api/v1/public/menu');
  await page.getByRole('button', { name: 'Tải lại thực đơn' }).click();
  await expect(page.locator('.signature-grid .signature')).toHaveCount(3);
});

test('Protected workspace redirects to login', async ({ page }) => {
  await page.goto('/phuc-vu/ca');
  await expect(page).toHaveURL(/\/dang-nhap$/);
  await expect(page.getByLabel('Tên đăng nhập')).toBeVisible();
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toBeVisible();
});
