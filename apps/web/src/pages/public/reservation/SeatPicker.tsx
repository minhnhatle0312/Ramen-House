import { useState } from 'react';
import { floorTile } from '@nhatlee/contracts';

export type Seat = {
  id: string;
  code: string;
  capacity: number;
  area_id: string;
  area_name: string;
  shape: string;
  x: number;
  y: number;
  rotation: number;
  seat_location: string;
  seat_photo: string;
  slots: string[];
};
export type Schedule = { date: string; slots: string[]; tables: Seat[] };

export function SeatPicker({
  tables,
  slot,
  selected,
  choose,
}: {
  tables: Seat[];
  slot: string;
  selected?: Seat;
  choose: (id: string) => void;
}) {
  const [angle, setAngle] = useState(25);
  return (
    <div className="seat-picker">
      {[...new Set(tables.map((t) => t.area_id))].map((area) => {
        const group = tables.filter((t) => t.area_id === area);
        return (
          <section key={area}>
            <h3>{group[0]?.area_name}</h3>
            <div className="room-scroll">
              <div
                className="room-canvas"
                style={{
                  width: Math.max(...group.map((t) => t.x)) + floorTile.width + 12,
                  height: Math.max(...group.map((t) => t.y)) + floorTile.height + 12,
                }}
              >
                {group.map((t) => {
                  const free = t.slots.includes(slot);
                  return (
                    <button
                      type="button"
                      className="room-table"
                      key={t.id}
                      disabled={!free}
                      aria-pressed={t.id === selected?.id}
                      onClick={() => choose(t.id)}
                      style={{
                        left: t.x,
                        top: t.y,
                        width: floorTile.width,
                        height: floorTile.height,
                      }}
                    >
                      <span className="room-code">
                        <i
                          className={'room-symbol ' + t.shape}
                          style={{ transform: 'rotate(' + t.rotation + 'deg)' }}
                        />
                        <strong>{t.code}</strong>
                      </span>
                      <span>{t.capacity} chỗ</span>
                      <span>
                        {t.seat_location === 'window'
                          ? 'Cạnh cửa sổ'
                          : t.seat_location === 'private'
                            ? 'Riêng tư'
                            : t.shape === 'counter'
                              ? 'Quầy'
                              : ''}
                      </span>
                      <b>{free ? 'Còn trống' : 'Hết chỗ'}</b>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })}
      {selected && (
        <div className="seat-preview">
          <h3>
            Bàn {selected.code} · {selected.area_name} · {selected.capacity} chỗ
          </h3>
          {selected.seat_photo && (
            <img src={selected.seat_photo} alt={'Vị trí bàn ' + selected.code} />
          )}
          <div className="seat-view" aria-hidden="true">
            <div
              style={{
                transform: 'rotateX(58deg) rotateZ(' + (angle + selected.rotation) + 'deg)',
              }}
            >
              <i className={'seat-top ' + selected.shape} />
              {Array.from({ length: selected.capacity }, (_, n) => {
                const counter = selected.shape === 'counter';
                const a = (2 * Math.PI * n) / selected.capacity;
                return (
                  <b
                    key={n}
                    style={{
                      transform:
                        'translate3d(' +
                        (counter
                          ? ((n + 0.5) / selected.capacity - 0.5) * 180
                          : Math.cos(a) * (selected.shape === 'rectangle' ? 108 : 88)) +
                        'px,' +
                        (counter ? 55 : Math.sin(a) * 85) +
                        'px,12px)',
                    }}
                  />
                );
              })}
            </div>
          </div>
          <label>
            Xoay mô hình minh họa
            <input
              type="range"
              min="0"
              max="360"
              value={angle}
              onChange={(e) => setAngle(Number(e.target.value))}
            />
          </label>
        </div>
      )}
    </div>
  );
}
