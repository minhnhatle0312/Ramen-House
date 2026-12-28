import { Router, type Request, type Response } from 'express';
import type { Permission, CurrentUser } from '@nhatlee/contracts';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { AppError } from '../../shared/errors/app-error.js';
import { tokenHash } from '../auth/password.js';
import { emit } from '../../shared/events/outbox.js';

const service: Permission[] = ['service.write'];
const operations: Permission[] = ['service.write', 'kitchen.read'];
const policies: Record<string, [Permission[], string]> = {
  'payment.refund_requested': [['refund.approve'], 'Có yêu cầu hoàn tiền'],
  'payment.refund_decided': [['payment.collect'], 'Đã xử lý yêu cầu hoàn tiền'],
  'payment.refunded': [['reports.read', 'payment.collect'], 'Đã ghi nhận hoàn tiền'],
  'service.takeaway': [service, 'Đơn mang đi mới chờ xác nhận'],
  'service.requested': [service, 'Khách cần hỗ trợ'],
  'service.checkout': [service, 'Khách muốn thanh toán'],
  'service.changed': [service, 'Yêu cầu phục vụ vừa được cập nhật'],
  'service.notice': [service, 'Quản lý vừa gửi thông báo ca'],
  'kitchen.station': [operations, 'Điều phối trạm bếp vừa thay đổi'],
  'kitchen.delayed': [operations, 'Bếp báo món chậm'],
  'kitchen.remake': [operations, 'Bếp báo làm lại món'],
  'order.submitted': [operations, 'Có lượt gọi món mới'],
  'kitchen.changed': [operations, 'Bếp vừa cập nhật món'],
  'qr.requested': [service, 'Có yêu cầu gọi món QR'],
  'qr.reviewed': [service, 'Đã xử lý yêu cầu QR'],
  'session.opened': [service, 'Đã mở phiên bàn'],
  'session.moved': [service, 'Khách đã chuyển bàn'],
  'session.transferred': [operations, 'Phiên bàn vừa thay đổi'],
  'table.cleaned': [service, 'Đã dọn bàn'],
  'table.updated': [service, 'Sơ đồ bàn vừa thay đổi'],
  'reservation.changed': [['reservations.manage'], 'Lịch đặt bàn vừa thay đổi'],
  'reservation.wait_expired': [['reservations.manage'], 'Đã hết thời gian giữ chỗ'],
  'reservation.offered': [['reservations.manage'], 'Đã mời khách trong hàng chờ'],
  'omakase.changed': [['reservations.manage'], 'Lịch Omakase vừa thay đổi'],
  'payment.requested': [['payment.collect'], 'Có yêu cầu thanh toán'],
  'payment.confirmed': [['payment.collect', 'service.write'], 'Đã thanh toán'],
  'menu.changed': [operations, 'Thực đơn vừa thay đổi'],
  'sale-status.changed': [operations, 'Tình trạng bán món vừa thay đổi'],
  'inventory.changed': [['inventory.manage'], 'Kho vừa được cập nhật'],
  'shift.handover_requested': [['shift.own'], 'Bạn có yêu cầu bàn giao ca'],
  'shift.handover_resolved': [['shift.own'], 'Đã xử lý bàn giao ca của bạn'],
  'shift.opened': [['shift.own'], 'Đã mở ca của bạn'],
  'shift.closed': [['shift.own'], 'Đã đóng ca của bạn'],
  'notification.read': [['shift.own'], ''],
};
const kitchen: Record<string, string> = {
  claim: 'Bếp đã nhận món',
  ready: 'Món sẵn sàng để bưng',
  serve: 'Đã bưng món',
  cancel: 'Đã hủy món',
  'request-cancel': 'Có yêu cầu hủy món',
  'reject-cancel': 'Đã từ chối hủy món',
};
function scope(user: CurrentUser, feed = false) {
  return [
    user.id,
    Object.keys(policies).filter((type) => {
      const [roles, title] = policies[type]!;
      return (!feed || title) && roles.some((p) => user.permissions.includes(p));
    }),
  ];
}
const visible = `FROM notifications n JOIN outbox_events e ON e.id=n.event_id
 WHERE e.event_type=ANY($2::text[]) AND COALESCE(e.payload->>'recipientId',e.payload->>'userId',$1::text)=$1::text`;
const position = z.string().regex(/^\d{1,18}$/);
type Access = { attachment_id: string; session_id: string; nickname: string | null };
export function realtime(db: Database) {
  const staff = Router(),
    guests = Router();
  // Share one high-water query across idle connections.
  let cached: Promise<number> | undefined,
    until = 0;
  function head() {
    if (!cached || Date.now() >= until) {
      until = Date.now() + 700;
      cached = db
        .query('SELECT position FROM realtime_clock')
        .then((rows) => Number(rows[0]!.position));
    }
    return cached;
  }
  async function stream(req: Request, res: Response, guest: boolean) {
    const hash = tokenHash(guest ? (req.get('X-Guest-Token') ?? '') : req.sessionToken);
    async function access() {
      if (guest) {
        const [row] = await db.query<Access>(
          `SELECT g.attachment_id,g.nickname,st.session_id FROM guest_session_tokens g JOIN session_tables st ON st.id=g.attachment_id JOIN dining_sessions s ON s.id=st.session_id
 WHERE g.token_hash=$1 AND g.expires_at>now() AND st.detached_at IS NULL AND s.status='open'`,
          [hash],
        );
        return row;
      }
      const [row] = await db.query<Access>(
        `SELECT u.id FROM auth_sessions a JOIN users u ON u.id=a.user_id WHERE a.token_hash=$1 AND a.expires_at>now() AND u.status='active' AND NOT u.must_change_password AND u.id=$2 AND u.role_code=$3
 AND ARRAY(SELECT permission_code FROM effective_permissions WHERE user_id=u.id ORDER BY permission_code)=$4::text[]`,
        [hash, req.user.id, req.user.role, req.user.permissions],
      );
      return row;
    }
    const initial = await head();
    const last = position.safeParse(req.get('Last-Event-ID'));
    let cursor = !guest && last.success ? Math.min(initial, Number(last.data)) : initial;
    if (!(await access())) throw new AppError(401, 'STREAM_EXPIRED', 'Phiên kết nối đã hết hạn.');
    if (res.destroyed) return;
    res.set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'X-Accel-Buffering': 'no',
      'Cache-Control': 'no-store, no-transform',
    });
    res.flushHeaders();
    res.write('retry: 3000\ndata: ["sync"]\n\n');
    let checked = Date.now();
    let timer: NodeJS.Timeout;
    res.on('close', () => clearTimeout(timer));
    async function tick() {
      try {
        const end = await head();
        if (end > cursor || Date.now() - checked >= 12000) {
          const auth = await access();
          if (!auth) {
            res.end('data: ["expired"]\n\n');
            return;
          }
          checked = Date.now();
          let types: string[] = [];
          if (end > cursor) {
            if (guest) {
              const rows = await db.query(
                `SELECT 1 FROM notifications n JOIN outbox_events e ON e.id=n.event_id
 WHERE n.position>$1 AND n.position<=$2 AND
 ((e.event_type='qr.group' AND e.aggregate_id=$3 AND $4::boolean)
 OR (e.aggregate_id=$5 AND e.event_type IN ('qr.reviewed','order.submitted','kitchen.changed','kitchen.delayed','kitchen.remake','service.requested','service.checkout','service.changed'))
 OR e.event_type IN ('menu.changed','sale-status.changed')) LIMIT 1`,
                [cursor, end, auth.attachment_id, !!auth.nickname, auth.session_id],
              );
              if (rows.length) types = ['sync'];
            } else {
              const rows = await db.query(
                'SELECT DISTINCT e.event_type ' + visible + ' AND n.position>$3 AND n.position<=$4',
                [...scope(req.user), cursor, end],
              );
              types = rows.map((r) => String(r.event_type));
            }
            cursor = end;
          }
          const frame = types.length
            ? (guest ? '' : 'id: ' + cursor + '\n') + 'data: ' + JSON.stringify(types) + '\n\n'
            : ': heartbeat\n\n';
          if (!res.write(frame)) {
            res.end();
            return;
          }
        }
        if (!res.destroyed) timer = setTimeout(tick, 1100);
      } catch {
        res.end();
      }
    }
    timer = setTimeout(tick, 1000);
  }
  staff.get('/events', (req, res) => stream(req, res, false));
  guests.get('/events', (req, res) => stream(req, res, true));
  staff.get('/notifications', async (req, res) => {
    const rows = await db.query<{
      id: string;
      type: string;
      action: string;
      code: string;
      created_at: string;
      read: boolean;
      position: string;
      unread: string;
    }>(
      `
 SELECT *,count(*) FILTER(WHERE NOT read) OVER() AS unread FROM (
 SELECT e.id,e.event_type AS type,e.payload->>'action' AS action,e.payload->>'code' AS code,e.created_at,n.position,
 EXISTS(SELECT 1 FROM notification_reads r WHERE r.event_id=e.id AND r.user_id=$1::text::uuid) AS read
 ${visible}) inbox ORDER BY position DESC LIMIT 50`,
      scope(req.user, true),
    );
    res.json({
      unread: Number(rows[0]?.unread ?? 0),
      through: String(rows[0]?.position ?? 0),
      entries: rows.map((r) => ({
        id: r.id,
        read: r.read,
        time: r.created_at,
        title:
          (r.type === 'kitchen.changed' ? kitchen[r.action] : undefined) ??
          policies[r.type]![1] + (r.code ? ' · Bàn ' + r.code : ''),
      })),
    });
  });
  staff.post('/notifications/read', async (req, res) => {
    const input = z
      .union([z.object({ id: z.uuid() }), z.object({ through: position })])
      .parse(req.body);
    await db.transaction(async (tx) => {
      const single = 'id' in input;
      const result = await tx.query(
        `INSERT INTO notification_reads(user_id,event_id) SELECT $1::text::uuid,e.id ${visible}
 AND ${single ? 'e.id=$3' : 'n.position<=$3'} ON CONFLICT DO NOTHING RETURNING event_id`,
        [...scope(req.user, true), single ? input.id : input.through],
      );
      if (result.length) await emit(tx, 'notification.read', req.user.id, { userId: req.user.id });
    });
    res.sendStatus(204);
  });
  return { staff, guests };
}
