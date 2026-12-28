import { useRef, useState } from 'react';
import './visit.css';

type Point = { latitude: number; longitude: number };
const locations = [
  {
    name: 'Bếp phố',
    area: 'Khu Lê Thánh Tôn · Quận 1',
    latitude: 10.7792,
    longitude: 106.7054,
    feature: 'Quầy gỗ mở',
    copy: 'Ngồi sát quầy, nhìn đầu bếp kéo sợi và chan nước dùng. Hợp với bữa tối một mình hoặc hai người.',
    amenities: ['Quầy Omakase', 'Ghế đơn', 'Bếp mở'],
  },
  {
    name: 'Sân trúc',
    area: 'Khu Thảo Điền · Thủ Đức',
    latitude: 10.806,
    longitude: 106.733,
    feature: 'Vườn nhỏ đón nắng',
    copy: 'Ánh sáng tự nhiên tràn qua vườn trúc. Bàn dài dành cho bữa trưa gia đình và những cuộc hẹn cuối tuần.',
    amenities: ['Sân vườn', 'Bàn nhóm', 'Ghế trẻ em'],
  },
  {
    name: 'Hiên đèn',
    area: 'Khu Hồ Bán Nguyệt · Quận 7',
    latitude: 10.729,
    longitude: 106.718,
    feature: 'Ngắm phố lên đèn',
    copy: 'Dãy ghế cạnh cửa kính nhìn ra thành phố. Chọn một bàn đôi bên hiên để thưởng thức ramen lúc hoàng hôn.',
    amenities: ['Sân thượng', 'Bàn đôi', 'Góc yên tĩnh'],
  },
];
function distance(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const d =
    Math.sin(((a.latitude - b.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(((a.longitude - b.longitude) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, d)));
}
function Panorama({ name, index, badge }: { name: string; index: number; badge: string }) {
  const [pan, move] = useState(50);
  const anchor = useRef({ x: 0, start: 0 });
  return (
    <div
      className="visit-render"
      style={{ backgroundPosition: pan + '% ' + index * 50 + '%' }}
      onPointerDown={(e) => {
        if (e.target !== e.currentTarget) return;
        anchor.current = { x: e.clientX, start: pan };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          move(
            Math.max(
              0,
              Math.min(
                100,
                anchor.current.start +
                  ((anchor.current.x - e.clientX) * 100) / e.currentTarget.clientWidth,
              ),
            ),
          );
      }}
    >
      <span>{badge}</span>
      <label>
        ↔ Kéo xem toàn cảnh
        <input
          type="range"
          aria-label={'Xoay phối cảnh ' + name}
          min={0}
          max={100}
          value={pan}
          onChange={(e) => move(+e.target.value)}
        />
      </label>
    </div>
  );
}
export function Locations() {
  const [origin, set] = useState<Point>(),
    [status, say] = useState(''),
    [busy, wait] = useState(false),
    [mode, travel] = useState('driving');
  const request = useRef(0);
  const list = locations
    .map((p, i) => ({ ...p, i, km: origin ? distance(origin, p) : 0 }))
    .sort((a, b) => a.km - b.km);
  function locate() {
    if (!navigator.geolocation || !isSecureContext)
      return say('Định vị cần HTTPS hoặc localhost. Hãy chọn khu vực bên dưới.');
    const id = ++request.current;
    wait(true);
    say('Đang tìm vị trí…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (id !== request.current) return;
        wait(false);
        set(coords);
        say('Xếp theo đường chim bay. Quãng đường thực tế có thể khác.');
      },
      (e) => {
        if (id !== request.current) return;
        wait(false);
        say(
          e.code === 1
            ? 'Bạn chưa cho phép định vị. Chọn quán bên dưới hoặc bật quyền vị trí trong trình duyệt.'
            : 'Chưa xác định được vị trí. Hãy thử lại hoặc chọn quán bên dưới.',
        );
      },
      { timeout: 10000, maximumAge: 60000, enableHighAccuracy: true },
    );
  }
  return (
    <section className="visit-finder">
      <small>店舗　/　TP. HỒ CHÍ MINH</small>
      <h1>Tìm một góc gần bạn</h1>
      <p>
        Ba chi nhánh, hình phối cảnh và điểm đến dưới đây là dữ liệu mẫu. Quán chưa công bố địa chỉ
        chính thức.
      </p>
      <div className="actions">
        <button className="button" disabled={busy} onClick={locate}>
          {origin ? 'Cập nhật vị trí' : 'Tìm quán gần nhất'}
        </button>
        <select aria-label="Cách di chuyển" value={mode} onChange={(e) => travel(e.target.value)}>
          <option value="driving">Ô tô</option>
          <option value="walking">Đi bộ</option>
          <option value="transit">Giao thông công cộng</option>
          <option value="bicycling">Xe đạp</option>
        </select>
        {(origin || busy) && (
          <button
            className="text-link"
            onClick={() => {
              request.current++;
              set(undefined);
              wait(false);
              say('');
            }}
          >
            Xóa vị trí
          </button>
        )}
      </div>
      <p role="status">
        {status ||
          'Vị trí chỉ dùng trong trang này để so khoảng cách. Google Maps sẽ hỏi điểm xuất phát khi mở chỉ đường.'}
      </p>
      <div className="visit-overview">
        <div>
          <small>VỊ TRÍ TƯƠNG ĐỐI　/　BẮC ↑</small>
          <h2>{origin ? 'Gần nhất · ' + list[0]!.name : 'Chọn khu vực'}</h2>
          <p>
            Chọn ghim để xem không gian và đặc điểm từng quán mẫu. Mở Google Maps để xem đường phố.
          </p>
          {list.map((p, n) => (
            <button
              className="branch-key"
              key={p.i}
              onClick={() =>
                document.getElementById('location-' + p.i)?.scrollIntoView({ block: 'center' })
              }
            >
              <b>0{p.i + 1}</b> {p.name} {origin && n === 0 ? '· gần nhất' : ''} ↘
            </button>
          ))}
        </div>
        <div className="branch-map" aria-label="Sơ đồ tương đối ba chi nhánh mẫu">
          {list.map((p, n) => (
            <button
              className="branch-pin"
              key={p.i}
              style={{
                left: 14 + (p.longitude - 106.7) * 2000 + '%',
                top: 12 + (10.81 - p.latitude) * 850 + '%',
              }}
              data-closest={!!origin && n === 0}
              onClick={() =>
                document.getElementById('location-' + p.i)?.scrollIntoView({ block: 'center' })
              }
            >
              <b>0{p.i + 1}</b>
              {p.name}
            </button>
          ))}
        </div>
      </div>
      <div className="visit-list">
        {list.map((p, n) => {
          const dest = p.latitude + ',' + p.longitude;
          return (
            <article id={'location-' + p.i} key={p.i} className="visit-stop">
              <Panorama
                index={p.i}
                name={p.name}
                badge={
                  (origin && n === 0 ? 'Gần bạn nhất · ' : '') +
                  (origin
                    ? p.km.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' km'
                    : '0' + (p.i + 1))
                }
              />
              <div>
                <small>{p.area}</small>
                <h2>{p.name}</h2>
                <strong>{p.feature}</strong>
                <p>{p.copy}</p>
                <div className="order-counts">
                  {p.amenities.map((v) => (
                    <span key={v}>{v}</span>
                  ))}
                </div>
                <div className="actions">
                  <a
                    href={
                      'https://www.google.com/maps/dir/?api=1&destination=' +
                      encodeURIComponent(dest) +
                      '&travelmode=' +
                      mode
                    }
                    className="button"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Chỉ đường mẫu ↗
                  </a>
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={
                      'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(dest)
                    }
                  >
                    Xem vị trí ↗
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
