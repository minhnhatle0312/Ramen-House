import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useResource, useAction } from '../../../services/api/hooks';
import { api, post } from '../../../services/api/client';
import type { DiningTable } from '../../../services/api/types';
import { Feedback } from '../../../components/feedback/Feedback';
import { floorTile, tablesOverlap } from '@nhatlee/contracts';
import {
  FloorMap,
  editable,
  labels,
  tableState,
  tableTimer,
  useFloor,
} from '../../../features/floor-plan/FloorMap';
export function FloorAdminPage() {
  const r = useFloor(),
    devices = useResource<{
      devices: {
        id: string;
        code: string;
        name: string;
        declared_ip: string;
        network_name: string;
        table_code: string;
      }[];
    }>('/floor/devices'),
    a = useAction();
  const [area, setArea] = useState(''),
    [prefix, setPrefix] = useState('A'),
    [start, setStart] = useState(1),
    [count, setCount] = useState(1),
    [capacity, setCapacity] = useState(4),
    [shape, setShape] = useState('square'),
    [newArea, setNewArea] = useState(''),
    [selected, setSelected] = useState<DiningTable | null>(null),
    [device, setDevice] = useState({
      code: '',
      name: '',
      network: 'quay-chinh',
      ip: '',
      tableId: '',
    });
  const tables = r.data?.tables ?? [];
  const original = tables.find((t) => t.id === selected?.id);
  const draft =
    selected && original && editable(original) && editable(selected)
      ? {
          ...original,
          revision: selected.revision,
          x: selected.x,
          y: selected.y,
          rotation: selected.rotation,
          shape: selected.shape,
          seat_location: selected.seat_location,
          seat_photo: selected.seat_photo,
          capacity: selected.capacity,
          status: selected.status,
          bookable: selected.bookable,
          mergeable: selected.mergeable,
        }
      : null;
  const dirty =
    draft &&
    original &&
    (
      [
        'x',
        'y',
        'rotation',
        'shape',
        'capacity',
        'status',
        'bookable',
        'mergeable',
        'seat_location',
        'seat_photo',
      ] as const
    ).some((k) => draft[k] !== original[k]);
  const conflict =
    draft &&
    tables.find((t) => t.id !== draft.id && t.area_id === draft.area_id && tablesOverlap(t, draft));
  function choose(t: DiningTable) {
    if (!a.busy && (!dirty || selected?.id === t.id)) setSelected(t);
  }
  const codes = Array.from(
    { length: Math.min(Math.max(count, 0), 100) },
    (_, n) => prefix + String(start + n).padStart(2, '0'),
  );
  const duplicate = codes.some((code) => r.data?.tables.some((t) => t.code === code));
  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">KHÔNG GIAN & THIẾT BỊ</p>
        <h1>Thiết lập mặt bằng</h1>
      </div>
      <Feedback error={r.error || devices.error || a.error} message={a.message} />
      <div className="two-columns">
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            void a.run(async () => {
              await post('/floor/areas', { name: newArea });
              setNewArea('');
              await r.reload();
            });
          }}
        >
          <h2>Khu vực</h2>
          <div className="pills">
            {r.data?.areas.map((ar) => (
              <span key={ar.id}>{ar.name}</span>
            ))}
          </div>
          <label>
            Tên khu vực mới
            <input required value={newArea} onChange={(e) => setNewArea(e.target.value)} />
          </label>
          <button className="button" disabled={a.busy}>
            Thêm khu vực
          </button>
        </form>
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            void a.run(async () => {
              await post('/floor/tables/bulk', {
                areaId: area,
                prefix,
                start,
                count,
                capacity,
                shape,
              });
              await r.reload();
            });
          }}
        >
          <h2>Tạo bàn hàng loạt</h2>
          <div className="form-grid">
            <label>
              Khu vực
              <select required value={area} onChange={(e) => setArea(e.target.value)}>
                <option value="">Chọn khu</option>
                {r.data?.areas.map((ar) => (
                  <option key={ar.id} value={ar.id}>
                    {ar.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tiền tố
              <input
                required
                value={prefix}
                onChange={(e) => setPrefix(e.target.value.toUpperCase())}
              />
            </label>
            <label>
              Số bắt đầu
              <input
                type="number"
                min={1}
                max={999}
                value={start}
                onChange={(e) => setStart(Number(e.target.value))}
              />
            </label>
            <label>
              Số lượng
              <input
                type="number"
                min={1}
                max={100}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
              />
            </label>
            <label>
              Chỗ / bàn
              <input
                type="number"
                min={1}
                max={30}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
              />
            </label>
            <label>
              Kiểu bàn
              <select value={shape} onChange={(e) => setShape(e.target.value)}>
                <option value="square">Vuông</option>
                <option value="rectangle">Chữ nhật</option>
                <option value="round">Tròn</option>
                <option value="counter">Quầy</option>
              </select>
            </label>
          </div>
          <p className={'notice ' + (duplicate ? 'error' : '')}>
            Xem trước: {codes.join(', ')}
            {duplicate && ' · Có mã bàn đã tồn tại.'}
          </p>
          <button className="button" disabled={a.busy || duplicate}>
            Tạo các bàn này
          </button>
        </form>
      </div>
      <section className="card">
        <h2>Bố trí bàn</h2>
        <p className="muted">
          Kéo bàn hoặc dùng phím mũi tên để di chuyển. Giữ Shift để di chuyển nhanh. Lưu hoặc hủy
          trước khi đổi bàn.
        </p>
        <label>
          Chọn bàn
          <select
            disabled={a.busy || !!dirty}
            value={selected?.id ?? ''}
            onChange={(e) => setSelected(tables.find((t) => t.id === e.target.value) ?? null)}
          >
            <option value="">Tất cả bàn</option>
            {tables.map((t) => (
              <option key={t.id} value={t.id}>
                {t.area_name} · {t.code} · {labels[tableState(t, r.now)]}
              </option>
            ))}
          </select>
        </label>
        <FloorMap
          tables={tables.map((t) => (t.id === draft?.id ? draft : t))}
          selected={selected?.id}
          now={r.now}
          onSelect={choose}
          onMove={choose}
        />
        {original && !draft && (
          <p className="notice">
            Bàn {original.code} · {labels[tableState(original, r.now)]} ·{' '}
            {tableTimer(original, r.now)}. Chỉ sửa khi bàn trống hoặc tạm ngưng.
            {original.session_id && (
              <Link to={'/phuc-vu/phien/' + original.session_id}>
                {' '}
                Xem phiên · {original.guest_count} khách
              </Link>
            )}
          </p>
        )}
        {selected && draft && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void a.run(async () => {
                await api(`/floor/tables/${selected.id}`, {
                  method: 'PATCH',
                  body: JSON.stringify({
                    capacity: selected.capacity,
                    revision: selected.revision,
                    shape: selected.shape,
                    location: selected.seat_location,
                    photo: selected.seat_photo,
                    x: selected.x,
                    y: selected.y,
                    rotation: selected.rotation,
                    bookable: selected.bookable,
                    mergeable: selected.mergeable,
                    inactive: selected.status === 'inactive',
                  }),
                });
                setSelected(null);
                await r.reload();
              });
            }}
          >
            <h3>
              Bàn {selected.code} · {labels[tableState(draft, r.now)]} {tableTimer(draft, r.now)}
            </h3>
            {selected.revision !== original?.revision && (
              <p role="alert" className="notice error">
                Bàn đã thay đổi. Hãy hủy chỉnh sửa và chọn lại bàn.
              </p>
            )}
            {conflict && (
              <p role="alert" className="notice error">
                Trùng vị trí bàn {conflict.code}. Hãy kéo sang chỗ khác.
              </p>
            )}
            <label>
              Kiểu bàn
              <select
                value={selected.shape}
                onChange={(e) => setSelected({ ...selected, shape: e.target.value })}
              >
                <option value="square">Vuông</option>
                <option value="rectangle">Chữ nhật</option>
                <option value="round">Tròn</option>
                <option value="counter">Quầy</option>
              </select>
            </label>
            <div className="form-grid">
              <label>
                Vị trí đặt trước
                <select
                  value={selected.seat_location}
                  onChange={(e) => setSelected({ ...selected, seat_location: e.target.value })}
                >
                  <option value="standard">Thông thường</option>
                  <option value="window">Cạnh cửa sổ</option>
                  <option value="private">Riêng tư</option>
                </select>
              </label>
              <label>
                Ảnh vị trí trong thư mục public
                <input
                  placeholder="/images/ban/A01.jpg"
                  maxLength={240}
                  value={selected.seat_photo}
                  onChange={(e) => setSelected({ ...selected, seat_photo: e.target.value })}
                />
              </label>
              {(['capacity', 'x', 'y', 'rotation'] as const).map((field, n) => (
                <label key={field}>
                  {['Sức chứa', 'Tọa độ X', 'Tọa độ Y', 'Góc xoay'][n]}
                  <input
                    type="number"
                    min={field === 'capacity' ? 1 : 0}
                    required
                    max={field === 'capacity' ? 30 : field === 'rotation' ? 360 : floorTile.limit}
                    value={selected[field]}
                    onChange={(e) =>
                      setSelected({
                        ...selected,
                        [field]: Math.min(
                          Number(e.target.max),
                          Math.max(0, Number(e.target.value)),
                        ),
                      })
                    }
                  />
                </label>
              ))}
            </div>
            <div className="actions">
              <label className="check">
                <input
                  type="checkbox"
                  checked={selected.bookable}
                  onChange={(e) => setSelected({ ...selected, bookable: e.target.checked })}
                />
                Cho đặt trước
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={selected.mergeable}
                  onChange={(e) => setSelected({ ...selected, mergeable: e.target.checked })}
                />
                Cho ghép bàn
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={selected.status === 'inactive'}
                  onChange={(e) =>
                    setSelected({ ...selected, status: e.target.checked ? 'inactive' : 'empty' })
                  }
                />
                Tạm ngưng
              </label>
              <button
                type="button"
                className="button ghost"
                disabled={a.busy}
                onClick={() => setSelected(null)}
              >
                Hủy
              </button>
              <button
                className="button"
                disabled={a.busy || !!conflict || selected.revision !== original?.revision}
              >
                Lưu cấu hình bàn
              </button>
            </div>
          </form>
        )}
      </section>
      <section className="card">
        <h2>Thiết bị tại bàn</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã / tên</th>
                <th>Mạng</th>
                <th>IP khai báo</th>
                <th>Bàn</th>
              </tr>
            </thead>
            <tbody>
              {devices.data?.devices.map((d) => (
                <tr key={d.id}>
                  <td>
                    {d.code} · {d.name}
                  </td>
                  <td>{d.network_name}</td>
                  <td>{d.declared_ip}</td>
                  <td>{d.table_code}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void a.run(async () => {
              const result = await post<{ warning: string | null }>('/floor/devices', device);
              await devices.reload();
              if (result.warning) window.alert(result.warning);
            });
          }}
        >
          <div className="form-grid">
            {(['code', 'name', 'network', 'ip'] as const).map((field, n) => (
              <label key={field}>
                {['Mã thiết bị', 'Tên thiết bị', 'Tên mạng', 'IP khai báo'][n]}
                <input
                  required
                  value={device[field]}
                  onChange={(e) => setDevice({ ...device, [field]: e.target.value })}
                />
              </label>
            ))}
            <label>
              Bàn
              <select
                required
                value={device.tableId}
                onChange={(e) => setDevice({ ...device, tableId: e.target.value })}
              >
                <option value="">Chọn bàn</option>
                {r.data?.tables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button className="button" disabled={a.busy}>
            Khai báo thiết bị
          </button>
          <p className="muted">IP chỉ là cấu hình, không cấp quyền nhân viên.</p>
        </form>
      </section>
    </>
  );
}
