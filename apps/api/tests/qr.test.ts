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

test('QR ordering with isolated in-memory PostgreSQL', { timeout: 180_000 }, async (t) => {
  const db = await createDatabase({ driver: 'pglite' });
  t.after(() => db.close());
  await migrate(db);
  await seed(db, {
    admin: 'Test-admin-only-123',
    service: 'Test-service-only-123',
    kitchen: 'Test-kitchen-only-123',
  });
  await seedRestaurant(db);
  const app = createApp(db, { origin: 'http://localhost:5173' });
  const users = await db.query('SELECT id,role_code FROM users');
  const headers: Record<string, Record<string, string>> = {};
  for (const user of users) {
    const token = randomUUID();
    await db.query(
      "INSERT INTO auth_sessions(id,user_id,token_hash,expires_at) VALUES($1,$2,$3,now()+interval '1 hour')",
      [randomUUID(), user.id, tokenHash(token)],
    );
    headers[String(user.role_code)] = {
      Cookie: `nhatlee_session=${token}`,
      Origin: 'http://localhost:5173',
      'X-CSRF-Token': csrfFor(token),
    };
  }
  const send = (role: string, path: string, body: object, key = randomUUID()) =>
    request(app).post(`/api/v1${path}`).set(headers[role]!).set('Idempotency-Key', key).send(body);

  await db.query('UPDATE users SET must_change_password=false');
  await send('service', '/shifts/open', { openingCash: 0 }).expect(201);
  const [table] = await db.query("SELECT id FROM dining_tables WHERE code='A01'");
  const [dish] = await db.query("SELECT id,price FROM dishes WHERE code='SHOYU'");
  const lines = [
    {
      dishId: dish!.id,
      quantity: 1,
      optionIds: [],
      notes: 'Ít hành',
      acceptedUnitPrice: Number(dish!.price),
    },
  ];
  const id = (
    await send('service', '/sessions', { tableIds: [table!.id], guestCount: 2 }).expect(201)
  ).body.id;
  const path = '/api/v1/qr/' + id;
  await request(app).get(path).expect(401);
  const { join_code: pin, code } = (await request(app).get(path).set(headers.service!).expect(200))
    .body.tables[0];
  const join = (pin: string) =>
    request(app)
      .post('/api/v1/public/qr/join')
      .set('Origin', 'http://localhost:5173')
      .send({ code, pin });
  await join('XXXXXXXX').expect(403);
  const { token } = (await join(pin).expect(200)).body;
  const other = (await join(pin).expect(200)).body.token;
  const mine = (value: string) =>
    request(app).get('/api/v1/public/qr/mine').set('X-Guest-Token', value);
  const key = randomUUID();
  const order = (price = lines[0]!.acceptedUnitPrice) =>
    request(app)
      .post('/api/v1/public/qr/orders')
      .set({ Origin: 'http://localhost:5173', 'X-Guest-Token': token, 'Idempotency-Key': key })
      .send({ lines: [{ ...lines[0], acceptedUnitPrice: price }] });
  await order(1).expect(409);
  const orderId = (await order().expect(201)).body.id;
  assert.equal((await order().expect(201)).body.id, orderId);
  assert.equal((await mine(other).expect(200)).body.orders.length, 0);
  assert.equal((await db.query('SELECT id FROM kitchen_tasks')).length, 0);
  await t.test('SSE replay, role filtering and personal read receipts', async () => {
    const inbox = async (role: string) =>
      (await request(app).get('/api/v1/notifications').set(headers[role]!).expect(200)).body;
    await request(app).get('/api/v1/events').expect(401);
    await request(app).get('/api/v1/public/qr/events').expect(401);
    const list = await inbox('service');
    const item = list.entries.find((e: { title: string }) => e.title.includes('A01'));
    assert.ok(item);
    await send('kitchen', '/notifications/read', { id: item.id }).expect(204);
    assert.equal(
      (await inbox('kitchen')).entries.some((e: { id: string }) => e.id === item.id),
      false,
    );
    await send('service', '/notifications/read', { id: item.id }).expect(204);
    assert.equal((await inbox('service')).unread, list.unread - 1);
    assert.equal(
      (await inbox('admin')).entries.find((e: { id: string }) => e.id === item.id).read,
      false,
    );
    await send('service', '/notifications/read', { through: list.through }).expect(204);
    assert.equal((await inbox('service')).unread, 0);
    const server = app.listen(0, '127.0.0.1');
    try {
      await new Promise<void>((resolve) => server.once('listening', resolve));
      const addr = server.address();
      assert.ok(addr && typeof addr !== 'string');
      const res = await fetch('http://127.0.0.1:' + addr.port + '/api/v1/events', {
        headers: { Cookie: headers.service!.Cookie!, 'Last-Event-ID': '0' },
        signal: AbortSignal.timeout(6000),
      });
      assert.equal(res.status, 200);
      const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      let text = '';
      while (!text.includes('qr.requested')) {
        const next = await reader.read();
        assert.ok(!next.done);
        text += next.value;
      }
      assert.ok(!text.includes(orderId) && !text.includes(token));
      await reader.cancel();
    } finally {
      server.closeAllConnections();
      server.close();
    }
  });
  await db.query('UPDATE order_drafts SET lines=$1 WHERE session_id=$2', [
    JSON.stringify(lines),
    id,
  ]);
  const accept = () => send('service', '/qr/' + id + '/review', { orderId, accept: true });
  await db.query('UPDATE dishes SET price=price+1 WHERE id=$1', [dish!.id]);
  await accept().expect(409);
  await db.query('UPDATE dishes SET price=price-1 WHERE id=$1', [dish!.id]);
  await accept().expect(204);
  await accept().expect(409);
  assert.equal((await db.query('SELECT id FROM kitchen_tasks')).length, 1);
  assert.deepEqual(
    (await db.query('SELECT lines FROM order_drafts WHERE session_id=$1', [id]))[0]!.lines,
    lines,
  );
  assert.equal((await mine(token)).body.orders[0].status, 'accepted');
  await t.test('Shared cart, ownership, stale approval and kitchen progress', async () => {
    const act = (value: string, body: object) =>
      request(app)
        .post('/api/v1/public/qr/group')
        .set({ Origin: 'http://localhost:5173', 'X-Guest-Token': value })
        .send(body);
    await act(token, { action: 'join', nickname: 'Nhật' }).expect(204);
    assert.equal((await mine(other)).body.group, null);
    await act(other, { action: 'join', nickname: 'Nhật' }).expect(409);
    await act(other, { action: 'join', nickname: 'Minh' }).expect(204);
    const add = { action: 'add', lines, key: randomUUID() };
    await act(other, add).expect(204);
    await act(other, add).expect(204);
    const before = (await mine(token)).body.group;
    assert.equal(before.items.length, 1);
    const share = { action: 'share', id: before.items[0].id, shared: true };
    await act(token, share).expect(403);
    await act(other, share).expect(204);
    await act(token, { action: 'submit', revision: before.revision }).expect(409);
    await act(token, { ...add, key: randomUUID() }).expect(204);
    const submit = { action: 'submit', revision: (await mine(token)).body.group.revision };
    await act(other, submit).expect(403);
    await act(token, submit).expect(204);
    await act(token, submit).expect(409);
    const group = (await mine(other)).body.group;
    assert.deepEqual(group.items, []);
    assert.deepEqual(group.orders[0].members, ['Nhật', 'Minh']);
    assert.deepEqual(
      group.orders[0].lines.map((l: { seatLabel: string }) => l.seatLabel),
      ['Dùng chung', 'Nhật'],
    );
    await send('service', '/qr/' + id + '/review', {
      orderId: group.orders[0].id,
      accept: true,
    }).expect(204);
    const data = (await mine(other)).body;
    assert.deepEqual(data.group.orders[0].states, ['waiting', 'waiting']);
    assert.deepEqual(data.orders, []);
  });
  await db.query('UPDATE guest_session_tokens SET expires_at=now() WHERE token_hash=$1', [
    tokenHash(other),
  ]);
  await mine(other).expect(401);
  await db.query("UPDATE dining_sessions SET status='closed' WHERE id=$1", [id]);
  await mine(token).expect(401);
  await order().expect(401);
  await join(pin).expect(403);
});
