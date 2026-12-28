import { FloorHistory } from '../../../features/floor-plan/FloorHistory';
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAction } from '../../../services/api/hooks';
import { post, time, normalize } from '../../../services/api/client';
import type { DiningTable } from '../../../services/api/types';
import { Feedback } from '../../../components/feedback/Feedback';
import { TableGraphic } from '../../../features/floor-plan/TableGraphic';
import {
  FloorMap,
  labels,
  tableState,
  tableTimer,
  useFloor,
} from '../../../features/floor-plan/FloorMap';
export function FloorPage() {
  const r = useFloor(),
    a = useAction(),
    navigate = useNavigate(),
    key = useRef(crypto.randomUUID());
  const [area, setArea] = useState(''),
    [selected, setSelected] = useState<DiningTable | null>(null),
    [guests, setGuests] = useState(2),
    [notes, setNotes] = useState('');
  const [status, setStatus] = useState(''),
    [search, setSearch] = useState('');
  const panel = useRef<HTMLElement>(null);
  const current = r.data?.tables.find((table) => table.id === selected?.id) ?? selected;
  const [map, setMap] = useState(true);
  function selectTable(t: DiningTable) {
    setSelected(t);
    setNotes('');
    setGuests(Math.min(t.capacity, 2));
    key.current = crypto.randomUUID();
    if (window.innerWidth <= 850)
      requestAnimationFrame(() =>
        panel.current?.scrollIntoView({ behavior: 'instant', block: 'start' }),
      );
  }
  const visibleTables =
    r.data?.tables
      .filter(
        (t) =>
          (!area || t.area_id === area) &&
          (!status || tableState(t, r.now) === status) &&
          normalize(t.code + ' ' + t.area_name).includes(normalize(search)),
      )
      .sort((a, b) => a.area_name.localeCompare(b.area_name) || a.y - b.y || a.x - b.x) ?? [];
  return (
    <div className="floor-experience">
      <div className="page-heading row between">
        <div>
          <p className="eyebrow">客席　/　PHỤC VỤ</p>
          <h1>Không gian & bàn</h1>
          <p className="muted">Chọn trạng thái để lọc bàn, chọn bàn để thao tác.</p>
        </div>
        <button className="button outline" onClick={() => void r.reload()}>
          Làm mới
        </button>
      </div>
      <Feedback error={r.error || a.error} message={a.message} />
      {r.data && <FloorHistory snapshot={r.data} />}
      <div className="floor-stats">
        {Object.entries(labels).map(([value, label]) => (
          <button
            className={`floor-stat ${value}`}
            key={value}
            aria-pressed={status === value}
            onClick={() => setStatus(status === value ? '' : value)}
          >
            <i className="status-dot" />
            <span>{label}</span>
            <strong>
              {r.data?.tables.filter((table) => tableState(table, r.now) === value).length ?? 0}
            </strong>
          </button>
        ))}
      </div>
      <div className="floor-toolbar">
        <div className="tabs">
          <button className={!area ? 'active' : ''} onClick={() => setArea('')}>
            Tất cả khu vực
          </button>
          {r.data?.areas.map((ar) => (
            <button
              className={area === ar.id ? 'active' : ''}
              key={ar.id}
              onClick={() => setArea(ar.id)}
            >
              {ar.name}
            </button>
          ))}
        </div>
        <label className="floor-search">
          Tìm bàn
          <input
            type="search"
            placeholder="Mã bàn hoặc khu vực…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>
      <div className="floor-layout">
        <div className="floor-map">
          <div className="floor-map-heading">
            <div className="tabs">
              <button
                aria-pressed={map}
                className={map ? 'active' : ''}
                onClick={() => setMap(true)}
              >
                Mặt bằng
              </button>
              <button
                aria-pressed={!map}
                className={!map ? 'active' : ''}
                onClick={() => setMap(false)}
              >
                Thẻ bàn
              </button>
            </div>
            <span role="status">
              {visibleTables.length} / {r.data?.tables.length ?? 0} bàn
            </span>
            {(area || search || status) && (
              <button
                className="text-link"
                onClick={() => {
                  setArea('');
                  setSearch('');
                  setStatus('');
                }}
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
          {r.data && visibleTables.length === 0 && (
            <p role="status" className="notice">
              Không có bàn phù hợp. Hãy đổi khu vực, trạng thái hoặc từ khóa.
            </p>
          )}
          {map ? (
            <FloorMap
              tables={visibleTables}
              selected={selected?.id}
              now={r.now}
              onSelect={selectTable}
            />
          ) : (
            <div className="furniture-grid">
              {visibleTables.map((t) => (
                <button
                  key={t.id}
                  className={`furniture-tile ${tableState(t, r.now)} ${selected?.id === t.id ? 'selected' : ''}`}
                  aria-pressed={selected?.id === t.id}
                  aria-label={`Bàn ${t.code}, ${labels[tableState(t, r.now)]}, ${t.capacity} chỗ`}
                  onClick={() => selectTable(t)}
                >
                  <TableGraphic
                    capacity={t.capacity}
                    code={t.code}
                    shape={t.shape}
                    status={tableState(t, r.now)}
                  />
                  <span className="furniture-status">
                    <i className="status-dot" />
                    {labels[tableState(t, r.now)]}
                  </span>
                  <span>
                    {t.guest_count ?? t.capacity} {t.guest_count ? 'khách đang ngồi' : 'chỗ ngồi'}
                  </span>
                  <span>{tableTimer(t, r.now)}</span>
                  <small>{t.area_name}</small>
                  {t.next_reservation && <small>Đặt trước: {time(t.next_reservation)}</small>}
                </button>
              ))}
            </div>
          )}
          <div className="floor-entry">LỐI VÀO / ENTRANCE</div>
        </div>
        <aside className="table-inspector" ref={panel} tabIndex={-1} aria-label="Chi tiết bàn">
          {!selected && (
            <div className="inspector-empty">
              <TableGraphic capacity={4} code="日" />
              <h2>Bàn nào cho hôm nay?</h2>
              <p>Chạm vào bàn để nhận khách, xem phiên hoặc xác nhận dọn bàn.</p>
            </div>
          )}
          {selected && current && (
            <section>
              <div className="row between">
                <h2>Bàn {selected.code}</h2>
                <button className="button ghost" onClick={() => setSelected(null)}>
                  Đóng
                </button>
              </div>
              <TableGraphic
                capacity={current.capacity}
                code={current.code}
                shape={current.shape}
                status={tableState(current, r.now)}
              />
              <p className="muted">
                {current.area_name} · {labels[tableState(current, r.now)]} · {current.capacity} chỗ
              </p>
              <p>{tableTimer(current, r.now)}</p>
              {current.next_reservation && (
                <p className="notice">
                  {current.omakase_id ? 'Suất Omakase' : 'Lịch đặt'} ·{' '}
                  {time(current.next_reservation)}
                  {current.reservation_end && <> – {time(current.reservation_end)}</>}
                  {current.release_at && (
                    <> · Dự kiến sẵn sàng sau khi dọn lúc {time(current.release_at)}</>
                  )}
                </p>
              )}
              {current.session_id ? (
                <>
                  <p>{current.guest_count} khách đang ngồi</p>
                  <Link className="button full" to={'/phuc-vu/phien/' + current.session_id}>
                    Xem bàn & gọi món
                  </Link>
                </>
              ) : tableState(current, r.now) === 'reserved' ? (
                <>
                  <p>Bàn có lịch trùng với thời gian nhận khách vãng lai.</p>
                  {current.omakase_id ? (
                    <Link to={'/phuc-vu/omakase?slot=' + current.omakase_id}>
                      Xem danh sách khách Omakase
                    </Link>
                  ) : (
                    <Link to="/phuc-vu/dat-ban">Xem lịch đặt bàn</Link>
                  )}
                </>
              ) : current.status === 'empty' ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void a.run(async () => {
                      const result = await post<{ id: string }>(
                        '/sessions',
                        { tableIds: [selected.id], guestCount: guests, notes },
                        key.current,
                      );
                      navigate('/phuc-vu/phien/' + result.id);
                    }, '');
                  }}
                >
                  <div>
                    <label>
                      Số khách thực tế
                      <span className="quantity-stepper">
                        <button
                          type="button"
                          aria-label="Bớt một khách"
                          disabled={a.busy || guests <= 1}
                          onClick={() => {
                            setGuests(guests - 1);
                            key.current = crypto.randomUUID();
                          }}
                        >
                          −
                        </button>
                        <input
                          type="number"
                          required
                          min={1}
                          max={current.capacity}
                          disabled={a.busy}
                          value={guests}
                          onChange={(e) => {
                            key.current = crypto.randomUUID();
                            setGuests(Number(e.target.value));
                          }}
                        />
                        <button
                          type="button"
                          aria-label="Thêm một khách"
                          disabled={a.busy || guests >= current.capacity}
                          onClick={() => {
                            setGuests(guests + 1);
                            key.current = crypto.randomUUID();
                          }}
                        >
                          +
                        </button>
                      </span>
                    </label>
                    <label>
                      Ghi chú
                      <input
                        disabled={a.busy}
                        maxLength={1000}
                        value={notes}
                        onChange={(e) => {
                          key.current = crypto.randomUUID();
                          setNotes(e.target.value);
                        }}
                      />
                    </label>
                  </div>
                  <button className="button" disabled={a.busy}>
                    Nhận khách & mở bàn
                  </button>
                  <Link to="/phuc-vu/dat-ban">Nhận khách từ lịch đặt</Link>
                </form>
              ) : current.status === 'cleaning' ? (
                <button
                  className="button"
                  disabled={a.busy}
                  onClick={() =>
                    void a.run(async () => {
                      await post(`/floor/tables/${selected.id}/clean`, {});
                      setSelected(null);
                      await r.reload();
                    })
                  }
                >
                  Xác nhận đã dọn xong
                </button>
              ) : (
                <p>Bàn đang tạm ngưng sử dụng.</p>
              )}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
