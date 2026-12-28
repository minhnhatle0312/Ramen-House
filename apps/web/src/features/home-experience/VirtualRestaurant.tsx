import { lazy, Suspense, useState } from 'react';
import { SceneBoundary } from '../chef-scene/SceneBoundary';
const ChefScene = lazy(() => import('../chef-scene/ChefScene'));
import { Link } from 'react-router-dom';
import { useMotionPreference } from './useMotionPreference';

import type { ContentData } from '../../services/api/types';

export function VirtualRestaurant({ areas, day }: { areas: ContentData['areas']; day: boolean }) {
  const [area, choose] = useState('');
  const [light, setLight] = useState<boolean | null>(null);
  const [opened, open] = useState(false);
  const [greeting, greet] = useState(0);
  const [paused, setPaused] = useState(false);
  const [view, setView] = useState<'room' | 'counter'>('room');
  const reduced = useMotionPreference();
  const daylight = light ?? day;
  return (
    <section id="virtual-restaurant" className="journey virtual-room">
      <div>
        <p className="eyebrow">08 / 店内 · KHÔNG GIAN 3D</p>
        <h2>Ghé quán trước khi đến.</h2>
        <p>
          Nhìn từ cửa vào hoặc ngồi cạnh bếp. Mô hình minh họa không gian, vị trí bàn sẽ được quán
          xác nhận khi đặt chỗ.
        </p>
        <Link to="/kham-pha-3d">Chọn bàn trên sơ đồ 3D →</Link>
        <label>
          Khu vực mong muốn
          <select
            value={area}
            onChange={(e) => {
              choose(e.target.value);
              setView(
                /omakase|quầy/i.test(areas.find((a) => a.id === e.target.value)?.name ?? '')
                  ? 'counter'
                  : 'room',
              );
            }}
          >
            <option value="">Để quán sắp xếp</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <Link
          className="button"
          to={area ? '/dat-ban?area=' + encodeURIComponent(area) : '/dat-ban'}
        >
          Yêu cầu đặt chỗ
        </Link>
      </div>
      <div>
        <div className="tour-stage">
          {opened ? (
            <SceneBoundary>
              <Suspense fallback={<p>Đang thắp đèn bên quầy…</p>}>
                <ChefScene
                  greeting={greeting}
                  paused={reduced || paused}
                  view={view}
                  daylight={daylight}
                />
              </Suspense>
            </SceneBoundary>
          ) : (
            <button className="button" onClick={() => open(true)}>
              Mở không gian 3D
            </button>
          )}
        </div>
        {opened && (
          <div className="tour-controls" role="group" aria-label="Góc nhìn không gian">
            <button aria-pressed={view === 'room'} onClick={() => setView('room')}>
              Toàn quán
            </button>
            <button aria-pressed={view === 'counter'} onClick={() => setView('counter')}>
              Bên quầy
            </button>
            <button onClick={() => setLight(!daylight)}>
              {daylight ? 'Xem ban đêm' : 'Xem ban ngày'}
            </button>
            {!reduced && (
              <>
                <button disabled={paused} onClick={() => greet((n) => n + 1)}>
                  Chào cả quán
                </button>
                <button onClick={() => setPaused(!paused)}>
                  {paused ? 'Bật chuyển động' : 'Tạm dừng'}
                </button>
              </>
            )}
            <button onClick={() => open(false)}>Đóng 3D</button>
          </div>
        )}
      </div>
    </section>
  );
}
