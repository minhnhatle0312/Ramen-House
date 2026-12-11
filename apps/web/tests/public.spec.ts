import { test, expect } from '@playwright/test';

test('Desktop home, menu filtering, food introduction controls and navigation', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('VỊ NHẬT.');
  await expect(page.locator('.dish-card')).toHaveCount(3);
  await page.getByRole('button', { name: 'Không cay', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Không cay', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('.dish-card').first()).toBeVisible();
  await page.locator('.food-stage').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Tắt chuyển động', exact: true }).click();
  await expect(page.locator('.food-stage')).toHaveAttribute('data-motion', 'off');
  await page
    .getByRole('group', { name: 'Khám phá hương vị' })
    .getByRole('button', { name: /Miso/ })
    .click();
  await expect(page.locator('.food-stage h2')).toContainText('Miso');
  expect(
    await page
      .locator('.food-stage-image img')
      .evaluate((image: HTMLImageElement) => image.naturalWidth),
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
  await expect(page.locator('.food-stage')).toHaveAttribute('data-motion', 'off');
  await expect(page.getByRole('button', { name: 'Chế độ tĩnh' })).toBeDisabled();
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
  await page.locator('.craft-photo').scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      page.locator('.craft-photo img').evaluate((image: HTMLImageElement) => image.naturalWidth),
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
  await expect(page.locator('.dish-card')).toHaveCount(3);
});

test('Protected workspace redirects to login', async ({ page }) => {
  await page.goto('/phuc-vu/ca');
  await expect(page).toHaveURL(/\/dang-nhap$/);
  await expect(page.getByLabel('Tên đăng nhập')).toBeVisible();
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toBeVisible();
});
