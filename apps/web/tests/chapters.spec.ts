import { test, expect } from '@playwright/test';
test('Explore, taste, counter, story and tier controls', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const path of ['kham-pha', 'thuc-don', 'omakase', 'cau-chuyen', 'thanh-vien', 'ghe-quan']) {
    await page.setViewportSize({ width: 1360, height: 900 });
    await page.goto('/' + path);
    const main = page.locator('main');
    await expect(main.locator(path === 'ghe-quan' ? '.visit-photo' : '.chapter')).toBeVisible({
      timeout: 12000,
    });
    await expect(main.getByText(/Ảnh minh họa AI/)).toHaveCount(0);
    if (path === 'kham-pha') {
      await main.getByText('Thử vị cay', { exact: true }).click();
      await expect(main.locator('input[name=heat]')).toHaveValue('5');
      await main.locator('.p3-food .dish-zoom').first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.keyboard.press('Escape');
    }
    if (path === 'thuc-don') {
      await main.locator('.chapter-tabs').getByText('Cay nồng').click();
      await expect(main.locator('.chapter-tabs button').last()).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    }
    if (path === 'omakase') await main.getByText('Theo mùa', { exact: true }).click();
    if (path === 'cau-chuyen') {
      await main.getByRole('button', { name: 'Nước dùng' }).click();
      await expect(main.locator('.chapter-art img')).toHaveAttribute('src', '/images/broth.jpg');
      await main.getByText('Tự chuyển chương').click();
      await main.getByText('Tạm dừng câu chuyện').click();
    }
    if (path === 'thanh-vien') {
      const tier = main.locator('.chapter-tabs button').last();
      await tier.click();
      await expect(main.locator('.club-pass strong')).toHaveText(await tier.innerText());
    }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path: 'test-results/' + path + '.png' });
    await page.setViewportSize({ width: 375, height: 812 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), {
        message: path,
      })
      .toBe(0);
  }
  expect(errors).toEqual([]);
});
test('Seat suggestions use available adjacent numbers and reset confirmation', async ({ page }) => {
  await page.route('**/public/omakase', (route) =>
    route.fulfill({
      json: {
        slots: [
          {
            id: 'preview',
            counter: 'A',
            area_name: 'Quầy',
            package_name: 'Suất thử',
            chef: 'Bếp',
            seasonal_menu: 'Theo mùa',
            price: 300000,
            capacity: 5,
            available: [5, 1, 4],
            start_at: '2030-01-01T11:00:00Z',
            end_at: '2030-01-01T12:00:00Z',
            state: 'open',
            deposit_policy: 'Thử nghiệm',
          },
        ],
      },
    }),
  );
  await page.goto('/omakase');
  const form = page.locator('.omakase-form');
  await form.locator('select').selectOption('2');
  await form.getByText('Chọn 2 ghế liền nhau').click();
  await expect(form.locator('.counter-seats [aria-pressed=true]')).toHaveText(['4', '5']);
  const accepted = form.locator('[name=accepted]');
  await accepted.check();
  await form.getByRole('button', { name: 'Ghế 1', exact: true }).click();
  await expect(accepted).not.toBeChecked();
  await form.locator('select').selectOption('3');
  await expect(form.getByText('Chỉ còn ghế rời cho nhóm này.')).toBeVisible();
});
