import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Order } from '../features/qr-ordering/Orders';
import { SceneBoundary } from '../features/chef-scene/SceneBoundary';
import { useMotion } from '../experience/MotionProvider';
const Chef = lazy(() => import('../features/chef-scene/ChefScene'));
export function OrderJourney({ orders, offline }: { orders: Order[]; offline: boolean }) {
  const fx = useMotion();
  const [open, toggle] = useState(false);
  const states = orders.filter((o) => o.status === 'accepted').flatMap((o) => o.states);
  const pending = orders.filter((o) => o.status === 'pending').length;
  const count = (s: string) => states.filter((x) => x === s).length;
  const active = count('cooking') + count('remaking');
  const waiting = count('waiting') + count('delayed'),
    ready = count('ready'),
    served = count('served');
  const phase = active
    ? 'cooking'
    : ready
      ? 'ready'
      : waiting
        ? 'waiting'
        : pending
          ? 'pending'
          : served
            ? 'served'
            : '';
  const captions = {
    cooking: 'Bếp đang làm món',
    ready: 'Món đã sẵn sàng',
    waiting: 'Bếp đã nhận phiếu',
    pending: 'Chờ nhân viên duyệt',
    served: 'Đã bưng đến bàn',
  };
  if (!phase) return null;
  return (
    <section className="qr-box order-journey" data-phase={phase}>
      <small>
        {offline ? 'Mất kết nối · Trạng thái gần nhất' : 'Tiến độ các lượt gọi tại bàn'}
      </small>
      <h2 aria-live="polite">{captions[phase]}</h2>
      <div className="order-counts">
        <span>{pending} lượt chờ duyệt</span>
        <span>{waiting} phần chờ hoặc báo chậm</span>
        <span>{active} phần đang làm</span>
        <span>{ready} chờ bưng</span>
        <span>{served} đã bưng</span>
      </div>
      {count('delayed') > 0 && <p role="status">Bếp báo chậm {count('delayed')} phần.</p>}
      <div className="ticket-track" aria-hidden="true">
        <i key={phase}>{phase === 'pending' ? '票' : phase === 'served' ? '✓' : '麺'}</i>
      </div>
      {!fx.lite && (
        <button type="button" className="button outline" onClick={() => toggle(!open)}>
          {open ? 'Đóng cảnh bếp' : 'Xem bếp 3D'}
        </button>
      )}
      {open && !fx.lite && (
        <>
          <div className="kitchen-mini">
            <SceneBoundary>
              <Suspense fallback={null}>
                <Chef
                  view={phase === 'served' ? 'room' : 'counter'}
                  paused={!fx.background || offline || phase !== 'cooking'}
                />
              </Suspense>
            </SceneBoundary>
          </div>
          <small>
            Hoạt cảnh minh họa. Chỉ trạng thái và số phần phía trên do hệ thống xác nhận.
          </small>
        </>
      )}
      <div className="actions">
        <Link to="/tai-ban/ho-tro">Nhờ nhân viên</Link>
        {served > 0 && <Link to="/tai-ban/thanh-toan">Yêu cầu tính tiền</Link>}
      </div>
    </section>
  );
}
