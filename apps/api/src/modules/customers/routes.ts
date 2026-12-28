import { Router, type Request } from 'express';
import { randomBytes } from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { ramenRecipe } from '@nhatlee/contracts';
import type { Database, Sql } from '../../shared/transactions/database.js';
import { tokenHash, hashPassword, verifyPassword, csrfFor } from '../auth/password.js';
import { passwordSchema } from '../auth/routes.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { env } from '../../config/env.js';
import { fail, changed, label, note, command } from '../management/common.js';
import { businessDate } from '../../shared/validation/common.js';
const cookie = 'nhatlee_customer',
  options = {
    secure: env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/api/v1/customers',
  };
const credential = z.object({ email: z.email().max(160).toLowerCase(), password: passwordSchema });
const text = z.string().trim().max(180).default('');
const profile = z.object({
  displayName: label,
  avatar: z.union([
    z.literal(''),
    z
      .url()
      .max(500)
      .refine((s) => s.startsWith('https://')),
  ]),
  birthday: z.iso
    .date()
    .refine((d) => d <= businessDate())
    .nullable(),
  consent: z.boolean(),
  preferences: z.object({
    broth: text,
    noodle: text,
    toppings: text,
    avoid: text,
    diet: text,
    allergy: text,
    budget: z.number().int().min(0).max(1e9),
    heat: z.number().int().min(0).max(5),
  }),
});
const op = z.discriminatedUnion('action', [
  z.object({ action: z.literal('profile'), ...profile.shape, version: z.number().int() }),
  z.object({
    action: z.literal('collection'),
    favorites: z.array(z.uuid()).max(150),
    recipes: z.array(ramenRecipe).max(20),
    version: z.number().int(),
  }),
  z.object({ action: z.literal('pass'), points: z.number().int().min(0).max(1e7) }),
  z.object({ action: z.literal('booking'), code: z.string().trim().min(8).max(180) }),
  z.object({
    action: z.literal('survey'),
    id: z.uuid(),
    score: z.number().int().min(1).max(5),
    comment: note,
  }),
  z.object({ action: z.literal('password'), password: passwordSchema, next: passwordSchema }),
  z.object({ action: z.literal('delete'), password: passwordSchema }),
  z.object({ action: z.literal('revoke'), id: z.uuid() }),
  z.object({ action: z.literal('logout') }),
  z.object({ action: z.literal('all') }),
]);
const nonce = () => randomBytes(24).toString('base64url');
const token = (req: Request) => String(req.cookies[cookie] ?? '');
export async function member(tx: Sql, req: Request, write = false) {
  const [c] = await tx.query(
    `SELECT c.id,c.password_hash,c.version,s.id AS sid FROM customers c JOIN customer_sessions s ON s.customer_id=c.id
 WHERE s.token_hash=$1 AND s.expires_at>now() AND c.deleted_at IS NULL ${write ? 'FOR UPDATE OF c,s' : ''}`,
    [tokenHash(token(req))],
  );
  if (write && (!c || req.get('X-Customer-CSRF') !== csrfFor(token(req))))
    fail('Phiên thành viên đã thay đổi. Hãy đăng nhập lại.', 401);
  return c;
}
const tiers = 'SELECT * FROM membership_tiers ORDER BY rank';
const offers = `SELECT code,kind,value,audience,minimum,min_rank,days,start_hour,end_hour,starts::text,ends::text,per_member,quota-(SELECT count(*) FROM voucher_uses u WHERE u.code=v.code AND NOT u.voided) AS remaining FROM vouchers v WHERE active AND ends>=(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AND quota>(SELECT count(*) FROM voucher_uses u WHERE u.code=v.code AND NOT u.voided) ORDER BY ends`;
const invoices = `SELECT i.id,i.invoice_number,i.issued_at,i.total,i.is_simulated,(SELECT coalesce(jsonb_agg(item-'seat_label'),'[]'::jsonb) FROM jsonb_array_elements(i.snapshot->'lines') item) AS lines,i.snapshot->'policy' AS policy,
 EXISTS(SELECT 1 FROM refund_requests z WHERE z.invoice_id=i.id AND z.amount=0 AND z.status='approved') AS reversed,i.snapshot->'paid' AS paid,i.snapshot->'allocations' AS allocations,coalesce((SELECT sum(amount) FROM invoice_adjustments WHERE invoice_id=i.id),0) AS refunded,coalesce((SELECT sum(amount) FROM gift_transactions WHERE invoice_id=i.id AND amount>0),0) AS gift_refunded`;
export function customerRoutes(db: Database) {
  const r = Router();
  r.use(rateLimit({ windowMs: 60000, limit: 120 }));
  r.post('/receipt', async (req, res) => {
    const [receipt] = await db.query(invoices + ' FROM invoices i WHERE receipt_hash=$1', [
      tokenHash(z.string().min(24).max(100).parse(req.body.code)),
    ]);
    if (!receipt) fail('Không tìm thấy hóa đơn.', 404);
    res.json(receipt);
  });
  r.get('/', async (req, res) => {
    const c = await member(db, req);
    const base = { tiers: await db.query(tiers), offers: await db.query(offers) };
    if (!c) {
      res.json(base);
      return;
    }
    const id = c.id;
    const [account] = await db.query(
      `SELECT c.id,c.display_name,c.email,c.avatar,c.birthday::text,c.consent,c.preferences,c.favorites,c.recipes,c.version,b.balance,b.earned,
 (SELECT count(*) FROM invoices WHERE customer_id=c.id AND NOT is_simulated) AS visits,
 (SELECT coalesce(sum(i.total-coalesce((SELECT sum(amount) FROM gift_transactions WHERE invoice_id=i.id),0)-coalesce((SELECT sum(amount) FROM invoice_adjustments WHERE invoice_id=i.id),0)),0) FROM invoices i WHERE customer_id=c.id AND NOT is_simulated) AS spent
 FROM customers c JOIN member_balance b ON c.id=b.id WHERE c.id=$1 AND deleted_at IS NULL`,
      [id],
    );
    res.json({
      ...base,
      account,
      csrf: csrfFor(token(req)),
      sessions: await db.query(
        'SELECT id,device,created_at,id=$2 AS own FROM customer_sessions WHERE customer_id=$1 AND expires_at>now()',
        [id, c.sid],
      ),
      ledger: await db.query(
        'SELECT l.*,i.invoice_number FROM point_ledger l JOIN invoices i ON i.id=l.invoice_id WHERE l.customer_id=$1 ORDER BY l.created_at DESC LIMIT 200',
        [id],
      ),
      bookings: await db.query(
        'SELECT id,start_at,status,guest_count FROM reservations WHERE customer_id=$1 ORDER BY start_at DESC LIMIT 100',
        [id],
      ),
      invoices: await db.query(
        invoices +
          `,v.code,v.voided,q.score,q.comment,r.rating,r.body FROM invoices i LEFT JOIN voucher_uses v ON v.invoice_id=i.id LEFT JOIN customer_surveys q ON q.invoice_id=i.id
 LEFT JOIN review_invites ri ON ri.session_id=i.session_id LEFT JOIN reviews r ON r.invite_id=ri.id WHERE i.customer_id=$1 ORDER BY i.issued_at DESC LIMIT 100`,
        [id],
      ),
    });
  });
  const dummy = hashPassword(nonce());
  r.post('/access', rateLimit({ windowMs: 900000, limit: 20 }), async (req, res) => {
    const i = credential
      .extend({
        action: z.enum(['register', 'login', 'reset']),
        name: label.optional(),
        invite: z.uuid().optional(),
        recovery: z.string().trim().max(120).optional(),
      })
      .parse(req.body);
    const t = nonce(),
      recovery = nonce();
    const [prev] = await db.query(
      'SELECT id,password_hash,recovery_hash FROM customers WHERE email=$1 AND deleted_at IS NULL',
      [i.email],
    );
    if (
      i.action === 'login' &&
      (!(await verifyPassword(i.password, prev ? String(prev.password_hash) : await dummy)) ||
        !prev)
    )
      fail('Email hoặc mật khẩu không đúng.', 401);
    const hash = i.action === 'login' ? null : await hashPassword(i.password);
    await db.transaction(async (tx) => {
      let id = prev?.id;
      if (i.action === 'register') {
        const [created] = await tx.query(
          'INSERT INTO customers(email,display_name,password_hash,recovery_hash,invited_by) VALUES($1,$2,$3,$4,(SELECT id FROM customers WHERE referral=$5 AND deleted_at IS NULL)) RETURNING id',
          [i.email, label.parse(i.name), hash, tokenHash(recovery), i.invite ?? null],
        );
        id = created!.id;
      } else {
        const [row] = await tx.query(
          'SELECT * FROM customers WHERE id=$1 AND deleted_at IS NULL FOR UPDATE',
          [id],
        );
        if (!row || row.password_hash !== prev?.password_hash)
          fail('Thông tin đăng nhập không hợp lệ.', 401);
        if (i.action === 'reset') {
          if (!i.recovery || tokenHash(i.recovery) !== row.recovery_hash)
            fail('Mã khôi phục không hợp lệ.', 403);
          await tx.query('UPDATE customers SET password_hash=$1,recovery_hash=$2 WHERE id=$3', [
            hash,
            tokenHash(recovery),
            id,
          ]);
          await tx.query('DELETE FROM customer_sessions WHERE customer_id=$1', [id]);
          await tx.query('DELETE FROM customer_passes WHERE customer_id=$1 AND used_at IS NULL', [
            id,
          ]);
        }
      }
      await tx.query(
        "INSERT INTO customer_sessions(customer_id,token_hash,device,expires_at) VALUES($1,$2,$3,now()+interval '14 days')",
        [id, tokenHash(t), (req.get('user-agent') ?? '').slice(0, 180)],
      );
    });
    res
      .cookie(cookie, t, { ...options, maxAge: 14 * 86400000 })
      .json({ recovery: i.action === 'login' ? undefined : recovery });
  });
  r.post('/', rateLimit({ windowMs: 60000, limit: 30 }), async (req, res) => {
    const i = op.parse(req.body);
    const result = await db.transaction(async (tx) => {
      const c = (await member(tx, req, true))!,
        id = c.id;
      if ('version' in i && i.version !== c.version)
        fail('Hồ sơ đã thay đổi. Tải lại trước khi lưu.');
      switch (i.action) {
        case 'profile':
          await tx.query(
            'UPDATE customers SET display_name=$2,avatar=$3,birthday=$4,consent=$5,preferences=$6,version=version+1 WHERE id=$1',
            [id, i.displayName, i.avatar, i.birthday, i.consent, JSON.stringify(i.preferences)],
          );
          break;
        case 'collection':
          await tx.query(
            'UPDATE customers SET favorites=$2,recipes=$3,version=version+1 WHERE id=$1',
            [id, [...new Set(i.favorites)], JSON.stringify(i.recipes)],
          );
          break;
        case 'booking': {
          const [b] = await tx.query(
            'UPDATE reservations SET customer_id=$1 WHERE lookup_token_hash=$2 AND (customer_id IS NULL OR customer_id=$1) RETURNING id',
            [id, tokenHash(i.code)],
          );
          if (!b) fail('Mã đặt chỗ không hợp lệ hoặc đã liên kết.');
          break;
        }
        case 'survey': {
          const [s] = await tx.query(
            'INSERT INTO customer_surveys(invoice_id,customer_id,score,comment) SELECT id,customer_id,$3,$4 FROM invoices WHERE id=$1 AND customer_id=$2 RETURNING invoice_id',
            [i.id, id, i.score, i.comment],
          );
          changed(s);
          break;
        }
        case 'pass': {
          const pass = randomBytes(9).toString('hex').toUpperCase();
          await tx.query('DELETE FROM customer_passes WHERE customer_id=$1 AND used_at IS NULL', [
            id,
          ]);
          await tx.query(
            'INSERT INTO customer_passes(customer_id,code_hash,max_points) VALUES($1,$2,$3)',
            [id, tokenHash(pass), i.points],
          );
          return { pass };
        }
        case 'revoke':
          await tx.query('DELETE FROM customer_sessions WHERE id=$1 AND customer_id=$2', [
            i.id,
            id,
          ]);
          break;
        case 'logout':
          await tx.query('DELETE FROM customer_sessions WHERE id=$1', [c.sid]);
          break;
        case 'password':
        case 'delete':
        case 'all':
          if (i.action !== 'all' && !(await verifyPassword(i.password, String(c.password_hash))))
            fail('Sai mật khẩu.', 403);
          await tx.query('DELETE FROM customer_sessions WHERE customer_id=$1', [id]);
          await tx.query('DELETE FROM customer_passes WHERE customer_id=$1 AND used_at IS NULL', [
            id,
          ]);
          if (i.action === 'password') {
            const recovery = nonce();
            await tx.query('UPDATE customers SET password_hash=$1,recovery_hash=$2 WHERE id=$3', [
              await hashPassword(i.next),
              tokenHash(recovery),
              id,
            ]);
            return { recovery };
          }
          if (i.action === 'delete') {
            await tx.query(
              `UPDATE customers SET email=id::text,display_name='Đã xóa',password_hash='',birthday=NULL,avatar='',consent=false,recovery_hash=NULL,preferences='{}',favorites='{}',recipes='[]',deleted_at=now() WHERE id=$1`,
              [id],
            );
            await tx.query('DELETE FROM customer_surveys WHERE customer_id=$1', [id]);
            await tx.query('UPDATE reservations SET customer_id=NULL WHERE customer_id=$1', [id]);
          }
      }
      return {};
    });
    if (['all', 'password', 'logout', 'delete'].includes(i.action))
      res.clearCookie(cookie, options);
    res.json(result);
  });
  return r;
}

export function crmRoutes(db: Database) {
  const r = Router();
  r.get('/members', requirePermission('crm.manage'), async (_req, res) => {
    const rows =
      await db.query(`SELECT c.id,c.display_name,CASE WHEN consent THEN c.email END AS email,c.consent,b.balance,b.earned,
 (SELECT count(*) FROM invoices WHERE customer_id=c.id) AS visits,(SELECT round(avg(score),1) FROM customer_surveys WHERE customer_id=c.id) AS score
 FROM customers c JOIN member_balance b ON b.id=c.id WHERE deleted_at IS NULL ORDER BY c.created_at DESC`);
    res.json({
      rows,
      surveys: await db.query(
        'SELECT score,comment,created_at FROM customer_surveys ORDER BY created_at DESC LIMIT 100',
      ),
    });
  });
  r.get('/offers', requirePermission('offers.manage'), async (_req, res) =>
    res.json({
      tiers: await db.query(tiers),
      vouchers: await db.query(
        `SELECT v.*,v.ends::text AS expiry,(SELECT count(*) FROM voucher_uses u WHERE u.code=v.code AND NOT voided) AS used FROM vouchers v ORDER BY ends DESC`,
      ),
      cards: await db.query(
        'SELECT suffix,issued,balance,expires::text FROM gift_cards ORDER BY created_at DESC LIMIT 100',
      ),
    }),
  );
  r.post('/offers', rateLimit({ windowMs: 60000, limit: 20 }), async (req, res) => {
    const i = z
      .discriminatedUnion('action', [
        z.object({
          action: z.literal('tier'),
          priority: z.boolean(),
          rank: z.number().int().min(1).max(5),
          name: label,
          minimum: z.number().int().min(0).max(1e8),
          discount: z.number().int().min(0).max(100),
          benefit: note,
          version: z.number(),
        }),
        z.object({
          action: z.literal('toggle'),
          code: label,
          active: z.boolean(),
          version: z.number(),
        }),
        z.object({ action: z.literal('gift'), value: amountPositive(), ends: z.iso.date() }),
        z.object({
          action: z.literal('create'),
          code: z
            .string()
            .trim()
            .toUpperCase()
            .regex(/^[A-Z0-9_-]{3,32}$/),
          kind: z.enum(['percent', 'fixed', 'topping', 'trio']),
          value: z.number().int().min(0).max(1e9),
          audience: z.enum(['all', 'birthday', 'new', 'return']),
          rank: z.number().int().min(1).max(5),
          minimum: z.number().int().min(0).max(1e9),
          days: z.array(z.number().int().min(1).max(7)).min(1).max(7),
          start: z.number().int().min(0).max(23),
          end: z.number().int().min(1).max(24),
          starts: z.iso.date(),
          ends: z.iso.date(),
          quota: amountPositive(),
          per: amountPositive(),
        }),
      ])
      .parse(req.body);
    const secret = nonce().toUpperCase();
    const result = await command(
      db,
      req,
      'offers.manage',
      'offer.' + i.action,
      i,
      async (tx) => {
        if (i.action === 'tier') {
          const rows = await tx.query('SELECT * FROM membership_tiers ORDER BY rank FOR UPDATE');
          if (
            (i.rank === 1 && i.minimum !== 0) ||
            rows.some((t) =>
              Number(t.rank) < i.rank
                ? Number(t.minimum) >= i.minimum
                : Number(t.rank) > i.rank && Number(t.minimum) <= i.minimum,
            )
          )
            fail('Hạng đầu bắt đầu từ 0 và các mốc cần tăng dần.');
          changed(
            (
              await tx.query(
                'UPDATE membership_tiers SET name=$1,minimum=$2,discount=$3,benefit=$4,booking_priority=$7,version=version+1 WHERE rank=$5 AND version=$6 RETURNING rank',
                [i.name, i.minimum, i.discount, i.benefit, i.rank, i.version, i.priority],
              )
            )[0],
          );
        } else if (i.action === 'toggle')
          changed(
            (
              await tx.query(
                'UPDATE vouchers SET active=$1,version=version+1 WHERE code=$2 AND version=$3 RETURNING code',
                [i.active, i.code, i.version],
              )
            )[0],
          );
        else if (i.action === 'gift') {
          if (i.ends < businessDate()) fail('Thẻ đã hết hạn.');
          const [card] = await tx.query(
            'INSERT INTO gift_cards(code_hash,suffix,issued,balance,expires,created_by) VALUES($1,$2,$3,$3,$4,$5) RETURNING id',
            [tokenHash(secret), secret.slice(-4), i.value, i.ends, req.user.id],
          );
          return { card: card!.id };
        } else {
          if (
            i.starts > i.ends ||
            i.start >= i.end ||
            (i.kind === 'percent' && i.value > 100) ||
            (['percent', 'fixed'].includes(i.kind) && !i.value)
          )
            fail('Kiểm tra lại mức giảm và thời hạn.');
          await tx.query(
            'INSERT INTO vouchers(code,kind,value,audience,min_rank,minimum,days,start_hour,end_hour,starts,ends,quota,per_member) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)',
            [
              i.code,
              i.kind,
              i.value,
              i.audience,
              i.rank,
              i.minimum,
              i.days,
              i.start,
              i.end,
              i.starts,
              i.ends,
              i.quota,
              i.per,
            ],
          );
        }
      },
      i.action === 'gift',
    );
    if (i.action === 'gift') {
      const [card] = await db.query('SELECT id FROM gift_cards WHERE code_hash=$1', [
        tokenHash(secret),
      ]);
      if (!card) fail('Thẻ đã phát hành trước đó. Mã chỉ hiển thị một lần.');
      res.json({ secret });
      return;
    }
    res.json(result);
  });
  return r;
}
function amountPositive() {
  return z.number().int().positive().max(1e9);
}
