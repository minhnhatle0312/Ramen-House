import { expect, test } from '@playwright/test';

test('Public sections share a pausable backdrop and fit narrow screens', async ({ page }) => {
  await page.goto('/thuc-don');
  const canvas = page.locator('.banner-scene canvas');
  await expect(page.locator('.restaurant-canvas')).toHaveAttribute('data-rendered', 'true');
  await page.getByRole('button', { name: 'Tạm dừng chuyển động nền' }).click();
  await expect(page.locator('.restaurant-scene')).toHaveAttribute('data-motion', 'off');
  await page.screenshot({ path: 'test-results/menu-wide.png' });
  for (const label of ['Omakase', 'Câu chuyện', 'Ghé quán', 'Đặt bàn']) {
    await page.locator('.public-header').getByRole('link', { name: label, exact: true }).click();
    await expect(page.locator('.public-header a.active')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(canvas).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Bật chuyển động nền' })).toBeVisible();
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: 'test-results/booking-small.png' });
  for (const label of ['Thực đơn', 'Ghé quán', 'Omakase', 'Câu chuyện']) {
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBe(0);
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await page.locator('.public-header').getByRole('link', { name: label, exact: true }).click();
    await expect(page.locator('.public-header a.active')).toHaveCount(1);
    if (label === 'Thực đơn') {
      const comparisons = page.getByRole('checkbox', { name: 'So sánh món' });
      await expect(comparisons).toHaveCount(4);
      for (const input of await comparisons.all()) {
        await input.click();
        await expect(input).toBeChecked();
        await input.click();
        await expect(input).not.toBeChecked();
      }
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.screenshot({ path: 'test-results/menu-small.png', fullPage: true });
    }
  }
  await page.getByRole('button', { name: 'Bật chuyển động nền' }).click();
  await expect(page.locator('.restaurant-scene')).toHaveAttribute('data-motion', 'on');
});
