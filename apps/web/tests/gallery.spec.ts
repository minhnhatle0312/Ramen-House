import { test, expect } from '@playwright/test';

test('Intro runs once and the hero opens a keyboard-accessible gallery', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.ramen-intro')).toBeVisible();
  await expect(page.locator('.ramen-intro')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/ramen-first.png' });
  const trigger = page.locator('.bowl-stage .dish-zoom');
  await trigger.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Đánh giá về quán')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(dialog.locator('.viewer-stage>img')).toHaveAttribute('src', /shoyu-detail/);
  await expect
    .poll(() =>
      dialog.locator('.viewer-stage>img').evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await page.reload();
  await expect(trigger).toBeVisible();
  await expect(page.locator('.ramen-intro')).toHaveCount(0);
  await page.getByRole('button', { name: 'Xem tô 3D' }).click();
  await expect(page.locator('.bowl-portrait canvas')).toBeVisible();
});

test('Mobile menu galleries and reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.signature .dish-zoom').first()).toBeVisible();
  await expect(page.locator('.ramen-intro')).toHaveCount(0);
  await page.goto('/thuc-don');
  const photos = page.locator('.menu-image .dish-zoom');
  await expect(photos).toHaveCount(4);
  for (const photo of await photos.all()) {
    await photo.click();
    const stage = page.locator('.viewer-stage');
    await stage.dispatchEvent('touchstart', {
      touches: [{ identifier: 0, clientX: 280, clientY: 100 }],
    });
    await stage.dispatchEvent('touchend', {
      changedTouches: [{ identifier: 0, clientX: 40, clientY: 100 }],
    });
    await expect(stage.locator('img')).toHaveAttribute('src', /-detail.jpg/);
    await expect
      .poll(() => stage.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Đóng bộ ảnh' }).click();
  }
});
