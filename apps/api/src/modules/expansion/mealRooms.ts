import { randomBytes, randomUUID } from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { AppError } from '../../shared/errors/app-error.js';
import { tokenHash } from '../auth/password.js';
const arrival = z.iso.datetime({ local: true, precision: -1 }).length(16);
const key = z.string().regex(/^[a-f0-9]{48}$/);
const ballot = z.object({
  tableId: z.uuid().optional(),
  nickname: z.string().trim().min(1).max(30),
  dishes: z.array(z.uuid()).min(1).max(12),
  arrival,
  budget: z.number().int().min(0).max(100000000),
});
export function mealRooms(db: Database) {
  const r = Router();
  r.post('/create', rateLimit({ windowMs: 60000, limit: 6 }), async (req, res) => {
    const v = z
      .object({ title: z.string().trim().min(1).max(72), times: z.array(arrival).min(1).max(6) })
      .parse(req.body);
    const token = randomBytes(24).toString('hex');
    await db.transaction(async (tx) => {
      await tx.query('DELETE FROM meal_rooms WHERE expires_at<=now()');
      await tx.query('INSERT INTO meal_rooms(id,access_hash,title,choices) VALUES($1,$2,$3,$4)', [
        randomUUID(),
        tokenHash(token),
        v.title,
        JSON.stringify([...new Set(v.times)]),
      ]);
    });
    res.status(201).json({ token });
  });
  r.post('/album', rateLimit({ windowMs: 60000, limit: 20 }), async (req, res) => {
    const v = z
      .object({
        token: key,
        voter: z.uuid(),
        change: z
          .discriminatedUnion('action', [
            z.object({ action: z.literal('remove'), id: z.uuid() }),
            z.object({
              action: z.literal('add'),
              caption: z.string().trim().max(120),
              photo: z
                .string()
                .max(64000)
                .regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/),
            }),
          ])
          .optional(),
      })
      .parse(req.body);
    const owner = tokenHash(v.voter);
    const photos = await db.transaction(async (tx) => {
      const [room] = await tx.query(
        'SELECT id FROM meal_rooms WHERE access_hash=$1 AND expires_at>now() FOR UPDATE',
        [tokenHash(v.token)],
      );
      if (!room) throw new AppError(404, 'ROOM_GONE', 'Phòng đã hết hạn hoặc không tồn tại.');
      if (v.change?.action === 'remove') {
        const removed = await tx.query(
          'DELETE FROM meal_photos WHERE id=$1 AND room_id=$2 AND owner_hash=$3 RETURNING id',
          [v.change.id, room.id, owner],
        );
        if (!removed.length)
          throw new AppError(409, 'PHOTO_MISSING', 'Ảnh không còn hoặc bạn không phải người đăng.');
      } else if (v.change?.action === 'add') {
        const [member] = await tx.query(
          'SELECT nickname FROM meal_ballots WHERE room_id=$1 AND voter_hash=$2',
          [room.id, owner],
        );
        if (!member) throw new AppError(403, 'PHOTO_MEMBER', 'Hãy lưu phiếu trước khi đăng ảnh.');
        const [n] = await tx.query(
          'SELECT count(*)::int AS total FROM meal_photos WHERE room_id=$1',
          [room.id],
        );
        if (Number(n?.total) >= 12) throw new AppError(409, 'ALBUM_FULL', 'Album đã có đủ 12 ảnh.');
        await tx.query(
          'INSERT INTO meal_photos(id,room_id,owner_hash,caption,photo) VALUES($1,$2,$3,$4,$5)',
          [randomUUID(), room.id, owner, v.change.caption, v.change.photo],
        );
      }
      return tx.query(
        'SELECT p.id,p.caption,p.photo,p.created_at,p.owner_hash=$2 AS mine,b.nickname FROM meal_photos p LEFT JOIN meal_ballots b ON b.room_id=p.room_id AND b.voter_hash=p.owner_hash WHERE p.room_id=$1 ORDER BY p.created_at DESC',
        [room.id, owner],
      );
    });
    res.set('Cache-Control', 'no-store').json({ photos });
  });
  r.post('/', async (req, res) => {
    const input = z
      .object({ token: key, voter: z.uuid(), vote: ballot.nullable().optional() })
      .parse(req.body);
    const hash = tokenHash(input.voter);
    const result = await db.transaction(async (tx) => {
      const [room] = await tx.query<{
        id: string;
        title: string;
        choices: string[];
        expires_at: string;
      }>(
        'SELECT id,title,choices,expires_at FROM meal_rooms WHERE access_hash=$1 AND expires_at>now() FOR UPDATE',
        [tokenHash(input.token)],
      );
      if (!room)
        throw new AppError(404, 'ROOM_GONE', 'Không tìm thấy phòng hoặc lời mời đã hết hạn.');
      const vote = input.vote;
      if (vote === null)
        await tx.query('DELETE FROM meal_ballots WHERE room_id=$1 AND voter_hash=$2', [
          room.id,
          hash,
        ]);
      if (vote) {
        if (
          vote.tableId &&
          !(
            await tx.query(
              "SELECT id FROM dining_tables WHERE id=$1 AND bookable AND status<>'inactive'",
              [vote.tableId],
            )
          ).length
        )
          throw new AppError(422, 'TABLE_MISSING', 'Bàn không còn cho phép đặt trước.');
        const ids = [...new Set(vote.dishes)];
        const valid = await tx.query('SELECT id FROM dishes WHERE visible AND id=ANY($1::uuid[])', [
          ids,
        ]);
        if (!room.choices.includes(vote.arrival) || ids.length !== valid.length)
          throw new AppError(422, 'ROOM_CHOICE', 'Món hoặc giờ không còn phù hợp.');
        const [n] = await tx.query(
          'SELECT count(*)::int AS total FROM meal_ballots WHERE room_id=$1 AND voter_hash<>$2',
          [room.id, hash],
        );
        if (Number(n?.total) >= 30) throw new AppError(409, 'ROOM_FULL', 'Phòng đã đủ 30 người.');
        await tx.query(
          `INSERT INTO meal_ballots(room_id,voter_hash,nickname,dishes,arrival,budget,table_id) VALUES($1,$2,$3,$4,$5,$6,$7)
 ON CONFLICT(room_id,voter_hash) DO UPDATE SET nickname=excluded.nickname,dishes=excluded.dishes,arrival=excluded.arrival,budget=excluded.budget,table_id=excluded.table_id`,
          [room.id, hash, vote.nickname, ids, vote.arrival, vote.budget, vote.tableId ?? null],
        );
      }
      const votes = await tx.query(
        'SELECT table_id AS "tableId",nickname,dishes,arrival,budget,voter_hash=$2 AS mine FROM meal_ballots WHERE room_id=$1 ORDER BY nickname',
        [room.id, hash],
      );
      return { title: room.title, times: room.choices, expires: room.expires_at, votes };
    });
    res.set('Cache-Control', 'no-store').json(result);
  });
  return r;
}
