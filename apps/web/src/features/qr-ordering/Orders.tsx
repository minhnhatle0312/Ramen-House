import { ramenSummary } from '@nhatlee/contracts';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useAction, useResource } from '../../services/api/hooks';
import { money, post } from '../../services/api/client';
import type { DraftLine, MenuData } from '../../services/api/types';
import { Feedback } from '../../components/feedback/Feedback';
import './qr.css';

export type Order = {
  id: string;
  lines: DraftLine[];
  states: string[];
  members: string[] | null;
  status: 'pending' | 'accepted' | 'rejected';
};
export function Line({ line, menu }: { line: DraftLine; menu: MenuData }) {
  const dish = menu.dishes.find((d) => d.id === line.dishId);
  return (
    <div>
      {line.seatLabel && <div className="eyebrow">{line.seatLabel}</div>}
      <strong>
        {line.quantity} × {dish?.name ?? 'Món đã ẩn'} ·{' '}
        {money(line.quantity * line.acceptedUnitPrice)}
      </strong>
      {line.optionIds.map((id) => (
        <div key={id}>+ {dish?.options.find((o) => o.id === id)?.name ?? 'Topping đã ẩn'}</div>
      ))}
      {line.ramen && <p>{ramenSummary(line.ramen)}</p>}
      {line.notes && <div>{line.notes}</div>}
    </div>
  );
}
function TableCode({ code, pin }: { code: string; pin: string }) {
  const url = location.origin + '/ban/' + encodeURIComponent(code);
  const [src, setSrc] = useState('');
  useEffect(() => {
    void QRCode.toDataURL(url, { width: 320 }).then(setSrc);
  }, [url]);
  return (
    <div className="qr-table">
      {src && <img width="164" src={src} alt={'QR bàn ' + code} />}
      <div>
        <a href={url} target="_blank" rel="noreferrer">
          Bàn {code}
        </a>
        <p>
          Mã phiên <strong>{pin}</strong>
        </p>
        {src && (
          <a href={src} download={'ban-' + code + '.png'}>
            Tải QR cố định
          </a>
        )}
      </div>
    </div>
  );
}
export function QrReview({
  id,
  menu,
  reload,
}: {
  id: string;
  menu: MenuData;
  reload: () => Promise<void>;
}) {
  const path = '/qr/' + id;
  const r = useResource<{
    tables: { code: string; join_code: string }[];
    orders: (Order & { code: string })[];
  }>(path);
  const a = useAction();
  function review(orderId: string, accept: boolean) {
    void a.run(
      async () => {
        await post(path + '/review', { orderId, accept });
        await Promise.all([r.reload(), reload()]);
      },
      accept ? 'Đã gửi món QR vào bếp.' : 'Đã từ chối yêu cầu.',
    );
  }
  return (
    <section className="qr-box">
      <details>
        <summary>QR gọi món tại bàn</summary>
        {r.data?.tables.map((t) => (
          <TableCode key={t.code} code={t.code} pin={t.join_code} />
        ))}
        <p>
          Chỉ đưa mã phiên cho khách đang ngồi tại bàn. Điện thoại cần truy cập được địa chỉ của
          quán.
        </p>
      </details>
      <Feedback error={a.error || r.error} message={a.message} />
      {r.data?.orders.map((o) => (
        <article className="qr-box" key={o.id}>
          <h3>Bàn {o.code} · Chờ xác nhận</h3>
          {o.lines.map((line, i) => (
            <Line key={i} line={line} menu={menu} />
          ))}
          <div className="actions">
            <button className="button" disabled={a.busy} onClick={() => review(o.id, true)}>
              Duyệt gửi bếp
            </button>
            <button
              className="button outline"
              disabled={a.busy}
              onClick={() => review(o.id, false)}
            >
              Từ chối
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
