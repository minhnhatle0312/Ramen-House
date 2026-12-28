import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { requirePermission } from '../../shared/authorization/auth.js';
import { emit } from '../../shared/events/outbox.js';
import { businessDate } from '../../shared/validation/common.js';
import { amount, command, fail, changed, qty, label, note } from '../management/common.js';
import type { Database } from '../../shared/transactions/database.js';

const supplier = {
  name: label,
  contact: label,
  rating: z.number().int().min(1).max(5),
  notes: note,
};
const row = { id: z.uuid(), version: z.number().int() };
const line = z.object({
  ingredient: z.uuid(),
  quantity: qty,
  unit: z.enum(['base', 'kg', 'l']),
  price: z.number().nonnegative().max(1e9),
  batch: label,
  expires: z.iso.date(),
});
const jobs = z.discriminatedUnion('action', [
  z.object({ action: z.literal('supplier'), ...supplier }),
  z.object({ action: z.literal('rate'), ...row, ...supplier }),
  z.object({
    action: z.literal('order'),
    supplier: z.uuid(),
    lines: z.array(line).min(1).max(100),
  }),
  z.object({ action: z.literal('receive'), ...row }),
  z.object({ action: z.literal('cancel'), ...row }),
  z.object({ action: z.literal('pay'), ...row, amount: amount.min(1) }),
  z.object({ action: z.literal('return'), ...row, line: z.uuid(), quantity: qty, reason: label }),
  z.object({
    action: z.literal('count'),
    ...row,
    quantity: z.number().min(0).max(1e9),
    reason: label,
  }),
  z.object({
    action: z.literal('describe'),
    ...row,
    barcode: note,
    category: note,
    location: note,
    photo: z.union([
      z.literal(''),
      z
        .url()
        .max(500)
        .refine((s) => s.startsWith('https://')),
    ]),
  }),
  z.object({
    action: z.literal('price'),
    ...row,
    price: z.number().nonnegative().max(1e9),
    expires: z.iso.date().nullable(),
  }),
]);
const orderSql = `SELECT p.*,s.name, (SELECT round(sum((quantity-returned)*unit_price)) FROM purchase_lines WHERE purchase_id=p.id)::float8 AS total
 FROM purchase_orders p JOIN suppliers s ON s.id=p.supplier_id`;
export function supplyRoutes(db: Database) {
  const r = Router();
  r.get('/', requirePermission('inventory.manage'), async (req, res) => {
    const buy = req.user.permissions.includes('buy.manage');
    const ingredients =
      await db.query(`SELECT i.*,u.on_hand-u.held AS usable,greatest(0,i.warning_threshold*2-u.on_hand+u.held) AS suggested,
 (SELECT sum(b.remaining*b.unit_price)/nullif(sum(b.remaining),0) FROM inventory_batches b WHERE b.ingredient_id=i.id AND b.remaining>0 AND (b.expires IS NULL OR b.expires>=(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) HAVING count(*)=count(b.unit_price)) AS avg_cost
 FROM ingredients i JOIN usable_inventory u ON u.id=i.id ORDER BY i.name`);
    const batches = await db.query(
      `SELECT b.*,(SELECT s.name FROM purchase_lines l JOIN purchase_orders o ON o.id=l.purchase_id JOIN suppliers s ON s.id=o.supplier_id WHERE l.id=b.purchase_line_id) AS supplier_name,i.name,i.unit,i.barcode,i.revision,b.expires::text AS expiry,b.expires-$1::date AS days
 FROM inventory_batches b JOIN ingredients i ON i.id=b.ingredient_id WHERE b.remaining>0 ORDER BY b.expires NULLS LAST,i.name`,
      [businessDate()],
    );
    const counts = await db.query(
      `SELECT c.*,b.batch,i.name,i.unit,u.display_name FROM stock_counts c JOIN inventory_batches b ON b.id=c.batch_id JOIN ingredients i ON i.id=b.ingredient_id JOIN users u ON u.id=c.actor_id ORDER BY c.created_at DESC LIMIT 100`,
    );
    const waste = await db.query(
      `SELECT i.name,i.unit,-sum(m.on_hand_delta) AS lost FROM stock_movements m JOIN ingredients i ON i.id=m.ingredient_id WHERE m.kind IN ('waste','batch_count') AND m.on_hand_delta<0 AND m.created_at>now()-interval '7 days' GROUP BY i.id HAVING -sum(m.on_hand_delta)>i.warning_threshold`,
    );
    res.json({
      ingredients,
      batches,
      counts,
      waste,
      payments: buy
        ? await db.query(
            'SELECT p.*,u.display_name FROM purchase_payments p JOIN users u ON u.id=p.actor_id ORDER BY p.created_at DESC',
          )
        : [],
      suppliers: buy ? await db.query('SELECT * FROM suppliers ORDER BY name') : [],
      orders: buy ? await db.query(orderSql + ' ORDER BY p.created_at DESC') : [],
      lines: buy
        ? await db.query(
            'SELECT l.*,i.name,i.unit,l.expires::text AS expiry FROM purchase_lines l JOIN ingredients i ON i.id=l.ingredient_id ORDER BY i.name',
          )
        : [],
    });
  });
  r.post('/', requirePermission('inventory.manage'), async (req, res) => {
    const i = jobs.parse(req.body);
    const uid = req.user.id;
    res.json(
      await command(
        db,
        req,
        ['count', 'describe'].includes(i.action) ? 'inventory.manage' : 'buy.manage',
        'supply.' + i.action,
        i,
        async (tx) => {
          if (i.action === 'supplier')
            await tx.query('INSERT INTO suppliers(name,contact,rating,notes) VALUES($1,$2,$3,$4)', [
              i.name,
              i.contact,
              i.rating,
              i.notes,
            ]);
          else if (i.action === 'rate')
            changed(
              (
                await tx.query(
                  'UPDATE suppliers SET name=$1,contact=$2,rating=$3,notes=$4,version=version+1 WHERE id=$5 AND version=$6 RETURNING id',
                  [i.name, i.contact, i.rating, i.notes, i.id, i.version],
                )
              )[0],
            );
          else if (i.action === 'describe')
            changed(
              (
                await tx.query(
                  "UPDATE ingredients SET barcode=nullif($1,''),category=$2,location=$3,photo=$4 WHERE id=$5 AND revision=$6 RETURNING id",
                  [i.barcode, i.category, i.location, i.photo, i.id, i.version],
                )
              )[0],
            );
          else if (i.action === 'order') {
            const order = randomUUID();
            await tx.query(
              'INSERT INTO purchase_orders(id,supplier_id,created_by) VALUES($1,$2,$3)',
              [order, i.supplier, uid],
            );
            for (const l of i.lines) {
              const [ing] = await tx.query('SELECT unit FROM ingredients WHERE id=$1', [
                l.ingredient,
              ]);
              if (
                !ing ||
                (l.unit === 'kg' && ing.unit !== 'g') ||
                (l.unit === 'l' && ing.unit !== 'ml')
              )
                fail('Đơn vị quy đổi không khớp kho.');
              if (l.expires < businessDate()) fail('Lô đã quá hạn.');
              const factor = l.unit === 'base' ? 1 : 1000;
              await tx.query(
                'INSERT INTO purchase_lines(purchase_id,ingredient_id,quantity,unit_price,batch,expires) VALUES($1,$2,$3,$4,$5,$6)',
                [order, l.ingredient, l.quantity * factor, l.price / factor, l.batch, l.expires],
              );
            }
          } else if (i.action === 'count' || i.action === 'price') {
            const [b] = await tx.query(
              'SELECT b.*,i.revision FROM ingredients i JOIN inventory_batches b ON b.ingredient_id=i.id WHERE b.id=$1 FOR UPDATE OF i,b',
              [i.id],
            );
            if (!b || b.revision !== i.version) fail('Lô hàng đã thay đổi, tải lại tồn kho.');
            if (i.action === 'price') {
              if (b.purchase_line_id || b.unit_price !== null) fail('Lô đã có giá nhập.');
              await tx.query('UPDATE inventory_batches SET unit_price=$1,expires=$2 WHERE id=$3', [
                i.price,
                i.expires,
                i.id,
              ]);
              await tx.query('UPDATE ingredients SET on_hand=on_hand WHERE id=$1', [
                b.ingredient_id,
              ]);
            } else {
              const delta = Number((i.quantity - Number(b.remaining)).toFixed(6));
              await tx.query('UPDATE inventory_batches SET remaining=$1 WHERE id=$2', [
                i.quantity,
                i.id,
              ]);
              const [count] = await tx.query(
                'INSERT INTO stock_counts(batch_id,expected,actual,reason,actor_id) VALUES($1,$2,$3,$4,$5) RETURNING id',
                [i.id, b.remaining, i.quantity, i.reason, uid],
              );
              changed(
                (
                  await tx.query(
                    'UPDATE ingredients SET on_hand=on_hand+$1 WHERE id=$2 AND on_hand+$1>=held RETURNING id',
                    [delta, b.ingredient_id],
                  )
                )[0],
              );
              await tx.query(
                "INSERT INTO stock_movements(id,ingredient_id,kind,on_hand_delta,held_delta,source_id,actor_id,reason) VALUES(gen_random_uuid(),$1,'batch_count',$2,0,$3,$4,$5)",
                [b.ingredient_id, delta, count?.id, uid, i.reason],
              );
            }
            if (
              (
                await tx.query('SELECT id FROM usable_inventory WHERE id=$1 AND held>on_hand', [
                  b.ingredient_id,
                ])
              ).length
            )
              fail('Lượng còn hạn không đủ cho các món đã giữ.');
          } else {
            const [p] = await tx.query(orderSql + ' WHERE p.id=$1 FOR UPDATE OF p', [i.id]);
            if (!p || p.version !== i.version) fail('Phiếu mua đã thay đổi.');
            const total = Number(p.total),
              paid = Number(p.paid);
            if (i.action === 'receive' || i.action === 'cancel') {
              if (p.status !== 'ordered') fail('Phiếu đã xử lý.');
              if (i.action === 'receive') {
                const lines = await tx.query(
                  'SELECT * FROM purchase_lines WHERE purchase_id=$1 ORDER BY ingredient_id,id',
                  [i.id],
                );
                for (const l of lines) {
                  if (
                    (
                      await tx.query('SELECT id FROM purchase_lines WHERE id=$1 AND expires<$2', [
                        l.id,
                        businessDate(),
                      ])
                    ).length
                  )
                    fail('Không nhận lô đã quá hạn.');
                  await tx.query('UPDATE ingredients SET on_hand=on_hand+$1 WHERE id=$2', [
                    l.quantity,
                    l.ingredient_id,
                  ]);
                  await tx.query(
                    'INSERT INTO inventory_batches(ingredient_id,purchase_line_id,batch,remaining,unit_price,expires) VALUES($1,$2,$3,$4,$5,$6)',
                    [l.ingredient_id, l.id, l.batch, l.quantity, l.unit_price, l.expires],
                  );
                  await tx.query(
                    "INSERT INTO stock_movements(id,ingredient_id,kind,on_hand_delta,held_delta,source_id,actor_id) VALUES(gen_random_uuid(),$1,'purchase',$2,0,$3,$4)",
                    [l.ingredient_id, l.quantity, l.id, uid],
                  );
                }
              }
              await tx.query(
                "UPDATE purchase_orders SET status=$1,received_at=CASE WHEN $1='received' THEN now() END WHERE id=$2",
                [i.action === 'receive' ? 'received' : 'cancelled', i.id],
              );
            } else {
              if (p.status !== 'received') fail('Chỉ xử lý phiếu đã nhập.');
              if (i.action === 'pay') {
                if (paid + i.amount > total) fail('Vượt công nợ.');
                await tx.query('UPDATE purchase_orders SET paid=paid+$1 WHERE id=$2', [
                  i.amount,
                  i.id,
                ]);
                await tx.query(
                  'INSERT INTO purchase_payments(purchase_id,amount,actor_id) VALUES($1,$2,$3)',
                  [i.id, i.amount, uid],
                );
              } else {
                const [l] = await tx.query(
                  'SELECT * FROM purchase_lines WHERE id=$1 AND purchase_id=$2',
                  [i.line, i.id],
                );
                if (!l || i.quantity > Number(l.quantity) - Number(l.returned))
                  fail('Số lượng trả không hợp lệ.');
                changed(
                  (
                    await tx.query(
                      'UPDATE ingredients SET on_hand=on_hand-$1 WHERE id=$2 AND on_hand-$1>=held RETURNING id',
                      [i.quantity, l.ingredient_id],
                    )
                  )[0],
                );
                changed(
                  (
                    await tx.query(
                      'UPDATE inventory_batches SET remaining=remaining-$1 WHERE purchase_line_id=$2 AND remaining>=$1 RETURNING id',
                      [i.quantity, l.id],
                    )
                  )[0],
                );
                await tx.query('UPDATE purchase_lines SET returned=returned+$1 WHERE id=$2', [
                  i.quantity,
                  l.id,
                ]);
                const [updated] = await tx.query(orderSql + ' WHERE p.id=$1', [i.id]);
                if (Number(updated?.total) < paid)
                  fail('Giá trị còn lại nhỏ hơn số tiền đã trả nhà cung cấp.');
                if (
                  (
                    await tx.query('SELECT id FROM usable_inventory WHERE id=$1 AND held>on_hand', [
                      l.ingredient_id,
                    ])
                  ).length
                )
                  fail('Lô này đang được giữ cho món.');
                await tx.query(
                  "INSERT INTO stock_movements(id,ingredient_id,kind,on_hand_delta,held_delta,source_id,actor_id,reason) VALUES(gen_random_uuid(),$1,'return',$2,0,$3,$4,$5)",
                  [l.ingredient_id, -i.quantity, l.id, uid, i.reason],
                );
              }
            }
            await tx.query('UPDATE purchase_orders SET version=version+1 WHERE id=$1', [i.id]);
          }
          await emit(tx, 'inventory.changed', 'supply', {});
        },
        i.action === 'pay',
      ),
    );
  });
  return r;
}
