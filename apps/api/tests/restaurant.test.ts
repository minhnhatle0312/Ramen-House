import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createDatabase } from '../src/shared/transactions/database.js';
import { migrate } from '../database/migrations.js';
import { seed } from '../database/seeds/seed.js';
import { seedRestaurant } from '../database/seeds/restaurant.js';
import { createApp } from '../src/app.js';
import { csrfFor, tokenHash } from '../src/modules/auth/password.js';

test('Restaurant integration with isolated in-memory PostgreSQL', { timeout: 180_000 }, async (t) => {
  const db = await createDatabase({ driver: 'pglite' });
  t.after(() => db.close());
  await migrate(db);
  await seed(db, { admin: 'Test-admin-only-123', service: 'Test-service-only-123', kitchen: 'Test-kitchen-only-123' });
  await seedRestaurant(db);
  const app = createApp(db, { origin: 'http://localhost:5173' });
  const users = await db.query('SELECT id,role_code FROM users');
  const headers: Record<string, Record<string, string>> = {};
  for (const user of users) {
    const token = randomUUID();
    await db.query("INSERT INTO auth_sessions(id,user_id,token_hash,expires_at) VALUES($1,$2,$3,now()+interval '1 hour')", [randomUUID(), user.id, tokenHash(token)]);
    headers[String(user.role_code)] = { Cookie: `nhatlee_session=${token}`, Origin: 'http://localhost:5173', 'X-CSRF-Token': csrfFor(token) };
  }
  const send = (role: string, path: string, body: object, key = randomUUID()) => request(app).post(`/api/v1${path}`).set(headers[role]!).set('Idempotency-Key', key).send(body);
  await t.test('Migration rerun and public menu', async () => {
    await migrate(db);
    const response = await request(app).get('/api/v1/public/menu').expect(200);
    assert.ok(response.body.dishes.length >= 3);
    assert.equal('recipe_snapshot' in response.body.dishes[0], false);
  });
  await t.test('Authentication, first-password gate and CSRF', async () => {
    await request(app).get('/api/v1/users').expect(401);
    await request(app).get('/api/v1/users').set(headers.admin!).expect(403);
    const login = await request(app).post('/api/v1/auth/login').set('Origin', 'http://localhost:5173').send({ loginName: 'admin', password: 'Test-admin-only-123' }).expect(200);
    assert.equal(login.body.user.mustChangePassword, true);
    await db.query('UPDATE users SET must_change_password=false');
    await request(app).post('/api/v1/shifts/open').set('Cookie', headers.admin!.Cookie!).set('Origin', 'http://localhost:5173').send({ openingCash: 0 }).expect(403);
    await send('service', '/users', {}).expect(403);
    for (const role of ['admin', 'service', 'kitchen']) await send(role, '/shifts/open', { openingCash: 0 }).expect(201);
  });
  const [table] = await db.query("SELECT id FROM dining_tables WHERE code='A01'");
  const [dish] = await db.query("SELECT id,price FROM dishes WHERE code='SHOYU'");
  let sessionId: string, taskIds: string[] = [], version = 1;
  const lines = [{ dishId: dish!.id, quantity: 2, optionIds: [], notes: 'Không hành', seatLabel: 'Ghế 1', acceptedUnitPrice: Number(dish!.price) }];
  await t.test('Open table once and reject duplicate occupancy', async () => {
    const key = randomUUID(), body = { tableIds: [table!.id], guestCount: 2 };
    const first = await send('service', '/sessions', body, key).expect(201);
    sessionId = first.body.id;
    const retry = await send('service', '/sessions', body, key).expect(201);
    assert.equal(retry.body.id, sessionId);
    await send('admin', '/sessions', body).expect(409);
    const state = await request(app).get(`/api/v1/sessions/${sessionId}`).set(headers.service!).expect(200);
    version = state.body.draft.version;
  });
  await t.test('Draft retry, stale version, and price review', async () => {
    const key = randomUUID(), body = { expectedVersion: version, lines };
    const save = () => request(app).put(`/api/v1/orders/${sessionId}/draft`).set(headers.service!).set('Idempotency-Key', key).send(body);
    const saved = await save().expect(200);
    version = saved.body.draft.version;
    assert.equal((await save().expect(200)).body.draft.version, version);
    await request(app).put(`/api/v1/orders/${sessionId}/draft`).set(headers.service!).set('Idempotency-Key', randomUUID()).send(body).expect(409);
    const review = await send('service', `/orders/${sessionId}/review-prices`, { lines: [{ ...lines[0], acceptedUnitPrice: 1 }] }).expect(200);
    assert.equal(review.body.prices[0].oldPrice, 1);
    assert.equal(review.body.prices[0].newPrice, Number(dish!.price));
  });
  await t.test('Atomic submission and stock holds, replay cannot duplicate portions', async () => {
    const key = randomUUID(), body = { draftVersion: version };
    const submitted = await send('service', `/orders/${sessionId}/submit`, body, key).expect(201);
    assert.deepEqual((await send('service', `/orders/${sessionId}/submit`, body, key).expect(201)).body, submitted.body);
    const tasks = await db.query('SELECT k.id FROM kitchen_tasks k JOIN order_lines l ON l.id=k.line_id WHERE l.batch_id=$1 ORDER BY k.portion_index', [submitted.body.batchId]);
    taskIds = tasks.map((task) => String(task.id));
    assert.equal(taskIds.length, 2);
    const [stock] = await db.query("SELECT on_hand,held FROM ingredients WHERE code='NOODLE'");
    assert.equal(Number(stock!.held), 300);
    assert.equal(Number(stock!.on_hand), 3000);
  });
  await t.test('Cancellation authorization, pending block, approval and single release', async () => {
    const task = taskIds[0]!;
    await send('service', `/kitchen/${task}/action`, { action: 'cancel', reason: 'Khách đổi ý' }).expect(403);
    await send('service', `/kitchen/${task}/action`, { action: 'request-cancel', reason: 'Khách đổi ý' }).expect(200);
    const blocked = await send('kitchen', `/kitchen/${task}/action`, { action: 'claim' }).expect(409);
    assert.equal(blocked.body.error.code, 'CANCELLATION_PENDING');
    const key = randomUUID(), body = { action: 'cancel', reason: 'Duyệt vì chưa chế biến' };
    await send('kitchen', `/kitchen/${task}/action`, body, key).expect(200);
    await send('kitchen', `/kitchen/${task}/action`, body, key).expect(200);
    const [stock] = await db.query("SELECT held,on_hand FROM ingredients WHERE code='NOODLE'");
    assert.equal(Number(stock!.held), 150);
    assert.equal(Number(stock!.on_hand), 3000);
    const history = await request(app).get(`/api/v1/kitchen/cancellations/${sessionId}`).set(headers.service!).expect(200);
    assert.equal(history.body.requests[0].ingredient_policy, 'release');
    assert.equal(Number(history.body.requests[0].adjustment_amount), Number(dish!.price));
  });
  await t.test('Competing claims have one winner and consume inventory once', async () => {
    const results = await Promise.all(['admin', 'kitchen'].map((role) => send(role, `/kitchen/${taskIds[1]}/action`, { action: 'claim' })));
    assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
    const [stock] = await db.query("SELECT held,on_hand FROM ingredients WHERE code='NOODLE'");
    assert.equal(Number(stock!.held), 0);
    assert.equal(Number(stock!.on_hand), 2850);
    await send('admin', `/kitchen/${taskIds[1]}/action`, { action: 'ready' }).expect(200);
    await send('service', `/kitchen/${taskIds[1]}/action`, { action: 'serve' }).expect(200);
  });
  await t.test('Cash settlement once, original price, invoice and cleaning state', async () => {
    await db.query('UPDATE dishes SET price=price+10000 WHERE id=$1', [dish!.id]);
    const quote = await request(app).get(`/api/v1/payments/quote/${sessionId}`).set(headers.service!).expect(200);
    assert.equal(quote.body.total, Number(dish!.price));
    const payment = await send('service', '/payments/requests', { sessionId, sessionVersion: quote.body.sessionVersion, method: 'cash' }).expect(201);
    const key = randomUUID(), body = { cashTendered: 100000 };
    const paid = await send('service', `/payments/requests/${payment.body.id}/confirm`, body, key).expect(200);
    assert.deepEqual((await send('service', `/payments/requests/${payment.body.id}/confirm`, body, key).expect(200)).body, paid.body);
    assert.equal((await db.query('SELECT id FROM invoices WHERE session_id=$1', [sessionId])).length, 1);
    assert.equal((await db.query('SELECT status FROM dining_tables WHERE id=$1', [table!.id]))[0]!.status, 'cleaning');
  });
  await t.test('Admin password reset revokes sessions, forces change and excludes secrets from audit', async () => {
    const target = String(users.find((user) => user.role_code === 'kitchen')!.id);
    const body = { password: 'Temporary-test-only-456', reason: 'Nhân viên quên mật khẩu' };
    await send('service', `/users/${target}/reset-password`, body).expect(403);
    await send('admin', `/users/${target}/reset-password`, body).expect(200);
    await request(app).get('/api/v1/auth/me').set(headers.kitchen!).expect(401);
    const login = await request(app).post('/api/v1/auth/login').set('Origin', 'http://localhost:5173').send({ loginName: 'kitchen', password: body.password }).expect(200);
    assert.equal(login.body.user.mustChangePassword, true);
    const audit = await db.query("SELECT details,reason FROM audit_log WHERE action='user.password_reset'");
    assert.equal(audit.length, 1);
    assert.equal(JSON.stringify(audit).includes(body.password), false);
  });
});
