import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { money, normalize, time } from '../../services/api/client';
import type { Snapshot } from './menu';
import './offline.css';

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let pending: Prompt | undefined;
let installed =
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone;
const change = 'nhatlee:install';
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  pending = e as Prompt;
  window.dispatchEvent(new Event(change));
});
window.addEventListener('appinstalled', () => {
  installed = true;
  pending = undefined;
  window.dispatchEvent(new Event(change));
});
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener(
    'load',
    () => {
      void navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .catch(() => {
          window.dispatchEvent(new Event('nhatlee:worker-error'));
        });
    },
    { once: true },
  );
}
export function useOnline() {
  const [online, set] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => set(navigator.onLine);
    window.addEventListener('offline', update);
    window.addEventListener('online', update);
    return () => {
      window.removeEventListener('offline', update);
      window.removeEventListener('online', update);
    };
  }, []);
  return online;
}
export function Connectivity() {
  const { pathname } = useLocation();
  const online = useOnline();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const error = () => setFailed(true);
    window.addEventListener('nhatlee:worker-error', error);
    return () => window.removeEventListener('nhatlee:worker-error', error);
  }, []);
  if (online && !failed) return null;
  return (
    <div role="status" className="network-strip">
      {online ? (
        'Không thể chuẩn bị chế độ ngoại tuyến. Hãy tải lại trang.'
      ) : (
        <>
          Đang ngoại tuyến · Cần mạng để đặt bàn, gọi món và thanh toán.{' '}
          {!pathname.startsWith('/thuc-don') && <Link to="/thuc-don">Xem thực đơn đã lưu</Link>}
        </>
      )}
    </div>
  );
}
export function Install() {
  const [, refresh] = useState(0);
  const [help, show] = useState(false);
  useEffect(() => {
    const update = () => refresh((n) => n + 1);
    window.addEventListener(change, update);
    return () => window.removeEventListener(change, update);
  }, []);
  if (installed) return null;
  async function install() {
    const current = pending;
    if (!current) {
      show(!help);
      return;
    }
    pending = undefined;
    try {
      await current.prompt();
      const choice = await current.userChoice;
      show(choice.outcome !== 'accepted');
    } catch {
      show(true);
    }
  }
  return (
    <div className="pwa-install">
      <button className="button outline" onClick={() => void install()} aria-expanded={help}>
        Cài NhatLee
      </button>
      {help && (
        <p>
          {!window.isSecureContext
            ? 'Mở trang qua HTTPS để cài đặt.'
            : 'Trên iPhone, mở trong Safari, chọn Chia sẻ rồi Thêm vào Màn hình chính. Trên Android, mở trình đơn trình duyệt và chọn Cài đặt ứng dụng hoặc Thêm vào màn hình chính nếu có.'}
        </p>
      )}
    </div>
  );
}
const art: Record<string, string> = {
  SHOYU: 'shoyu',
  MISO: 'miso',
  SPICY: 'tantan',
  GYOZA: 'gyoza',
};
export function SavedMenu({
  snapshot,
  slug,
  retry,
  loading,
}: {
  snapshot: Snapshot | null;
  slug?: string;
  retry: () => void;
  loading: boolean;
}) {
  const [search, setSearch] = useState('');
  const dishes =
    snapshot?.dishes.filter((d) =>
      slug
        ? d.slug === slug
        : normalize(
            [
              d.name,
              d.name_ja,
              d.category_name,
              d.description,
              d.public_recipe,
              ...d.options.map((o) => o.name),
            ].join(' '),
          ).includes(normalize(search.trim())),
    ) ?? [];
  return (
    <section className="section saved-menu">
      <h2>Thực đơn ngoại tuyến</h2>
      <p className="saved-note" role="status">
        {snapshot
          ? 'Bản lưu lúc ' +
            time(new Date(snapshot.savedAt).toISOString()) +
            '. Giá, thành phần và tình trạng phục vụ có thể đã thay đổi. Vui lòng xác nhận với quán trước khi gọi món.'
          : 'Thiết bị chưa lưu thực đơn. Kết nối mạng và mở lại trang để lưu lần đầu.'}
      </p>
      <div className="actions">
        <button className="button" onClick={retry} disabled={loading}>
          Tải lại thực đơn
        </button>
        {slug && <Link to="/thuc-don">Xem tất cả món</Link>}
      </div>
      {snapshot && !slug && (
        <label>
          Tìm trong bản lưu
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      )}
      <div className="saved-list">
        {dishes.map((d) => (
          <article key={d.slug}>
            {art[d.code] && (
              <img
                className="saved-photo"
                alt=""
                src={'/images/menu/' + art[d.code] + '.jpg'}
                onError={(e) => {
                  e.currentTarget.hidden = true;
                }}
              />
            )}
            <small>
              {d.category_name} · {d.name_ja}
            </small>
            <h3>{d.name}</h3>
            <strong>{money(d.price)}</strong>
            <p>{d.description}</p>
            {d.allergens && <p>Dị nguyên đã ghi nhận · {d.allergens}</p>}
            {d.options.map((o, i) => (
              <div key={i}>
                + {o.name} · {money(o.price)}
              </div>
            ))}
            {d.public_recipe && (
              <details>
                <summary>Thành phần và cách chế biến</summary>
                <p>{d.public_recipe}</p>
              </details>
            )}
          </article>
        ))}
      </div>
      {snapshot && !dishes.length && <p>Không tìm thấy món trong bản lưu.</p>}
    </section>
  );
}
