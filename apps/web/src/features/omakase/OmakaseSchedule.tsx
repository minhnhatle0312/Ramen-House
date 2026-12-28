import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Feedback } from '../../components/feedback/Feedback';
import { money, post, time, normalize } from '../../services/api/client';
import { useResource, useAction } from '../../services/api/hooks';
import type { ContentData, FloorData } from '../../services/api/types';
import { kinds, minutes, useSchedule, type Slot, type Guest } from './schedule';

const states = { open: 'Đang mở', paused: 'Tạm dừng', cancelled: 'Đã hủy' };
const status: Record<string, string> = {
  confirmed: 'Đã xác nhận',
  pending: 'Chờ ghế',
  cancelled: 'Đã hủy',
  arrived: 'Đã tham gia',
  no_show: 'Vắng mặt',
};
export function OmakaseSchedule() {
  const r = useSchedule<{ slots: Slot[]; bookings: Guest[] }>('/omakase');
  const floor = useResource<FloorData>('/floor'),
    content = useResource<ContentData>('/public/content'),
    a = useAction();
  const [params] = useSearchParams();
  const [id, setId] = useState(params.get('slot') ?? ''),
    [template, setTemplate] = useState<Slot | null>(null),
    [search, setSearch] = useState(''),
    [history, setHistory] = useState(false);
  const counters =
    floor.data?.tables.filter(
      (t) => t.shape === 'counter' && t.bookable && t.status !== 'inactive',
    ) ?? [];
  const guests = r.data?.bookings ?? [];
  const slots = r.data?.slots ?? [];
  const matches = (g: Guest) =>
    normalize(g.customer_name + ' ' + g.contact).includes(normalize(search));
  const visible = slots.filter(
    (s) =>
      (history || (s.state !== 'cancelled' && Date.parse(s.end_at) > Date.now())) &&
      (!search || guests.some((g) => g.omakase_id === s.id && matches(g))),
  );
  const current = visible.find((s) => s.id === id) ?? visible[0];
  const list = guests.filter((g) => g.omakase_id === current?.id && matches(g));
  const defaults = content.data?.content;
  function change(path: string, body: object, confirm?: string) {
    if (confirm && !window.confirm(confirm)) return;
    void a.run(async () => {
      await post('/omakase/' + path, body);
      await r.reload();
    });
  }
  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">お任せ / QUẦY</p>
        <h1>Lịch Omakase</h1>
      </div>
      <Feedback error={r.error || floor.error || a.error} message={a.message} />
      <details className="card" id="create-omakase">
        <summary>Tạo suất Omakase</summary>
        {!counters.length ? (
          <p>Hãy cấu hình bàn kiểu quầy và bật đặt trước trong Quản trị mặt bằng.</p>
        ) : (
          <form
            className="omakase-form"
            key={(template?.id ?? 'new') + String(!!defaults)}
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget,
                f = new FormData(form);
              void a.run(async () => {
                const { id } = await post<{ id: string }>('/omakase', {
                  tableId: f.get('tableId'),
                  kind: f.get('kind'),
                  packageName: f.get('packageName'),
                  chef: f.get('chef'),
                  menu: f.get('menu'),
                  price: Number(f.get('price')),
                  policy: f.get('policy'),
                  capacity: Number(f.get('capacity')),
                  duration: Number(f.get('duration')),
                  startAt: f.get('startAt') + ':00+07:00',
                });
                setId(id);
                setSearch('');
                setHistory(false);
                form.reset();
                setTemplate(null);
                form.closest('details')?.removeAttribute('open');
                await r.reload();
              }, 'Đã mở suất Omakase.');
            }}
          >
            <label>
              Dùng lại gói đã tạo
              <select
                value={template?.id ?? ''}
                onChange={(e) => setTemplate(slots.find((s) => s.id === e.target.value) ?? null)}
              >
                <option value="">Gói mới</option>
                {slots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {kinds[s.experience_kind]} · {s.package_name} · {s.chef} · {time(s.start_at)}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-grid">
              <label>
                Loại trải nghiệm
                <select name="kind" defaultValue={template?.experience_kind ?? 'omakase'}>
                  {Object.entries(kinds).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Tên gói
                <input
                  name="packageName"
                  minLength={2}
                  maxLength={100}
                  required
                  defaultValue={template?.package_name}
                />
              </label>
              <label>
                Đầu bếp
                <input
                  name="chef"
                  list="chefs"
                  required
                  minLength={2}
                  maxLength={120}
                  defaultValue={template?.chef}
                />
              </label>
              <datalist id="chefs">
                {[...new Set(slots.map((s) => s.chef))].map((chef) => (
                  <option key={chef} value={chef} />
                ))}
              </datalist>
              <label>
                Giờ bắt đầu · Việt Nam
                <input name="startAt" type="datetime-local" required />
              </label>
              <label>
                Thời lượng (phút)
                <input
                  name="duration"
                  type="number"
                  min={30}
                  max={240}
                  required
                  defaultValue={template ? minutes(template) : (defaults?.omakaseDuration ?? 90)}
                />
              </label>
              <label>
                Quầy
                <select name="tableId" required defaultValue={template?.table_id}>
                  {counters.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} · {t.area_name} · {t.capacity} ghế
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Số ghế tối đa
                <input
                  name="capacity"
                  type="number"
                  required
                  min={1}
                  max={30}
                  defaultValue={template?.capacity ?? counters[0]?.capacity}
                />
              </label>
              <label>
                Giá mỗi khách (₫)
                <input
                  name="price"
                  type="number"
                  required
                  min={0}
                  max={1000000000}
                  defaultValue={template?.price ?? defaults?.omakasePrice}
                />
              </label>
            </div>
            <label>
              Thực đơn theo mùa
              <textarea
                name="menu"
                minLength={2}
                maxLength={3000}
                required
                defaultValue={template?.seasonal_menu ?? defaults?.seasonalMenu}
              />
            </label>
            <label>
              Chính sách cọc và hoàn cọc
              <textarea
                name="policy"
                required
                minLength={2}
                maxLength={1000}
                defaultValue={template?.deposit_policy}
                placeholder="Ghi rõ nếu không yêu cầu cọc"
              />
            </label>
            <p>
              Bắt đầu từ 11:00 đến trước 21:00. Quán giữ toàn bộ quầy trong suất và thêm 15 phút
              dọn.
            </p>
            <button className="button" disabled={a.busy}>
              Mở đặt ghế
            </button>
          </form>
        )}
      </details>
      <div className="filters">
        <label>
          Tìm khách
          <input
            type="search"
            placeholder="Tên hoặc số liên hệ"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="check">
          <input type="checkbox" checked={history} onChange={(e) => setHistory(e.target.checked)} />
          Bao gồm lịch sử
        </label>
        <button className="button outline" onClick={() => void r.reload()}>
          Làm mới
        </button>
      </div>
      {current ? (
        <section className="card omakase-form">
          <label>
            Chọn suất
            <select value={current.id} onChange={(e) => setId(e.target.value)}>
              {visible.map((s) => (
                <option key={s.id} value={s.id}>
                  {time(s.start_at)} · {s.counter} · {kinds[s.experience_kind]} · {s.package_name} ·{' '}
                  {states[s.state]}
                </option>
              ))}
            </select>
          </label>
          <h2>
            {kinds[current.experience_kind]} · {current.package_name} · {current.chef}
          </h2>
          <p>
            {time(current.start_at)} – {time(current.end_at)} · {money(current.price)} / khách ·
            Quầy {current.counter} · Còn {current.available.length}/{current.capacity} ghế
          </p>
          <p className="omakase-copy">{current.seasonal_menu}</p>
          <p>Đặt cọc · {current.deposit_policy}</p>
          {current.state !== 'cancelled' && Date.parse(current.start_at) > Date.now() && (
            <div className="actions">
              <button
                className="button outline"
                disabled={a.busy}
                onClick={() =>
                  change(current.id + '/state', {
                    state: current.state === 'open' ? 'paused' : 'open',
                  })
                }
              >
                {current.state === 'open' ? 'Tạm dừng nhận khách' : 'Mở lại'}
              </button>
              <button
                className="button ghost"
                disabled={a.busy}
                onClick={() =>
                  change(
                    current.id + '/state',
                    { state: 'cancelled' },
                    'Hủy suất và giải phóng quầy?',
                  )
                }
              >
                Hủy suất
              </button>
            </div>
          )}
          <h3>
            {list.length} nhóm ·{' '}
            {list.filter((g) => g.status === 'arrived').reduce((sum, g) => sum + g.guest_count, 0)}{' '}
            khách đã tham gia
          </h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Khách</th>
                  <th>Ghế</th>
                  <th>Ăn uống</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {list.map((g) => {
                  const update = (next: string) =>
                    change(
                      current.id + '/guests/' + g.id,
                      { status: next, version: g.version },
                      g.customer_name + ' · ' + status[next] + '?',
                    );
                  return (
                    <tr key={g.id}>
                      <td>
                        {g.customer_name} · {g.guest_count} khách<small>{g.contact}</small>
                      </td>
                      <td>{g.seat_numbers.join(', ') || '—'}</td>
                      <td>
                        {g.avoid_ingredients && <strong>Cần tránh · {g.avoid_ingredients}</strong>}
                        <p>{g.notes}</p>
                      </td>
                      <td>
                        {g.ticket && '#' + g.ticket + ' · '}
                        {g.status === 'pending' && g.offer_until
                          ? 'Mời đến ' + time(g.offer_until)
                          : status[g.status]}
                      </td>
                      <td>
                        <div className="actions">
                          {g.status === 'confirmed' && (
                            <>
                              <button
                                className="button"
                                disabled={
                                  a.busy ||
                                  Date.now() < Date.parse(current.start_at) - 1800000 ||
                                  Date.now() >= Date.parse(current.end_at)
                                }
                                onClick={() => update('arrived')}
                              >
                                Đã đến
                              </button>
                              <button
                                className="button outline"
                                disabled={a.busy || Date.now() < Date.parse(current.start_at)}
                                onClick={() => update('no_show')}
                              >
                                Vắng
                              </button>
                            </>
                          )}
                          {['pending', 'confirmed'].includes(g.status) && (
                            <button
                              className="button ghost"
                              disabled={a.busy}
                              onClick={() => update('cancelled')}
                            >
                              Hủy lịch
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <p className="notice">Chưa có suất phù hợp.</p>
      )}
    </>
  );
}
