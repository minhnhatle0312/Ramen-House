import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useMotionPreference } from '../features/home-experience/useMotionPreference';

const flags = {
  cursor: 'Con trỏ NhatLee',
  particles: 'Cánh hoa và hạt sáng',
  background: 'Chuyển động nền',
  camera: 'Camera chuyển động',
  audio: 'Cho phép tiếng môi trường',
  automatic: 'Hoạt ảnh tự động',
  battery: 'Tiết kiệm pin',
  data: 'Tiết kiệm dữ liệu',
};
const levels = ['auto', 'lite', 'medium', 'high', 'cinematic'] as const;
type Level = (typeof levels)[number];
const defaults = {
  quality: 'auto' as Level,
  intensity: 80,
  cursor: true,
  particles: true,
  background: true,
  camera: true,
  audio: true,
  automatic: true,
  battery: false,
  data: false,
};
type Options = typeof defaults;
const key = 'nhatlee.fx.v1';
function read() {
  const value = { ...defaults };
  try {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    for (const k of Object.keys(flags) as (keyof typeof flags)[])
      if (typeof s[k] === 'boolean') value[k] = s[k];
    if (levels.includes(s.quality)) value.quality = s.quality;
    if (Number.isFinite(s.intensity)) value.intensity = Math.max(0, Math.min(100, s.intensity));
  } catch {}
  return value;
}
function resolve(options: Options, reduced: boolean) {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  const quality =
    options.data || options.battery
      ? 'lite'
      : options.quality !== 'auto'
        ? options.quality
        : connection?.saveData || navigator.hardwareConcurrency <= 2
          ? 'lite'
          : matchMedia('(pointer:coarse)').matches || navigator.hardwareConcurrency <= 4
            ? 'medium'
            : 'high';
  const active = !reduced && options.intensity > 0;
  return {
    quality,
    active,
    lite: quality === 'lite',
    camera: active && options.camera && quality !== 'lite',
    background: active && options.background && options.automatic && quality !== 'lite',
    particles: active && options.particles && quality !== 'lite',
    cursor: active && options.cursor && quality !== 'lite',
    pixelRatio: quality === 'cinematic' ? 2 : quality === 'high' ? 1.5 : 1,
  };
}
const Motion = createContext({
  options: defaults,
  update: (_o: Options) => {},
  ...resolve(defaults, false),
});
export const useMotion = () => useContext(Motion);

export function MotionProvider({ children }: { children: ReactNode }) {
  const [options, update] = useState(read);
  const reduced = useMotionPreference();
  const mode = resolve(options, reduced);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(options));
    } catch {}
    const root = document.documentElement;
    root.dataset.quality = mode.quality;
    root.dataset.ambient = String(mode.background);
    root.dataset.particles = String(mode.particles);
    root.dataset.camera = String(mode.camera);
    root.dataset.effects = String(mode.active);
    root.style.setProperty('--fx', String(options.intensity / 100));
  }, [options, reduced]);
  return <Motion.Provider value={{ options, update, ...mode }}>{children}</Motion.Provider>;
}
export function MotionSettings() {
  const { options, quality, update } = useMotion();
  return (
    <details className="motion-settings">
      <summary>Chuyển động và đồ họa</summary>
      <label>
        Chất lượng · {quality}
        <select
          value={options.quality}
          onChange={(e) => update({ ...options, quality: e.target.value as Level })}
        >
          {levels.map((l, i) => (
            <option key={l} value={l}>
              {['Tự động', 'Nhẹ', 'Vừa', 'Cao', 'Điện ảnh'][i]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Cường độ · {options.intensity}%
        <input
          type="range"
          value={options.intensity}
          onChange={(e) => update({ ...options, intensity: +e.target.value })}
        />
      </label>
      {(Object.keys(flags) as (keyof typeof flags)[]).map((k) => (
        <label className="check" key={k}>
          <input
            type="checkbox"
            checked={options[k]}
            onChange={(e) => update({ ...options, [k]: e.target.checked })}
          />
          {flags[k]}
        </label>
      ))}
      <small>
        Tiết kiệm pin hoặc dữ liệu ưu tiên ảnh tĩnh. Con trỏ riêng chỉ dùng với chuột trên trang
        trải nghiệm.
      </small>
      <button type="button" className="text-link" onClick={() => update(defaults)}>
        Khôi phục hiệu ứng mặc định
      </button>
    </details>
  );
}
