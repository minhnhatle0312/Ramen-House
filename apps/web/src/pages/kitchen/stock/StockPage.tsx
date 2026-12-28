import { useRef, useState } from 'react';
import { useAuth } from '../../../app/providers/auth';
import { useResource, useAction } from '../../../services/api/hooks';
import { post, time } from '../../../services/api/client';
import { Feedback } from '../../../components/feedback/Feedback';
export interface Ingredient {
  revision: number;
  id: string;
  code: string;
  name: string;
  unit: string;
  on_hand: string;
  held: string;
  available: string;
  warning_threshold: string;
}
interface StockData {
  ingredients: Ingredient[];
  movements: {
    id: string;
    name: string;
    unit: string;
    kind: string;
    on_hand_delta: string;
    held_delta: string;
    reason: string;
    created_at: string;
    actor_name: string;
  }[];
}
export function StockPage() {
  const r = useResource<StockData>('/inventory'),
    a = useAction(),
    { user } = useAuth(),
    key = useRef(crypto.randomUUID());
  const [id, setId] = useState(''),
    [revision, setRevision] = useState<number>(),
    [kind, setKind] = useState('receipt'),
    [quantity, setQuantity] = useState(0),
    [reason, setReason] = useState(''),
    [show, setShow] = useState(false),
    [name, setName] = useState(''),
    [code, setCode] = useState(''),
    [unit, setUnit] = useState('g'),
    [threshold, setThreshold] = useState(0);
  function changed() {
    key.current = crypto.randomUUID();
  }
  return (
    <>
      <div className="page-heading row between">
        <div>
          <p className="eyebrow">ĐỦ NGUYÊN LIỆU, TRỌN VẸN MỖI PHẦN</p>
          <h1>Kho nguyên liệu</h1>
        </div>
        {user?.permissions.includes('menu.manage') && (
          <button className="button outline" onClick={() => setShow(!show)}>
            Thêm nguyên liệu
          </button>
        )}
      </div>
      <Feedback error={r.error || a.error} message={a.message} />
      {show && (
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            void a.run(async () => {
              await post('/inventory/ingredients', {
                code,
                name,
                unit,
                warningThreshold: threshold,
              });
              setShow(false);
              await r.reload();
            });
          }}
        >
          <div className="form-grid">
            <label>
              Mã
              <input required value={code} onChange={(e) => setCode(e.target.value)} />
            </label>
            <label>
              Tên
              <input required value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              Đơn vị gốc
              <select value={unit} onChange={(e) => setUnit(e.target.value)}>
                {['g', 'ml', 'cái', 'phần'].map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </label>
            <label>
              Ngưỡng cảnh báo
              <input
                type="number"
                min={0}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
              />
            </label>
          </div>
          <button className="button" disabled={a.busy}>
            Lưu nguyên liệu
          </button>
        </form>
      )}
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nguyên liệu</th>
              <th>Tồn thực tế</th>
              <th>Đã giữ</th>
              <th>Khả dụng</th>
              <th>Ngưỡng</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {r.data?.ingredients.map((i) => (
              <tr key={i.id}>
                <td>
                  <strong>{i.name}</strong>
                  <small>
                    {i.code} · {i.unit}
                  </small>
                </td>
                <td>{Number(i.on_hand)}</td>
                <td>{Number(i.held)}</td>
                <td>
                  <span
                    className={
                      'badge ' +
                      (Number(i.available) <= Number(i.warning_threshold) ? 'warning' : 'green')
                    }
                  >
                    {Number(i.available)}
                  </span>
                </td>
                <td>{Number(i.warning_threshold)}</td>
                <td>
                  <button
                    className="button ghost"
                    onClick={() => {
                      setId(i.id);
                      setRevision(i.revision);
                      changed();
                    }}
                  >
                    Ghi phiếu
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          void a.run(async () => {
            await post(
              '/inventory/movements',
              { ingredientId: id, revision, kind, quantity, reason },
              key.current,
            );
            changed();
            setQuantity(0);
            setReason('');
            await r.reload();
          });
        }}
      >
        <h2>Ghi nhận biến động</h2>
        <div className="form-grid">
          <label>
            Nguyên liệu
            <select
              required
              value={id}
              onChange={(e) => {
                setId(e.target.value);
                setRevision(r.data?.ingredients.find((x) => x.id === e.target.value)?.revision);
                changed();
              }}
            >
              <option value="">Chọn nguyên liệu</option>
              {r.data?.ingredients.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.unit})
                </option>
              ))}
            </select>
          </label>
          <label>
            Loại phiếu
            <select
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                changed();
              }}
            >
              <option value="receipt">Nhập kho</option>
              <option value="waste">Hao hụt tồn kho</option>
              <option value="stocktake">Kiểm kê: tồn thực tế mới</option>
            </select>
          </label>
          <label>
            Lượng theo đơn vị gốc
            <input
              type="number"
              min={0}
              step="0.001"
              required
              value={quantity}
              onChange={(e) => {
                setQuantity(Number(e.target.value));
                changed();
              }}
            />
          </label>
          <label>
            Lý do / chứng từ
            <input
              required
              minLength={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                changed();
              }}
            />
          </label>
        </div>
        <button className="button" disabled={a.busy}>
          Ghi phiếu kho
        </button>
      </form>
      <section className="card">
        <h2>Biến động gần đây</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Nguyên liệu</th>
                <th>Loại</th>
                <th>Tồn +/−</th>
                <th>Giữ +/−</th>
                <th>Người ghi</th>
              </tr>
            </thead>
            <tbody>
              {r.data?.movements.map((m) => (
                <tr key={m.id}>
                  <td>{time(m.created_at)}</td>
                  <td>{m.name}</td>
                  <td>
                    {m.kind}
                    <small>{m.reason}</small>
                  </td>
                  <td>{Number(m.on_hand_delta)}</td>
                  <td>{Number(m.held_delta)}</td>
                  <td>{m.actor_name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
