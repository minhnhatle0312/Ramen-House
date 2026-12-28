import { useMotion } from '../../experience/MotionProvider';
import { skies, localLight } from '../../experience/WeatherManager';
import { remember, recall } from '../../experience/TransitionManager';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useResource } from '../../services/api/hooks';
import { money, time } from '../../services/api/client';
import type { Dish } from '../../services/api/types';
import type { RamenPreferences } from '@nhatlee/contracts';
import { DishVisual } from '../menu-gallery/DishVisual';
import type { Row } from '../p2/shared';
import { useSync, apiRoot } from './Pickup';
import { Media } from './Discover';
import './discover.css';
export function Stage({ model, select }: { model: Row; select: (id: string) => void }) {
  const fx = useMotion();
  const root = useRef<HTMLDivElement>(null),
    fn = useRef(select);
  fn.current = select;
  const [failed, fail] = useState(false),
    key = JSON.stringify({
      ...model,
      camera: fx.camera,
      dpr: fx.pixelRatio,
      particles: fx.particles,
    });
  useEffect(() => {
    let live = true,
      dispose: (() => void) | undefined;
    const timer = window.setTimeout(() => {
      void import('./stage')
        .then(({ mount }) => {
          if (live && root.current)
            dispose = mount(root.current, JSON.parse(key), (s) => fn.current(s));
        })
        .catch(() => {
          if (live) fail(true);
        });
    }, 60);
    return () => {
      window.clearTimeout(timer);
      live = false;
      dispose?.();
    };
  }, [key]);
  return failed ? (
    <p>Thiết bị không mở được WebGL. Dùng danh sách hoặc ảnh bên dưới.</p>
  ) : (
    <div ref={root} className="p3-stage" aria-label="Kéo để xoay, chụm để thu phóng" />
  );
}
const colors: Record<string, string> = {
  empty: '#48c4a4',
  busy: '#849598',
  reserved: '#ffc052',
  serving: '#4699ec',
  payment: '#ff8239',
  cleaning: '#b488fc',
  inactive: '#7e817d',
  help: '#fa4434',
};
const labels: Record<string, string> = {
  empty: 'Trống',
  busy: 'Chưa khả dụng',
  reserved: 'Đã đặt',
  serving: 'Phục vụ',
  payment: 'Chờ thu',
  cleaning: 'Vệ sinh',
  inactive: 'Ngừng dùng',
  help: 'Cần hỗ trợ',
};
function reduced() {
  return (
    matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.hardwareConcurrency <= 2
  );
}
export function Tour({ staff = false }: { staff?: boolean }) {
  const r = useResource<Row>((staff ? '/expansion' : apiRoot) + '/room'),
    nav = useNavigate();
  useSync(r.reload, 10000);
  const fx = useMotion();
  const [camera, setCamera] = useState(() => recall('tour.camera', 'orbit' as string)),
    [lamp, setLamp] = useState(false);
  const [area, set] = useState(() => recall<string>('tour.area', '')),
    [selected, choose] = useState(''),
    [weather, change] = useState(() => recall<string>('tour.sky', 'auto')),
    [doors, slide] = useState(true),
    [mode, view] = useState(staff ? 'floor' : 'chef'),
    [paused, pause] = useState(() => reduced() || fx.lite),
    [lite, toggle] = useState(() => reduced() || fx.lite);
  useEffect(() => {
    remember('tour.camera', camera);
    remember('tour.area', area);
    remember('tour.sky', weather);
  }, [area, weather, camera]);
  useEffect(() => {
    if (fx.lite) toggle(true);
  }, [fx.lite]);
  const all: Row[] = r.data?.tables ?? [],
    areas = Array.from(new Set<string>(all.map((t) => t.area))),
    rows = all
      .filter((t) => t.area === (area || areas[0]))
      .map((t: Row): Row => ({ ...t, color: colors[t.state] })),
    table = rows.find((t) => t.id === selected);
  return (
    <div className="desk">
      <h1>{r.data?.branch} · Dạo quanh quán</h1>
      <div className="desk-row">
        <button aria-pressed={mode === 'chef'} onClick={() => view('chef')}>
          Quầy bếp
        </button>
        {areas.map((a) => (
          <button
            key={a}
            aria-pressed={mode === 'floor' && a === (area || areas[0])}
            onClick={() => {
              set(a);
              view('floor');
              choose('');
            }}
          >
            {a}
          </button>
        ))}
        <button onClick={() => toggle(!lite)}>{lite ? 'Bật 3D' : 'Chế độ nhẹ'}</button>
        <button onClick={() => pause(!paused)}>{paused ? 'Bật chuyển động' : 'Tạm dừng'}</button>
      </div>
      {r.error && <p role="alert">{r.error} · Dữ liệu có thể đã cũ.</p>}
      {mode === 'chef' && !lite && (
        <div className="desk-row">
          <button onClick={() => slide(!doors)}>{doors ? 'Khép cửa' : 'Mở cửa'}</button>
          <label>
            Ngoài hiên
            <select value={weather} onChange={(e) => change(e.target.value)}>
              {Object.entries(skies).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {!lite && (
        <div className="desk-row">
          <label>
            Góc nhìn · {localLight().name}
            <select value={camera} onChange={(e) => setCamera(e.target.value)}>
              <option value="orbit">Xoay tự do</option>
              <option value="walk">Đi bộ · WASD</option>
              <option value="top">Từ trên cao</option>
              {fx.camera && <option value="tour">Tự tham quan</option>}
            </select>
          </label>
          {mode === 'chef' && (
            <button aria-pressed={lamp} onClick={() => setLamp(!lamp)}>
              Ánh đèn
            </button>
          )}
          {camera === 'walk' &&
            ['w', 'a', 's', 'd'].map((k, i) => (
              <button
                key={k}
                onClick={() =>
                  document
                    .querySelector('.p3-stage canvas')
                    ?.dispatchEvent(new CustomEvent('walk', { detail: k }))
                }
              >
                {['Tiến', 'Trái', 'Lùi', 'Phải'][i]}
              </button>
            ))}
          <button
            onClick={() => {
              const c = document.querySelector<HTMLCanvasElement>('.p3-stage canvas');
              if (c) {
                const a = document.createElement('a');
                a.href = c.toDataURL();
                a.download = 'NhatLee.png';
                a.click();
              }
            }}
          >
            Chụp ảnh
          </button>
        </div>
      )}
      {!lite && (
        <Stage
          model={{
            mode,
            area,
            focus: selected,
            view: !fx.camera && camera === 'tour' ? 'orbit' : camera,
            period: localLight().name,
            lamp,
            paused: paused || !fx.background,
            weather,
            doors,
            branch: r.data?.branch ?? 'NhatLee',
            tables: mode === 'floor' ? rows : [],
          }}
          select={(id) => {
            if (mode === 'floor') return choose(id);
            if (id === 'door') return slide(!doors);
            if (id === 'lantern') return setLamp(!lamp);
            const routes: Record<string, string> = {
              menu: '/thuc-don',
              chef: '/omakase',
              soup: '/cau-chuyen?chapter=2',
              today: '/kham-pha',
              review: '/ghe-quan',
              pickup: '/mang-di',
              counter: '/omakase',
            };
            if (routes[id]) nav(routes[id]!);
          }}
        />
      )}
      <p>
        Kéo để xoay, cuộn hoặc chụm để thu phóng. Chọn biển hiệu để xem thực đơn hoặc chọn bàn theo
        khu vực. Cập nhật mỗi 10 giây.
      </p>
      {mode === 'floor' && (
        <div className="desk-row">
          {rows.map((t) => (
            <button key={t.id} onClick={() => choose(t.id)} aria-pressed={selected === t.id}>
              <span style={{ color: t.color }}>● </span>
              {t.code} · {labels[t.state]}
            </button>
          ))}
        </div>
      )}
      {table && mode === 'floor' && (
        <section>
          <h2>
            {table.code} · {table.capacity} chỗ
          </h2>
          <p>{labels[table.state]}</p>
          {staff && table.session_id ? (
            <Link to={'/phuc-vu/phien/' + table.session_id}>
              {table.guest_count} khách · {time(table.opened_at)} · Mở phiên
            </Link>
          ) : (
            <Link to={'/dat-ban?table=' + encodeURIComponent(table.id)}>
              Kiểm tra chỗ theo giờ đặt
            </Link>
          )}
        </section>
      )}
      <div className="desk-row">
        <Link to="/thuc-don">Thực đơn</Link>
        <Link to="/tu-tao-ramen">Tạo tô 3D</Link>
        <Link to="/dat-ban">Đặt bàn</Link>
      </div>
      <Media />
    </div>
  );
}
export function Bowl({
  dish,
  p,
  toppings,
  price,
}: {
  dish: Dish;
  p: RamenPreferences;
  toppings: string[];
  price: number;
}) {
  const fx = useMotion();
  const [design, changeDesign] = useState({
    shape: 'classic',
    roundSticks: false,
    color: '#bb4025',
    angle: 3,
    background: '#192e2c',
    tray: true,
    spoon: true,
    sticks: '#ae5425',
    pattern: false,
    view: 'orbit',
    layout: 'ring',
    arrange: false,
  });
  const [on, toggle] = useState(false),
    [layers, split] = useState(false),
    [item, select] = useState(''),
    [saved, save] = useState<Row>(),
    root = useRef<HTMLElement>(null);
  const [ar, enable] = useState(false),
    [message, report] = useState('');
  const layoutId = JSON.stringify([dish.id, toppings, design.layout]);
  const moves = useRef<{ key: string; points: Record<number, number[]> }>({
    key: layoutId,
    points: {},
  });
  if (moves.current.key !== layoutId) moves.current = { key: layoutId, points: {} };
  useEffect(() => {
    const node = root.current!;
    let alive = true;
    if (on && navigator.xr)
      void navigator.xr
        .isSessionSupported('immersive-ar')
        .then((v) => {
          if (alive) enable(v);
        })
        .catch(() => {});
    const feedback = (e: Event) => report((e as CustomEvent<string>).detail);
    const place = (e: Event) => {
      const { index, point } = (e as CustomEvent).detail;
      moves.current.points[index] = point;
    };
    node.addEventListener('ar-message', feedback);
    node.addEventListener('topping-position', place);
    return () => {
      alive = false;
      node.removeEventListener('ar-message', feedback);
      node.removeEventListener('topping-position', place);
    };
  }, [on]);
  const model = {
    ...design,
    view: !fx.camera && design.view === 'cinema' ? 'orbit' : design.view,
    positions: moves.current.points,
    ar: true,
    highlight: design.view === 'ingredient' ? item : '',
    paused: !fx.background,
    mode: 'bowl',
    prefs: p,
    broth: dish.broth || dish.name,
    toppings,
    layers,
    price,
  };
  return (
    <section ref={root} className="p3-bowl">
      {!on ? (
        <DishVisual dish={dish} />
      ) : (
        <>
          <details className="photo-kit">
            <summary>Góc máy và trang trí ảnh</summary>
            <p>Trang trí chỉ dùng để xem và chụp ảnh. Quán nhận lựa chọn ở sáu bước tạo mì.</p>
            <label>
              Góc máy
              <select
                value={design.view}
                onChange={(e) => changeDesign({ ...design, view: e.target.value })}
              >
                {Object.entries({
                  orbit: 'Cổ điển',
                  guest: 'Khách ngồi',
                  'chef-eye': 'Đầu bếp',
                  macro: 'Cận cảnh',
                  cinema: 'Điện ảnh',
                  xray: 'Xuyên thấu',
                  ingredient: 'Chạm để làm nổi nguyên liệu',
                }).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Dáng tô
              <select
                value={design.shape}
                onChange={(e) => changeDesign({ ...design, shape: e.target.value })}
              >
                <option value="classic">Truyền thống</option>
                <option value="round">Bụng tròn</option>
                <option value="cone">Chân thon</option>
              </select>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={design.roundSticks}
                onChange={(e) => changeDesign({ ...design, roundSticks: e.target.checked })}
              />
              Đũa tròn
            </label>
            <label>
              Bày topping
              <select
                value={design.layout}
                onChange={(e) => changeDesign({ ...design, layout: e.target.value })}
              >
                <option value="ring">Vòng tròn</option>
                <option value="fan">Nan quạt</option>
                <option value="row">Thẳng hàng</option>
              </select>
            </label>
            {(['color', 'background', 'sticks'] as const).map((k, i) => (
              <label key={k}>
                {['Men tô', 'Phông nền', 'Màu đũa'][i]}
                <input
                  type="color"
                  value={design[k]}
                  onChange={(e) => changeDesign({ ...design, [k]: e.target.value })}
                />
              </label>
            ))}
            <label>
              Hướng chiếu sáng
              <input
                type="range"
                min={-9}
                max={9}
                value={design.angle}
                onChange={(e) => changeDesign({ ...design, angle: +e.target.value })}
              />
            </label>
            {(['tray', 'spoon', 'pattern', 'arrange'] as const).map((k, i) => (
              <label key={k} className="check">
                <input
                  type="checkbox"
                  checked={design[k]}
                  onChange={(e) => changeDesign({ ...design, [k]: e.target.checked })}
                />
                {['Khay gỗ', 'Muỗng sứ', 'Viền hình thoi', 'Kéo topping trên mặt tô'][i]}
              </label>
            ))}
          </details>
          <Stage model={model} select={select} />
          {ar && (
            <div>
              <p>
                Di chuyển điện thoại chậm trên mặt bàn. Chạm khi có vòng vàng để đặt hoặc di chuyển
                tô.
              </p>
              <button
                type="button"
                onClick={() =>
                  root.current?.querySelector('canvas')?.dispatchEvent(new Event('tabletop'))
                }
              >
                Đặt tô lên bàn thật · AR
              </button>
              <p role="status">{message}</p>
            </div>
          )}
          <p>
            {item || 'Chạm nguyên liệu để xem tên'} · {money(price)}
          </p>
          <button type="button" onClick={() => split(!layers)}>
            {layers ? 'Gộp lớp' : 'Tách lớp'}
          </button>
          <button
            type="button"
            onClick={() =>
              save(
                saved
                  ? undefined
                  : { ...model, ar: false, arrange: false, positions: { ...moves.current.points } },
              )
            }
          >
            {saved ? 'Bỏ so sánh' : 'Giữ tô để so sánh'}
          </button>
          <button
            type="button"
            onClick={() => {
              const c = root.current?.querySelector('canvas');
              if (c) {
                const a = document.createElement('a');
                a.href = c.toDataURL();
                a.download = 'ramen.png';
                a.click();
              }
            }}
          >
            Tải ảnh
          </button>
          {saved && (
            <>
              <h4>
                {saved.broth} · {money(saved.price)}
              </h4>
              <Stage model={saved} select={select} />
            </>
          )}
        </>
      )}
      <button type="button" onClick={() => toggle(!on)}>
        {on ? 'Quay về ảnh 2D' : 'Xoay tô 3D'}
      </button>
    </section>
  );
}
