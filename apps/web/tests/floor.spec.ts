import { test, expect } from '@playwright/test';

test('Visual table grid, selection, guest stepper and mobile layout', async ({ page }) => {
  await page.route('**/api/v1/auth/me', (route) => route.fulfill({ json: { user: { id: 'test-user', displayName: 'Phục vụ thử', loginName: 'service', role: 'service', permissions: ['service.write','shift.own','reservations.manage','payment.collect'], mustChangePassword: false, theme: 'light', reducedMotion: true }, csrfToken: 'test-only' } }));
  await page.route('**/api/v1/floor', (route) => route.fulfill({ json: { areas: [{id:'main',name:'Sảnh chính'}], tables: Array.from({length:8}, (_,index) => ({id:`table-${index}`,code:`A0${index+1}`,area_id:'main',area_name:'Sảnh chính',capacity:4,shape:'square',x:index%3*150,y:Math.floor(index/3)*120,status:index===1?'serving':index===2?'cleaning':'empty',session_id:index===1?'session-test':null,guest_count:index===1?3:null,next_reservation:null,opened_at:null})) } }));
  await page.setViewportSize({width:1440,height:1000});
  await page.goto('/phuc-vu/so-do');
  await expect(page.getByRole('heading',{name:'Không gian & bàn'})).toBeVisible();
  await expect(page.locator('.room-table')).toHaveCount(8);
  await page.getByRole('button',{name:'Thẻ bàn',exact:true}).click();
  await expect(page.locator('.furniture-tile')).toHaveCount(8);
  await page.getByRole('button',{name:'Bàn A01, Trống, 4 chỗ',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Bàn A01',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Thêm một khách'}).click();
  await expect(page.getByRole('spinbutton')).toHaveValue('3');
  await page.screenshot({path:'test-results/floor-desktop.png',fullPage:true});
  await page.getByRole('button',{name:'Bàn A02, Đang phục vụ, 4 chỗ',exact:true}).click();
  await expect(page.getByRole('link',{name:'Xem bàn & gọi món'})).toHaveAttribute('href','/phuc-vu/phien/session-test');
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Bàn A01, Trống, 4 chỗ',exact:true}).click();
  await expect(page.getByRole('spinbutton')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await page.screenshot({path:'test-results/floor-mobile.png',fullPage:true});
  await page.locator('.floor-stat.serving').click();
  await expect(page.locator('.furniture-tile')).toHaveCount(1);
  await page.getByRole('button',{name:'Xóa bộ lọc'}).click();
  await expect(page.locator('.furniture-tile')).toHaveCount(8);
  await page.getByRole('button',{name:/Tất cả mục/}).click();
  await expect(page.getByRole('link',{name:'Tài khoản & giao diện'})).toBeInViewport();
});

test('Menu price and category filters are reversible', async ({page}) => {
  await page.goto('/thuc-don');
  await page.getByLabel('Ngân sách / món').selectOption('90000');
  await expect(page.locator('.dish-card')).toHaveCount(2);
  await page.getByLabel('Sắp xếp').selectOption('price-up');
  await expect(page.locator('.dish-card').first()).toContainText('Gyoza');
  await page.getByRole('button',{name:'Xóa bộ lọc'}).click();
  await expect(page.locator('.dish-card')).toHaveCount(4);
});
