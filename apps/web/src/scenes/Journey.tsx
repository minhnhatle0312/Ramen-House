import { lazy, Suspense, useState, useRef, useEffect, useCallback, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { useMotion } from '../experience/MotionProvider';
import { SceneBoundary } from '../features/chef-scene/SceneBoundary';
import { useSchedule, type Slot } from '../features/omakase/schedule';
import { time, money } from '../services/api/client';
import './journey.css';
const Bowl = lazy(() => import('../features/home-experience/BowlPortrait'));
const Chef = lazy(() => import('../features/chef-scene/ChefScene'));
const stops = [
  'bowl-hero',
  'threshold',
  'hearth',
  'craft',
  'assemble',
  'home-menu',
  'supper',
  'virtual-restaurant',
  'farewell',
];
const labels = [
  'Phố đèn',
  'Cửa quán',
  'Quầy bếp',
  'Làm mì',
  'Tạo tô',
  'Thực đơn',
  'Omakase',
  'Không gian',
  'Hẹn gặp',
];
export function JumpBar() {
  const [index, set] = useState(0);
  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      const header = document.querySelector('.public-header');
      const bar = document.querySelector<HTMLElement>('.journey-nav');
      if (header && bar) bar.style.top = Math.max(0, header.getBoundingClientRect().bottom) + 'px';
      let current = 0;
      stops.forEach((s, i) => {
        const n = document.getElementById(s);
        if (n && n.getBoundingClientRect().top < innerHeight * 0.48) current = i;
      });
      set(current);
    }
    function scroll() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    update();
    window.addEventListener('resize', scroll);
    window.addEventListener('scroll', scroll, { passive: true });
    return () => {
      window.removeEventListener('resize', scroll);
      window.removeEventListener('scroll', scroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <nav className="journey-nav" aria-label="Chín cảnh tại NhatLee">
      <select
        value={index}
        aria-label="Chuyển phân cảnh"
        onChange={(e) => document.getElementById(stops[+e.target.value]!)?.scrollIntoView()}
      >
        {labels.map((name, i) => (
          <option key={name} value={i}>
            0{i + 1} · {name}
          </option>
        ))}
      </select>
      <Link to="/thuc-don">Bỏ qua trải nghiệm →</Link>
    </nav>
  );
}

function useTimeline(ref: RefObject<HTMLElement | null>, automatic: boolean) {
  const [near, show] = useState(false),
    [value, set] = useState(0),
    [manual, override] = useState<number>();
  useEffect(() => {
    const node = ref.current!;
    const observer = new IntersectionObserver(([entry]) => show(!!entry?.isIntersecting), {
      rootMargin: '160px',
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  useEffect(() => {
    if (!near || !automatic || manual !== undefined) return;
    let frame = 0;
    function update() {
      frame = 0;
      const rect = ref.current!.getBoundingClientRect();
      const distance = rect.height - innerHeight + 100;
      set(Math.round(100 * Math.max(0, Math.min(1, (100 - rect.top) / Math.max(1, distance)))));
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
    };
  }, [automatic, near, manual, ref]);
  return { near, p: manual ?? (automatic ? value : 100), manual, override };
}
export function Entrance({ day }: { day: boolean }) {
  const ref = useRef<HTMLElement>(null),
    mode = useMotion();
  const auto = mode.background && mode.camera;
  const { near, p, override } = useTimeline(ref, auto);
  const [part, choose] = useState(0);
  const ingredients = [
    ['Nước dùng', 'Nhấp một thìa nước dùng trước khi trộn mì để cảm nhận vị nền.'],
    ['Sợi mì', 'Chọn sợi nhỏ hoặc xoăn, rồi chọn độ chín khi tạo tô.'],
    ['Phần thêm', 'Chọn phần thêm đang bán và kiểm tra thông tin dị ứng trên thực đơn.'],
  ];
  const open = Math.min(1, p / 62);
  return (
    <section className="door-path" id="threshold" data-pin={auto} ref={ref}>
      <div className="street-frame" style={{ '--open': open } as React.CSSProperties}>
        <div className="warm-room">
          {near && !mode.lite ? (
            <SceneBoundary>
              <Suspense fallback={null}>
                <Chef
                  daylight={day}
                  paused={!mode.background}
                  view={p >= 73 ? 'counter' : 'room'}
                  greeting={p > 48 ? 1 : 0}
                />
              </Suspense>
            </SceneBoundary>
          ) : (
            <img alt="" src="/images/counter.jpg" />
          )}
        </div>
        <div className="door-half left" aria-hidden="true" />
        <div className="door-half right" aria-hidden="true" />
        <div className="street-title" style={{ opacity: 1 - open }}>
          <small>暖簾　/　02</small>
          <h2>Qua tấm rèm noren</h2>
        </div>
        <button className="door-switch" onClick={() => override(p < 50 ? 100 : 0)}>
          {p < 50 ? 'Mở cửa quán' : 'Khép cửa'}
        </button>
      </div>
      <div id="hearth" className="hearth">
        <div>
          <small>03　/　厨房</small>
          <h2>Bên nồi nước dùng</h2>
          <div className="chapter-tabs">
            {ingredients.map(([name], i) => (
              <button key={name} aria-pressed={i === part} onClick={() => choose(i)}>
                {name}
              </button>
            ))}
          </div>
          <p key={part} aria-live="polite">
            {ingredients[part]![1]}
          </p>
        </div>
        <div className="hearth-art">
          <img
            key={part}
            src={['/images/broth.jpg', '/images/noodles.jpg', '/images/menu/miso-detail.jpg'][part]}
            alt={ingredients[part]![0]}
            loading="lazy"
          />
          <div className="vapor">
            <i />
            <i />
            <i />
          </div>
        </div>
      </div>
    </section>
  );
}
const steps = [
  [0, 'Tô sứ', 'Xoay chiếc tô về phía bạn.'],
  [10, 'Nước dùng', 'Rót nước dùng nóng vào lòng tô.'],
  [25, 'Sợi mì', 'Thả từng vòng mì vào nước dùng.'],
  [40, 'Chashu', 'Xếp những lát thịt cạnh mép tô.'],
  [55, 'Trứng lòng đào', 'Đặt hai nửa trứng cạnh nhau.'],
  [65, 'Rong biển', 'Cắm lá nori ở phía sau.'],
  [75, 'Hành và mè', 'Rắc hành xanh cùng hạt mè.'],
  [85, 'Dầu ớt', 'Từng giọt dầu lan trên mặt nước.'],
  [95, 'Mời bạn dùng mì', 'Nâng đũa và chọn vị bạn thích.'],
] as const;
export function Assembly({ day }: { day: boolean }) {
  const ref = useRef<HTMLElement>(null),
    mode = useMotion();
  const auto = mode.camera && mode.background;
  const { near, p, manual, override } = useTimeline(ref, auto);
  const [failed, set] = useState(false),
    fallback = useCallback(() => set(true), []);
  const step = steps.filter(([min]) => min <= p).length - 1;
  const [, title, note] = steps[step]!;
  const visual = !failed && !mode.lite;
  return (
    <section id="assemble" ref={ref} data-pin={auto && visual} className="assembly-path">
      <div className="cook-frame">
        <div className="cook-copy">
          <small>05　/　盛り付け　 ·　{p}%</small>
          <div key={step}>
            <h2>{title}</h2>
            <p>{note}</p>
          </div>
          <label>
            {auto && manual === undefined ? 'Cuộn hoặc kéo để xếp từng lớp' : 'Kéo để xem từng lớp'}
            <input
              aria-label="Tiến độ xếp tô"
              type="range"
              value={p}
              onChange={(e) => override(+e.target.value)}
            />
          </label>
          <div className="ingredient-dots">
            {steps.map(([min, name], i) => (
              <button
                title={name}
                key={name}
                aria-label={name}
                aria-pressed={step === i}
                onClick={() => override((steps[i + 1]?.[0] ?? 101) - 1)}
              />
            ))}
          </div>
          <div className="actions">
            {manual !== undefined && auto && (
              <button onClick={() => override(undefined)}>Theo cuộn</button>
            )}
            <Link className="button" to={p >= 95 ? '/thuc-don' : '/tu-tao-ramen'}>
              {p >= 95 ? 'Chọn món' : 'Tự tạo ramen'}
            </Link>
          </div>
        </div>
        <div className="cook-bowl">
          {visual && near ? (
            <SceneBoundary>
              <Suspense fallback={<p>Đang chuẩn bị tô mì…</p>}>
                <Bowl progress={p} paused={!mode.background} day={day} onFallback={fallback} />
              </Suspense>
            </SceneBoundary>
          ) : (
            <img
              loading="lazy"
              src={
                p < 25
                  ? '/images/broth.jpg'
                  : p < 40
                    ? '/images/noodles.jpg'
                    : '/images/menu/shoyu.jpg'
              }
              alt={title}
            />
          )}
          {p > 15 && (
            <div className="vapor">
              <i />
              <i />
              <i />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
export function QuickSeat() {
  const { data } = useSchedule<{ slots: Slot[] }>('/public/omakase');
  const slot = data?.slots.find(
    (s) => s.state === 'open' && s.experience_kind === 'omakase' && s.available.length,
  );
  if (!slot) return null;
  return (
    <div className="quick-seats">
      <p>
        {time(slot.start_at)} · {money(slot.price)} / khách
      </p>
      <small>Chọn ghế để xem lại trước khi đặt</small>
      <div>
        {Array.from({ length: slot.capacity }, (_, i) =>
          slot.available.includes(i + 1) ? (
            <Link key={i} to={'/omakase?slot=' + encodeURIComponent(slot.id) + '&seat=' + (i + 1)}>
              {i + 1}
            </Link>
          ) : (
            <span key={i}>{i + 1}</span>
          ),
        )}
      </div>
    </div>
  );
}
