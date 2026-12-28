import { test, expect } from '@playwright/test';

test('Ramen customization checks current price and saves a recipe', async ({ page }) => {
  await page.goto('/tu-tao-ramen');
  await page.locator('.ramen-bases button').filter({ hasText: 'Shoyu' }).click();
  for (let n = 0; n < 4; n++)
    await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await page.getByRole('button', { name: 'Kiểm tra giá và kho' }).click();
  await expect(page.locator('.ramen-total')).toContainText('Tổng một tô');
  await page.getByRole('button', { name: 'Lưu trên thiết bị' }).click();
  await page.reload();
  await expect(page.locator('.ramen-inputs details')).toContainText('Shoyu');
});

test('Choose a table on mobile and cancel using the private booking code', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dat-ban');
  const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  await page.locator('input[type=date]').fill(date);
  const slot = page.locator('.booking-slots button').filter({ hasText: '17:00' });
  await expect(slot).toContainText('bàn');
  await slot.click();
  await page.locator('.seat-picker button').filter({ hasText: 'A02' }).click();
  await expect(page.locator('.seat-preview')).toContainText('A02');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('[name=name]').fill('Khách thử');
  await page.locator('[name=contact]').fill('0900000003');
  await page.getByRole('button', { name: 'Xác nhận đặt bàn' }).click();
  await expect(page.locator('.booking-details')).toContainText('Đã xác nhận');
  const code = await page.locator('.booking-details input[readonly]').inputValue();
  await page.goto('/tra-cuu-dat-ban');
  await page.locator('[name=code]').fill(code);
  await page.getByRole('button', { name: 'Xem lịch hẹn' }).click();
  await expect(page.locator('.booking-details')).toContainText('Bàn A02');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Hủy lịch' }).click();
  await expect(page.locator('.booking-details h2')).toHaveText('Đã hủy');
});
