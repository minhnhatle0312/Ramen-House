import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createDatabase } from '../src/shared/transactions/database.js';
import { migrate } from '../database/migrations.js';
import { seed } from '../database/seeds/seed.js';
import { seedRestaurant } from '../database/seeds/restaurant.js';
import { createApp } from '../src/app.js';
import { advanceQueue } from '../src/modules/reservations/seating.js';

test('R2-15 to R2-17: table and counter availability', async (t) => {
  const db = await createDatabase({ driver: 'pglite' });
  t.after(() => db.close());
  await migrate(db);
  await seed(db, {
    admin: 'Test-admin-only-123',
    service: 'Test-service-only-123',
    kitchen: 'Test-kitchen-only-123',
  });
  await seedRestaurant(db);
  await db.query('UPDATE users SET must_change_password=false');
  const origin = 'http://localhost:5173';
  const app = createApp(db, { origin });
  const agent = request.agent(app);
  const send = (path: string, body: object) =>
    agent
      .post('/api/v1' + path)
      .set('Origin', origin)
      .send(body);
  const login = await send('/auth/login', {
    loginName: 'admin',
    password: 'Test-admin-only-123',
  }).expect(200);
  agent.set('X-CSRF-Token', login.body.csrfToken);
  const floor = await agent.get('/api/v1/floor').expect(200);
  const table = (code: string) => floor.body.tables.find((v: { code: string }) => v.code === code);
  const date = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  const startAt = date + 'T17:00:00+07:00';
  const guest = { name: 'Khách thử', contact: '0900000001' };
  const find = async (code: string) => {
    const result = await send('/public/reservations/lookup', { code }).expect(200);
    return result.body.reservation;
  };
  const change = async (code: string, action: string) => {
    const { version } = await find(code);
    await send('/public/reservations/change', { code, version, action }).expect(200);
  };
  await t.test('floor, live counts, simultaneous bookings and cleanup window', async () => {
    await request(app).get('/api/v1/public/live').expect(200);
    assert.equal(floor.body.tables.length, 8);
    const body = { ...guest, areaId: null, guestCount: 2, startAt, tableId: table('A01').id };
    const results = await Promise.all([
      send('/public/reservations', body),
      send('/public/reservations', body),
    ]);
    assert.deepEqual(results.map((v) => v.status).sort(), [201, 409]);
    const code = results.find((v) => v.status === 201)!.body.lookupCode;
    assert.equal((await find(code)).seats, 'A01');
    const response = await request(app)
      .get('/api/v1/public/reservations/availability')
      .query({ date, guestCount: 2 })
      .expect(200);
    const slots = response.body.tables.find((v: { code: string }) => v.code === 'A01').slots;
    assert.equal(slots.includes('18:30'), false);
    assert.ok(slots.includes('19:00'));
    await change(code, 'cancel');
  });
  await t.test('Reschedule, expire an unanswered offer and notify the next group', async () => {
    const body = {
      ...guest,
      guestCount: 2,
      areaId: table('O01').area_id,
      startAt: date + 'T12:00:00+07:00',
    };
    const book = async (extra: object) =>
      (await send('/public/reservations', { ...body, ...extra }).expect(201)).body;
    const first = await book({ tableId: table('O01').id });
    await book({ tableId: table('O02').id, contact: '0900000002' });
    const waiting = await book({ wait: true, contact: '0900000003' });
    const next = await book({ wait: true, contact: '0900000004' });
    assert.equal((await find(next.lookupCode)).ahead, 1);
    await send('/public/reservations/change', {
      code: first.lookupCode,
      version: 1,
      action: 'move',
      startAt: date + 'T14:00:00+07:00',
    }).expect(200);
    await advanceQueue(db);
    assert.equal((await find(waiting.lookupCode)).seats, 'O01');
    assert.equal((await find(next.lookupCode)).offer_until, null);
    await db.query("UPDATE reservations SET offer_until=now()-interval '1 second' WHERE id=$1", [
      waiting.id,
    ]);
    await advanceQueue(db);
    assert.equal((await find(waiting.lookupCode)).status, 'cancelled');
    assert.equal((await find(next.lookupCode)).seats, 'O01');
    await change(next.lookupCode, 'accept');
    assert.equal((await find(next.lookupCode)).status, 'confirmed');
  });
  await t.test('counter conflict, seats, queue offer and acceptance', async () => {
    const slot = {
      tableId: table('O01').id,
      startAt,
      packageName: 'Menu mùa',
      chef: 'Test Chef',
      menu: 'Shoyu Ramen',
      price: 500000,
      policy: 'Không cọc',
      capacity: 2,
      duration: 120,
    };
    const {
      body: { id },
    } = await send('/omakase', slot).expect(201);
    await send('/omakase', { ...slot, tableId: table('O02').id }).expect(409);
    await send('/public/reservations', {
      ...guest,
      areaId: null,
      guestCount: 2,
      startAt,
      tableId: slot.tableId,
    }).expect(409);
    const path = '/public/omakase/' + id + '/book';
    const body = {
      ...guest,
      guests: 2,
      seats: [1, 2],
      wait: false,
      avoid: 'Mè',
      notes: '',
      accepted: true,
    };
    const direct = await send(path, body).expect(201);
    assert.equal((await find(direct.body.lookupCode)).avoid_ingredients, 'Mè');
    const next = { ...body, contact: '0900000002' };
    await send(path, next).expect(409);
    const waiting = await send(path, { ...next, seats: [], wait: true }).expect(201);
    const code = waiting.body.lookupCode;
    await change(direct.body.lookupCode, 'cancel');
    await advanceQueue(db);
    assert.deepEqual((await find(code)).seat_numbers, [1, 2]);
    await change(code, 'accept');
    assert.equal((await find(code)).status, 'confirmed');
    const listing = await request(app).get('/api/v1/public/omakase').expect(200);
    assert.deepEqual(listing.body.slots[0].available, []);
    assert.ok(!JSON.stringify(listing.body).includes(next.contact));
  });
});
