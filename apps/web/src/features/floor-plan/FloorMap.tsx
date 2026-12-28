import { useEffect, useRef, useState } from 'react';
import { floorTile, walkInMinutes } from '@nhatlee/contracts';
import type { DiningTable, FloorData } from '../../services/api/types';
import { useResource } from '../../services/api/hooks';

export const labels: Record<string, string> = {
  empty: 'Trống',
  reserved: 'Đã đặt',
  serving: 'Đang phục vụ',
  payment: 'Chờ thanh toán',
  cleaning: 'Chờ dọn',
  inactive: 'Tạm ngưng',
};

export function useFloor() {
  const resource = useResource<FloorData>('/floor');
  const { reload, data } = resource;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const offset = data?.asOf ? Date.parse(data.asOf) - Date.now() : 0;
    const tick = () => setNow(Date.now() + offset);
    tick();
    const clock = window.setInterval(tick, 5000);
    return () => window.clearInterval(clock);
  }, [data]);
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) void reload();
    };
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [reload]);
  return { ...resource, now };
}

export function tableState(t: DiningTable, now: number) {
  if (t.status === 'serving' && t.payment_since) return 'payment';
  if (
    t.status === 'empty' &&
    t.next_reservation &&
    t.release_at &&
    Date.parse(t.release_at) > now &&
    Date.parse(t.next_reservation) < now + walkInMinutes * 60000
  )
    return 'reserved';
  return t.status;
}

export function tableTimer(t: DiningTable, now: number) {
  const since = t.payment_since || t.opened_at;
  if (since)
    return (
      (t.payment_since ? 'Chờ ' : 'Ngồi ') +
      Math.max(0, Math.floor((now - Date.parse(since)) / 60000)) +
      ' phút'
    );
  if (
    tableState(t, now) !== 'reserved' ||
    !t.next_reservation ||
    !t.reservation_end ||
    !t.release_at
  )
    return '';
  const left = (value: string) => Math.ceil((Date.parse(value) - now) / 60000);
  if (left(t.next_reservation) > 0) return 'Đặt sau ' + left(t.next_reservation) + '′';
  if (left(t.reservation_end) > 0) return 'Còn ' + left(t.reservation_end) + '′ giữ bàn';
  return 'Dọn trong ' + left(t.release_at) + '′';
}

export function editable(t: DiningTable) {
  return t.status === 'empty' || t.status === 'inactive';
}
const clamp = (value: number) => Math.max(0, Math.min(floorTile.limit, Math.round(value / 5) * 5));
export function FloorMap({
  tables,
  selected,
  now,
  onSelect,
  onMove,
}: {
  tables: DiningTable[];
  selected?: string | undefined;
  now: number;
  onSelect: (table: DiningTable) => void;
  onMove?: (table: DiningTable) => void;
}) {
  const drag = useRef<{ table: DiningTable; dx: number; dy: number; pointer: number } | null>(null);
  const areas = [...new Set(tables.map((t) => t.area_id))];
  return (
    <div className="room-plans">
      {areas.map((id) => {
        const group = tables.filter((t) => t.area_id === id);
        const margin = onMove ? 160 : 16;
        return (
          <section key={id}>
            <h3>
              {group[0]?.area_name} · {group.length} bàn ·{' '}
              {group.reduce((sum, t) => sum + (t.status === 'inactive' ? 0 : t.capacity), 0)} chỗ
              hoạt động
            </h3>
            <div className="room-scroll">
              <div
                className="room-canvas"
                style={{
                  width: Math.max(...group.map((t) => t.x)) + floorTile.width + margin,
                  height: Math.max(...group.map((t) => t.y)) + floorTile.height + margin,
                }}
              >
                <svg width="100%" height="100%" className="room-links" aria-hidden="true">
                  {group.map((t, i) => {
                    const prev =
                      t.session_id &&
                      group
                        .slice(0, i)
                        .reverse()
                        .find((p) => p.session_id === t.session_id);
                    return prev ? (
                      <line
                        key={t.id}
                        x1={prev.x + floorTile.width / 2}
                        y1={prev.y + floorTile.height / 2}
                        x2={t.x + floorTile.width / 2}
                        y2={t.y + floorTile.height / 2}
                      />
                    ) : null;
                  })}
                </svg>
                {group.map((t) => {
                  const state = tableState(t, now),
                    timer = tableTimer(t, now);
                  const movable = onMove && editable(t);
                  const soon =
                    t.next_reservation &&
                    Date.parse(t.next_reservation) > now &&
                    Date.parse(t.next_reservation) - now <= 30 * 60000;
                  const wait = t.help_since
                    ? Math.max(0, Math.floor((now - Date.parse(t.help_since)) / 60000))
                    : 0;
                  const warning = t.help_since
                    ? '🔔 ' + wait + ' phút'
                    : soon
                      ? 'Sắp đến giờ đặt'
                      : t.payment_since && now - Date.parse(t.payment_since) >= 5 * 60000
                        ? 'Chờ từ 5 phút'
                        : t.session_id && !t.has_orders
                          ? 'Chưa gọi món'
                          : '';
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={
                        'room-table ' +
                        state +
                        (wait >= 5 ? ' needs-help' : '') +
                        (t.opened_at && now - Date.parse(t.opened_at) < 60000
                          ? ' just-opened'
                          : '') +
                        (movable ? ' movable' : '')
                      }
                      style={{
                        left: t.x,
                        top: t.y,
                        width: floorTile.width,
                        height: floorTile.height,
                      }}
                      aria-pressed={selected === t.id}
                      aria-label={`Bàn ${t.code}, ${labels[state]}, ${t.capacity} chỗ, ${warning}, ${t.ready_count ?? 0} chờ bưng`}
                      onClick={(e) => {
                        if (!movable || e.detail === 0) onSelect(t);
                      }}
                      onPointerDown={(e) => {
                        if (!movable || !e.isPrimary || e.button !== 0) return;
                        e.currentTarget.setPointerCapture(e.pointerId);
                        const rect = e.currentTarget.parentElement!.getBoundingClientRect();
                        drag.current = {
                          table: t,
                          dx: e.clientX - rect.left - t.x,
                          dy: e.clientY - rect.top - t.y,
                          pointer: e.pointerId,
                        };
                        onSelect(t);
                      }}
                      onPointerMove={(e) => {
                        const start = drag.current;
                        if (
                          !start ||
                          start.pointer !== e.pointerId ||
                          !movable ||
                          start.table.id !== t.id
                        )
                          return;
                        const rect = e.currentTarget.parentElement!.getBoundingClientRect();
                        onMove({
                          ...t,
                          x: clamp(e.clientX - rect.left - start.dx),
                          y: clamp(e.clientY - rect.top - start.dy),
                        });
                      }}
                      onLostPointerCapture={() => {
                        drag.current = null;
                      }}
                      onKeyDown={(e) => {
                        if (
                          !movable ||
                          !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)
                        )
                          return;
                        e.preventDefault();
                        const step = e.shiftKey ? 25 : 5;
                        onMove({
                          ...t,
                          x: clamp(
                            t.x +
                              (e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0),
                          ),
                          y: clamp(
                            t.y + (e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0),
                          ),
                        });
                      }}
                    >
                      <span className="room-code">
                        <i
                          className={'room-symbol ' + t.shape}
                          style={{ transform: 'rotate(' + t.rotation + 'deg)' }}
                        />
                        <strong>{t.code}</strong>
                      </span>
                      <span>
                        {t.ready_count ? t.ready_count + ' chờ bưng' : t.capacity + ' chỗ'}
                      </span>
                      <b>{labels[state]}</b>
                      {timer && <span>{timer}</span>}
                      {warning && <strong className="room-warning">{warning}</strong>}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
