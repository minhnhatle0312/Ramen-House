import { lazy, Suspense, useState } from 'react';
import { useMotion } from '../../experience/MotionProvider';
const Stage = lazy(() => import('./Studio').then((m) => ({ default: m.Stage })));
export type Place = { id: string; capacity: number; area: string; code: string; state: string };
export function SeatPoll({
  tables,
  select,
  choice,
}: {
  tables: Place[];
  select: (id: string) => void;
  choice: string;
}) {
  const fx = useMotion();
  const [open, show] = useState(false),
    [area, set] = useState('');
  const areas = Array.from(new Set(tables.map((t) => t.area))).sort();
  const current = area || tables.find((t) => t.id === choice)?.area || areas[0];
  const rows = tables
    .filter((t) => t.area === current)
    .map((t) => ({ ...t, color: t.id === choice ? '#e4ae45' : '#429e8a' }));
  return (
    <>
      <label>
        Bàn muốn ngồi
        <select
          value={choice}
          onChange={(e) => {
            select(e.target.value);
            set('');
          }}
        >
          <option value="">Tùy nhóm</option>
          {tables.map((t) => (
            <option key={t.id} value={t.id}>
              {t.area} · {t.code} · {t.capacity} chỗ
            </option>
          ))}
        </select>
      </label>
      {!fx.lite && !!tables.length && (
        <details onToggle={(e) => show(e.currentTarget.open)}>
          <summary>Chọn bàn trên sơ đồ 3D</summary>
          <label>
            Khu vực
            <select value={current} onChange={(e) => set(e.target.value)}>
              {areas.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          {open && (
            <Suspense fallback="Đang mở sơ đồ…">
              <Stage
                model={{
                  mode: 'floor',
                  view: 'orbit',
                  area: current,
                  focus: choice,
                  tables: rows,
                  paused: true,
                }}
                select={select}
              />
            </Suspense>
          )}
          <p>Bàn màu vàng là lựa chọn của bạn. Kiểm tra chỗ trống khi đặt bàn.</p>
        </details>
      )}
    </>
  );
}
export function Invitation({ title }: { title: string }) {
  const [error, set] = useState('');
  async function save() {
    try {
      const QR = await import('qrcode');
      const c = document.createElement('canvas');
      c.width = 900;
      c.height = 1150;
      const g = c.getContext('2d')!;
      g.fillStyle = '#173630';
      g.fillRect(0, 0, 900, 1150);
      g.strokeStyle = '#eac183';
      g.lineWidth = 3;
      g.strokeRect(38, 38, 824, 1074);
      g.textAlign = 'center';
      g.fillStyle = '#efc286';
      g.font = '36px serif';
      g.fillText('一緒に　/　NHATLEE', 450, 155);
      g.font = 'italic 56px serif';
      g.fillStyle = '#fff2da';
      g.fillText('Hẹn nhau ăn ramen', 450, 272);
      g.font = 'bold 36px sans-serif';
      g.fillText(title, 450, 360, 745);
      const qr = document.createElement('canvas');
      await QR.toCanvas(qr, location.href, { width: 440, margin: 4 });
      g.drawImage(qr, 230, 435);
      g.font = '28px sans-serif';
      g.fillText('Quét mã để chọn món, giờ và bàn', 450, 970);
      g.font = '22px sans-serif';
      g.fillText('Lời mời bình chọn riêng · Chưa xác nhận đặt bàn', 450, 1030);
      const a = document.createElement('a');
      a.href = c.toDataURL();
      a.download = 'Thiep-moi-NhatLee.png';
      a.click();
    } catch {
      set('Chưa tạo được thiệp. Bạn có thể sao chép liên kết mời.');
    }
  }
  return (
    <>
      <button type="button" className="button outline" onClick={() => void save()}>
        Tải thiệp mời QR
      </button>
      {error && <p role="alert">{error}</p>}
      {['localhost', '127.0.0.1'].includes(location.hostname) && (
        <p>Địa chỉ local chỉ mở được trên máy đang chạy quán.</p>
      )}
    </>
  );
}
