import { useState } from 'react';
import { Link } from 'react-router-dom';
export function NoodleBench() {
  const [value, roll] = useState(0),
    [cut, setCut] = useState(0),
    [thin, size] = useState(true);
  const lines = thin ? 24 : 12;
  const span = 130 + value * 2.3;
  const x = 250 - span / 2;
  const y = 62 + Math.min(value, 100 - value) * 2.4;
  const stage =
    value < 100 ? 'Cán bột thành tấm' : cut < lines ? 'Cắt sợi từ trái sang phải' : 'Nhấc mì lên';
  return (
    <section className="noodle-bench">
      <div>
        <small>製麺　/　THỬ LÀM MÌ</small>
        <h2>{stage}</h2>
        <p>
          Chọn độ dày, kéo thanh cán rồi di chuyển lưỡi cắt. Thử thay đổi số đường cắt để xem sợi mì
          tách ra.
        </p>
        <div className="actions">
          {['Sợi nhỏ', 'Sợi lớn'].map((s, i) => (
            <button
              key={s}
              className="button outline"
              aria-pressed={i === Number(!thin)}
              onClick={() => {
                size(!i);
                setCut(0);
              }}
            >
              {s}
            </button>
          ))}
        </div>
        <label>
          Cán bột · {value}%
          <input
            type="range"
            min={0}
            max={100}
            value={value}
            onChange={(e) => {
              roll(+e.target.value);
              setCut(0);
            }}
          />
        </label>
        <label>
          Cắt sợi · {cut}/{lines}
          <input
            type="range"
            max={lines}
            min={0}
            disabled={value !== 100}
            value={cut}
            onChange={(e) => setCut(+e.target.value)}
          />
        </label>
        <div className="actions">
          <button
            className="text-link"
            onClick={() => {
              roll(0);
              setCut(0);
            }}
          >
            Làm lại
          </button>
          {cut === lines && (
            <Link
              className="button"
              to={'/tu-tao-ramen?noodle=' + encodeURIComponent(thin ? 'Sợi nhỏ' : 'Sợi lớn')}
            >
              Dùng sợi này →
            </Link>
          )}
        </div>
      </div>
      <svg viewBox="0 0 500 300" role="img" aria-label={stage}>
        <defs>
          <linearGradient id="maple" x2="0" y2="1">
            <stop stopColor="#a76538" />
            <stop offset=".4" stopColor="#eeb675" />
            <stop offset="1" stopColor="#82441d" />
          </linearGradient>
          <linearGradient id="dough" gradientUnits="userSpaceOnUse" x1="66" x2="434">
            <stop stopColor="#edbc72" />
            <stop offset=".55" stopColor="#ffebb5" />
            <stop offset="1" stopColor="#f2c478" />
          </linearGradient>
        </defs>
        <rect width="500" height="300" rx="18" fill="#77472d" />
        {Array.from({ length: 34 }, (_, i) => (
          <path
            key={i}
            d={'M0 ' + i * 9 + ' q145 ' + Math.sin(i) * 16 + ' 240 0 t260 0'}
            fill="none"
            stroke="#e0a96a"
            opacity=".16"
          />
        ))}
        {Array.from({ length: 165 }, (_, i) => (
          <circle
            key={i}
            fill="#fff7cb"
            opacity=".45"
            cx={30 + ((i * 79) % 440)}
            cy={20 + ((i * 39) % 260)}
            r={(i % 3) * 0.65}
          />
        ))}
        {value < 100 ? (
          <>
            <rect
              x={x}
              y={78 - value * 0.35}
              width={span}
              height={144 + value * 0.7}
              rx={60 - value * 0.46}
              fill="url(#dough)"
            />
            <g transform={'translate(0 ' + y + ')'}>
              <rect x="14" y="-9" width="472" height="18" rx="9" fill="url(#maple)" />
              <rect x="60" y="-20" width="380" height="40" rx="18" fill="url(#maple)" />
            </g>
          </>
        ) : (
          <>
            {Array.from({ length: lines }, (_, i) => {
              const start = 70 + (i * 360) / lines;
              const lift = cut === lines ? 30 + (i % 3) * 8 : 0;
              return (
                <path
                  key={i}
                  d={
                    'M' +
                    (start + 180 / lines) +
                    ' ' +
                    (51 - lift) +
                    ' q' +
                    (i < cut ? -7 : 0.01) +
                    ' 46 0 95 t' +
                    (i < cut ? -8 : 0) +
                    ' 105'
                  }
                  stroke="url(#dough)"
                  fill="none"
                  strokeWidth={360 / lines + (i < cut ? -2 : 1)}
                  style={{ transition: 'd .24s' }}
                />
              );
            })}
            {cut < lines && (
              <g transform={'translate(' + (70 + (cut * 360) / lines) + ' 0)'}>
                <path d="M0 44h23v184l-23 22z" fill="#c7d3d1" />
                <rect x="3" y="8" width="17" height="64" rx="6" fill="#2b211a" />
              </g>
            )}
          </>
        )}
      </svg>
    </section>
  );
}
