import { PurchaseImport } from './PurchaseImport';
import { useState } from 'react';
import { useAuth } from '../../app/providers/auth';
import { money, time } from '../../services/api/client';
import { Form, Field, Grid, Pick, useDesk, choices, type Row } from './shared';
function Supplier({ r }: { r?: Row }) {
  return (
    <>
      <Field n="name" t="Nhà cung cấp" v={r?.name} />
      <Field n="contact" t="Liên hệ" v={r?.contact} />
      <Field n="rating" t="Đánh giá 1–5" type="number" min={1} max={5} v={r?.rating ?? 5} />
      <Field n="notes" t="Ghi chú" v={r?.notes} optional />
    </>
  );
}
export function Supply() {
  const { data: d, status, send } = useDesk('/supply'),
    buy = useAuth().user?.permissions.includes('buy.manage'),
    [n, set] = useState(1),
    [query, search] = useState('');
  if (!d) return status;
  const options = Object.fromEntries(
    d.ingredients.map((r: Row) => [r.id, r.name + ' · ' + r.unit]),
  );
  const match = (r: Row) =>
    (r.name + ' ' + (r.barcode ?? '') + ' ' + (r.batch ?? ''))
      .toLowerCase()
      .includes(query.toLowerCase());
  return (
    <div className="desk">
      <h1>Kho theo lô và mua hàng</h1>
      {status}
      <section>
        <h2>Hạn dùng trong 7 ngày và lô quá hạn</h2>
        <Grid
          rows={d.batches.filter((r: Row) => r.days !== null && r.days <= 7)}
          cols={{
            name: 'Nguyên liệu',
            batch: 'Lô',
            remaining: 'Còn',
            unit: 'Đơn vị',
            expiry: 'Hạn',
            days: 'Số ngày còn lại',
          }}
        />
        {!!d.waste.length && (
          <>
            <h3>Hao hụt vượt ngưỡng tuần</h3>
            <Grid rows={d.waste} cols={{ name: 'Nguyên liệu', lost: 'Hao hụt', unit: 'Đơn vị' }} />
          </>
        )}
      </section>
      {buy && (
        <>
          <details id="doi-tac" open={location.hash === '#doi-tac'}>
            <summary>Nhà cung cấp · {d.suppliers.length}</summary>
            <Form label="Thêm đối tác" submit={(f) => send({ ...f, action: 'supplier' })}>
              <Supplier />
            </Form>
            {d.suppliers.map((r: Row) => (
              <Form
                key={r.id + r.version}
                label="Cập nhật"
                submit={(f) => send({ ...f, action: 'rate', id: r.id, version: r.version })}
              >
                <Supplier r={r} />
              </Form>
            ))}
          </details>
          <details id="nhap" open={location.hash === '#nhap'}>
            <summary>Lập đơn mua</summary>
            {!!d.suppliers.length && <PurchaseImport data={d} send={send} />}
            <Grid
              rows={d.ingredients.filter((r: Row) => +r.suggested > 0)}
              cols={{
                name: 'Nguyên liệu',
                usable: 'Khả dụng',
                suggested: 'Gợi ý mua',
                unit: 'Đơn vị',
                avg_cost: 'Giá bình quân',
              }}
            />
            {d.suppliers.length && d.ingredients.length ? (
              <Form
                label="Đặt hàng"
                submit={(f) =>
                  send({
                    action: 'order',
                    supplier: f.supplier,
                    lines: Array.from({ length: n }, (_, i) =>
                      Object.fromEntries(
                        ['ingredient', 'quantity', 'unit', 'price', 'batch', 'expires'].map((k) => [
                          k,
                          f[k + i],
                        ]),
                      ),
                    ),
                  })
                }
              >
                <Pick n="supplier" t="Nhà cung cấp" options={choices(d.suppliers, 'name')} />
                {Array.from({ length: n }, (_, i) => (
                  <div className="desk-row" key={i}>
                    <Pick n={'ingredient' + i} t="Nguyên liệu" options={options} />
                    <Field n={'quantity' + i} t="Số lượng" type="number" step="any" />
                    <Pick
                      n={'unit' + i}
                      t="Đơn vị mua"
                      options={{ base: 'Đơn vị kho', kg: 'kg → g', l: 'lít → ml' }}
                    />
                    <Field n={'price' + i} t="Giá / đơn vị mua" type="number" step="any" />
                    <Field n={'batch' + i} t="Số lô" />
                    <Field n={'expires' + i} t="Hạn dùng" type="date" />
                  </div>
                ))}
                <button type="button" disabled={n >= 100} onClick={() => set(n + 1)}>
                  + Thêm dòng
                </button>
                {n > 1 && (
                  <button type="button" onClick={() => set(n - 1)}>
                    Bỏ dòng cuối
                  </button>
                )}
              </Form>
            ) : (
              <p>Thêm nhà cung cấp và nguyên liệu trước.</p>
            )}
          </details>
          <details open>
            <summary>Phiếu mua và công nợ · {d.orders.length}</summary>
            {d.orders.map((r: Row) => {
              const row = { id: r.id, version: r.version },
                received = r.status === 'received',
                due = r.total - r.paid;
              return (
                <details key={r.id + r.version}>
                  <summary>
                    {time(r.created_at)} · {r.name} · {money(r.total)} ·{' '}
                    {received
                      ? 'Còn nợ ' + money(due)
                      : r.status === 'ordered'
                        ? 'Chờ nhận'
                        : 'Đã hủy'}
                  </summary>
                  <h3>Phiếu mua · {r.id}</h3>
                  <p>
                    Nhà cung cấp {r.name} · Đã trả {money(r.paid)} ·{' '}
                    {received
                      ? due
                        ? 'Còn nợ ' + money(due)
                        : 'Đã thanh toán đủ'
                      : 'Chưa nhập kho'}
                  </p>
                  {received && <p>Nhập ngày {time(r.received_at)}</p>}
                  <button
                    onClick={(e) => {
                      const el = e.currentTarget.closest('details')!;
                      el.classList.add('print-one');
                      try {
                        window.print();
                      } finally {
                        el.classList.remove('print-one');
                      }
                    }}
                  >
                    In phiếu / Lưu PDF
                  </button>
                  {received && Number(r.paid) > 0 && (
                    <Grid
                      rows={d.payments.filter((p: Row) => p.purchase_id === r.id)}
                      cols={{ created_at: 'Trả lúc', display_name: 'Nhân viên', amount: 'Đã trả' }}
                    />
                  )}
                  <Grid
                    rows={d.lines.filter((l: Row) => l.purchase_id === r.id)}
                    cols={{
                      name: 'Hàng',
                      quantity: 'Số lượng',
                      unit: 'Đơn vị',
                      unit_price: 'Đơn giá',
                      returned: 'Trả',
                      batch: 'Lô',
                      expiry: 'Hạn',
                    }}
                    action={(l) =>
                      received && (
                        <Form
                          label="Trả hàng"
                          submit={(f) => send({ ...row, ...f, line: l.id, action: 'return' })}
                        >
                          <Field n="quantity" t={'Số ' + l.unit} type="number" step="any" />
                          <Field n="reason" t="Lý do" />
                        </Form>
                      )
                    }
                  />
                  {received && due > 0 && (
                    <Form
                      label="Ghi trả nợ"
                      password
                      submit={(f) => send({ ...row, ...f, action: 'pay' })}
                    >
                      <Field n="amount" t="Số tiền" type="number" min={1} max={due} />
                    </Form>
                  )}
                  {r.status === 'ordered' && (
                    <>
                      <button onClick={() => send({ ...row, action: 'receive' })}>
                        Nhận đủ và nhập kho
                      </button>
                      <button
                        onClick={() =>
                          confirm('Hủy đơn mua?') && send({ ...row, action: 'cancel' })
                        }
                      >
                        Hủy phiếu
                      </button>
                    </>
                  )}
                </details>
              );
            })}
          </details>
        </>
      )}
      <label>
        Tìm theo tên, mã vạch hoặc lô{' '}
        <input value={query} onChange={(e) => search(e.target.value)} />
      </label>
      <details>
        <summary>Thông tin nguyên liệu</summary>
        {d.ingredients.filter(match).map((r: Row) => (
          <details key={r.id + r.revision}>
            <summary>
              {r.name} · {r.usable} {r.unit} khả dụng · {r.location}
            </summary>
            {r.photo && (
              <img
                src={r.photo}
                loading="lazy"
                width={120}
                referrerPolicy="no-referrer"
                alt={r.name}
              />
            )}
            <Form
              label="Lưu"
              submit={(f) => send({ ...f, id: r.id, version: r.revision, action: 'describe' })}
            >
              {Object.entries({
                barcode: 'Mã vạch',
                category: 'Nhóm',
                location: 'Vị trí',
                photo: 'Ảnh HTTPS',
              }).map(([n, t]) => (
                <Field key={n} n={n} t={t} v={r[n]} optional />
              ))}
            </Form>
          </details>
        ))}
      </details>
      <section>
        <h2 id="kiem-ke">Kiểm kê từng lô</h2>
        <p>
          Bếp ưu tiên lô còn dùng được có hạn gần nhất. Số lượng và đơn giá tính theo đơn vị kho.
        </p>
        {d.batches.filter(match).map((r: Row) => (
          <details key={r.id + r.revision}>
            <summary>
              {r.name} · {r.batch} · {+r.remaining} {r.unit} · {r.expiry ?? 'Chưa ghi hạn'} ·{' '}
              {r.unit_price == null ? 'Thiếu giá' : r.unit_price + ' đ'}
            </summary>
            <p>
              Nhập {time(r.received_at)} · {r.supplier_name ?? 'Tồn đầu hoặc nhập trực tiếp'}
            </p>
            {buy && r.unit_price == null && (
              <Form
                label="Ghi giá gốc"
                submit={(f) =>
                  send({
                    ...f,
                    expires: f.expires || null,
                    id: r.id,
                    version: r.revision,
                    action: 'price',
                  })
                }
              >
                <Field n="price" type="number" t="Đơn giá" step="any" />
                <Field n="expires" type="date" t="Hạn dùng" optional />
              </Form>
            )}
            <Form
              label="Ghi kiểm kê"
              submit={(f) => send({ ...f, id: r.id, version: r.revision, action: 'count' })}
            >
              <Field n="quantity" type="number" t="Tồn thực tế" step="any" />
              <Field n="reason" t="Lý do" />
            </Form>
          </details>
        ))}
      </section>
      <section>
        <h2>Chênh lệch gần đây</h2>
        <Grid
          rows={d.counts.map((r: Row) => ({ ...r, diff: +(r.actual - r.expected).toFixed(6) }))}
          cols={{
            created_at: 'Ngày',
            name: 'Hàng',
            batch: 'Lô',
            expected: 'Sổ',
            actual: 'Đếm',
            diff: 'Chênh',
            unit: 'Đơn vị',
            reason: 'Lý do',
            display_name: 'Người ghi',
          }}
        />
      </section>
    </div>
  );
}
