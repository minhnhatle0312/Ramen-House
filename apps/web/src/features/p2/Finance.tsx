import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/auth';
import { Field, Form, Grid, Pick, today, useDesk, type Row } from './shared';
export function checkout(form: HTMLFormElement, lines: Row[]) {
  const f = new FormData(form),
    split = f.get('split');
  return {
    split,
    serviceFee: Number(f.get('serviceFee')),
    packing: Number(f.get('packing')),
    adjustment: Number(f.get('adjustment')),
    reason: f.get('reason') || '',
    people: f.getAll('person'),
    member: f.get('member') || '',
    voucher: f.get('voucher') || '',
    gift: f.get('gift') || '',
    points: Number(f.get('points')),
    shares:
      split === 'item' ? lines.map((l) => ({ id: l.id, owners: f.getAll(l.id).map(Number) })) : [],
  };
}
export function Split({ lines, cash }: { lines: Row[]; cash: boolean }) {
  const canAdjust = useAuth().user?.permissions.includes('offers.manage');
  const [mode, set] = useState('single'),
    [n, count] = useState(2);
  return (
    <div className="desk-row">
      {cash && (
        <>
          <Field n="member" t="Mã thành viên" optional />
          <Field n="points" t="Điểm đổi" type="number" v={0} />
          <Field n="voucher" t="Voucher" optional />
          <Field n="gift" t="Thẻ quà tặng" optional />
          <details>
            <summary>Phụ phí và điều chỉnh</summary>
            <Field n="serviceFee" type="number" t="Phí dịch vụ" v={0} />
            <Field n="packing" type="number" t="Phí đóng gói" v={0} />
            {canAdjust && <Field n="adjustment" type="number" t="Giảm thủ công" v={0} />}
            <Field n="reason" t="Lý do ghi trên hóa đơn" optional />
          </details>
        </>
      )}
      <label>
        Chia tiền
        <select name="split" value={mode} onChange={(e) => set(e.target.value)}>
          <option value="single">Cả bàn</option>
          <option value="equal">Chia đều</option>
          <option value="item">Theo từng suất</option>
        </select>
      </label>
      {mode !== 'single' && (
        <>
          <label>
            Số người
            <input
              type="number"
              min={2}
              max={40}
              required
              value={n || ''}
              onChange={(e) => count(Math.min(40, Math.max(0, Math.floor(+e.target.value))))}
            />
          </label>
          {Array.from({ length: n }, (_, i) => (
            <Field key={i} n="person" t={'Tên người ' + (i + 1)} v={'Khách ' + (i + 1)} />
          ))}
          {mode === 'item' &&
            lines.flatMap((l) =>
              Array.from({ length: l.billed_quantity }, (_, j) => (
                <Pick
                  key={l.id + j}
                  n={l.id}
                  t={l.name_snapshot + ' #' + (j + 1)}
                  options={Object.fromEntries(
                    Array.from({ length: n }, (_, i) => [i, 'Người ' + (i + 1)]),
                  )}
                />
              )),
            )}
        </>
      )}
    </div>
  );
}
export function Refund({ id }: { id: string }) {
  const { send, status } = useDesk('/finance');
  return (
    <div className="desk no-print">
      {status}
      <details>
        <summary>Yêu cầu hoàn tiền</summary>
        <p>Cần người khác duyệt. Hoàn tiền mặt trước, phần còn lại trả về thẻ.</p>
        <Form label="Gửi duyệt" password submit={(f) => send({ ...f, id }, '/finance/request')}>
          <Field
            n="amount"
            t="Số tiền · nhập 0 để hoàn quyền lợi cho đơn không thu tiền hoặc thẻ"
            type="number"
            min={0}
          />
          <Field n="reason" t="Lý do" />
        </Form>
        <Link to="/thu-ngan/doi-soat">Theo dõi yêu cầu</Link>
      </details>
    </div>
  );
}
export function Finance() {
  const [day, set] = useState(today()),
    { user } = useAuth(),
    { data: d, send, status } = useDesk('/finance?day=' + day);
  if (!d) return status;
  return (
    <div className="desk">
      <h1>Thu ngân và đối soát</h1>
      {status}
      {user?.permissions.includes('payment.collect') && (
        <section>
          <h2>Bàn đang mở</h2>
          <div className="desk-row">
            {d.sessions.map((s: Row) => (
              <Link className="button" key={s.id} to={'/thu-ngan/phien/' + s.id}>
                {s.codes}
              </Link>
            ))}
            <Link to="/thu-ngan/lich-su">Hóa đơn đã thu</Link>
          </div>
        </section>
      )}
      <section>
        <h2>Hoàn tiền</h2>
        <Grid
          rows={d.requests}
          cols={{
            invoice_number: 'Hóa đơn',
            is_simulated: 'Mô phỏng',
            created_at: 'Gửi lúc',
            display_name: 'Người gửi',
            amount: 'Số tiền',
            reason: 'Lý do',
            status: 'Trạng thái',
          }}
          action={(r) =>
            r.status === 'pending' &&
            user?.permissions.includes('refund.approve') &&
            user.id !== r.requested_by && (
              <Form
                password
                label="Xác nhận"
                submit={(f) =>
                  send(
                    { id: r.id, password: f.password, approve: f.choice === 'yes' },
                    '/finance/decide',
                  )
                }
              >
                <Pick n="choice" t="Quyết định" options={{ no: 'Từ chối', yes: 'Duyệt hoàn' }} />
              </Form>
            )
          }
        />
      </section>
      {!!d.totals.length && (
        <section>
          <h2>Đối soát</h2>
          <label>
            Ngày kinh doanh{' '}
            <input
              type="date"
              value={day}
              onChange={(e) => e.target.value && set(e.target.value)}
            />
          </label>
          <Grid
            key={day}
            rows={d.totals.map((r: Row) => ({
              ...r,
              diff: r.counted == null ? null : r.counted - r.expected,
            }))}
            cols={{
              method: 'Nguồn',
              expected: 'Hệ thống',
              counted: 'Thực đếm',
              diff: 'Lệch',
              notes: 'Ghi chú',
            }}
            action={(r) =>
              r.recorded != null && Number(r.recorded) === Number(r.expected) ? (
                'Đã chốt'
              ) : (
                <Form
                  label="Chốt"
                  password
                  submit={(f) =>
                    send(
                      { ...f, day, method: r.method, expected: Number(r.expected) },
                      '/finance/close',
                    )
                  }
                >
                  <Field n="counted" type="number" min={-1e12} t="Thực đếm" />
                  <Field n="notes" t="Lý do lệch" optional />
                </Form>
              )
            }
          />
          <Grid
            title="Giao dịch"
            rows={d.transactions}
            cols={{
              confirmed_at: 'Thời gian',
              kind: 'Loại giao dịch',
              invoice_number: 'Hóa đơn',
              display_name: 'Thu ngân',
              method: 'Nguồn',
              amount: 'Số tiền',
            }}
          />
        </section>
      )}
    </div>
  );
}
