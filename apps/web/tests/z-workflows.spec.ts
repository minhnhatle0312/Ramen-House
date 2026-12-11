import { test, expect, type Page } from '@playwright/test';

async function login(page: Page, role: string) {
  await page.goto('/dang-nhap');
  await page.getByLabel('Tên đăng nhập').fill(role);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(`Browser-${role}-test-123`);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).not.toHaveURL(/dang-nhap/);
}

test('Real service → kitchen → payment → cleaning flow, including draft reload', async ({ browser, page }) => {
  test.setTimeout(120_000);
  await login(page, 'service');
  await page.goto('/phuc-vu/ca');
  await page.getByRole('button', { name: 'Mở ca làm việc', exact: true }).click();
  await expect(page.getByText('Ca đang mở', { exact: true })).toBeVisible();
  await page.goto('/phuc-vu/so-do');
  await page.getByRole('button', { name: /^Bàn A01, Trống/ }).click();
  await page.getByRole('button', { name: 'Nhận khách & mở bàn' }).click();
  await expect(page).toHaveURL(/phuc-vu\/phien\//);
  const sessionUrl = page.url();
  await page.locator('.order-menu-item').filter({ hasText: 'Shoyu Ramen' }).click();
  await page.getByLabel('Ghi chú chế biến / dị ứng').fill('Không hành, kiểm thử tự động');
  await page.getByRole('button', { name: /Thêm vào nháp/ }).click();
  await page.getByRole('button', { name: 'Thêm một phần dòng 1' }).click();
  await page.getByRole('button', { name: 'Lưu nháp', exact: true }).click();
  await expect(page.getByText('Đã lưu nháp lên máy chủ.')).toBeVisible();
  await page.reload();
  await expect(page.locator('.draft-line')).toContainText('Không hành, kiểm thử tự động');
  await expect(page.locator('.draft-quantity .quantity-stepper')).toContainText('2');
  await page.getByRole('button', { name: 'Gửi bếp', exact: true }).click();
  await expect(page.locator('.submitted-line')).toHaveCount(1);
  await expect(page.locator('.draft-line')).toHaveCount(0);
  const kitchenContext = await browser.newContext();
  const kitchen = await kitchenContext.newPage();
  try {
    await login(kitchen, 'kitchen');
    await kitchen.goto('/phuc-vu/ca');
    await kitchen.getByRole('button', { name: 'Mở ca làm việc', exact: true }).click();
    await expect(kitchen.getByText('Ca đang mở', { exact: true })).toBeVisible();
    await kitchen.goto('/bep');
    for(let n=0;n<2;n++) await kitchen.getByRole('button', { name: 'Nhận nấu phần này' }).first().click();
    for(let n=0;n<2;n++) await kitchen.getByRole('button', { name: 'Sẵn sàng bưng', exact: true }).first().click();
    await page.goto('/phuc-vu/cho-bung');
    for(let n=0;n<2;n++) await page.getByRole('button', { name: 'Đã bưng phần này' }).first().click();
    await expect(page.locator('.kitchen-ticket')).toHaveCount(0);
    await page.goto(sessionUrl);
    await page.getByRole('link', { name: 'Tạm tính', exact: true }).click();
    await page.getByRole('button', { name: 'Tạo yêu cầu thanh toán' }).click();
    await page.getByLabel('Tiền khách đưa').fill('200000');
    await page.getByRole('button', { name: /Xác nhận đã thu/ }).click();
    await expect(page).toHaveURL(/thu-ngan\/hoa-don\//);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.goto('/phuc-vu/so-do');
    await page.getByRole('button', { name: /^Bàn A01, Chờ dọn/ }).click();
    await page.getByRole('button', { name: 'Xác nhận đã dọn xong' }).click();
    await expect(page.getByRole('button', { name: /^Bàn A01, Trống/ })).toBeVisible();
  } finally { await kitchenContext.close(); }
});

test('Every administration screen loads real API data, and service role cannot access administration', async ({ page }) => {
  test.setTimeout(120_000);
  await login(page, 'admin');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if(response.url().includes('/api/') && response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  for(const path of ['/tai-khoan','/quan-tri','/quan-tri/nhan-su','/quan-tri/thuc-don','/quan-tri/mat-bang','/quan-tri/noi-dung','/quan-tri/danh-gia','/quan-tri/nhat-ky','/bep/kho','/bep/trang-thai-ban','/bep/gop-y','/phuc-vu/dat-ban','/thu-ngan/lich-su']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[role="alert"]')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await login(page, 'service');
  await page.goto('/quan-tri/nhan-su');
  await expect(page.getByRole('heading', { name: 'Không có quyền truy cập' })).toBeVisible();
});
