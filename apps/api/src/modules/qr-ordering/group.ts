import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Sql } from '../../shared/transactions/database.js';
import { AppError } from '../../shared/errors/app-error.js';
import { tokenHash } from '../auth/password.js';
import { lineSchema, prepareLines } from '../orders/routes.js';

export type Guest = {
  id: string;
  code: string;
  session_id: string;
  attachment_id: string;
  nickname: string | null;
};
type Item = {
  gift_to: string | null;
  id: string;
  owner: string;
  shared: boolean;
  line: z.infer<typeof lineSchema>;
};
const actions = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('join'),
    nickname: z
      .string()
      .trim()
      .normalize()
      .min(1)
      .max(20)
      .regex(/^[\p{L}\p{M}\p{N} _.-]+$/u),
  }),
  z.object({ action: z.literal('add'), key: z.uuid(), lines: z.array(lineSchema).min(1).max(30) }),
  z.object({ action: z.literal('remove'), id: z.uuid() }),
  z.object({
    action: z.literal('gift'),
    id: z.uuid(),
    recipient: z.string().min(1).max(20).nullable(),
  }),
  z.object({ action: z.literal('share'), id: z.uuid(), shared: z.boolean() }),
  z.object({ action: z.literal('submit'), revision: z.string().length(64) }),
]);
const conflict = () =>
  new AppError(409, 'GROUP_CHANGED', 'Giỏ hoặc thành viên đã thay đổi. Hãy kiểm tra lại.');
const forbidden = () =>
  new AppError(403, 'GROUP_DENIED', 'Bạn không có quyền thực hiện thao tác này.');
// guest() locks the session for the transaction, including membership and cart changes.
async function current(tx: Sql, g: Guest) {
  const rows = await tx.query<{ nickname: string }>(
    `SELECT nickname FROM guest_session_tokens WHERE attachment_id=$1
 AND nickname IS NOT NULL AND expires_at>now() ORDER BY joined_at,id`,
    [g.attachment_id],
  );
  const members = rows.map((r) => r.nickname);
  const items = await tx.query<Item>(
    `SELECT i.id,g.nickname AS owner,i.shared,i.gift_to,i.line FROM group_items i
 JOIN guest_session_tokens g ON g.id=i.guest_id WHERE g.attachment_id=$1 AND g.expires_at>now() AND NOT i.removed
 ORDER BY i.created_at,i.position,i.id`,
    [g.attachment_id],
  );
  return {
    me: g.nickname,
    members,
    items,
    revision: tokenHash(JSON.stringify({ members, items })),
  };
}
// Each line gets one task per portion in submission order. Expose only the states.
export async function history(tx: Sql, g: Guest, group: boolean) {
  return tx.query(
    `SELECT o.id,o.status,o.lines,o.group_members AS members,
 COALESCE((SELECT jsonb_agg(CASE WHEN k.state IN ('waiting','cooking') AND k.delay_reason IS NOT NULL THEN 'delayed'
 WHEN k.state='cooking' AND k.remake_count>0 THEN 'remaking' ELSE k.state END ORDER BY k.sequence_no) FROM order_lines l JOIN kitchen_tasks k ON k.line_id=l.id WHERE l.batch_id=o.batch_id),'[]'::jsonb) AS states
 FROM guest_orders o JOIN guest_session_tokens t ON t.id=o.guest_id
 WHERE ${group ? 't.attachment_id=$1 AND o.group_members IS NOT NULL' : 'o.guest_id=$1 AND o.group_members IS NULL'}
 ORDER BY o.created_at DESC`,
    [group ? g.attachment_id : g.id],
  );
}
export async function groupView(tx: Sql, g: Guest) {
  if (!g.nickname) return null;
  return { ...(await current(tx, g)), orders: await history(tx, g, true) };
}
export async function groupAction(tx: Sql, g: Guest, body: unknown) {
  const op = actions.parse(body);
  if (op.action === 'join') {
    if (g.nickname === op.nickname) return;
    if (g.nickname) throw forbidden();
    const [taken] = await tx.query(
      'SELECT id FROM guest_session_tokens WHERE attachment_id=$1 AND lower(nickname)=lower($2)',
      [g.attachment_id, op.nickname],
    );
    if (taken || op.nickname.toLowerCase() === 'dùng chung')
      throw new AppError(409, 'NAME_TAKEN', 'Biệt danh đã được dùng. Hãy chọn tên khác.');
    await tx.query(
      'UPDATE guest_session_tokens SET nickname=$2,joined_at=clock_timestamp() WHERE id=$1',
      [g.id, op.nickname],
    );
    return;
  }
  if (!g.nickname) throw forbidden();
  const { items, members, revision } = await current(tx, g);
  const leader = members[0] === g.nickname;
  if (op.action === 'add') {
    const lines = op.lines.map((l) => ({ ...l, seatLabel: g.nickname! }));
    const [old] = await tx.query(
      'SELECT jsonb_agg(line ORDER BY position)=$3::jsonb AS same FROM group_items WHERE guest_id=$1 AND request_key=$2 HAVING count(*)>0',
      [g.id, op.key, JSON.stringify(lines)],
    );
    if (old) {
      if (!old.same) throw conflict();
      return;
    }
    if (items.length + lines.length > 30)
      throw new AppError(
        409,
        'GROUP_FULL',
        'Giỏ chung chứa tối đa 30 dòng. Hãy gửi bớt món trước.',
      );
    await prepareLines(tx, lines);
    for (const [index, line] of lines.entries())
      await tx.query(
        'INSERT INTO group_items(id,guest_id,request_key,position,line) VALUES($1,$2,$3,$4,$5)',
        [randomUUID(), g.id, op.key, index, JSON.stringify(line)],
      );
    return;
  }
  if (op.action === 'submit') {
    if (!leader) throw forbidden();
    if (!items.length || revision !== op.revision) throw conflict();
    const lines = items.map((i) => {
      if (i.gift_to && !members.includes(i.gift_to))
        throw new AppError(
          409,
          'GIFT_RECIPIENT',
          'Người nhận không còn trong nhóm. Hãy cập nhật món tặng.',
        );
      const notes = i.gift_to
        ? ['Quà từ ' + i.owner + ' gửi ' + i.gift_to, i.line.notes].filter(Boolean).join(' · ')
        : i.line.notes;
      if (notes.length > 1000)
        throw new AppError(422, 'GIFT_LENGTH', 'Hãy rút ngắn ghi chú món tặng.');
      return lineSchema.parse({ ...i.line, notes, seatLabel: i.shared ? 'Dùng chung' : i.owner });
    });
    await prepareLines(tx, lines);
    await tx.query(
      'INSERT INTO guest_orders(id,guest_id,request_key,lines,group_members) VALUES($1,$2,$3,$4,$5)',
      [randomUUID(), g.id, randomUUID(), JSON.stringify(lines), JSON.stringify(members)],
    );
    await tx.query('UPDATE group_items SET removed=true WHERE id=ANY($1::uuid[])', [
      items.map((i) => i.id),
    ]);
    return;
  }
  const item = items.find((i) => i.id === op.id);
  if (!item) throw conflict();
  if (item.owner !== g.nickname && !(leader && op.action === 'remove')) throw forbidden();
  if (op.action === 'remove')
    await tx.query('UPDATE group_items SET removed=true WHERE id=$1', [op.id]);
  else if (op.action === 'gift') {
    if (op.recipient && (op.recipient === g.nickname || !members.includes(op.recipient)))
      throw conflict();
    await tx.query('UPDATE group_items SET shared=false,gift_to=$2 WHERE id=$1', [
      op.id,
      op.recipient,
    ]);
  } else
    await tx.query('UPDATE group_items SET shared=$2,gift_to=NULL WHERE id=$1', [op.id, op.shared]);
}
