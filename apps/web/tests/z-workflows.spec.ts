import { test, expect, type Page, type Request } from '@playwright/test';

async function login(page: Page, role: string) {
  await page.goto('/dang-nhap');
  await page.getByLabel('Tên đăng nhập').fill(role);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(`Browser-${role}-test-123`);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).not.toHaveURL(/dang-nhap/);
}

test('Realtime falls back to polling and reconnects', async ({ page }) => {
  await page.route('**/api/v1/events', (route) => route.abort());
  await login(page, 'service');
  await page.goto('/phuc-vu/so-do');
  await page.getByRole('button', { name: /Thông báo, / }).click();
  const inbox = page.getByRole('dialog', { name: 'Thông báo' });
  await expect(inbox).toContainText('Cập nhật định kỳ');
  await page.waitForResponse((r) => r.url().endsWith('/api/v1/floor') && r.ok(), {
    timeout: 15000,
  });
  await page.unroute('**/api/v1/events');
  await expect(inbox).toContainText('Trực tuyến', { timeout: 18000 });
});

test('Real service → kitchen → payment → cleaning flow, including draft reload', async ({
  browser,
  page,
}) => {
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
  await page.getByText('QR gọi món tại bàn', { exact: true }).click();
  const qr = page.locator('.qr-table');
  await expect(qr.locator('img')).toHaveAttribute('src', /^data:image\/png/);
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await guest.goto((await qr.locator('a').first().getAttribute('href'))!);
    await guest
      .getByLabel('Mã phiên do nhân viên cung cấp')
      .fill(await qr.locator('strong').innerText());
    await guest.getByRole('button', { name: 'Tham gia bàn' }).click();
    const bowl = guest.locator('.qr-grid article').filter({ hasText: 'Shoyu Ramen' }).first();
    await bowl.getByLabel('Ghi chú').fill('Ít hành QR');
    await bowl.getByRole('button', { name: /Thêm vào giỏ/ }).click();
    await guest.getByRole('link', { name: /Giỏ \(1\)/ }).click();
    await guest.reload();
    await expect(guest.locator('.qr-page')).toContainText('Ít hành QR');
    await expect(guest.locator('.qr-page')).toContainText('Trực tuyến');
    await guest.getByRole('button', { name: 'Gửi yêu cầu gọi món' }).click();
    await expect(guest.locator('article.qr-box')).toContainText('Chờ xác nhận');
    await expect(page.locator('article.qr-box')).toContainText('Ít hành QR', { timeout: 5000 });
    const bell = page.getByRole('button', { name: /Thông báo, / });
    await bell.click();
    const inbox = page.getByRole('dialog', { name: 'Thông báo' });
    await expect(inbox).toContainText('Trực tuyến');
    await expect(inbox).toContainText('Có yêu cầu gọi món QR · Bàn A01');
    await inbox.getByRole('button', { name: 'Đánh dấu tất cả đã đọc' }).click();
    await expect(bell).toHaveAccessibleName('Thông báo, 0 chưa đọc');
    await inbox.getByRole('button', { name: 'Đóng', exact: true }).click();
    await page.locator('article.qr-box').getByRole('button', { name: 'Từ chối' }).click();
    await expect(guest.locator('article.qr-box')).toContainText('Đã từ chối', { timeout: 15000 });
    const joinGroup = async (member: Page, name: string) => {
      await member.locator('.qr-page nav').getByText('Nhóm', { exact: true }).click();
      await member.getByLabel('Biệt danh').fill(name);
      await member.getByRole('button', { name: 'Tham gia nhóm' }).click();
      await expect(member.locator('.qr-stages').first()).toContainText(name);
    };
    await joinGroup(guest, 'Nhật');
    await guest.getByText('Mời bạn cùng bàn').click();
    const friend = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await friend.goto(await guest.getByLabel('Liên kết mời').inputValue());
      await friend
        .getByLabel('Mã phiên do nhân viên cung cấp')
        .fill(await qr.locator('strong').innerText());
      await friend.getByRole('button', { name: 'Tham gia bàn' }).click();
      await joinGroup(friend, 'Minh');
      await friend.locator('.qr-page nav').getByText('Thực đơn', { exact: true }).click();
      await friend
        .locator('.qr-grid article')
        .filter({ hasText: 'Shoyu Ramen' })
        .first()
        .getByRole('button', { name: /Thêm vào giỏ/ })
        .click();
      await friend.getByRole('link', { name: /Giỏ \(1\)/ }).click();
      await friend.getByRole('button', { name: 'Chuyển giỏ sang nhóm' }).click();
      await friend.locator('.qr-page nav').getByText('Nhóm (1)').click();
      await friend.getByLabel('Dùng chung cả nhóm').click();
      await expect(friend.getByLabel('Dùng chung cả nhóm')).toBeChecked();
      await expect(friend.getByText('Chờ Nhật xác nhận gửi đơn nhóm.')).toBeVisible();
      await expect(friend.getByRole('button', { name: 'Xác nhận gửi đơn nhóm' })).toHaveCount(0);
      await expect(guest.getByText('Dùng chung cả nhóm')).toBeVisible({ timeout: 5000 });
      await expect(guest.locator('.qr-split strong').filter({ hasText: '44.500' })).toHaveCount(2);
      await guest.getByLabel('Cách chia tiền').selectOption('equal');
      await guest.getByRole('button', { name: 'Xác nhận gửi đơn nhóm' }).click();
      await expect(page.locator('article.qr-box')).toContainText('Dùng chung', { timeout: 12000 });
      await page.getByRole('button', { name: 'Duyệt gửi bếp' }).click();
      await friend.locator('.qr-page nav').getByText('Theo dõi đơn').click();
      await expect(friend.getByText('Chờ bếp nhận')).toBeVisible({ timeout: 15000 });
    } finally {
      await friend.close();
    }
  } finally {
    await guest.close();
  }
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
  await expect(page.locator('.submitted-line')).toHaveCount(2);
  await expect(page.locator('.draft-line')).toHaveCount(0);
  const kitchenContext = await browser.newContext();
  const kitchen = await kitchenContext.newPage();
  try {
    await login(kitchen, 'kitchen');
    await kitchen.goto('/phuc-vu/ca');
    await kitchen.getByRole('button', { name: 'Mở ca làm việc', exact: true }).click();
    await expect(kitchen.getByText('Ca đang mở', { exact: true })).toBeVisible();
    await kitchen.goto('/bep');
    for (let n = 0; n < 3; n++)
      await kitchen.getByRole('button', { name: 'Nhận nấu phần này' }).first().click();
    for (let n = 0; n < 3; n++)
      await kitchen.getByRole('button', { name: 'Sẵn sàng bưng', exact: true }).first().click();
    await page.goto('/phuc-vu/cho-bung');
    for (let n = 0; n < 3; n++)
      await page.getByRole('button', { name: 'Đã bưng phần này' }).first().click();
    await expect(page.locator('.kitchen-ticket')).toHaveCount(0);
    await page.goto(sessionUrl);
    await page.getByRole('link', { name: 'Tạm tính', exact: true }).click();
    await page.getByRole('button', { name: 'Tạo yêu cầu thanh toán' }).click();
    await page.getByLabel('Tiền khách đưa').fill('300000');
    await page.getByRole('button', { name: /Xác nhận đã thu/ }).click();
    await expect(page).toHaveURL(/thu-ngan\/hoa-don\//);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.goto('/phuc-vu/so-do');
    await page.getByRole('button', { name: /^Bàn A01, Chờ dọn/ }).click();
    await page.getByRole('button', { name: 'Xác nhận đã dọn xong' }).click();
    await expect(page.getByRole('button', { name: /^Bàn A01, Trống/ })).toBeVisible();
  } finally {
    await kitchenContext.close();
  }
});

test('Every administration screen loads real API data, and service role cannot access administration', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await login(page, 'admin');
  const errors: string[] = [];
  // The SSE connection remains open. Wait for all finite requests to settle.
  const pending = new Set<Request>();
  let lastRequest = Date.now();
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/v1/events') return;
    lastRequest = Date.now();
    pending.add(request);
  });
  const finished = (request: Request) => {
    if (pending.delete(request)) lastRequest = Date.now();
  };
  page.on('requestfinished', finished);
  page.on('requestfailed', finished);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.url().includes('/api/') && response.status() >= 400)
      errors.push(`${response.status()} ${response.url()}`);
  });
  for (const path of [
    '/tai-khoan',
    '/quan-tri',
    '/quan-tri/nhan-su',
    '/quan-tri/thuc-don',
    '/quan-tri/mat-bang',
    '/quan-tri/noi-dung',
    '/quan-tri/danh-gia',
    '/quan-tri/nhat-ky',
    '/bep/kho',
    '/bep/trang-thai-ban',
    '/bep/gop-y',
    '/phuc-vu/dat-ban',
    '/thu-ngan/lich-su',
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect
      .poll(() => pending.size === 0 && Date.now() - lastRequest >= 500, {
        intervals: [100],
        timeout: 10000,
      })
      .toBe(true);
    await expect(page.locator('[role="alert"]')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await login(page, 'service');
  await page.goto('/quan-tri/nhan-su');
  await expect(page.getByRole('heading', { name: 'Không có quyền truy cập' })).toBeVisible();
});

test('Publish an Omakase slot and book an individual counter seat', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/phuc-vu/omakase');
  await page.locator('#create-omakase summary').click();
  const form = page.locator('#create-omakase form');
  const date = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
  for (const [key, value] of Object.entries({
    packageName: 'Thực đơn thử',
    chef: 'Đầu bếp thử',
    startAt: date + 'T17:00',
    menu: 'Shoyu Ramen',
    price: '250000',
    policy: 'Không cần cọc',
  })) {
    await form.locator('[name=' + key + ']').fill(value);
  }
  await form.getByRole('button', { name: 'Mở đặt ghế' }).click();
  await expect(page.getByRole('heading', { name: /Thực đơn thử/ })).toBeVisible();
  await page.goto('/omakase');
  await page.getByRole('button', { name: 'Ghế 2', exact: true }).click();
  await page.locator('[name=name]').fill('Khách Omakase');
  await page.locator('[name=contact]').fill('0900000004');
  await page.locator('[name=avoid]').fill('Hạt mè');
  await page.locator('[name=accepted]').check();
  await page.getByRole('button', { name: 'Xác nhận đặt ghế' }).click();
  await expect(page.locator('.booking-details')).toContainText('Ghế 2');
  await page.goto('/phuc-vu/omakase');
  await expect(page.getByRole('row').filter({ hasText: 'Khách Omakase' })).toContainText('Hạt mè');
});

test('Drag a table, reject overlap and persist valid coordinates', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/quan-tri/mat-bang');
  const table = page.getByRole('button', { name: /^Bàn A06,/ });
  await table.scrollIntoViewIfNeeded();
  const box = await table.boundingBox();
  if (!box) throw new Error('Không tìm thấy bàn A06');
  await page.mouse.move(box.x + 45, box.y + 45);
  await page.mouse.down();
  await page.mouse.move(box.x + 75, box.y + 45, { steps: 5 });
  await page.mouse.up();
  const x = page.getByLabel('Tọa độ X');
  await expect(x).toHaveValue('330');
  await x.fill('150');
  const save = page.getByRole('button', { name: 'Lưu cấu hình bàn' });
  await expect(save).toBeDisabled();
  await x.fill('330');
  await save.click();
  await expect(save).toHaveCount(0);
  await page.reload();
  await expect(table).toHaveCSS('left', '330px');
});
