import { z } from 'zod';
import type { Sql } from '../../shared/transactions/database.js';
import { businessDate } from '../../shared/validation/common.js';
import { fail } from '../management/common.js';
import { tokenHash } from '../auth/password.js';
const code = z.string().trim().max(80).toUpperCase().default('');
export const choices = z.object({
  serviceFee: z.number().int().min(0).max(1e8).default(0),
  packing: z.number().int().min(0).max(1e8).default(0),
  adjustment: z.number().int().min(0).max(1e8).default(0),
  reason: z.string().trim().max(200).default(''),
  member: code,
  gift: code,
  voucher: code,
  points: z.number().int().min(0).max(1e7).default(0),
  split: z.enum(['single', 'equal', 'item']).default('single'),
  people: z.array(z.string().trim().min(1).max(40)).max(40).default([]),
  shares: z
    .array(z.object({ id: z.uuid(), owners: z.array(z.number().int().min(0).max(39)).max(50) }))
    .max(200)
    .default([]),
});
export function prepare(input: z.infer<typeof choices>) {
  return {
    ...input,
    member: input.member ? tokenHash(input.member) : '',
    gift: input.gift ? tokenHash(input.gift) : '',
  };
}
type Quote = { total: number; lines: Record<string, unknown>[] };
export async function calculate(tx: Sql, q: Quote, i: ReturnType<typeof prepare>, method: string) {
  const simulated = method === 'simulated_qr';
  const surcharge = (i.serviceFee ?? 0) + (i.packing ?? 0),
    manual = i.adjustment ?? 0;
  if ((surcharge || manual) && (!q.total || !i.reason || i.reason.length < 3))
    fail('Cần đơn có giá trị và lý do điều chỉnh.');
  if (simulated && (surcharge || manual)) fail('Chỉ điều chỉnh trên hóa đơn tiền mặt.');
  if (i.split !== 'single' && i.people.length < 2) fail('Cần ít nhất hai người để chia hóa đơn.');
  if (
    i.split === 'item' &&
    (new Set(i.shares.map((s) => s.id)).size !== i.shares.length ||
      i.shares.some(
        (s) => !q.lines.some((l) => l.id === s.id && Number(l.billed_quantity) === s.owners.length),
      ))
  )
    fail('Danh sách chia món không khớp.');
  if (simulated && (i.member || i.voucher || i.gift || i.points))
    fail('Giao dịch mô phỏng không dùng điểm, thẻ hoặc ưu đãi.');
  const day = businessDate(),
    hour = (new Date().getUTCHours() + 7) % 24;
  let rank = 0,
    memberDiscount = 0,
    promo = 0,
    customer: string | null = null,
    pass: string | null = null,
    giftCard: string | null = null,
    gift = 0;
  const weights = i.split === 'single' ? [q.total] : i.people.map(() => 0);
  if (!weights.length || new Set(i.people).size !== i.people.length)
    fail('Nhập tên riêng cho từng người.');
  if (i.split === 'equal') weights.fill(1);
  const amounts: number[] = [],
    toppings: number[] = [];
  for (const l of q.lines) {
    const n = Number(l.billed_quantity),
      price = Number(l.base_price) + Number(l.option_price);
    if (!n) continue;
    for (let j = 0; j < n; j++) amounts.push(price);
    for (const o of l.options_snapshot as { price: string }[])
      if (Number(o.price) > 0) toppings.push(Number(o.price));
    if (i.split === 'item') {
      const owners = i.shares.find((s) => s.id === l.id)?.owners;
      if (!owners || owners.length !== n) fail('Gán đủ người trả cho từng phần món.');
      for (const o of owners) {
        if (o >= weights.length) fail('Người trả không hợp lệ.');
        weights[o] = weights[o]! + price;
      }
    }
  }
  if (i.member) {
    const [ref] = await tx.query('SELECT customer_id FROM customer_passes WHERE code_hash=$1', [
      i.member,
    ]);
    if (!ref) fail('Mã thành viên không hợp lệ.');
    const [c] = await tx.query(
      'SELECT id,birthday::text FROM customers WHERE id=$1 AND deleted_at IS NULL FOR UPDATE',
      [ref.customer_id],
    );
    const [p] = await tx.query(
      'SELECT * FROM customer_passes WHERE code_hash=$1 AND used_at IS NULL AND expires_at>now() FOR UPDATE',
      [i.member],
    );
    if (!c || !p) fail('Mã thành viên đã hết hạn hoặc đã dùng.');
    customer = String(c.id);
    pass = String(p.id);
    const [b] = await tx.query('SELECT * FROM member_balance WHERE id=$1', [customer]);
    if (i.points > Math.max(0, Number(b?.balance)) || i.points > Number(p.max_points))
      fail('Vượt số điểm khả dụng hoặc mức khách cho phép.');
    const [tier] = await tx.query(
      'SELECT * FROM membership_tiers WHERE minimum<=$1 ORDER BY rank DESC LIMIT 1 FOR SHARE',
      [b?.earned],
    );
    rank = Number(tier?.rank ?? 1);
    memberDiscount = Math.floor((q.total * Number(tier?.discount ?? 0)) / 100);
    if (i.voucher) {
      const [v] = await tx.query(
        `SELECT * FROM vouchers WHERE active AND code=$1 AND $2::date BETWEEN starts AND ends AND $3>=start_hour AND $3<end_hour AND extract(isodow FROM $2::date)::int=ANY(days) FOR UPDATE`,
        [i.voucher, day, hour],
      );
      if (!v || rank < Number(v.min_rank) || q.total < Number(v.minimum))
        fail('Voucher không hợp lệ, ngoài khung giờ hoặc chưa đủ điều kiện.');
      const [uses] = await tx.query(
        'SELECT count(*) AS total,count(*) FILTER(WHERE customer_id=$2) AS own FROM voucher_uses WHERE code=$1 AND NOT voided',
        [i.voucher, customer],
      );
      if (Number(uses?.total) >= Number(v.quota) || Number(uses?.own) >= Number(v.per_member))
        fail('Đã hết lượt dùng voucher.');
      const visited =
        (
          await tx.query(
            'SELECT 1 FROM invoices WHERE customer_id=$1 AND NOT is_simulated LIMIT 1',
            [customer],
          )
        ).length > 0;
      if (
        (v.audience === 'birthday' && String(c.birthday).slice(5) !== day.slice(5)) ||
        (v.audience === 'new' && visited) ||
        (v.audience === 'return' && !visited)
      )
        fail('Ưu đãi không áp dụng cho thành viên này.');
      const value = Number(v.value);
      promo =
        v.kind === 'percent'
          ? Math.floor((q.total * value) / 100)
          : v.kind === 'fixed'
            ? value
            : v.kind === 'topping'
              ? toppings.length
                ? Math.min(...toppings)
                : 0
              : amounts.length >= 3
                ? Math.min(...amounts)
                : 0;
      promo = Math.min(promo, q.total - memberDiscount);
      if (!promo) fail('Chưa có món hoặc topping phù hợp để giảm.');
    }
  } else if (i.voucher || i.points) fail('Cần mã xác nhận thành viên.');
  if (manual > q.total - promo - memberDiscount) fail('Mức giảm vượt giá trị món còn lại.');
  const gross = q.total + surcharge - manual - promo - memberDiscount - i.points * 100;
  if (gross < 0) fail('Số điểm đổi vượt số tiền còn lại.');
  if (i.gift) {
    const [card] = await tx.query(
      'SELECT id,balance FROM gift_cards WHERE code_hash=$1 AND expires>=$2 AND balance>0 FOR UPDATE',
      [i.gift, day],
    );
    if (!card || !gross) fail('Thẻ hết hạn, hết số dư hoặc không còn khoản cần trả.');
    giftCard = String(card.id);
    gift = Math.min(gross, Number(card.balance));
  }
  const due = gross - gift;
  const sum = weights.reduce((a, b) => a + b, 0);
  let cumulative = 0,
    last = 0;
  const allocations = weights.map((weight, index) => {
    cumulative += weight;
    const end = sum ? Number((BigInt(cumulative) * BigInt(due)) / BigInt(sum)) : 0;
    const amount = end - last;
    last = end;
    return {
      label: i.split === 'single' ? 'Cả bàn' : i.people[index]!,
      amount,
      method,
      lines:
        i.split === 'item'
          ? i.shares
              .map((s) => ({ id: s.id, quantity: s.owners.filter((n) => n === index).length }))
              .filter((l) => l.quantity)
          : [],
    };
  });
  if (gift) allocations.push({ label: 'Thẻ quà tặng', amount: gift, method: 'gift', lines: [] });
  if (last !== due) fail('Tổng phân bổ không khớp tạm tính.');
  const policy = {
    subtotal: q.total,
    discount: memberDiscount + promo + i.points * 100 + manual,
    memberDiscount,
    promo,
    voucher: i.voucher,
    points: i.points,
    gift,
    earned: customer ? Math.floor(due / 10000) : 0,
    surcharge,
    serviceFee: i.serviceFee ?? 0,
    packing: i.packing ?? 0,
    manual,
    reason: i.reason ?? '',
    tax: 0,
    rounding: 'integer-vnd',
  };
  return { due, customer, pass, giftCard, policy, allocations };
}
export async function settle(tx: Sql, id: string, b: Awaited<ReturnType<typeof calculate>>) {
  const { customer, policy: p } = b;
  if (customer) {
    await tx.query('UPDATE customer_passes SET used_at=now() WHERE id=$1', [b.pass]);
    if (p.voucher)
      await tx.query(
        'INSERT INTO voucher_uses(invoice_id,code,customer_id,amount) VALUES($1,$2,$3,$4)',
        [id, p.voucher, customer, p.promo],
      );
    for (const [kind, n] of [
      ['earn', p.earned],
      ['redeem', -p.points],
    ] as const)
      if (n)
        await tx.query(
          'INSERT INTO point_ledger(customer_id,invoice_id,amount,kind,reference) VALUES($1,$2,$3,$4,$2)',
          [customer, id, n, kind],
        );
  }
  if (b.giftCard) {
    await tx.query('UPDATE gift_cards SET balance=balance-$2 WHERE id=$1', [b.giftCard, p.gift]);
    await tx.query(
      'INSERT INTO gift_transactions(card_id,invoice_id,amount,reference) VALUES($1,$2,$3,$2)',
      [b.giftCard, id, -p.gift],
    );
  }
  for (const a of b.allocations)
    await tx.query(
      'INSERT INTO payment_allocations(invoice_id,label,amount,method,lines) VALUES($1,$2,$3,$4,$5)',
      [id, a.label, a.amount, a.method, JSON.stringify(a.lines)],
    );
}
