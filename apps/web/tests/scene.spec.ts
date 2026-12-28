import { test, expect } from '@playwright/test';

test('Restaurant background renders, moves and freezes on pause', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Mở không gian 3D' }).click();
  const canvas = page.locator('.restaurant-canvas');
  await expect(canvas).toHaveAttribute('data-rendered', 'true');
  const greeting = page.getByRole('button', { name: 'Chào cả quán' });
  await greeting.click();
  const before = await canvas.screenshot();
  await page.waitForTimeout(350);
  const after = await canvas.screenshot();
  expect(before.equals(after)).toBe(false);
  await page
    .locator('.tour-controls')
    .getByRole('button', { name: 'Tạm dừng', exact: true })
    .click();
  await expect(page.locator('.restaurant-scene')).toHaveAttribute('data-motion', 'off');
  await page.waitForTimeout(150);
  await expect(greeting).toBeDisabled();
  const frozen = await canvas.screenshot();
  await page.waitForTimeout(200);
  expect(frozen.equals(await canvas.screenshot())).toBe(true);
  await page.getByRole('button', { name: 'Bên quầy', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Bên quầy', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.waitForTimeout(100);
  const close = await canvas.screenshot();
  expect(frozen.equals(close)).toBe(false);
  await page.waitForTimeout(150);
  expect(close.equals(await canvas.screenshot())).toBe(true);
  await page.locator('.virtual-room').screenshot({ path: 'test-results/restaurant-counter.png' });
  await page.getByRole('button', { name: 'Toàn quán', exact: true }).click();
  await page.waitForTimeout(100);
  await page.locator('.virtual-room').screenshot({ path: 'test-results/restaurant-desktop.png' });
  await page
    .locator('.tour-controls')
    .getByRole('button', { name: 'Bật chuyển động', exact: true })
    .click();
  await expect(page.locator('.restaurant-scene')).toHaveAttribute('data-motion', 'on');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
  await page.locator('.virtual-room').screenshot({ path: 'test-results/restaurant-mobile.png' });
  expect(errors).toEqual([]);
});

test('Unavailable WebGL preserves food fallback and menu action', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      if (type.includes('webgl')) return null;
      return original.apply(this, [type, ...args] as Parameters<typeof original>);
    } as typeof original;
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Mở không gian 3D' }).click();
  await expect(page.locator('.restaurant-scene')).toHaveAttribute('data-state', 'fallback');
  await expect(page.locator('.restaurant-fallback img')).toBeVisible();
  await page.getByRole('link', { name: 'Khám phá thực đơn', exact: true }).click();
  await expect(page).toHaveURL(/\/thuc-don$/);
});
