import { useState } from 'react';
import { Field, Form, Grid, Pick, today, useDesk, QR, type Row } from './shared';
import { tierCols, offersCols } from './Members';
export function Security() {
  const { data: d, status, send, result, clear } = useDesk('/security');
  if (!d) return status;
  const action = d.enabled ? 'disable' : result.uri ? 'enable' : 'start';
  return (
    <div className="desk">
      <h1>Trung tâm bảo mật</h1>
      {status}
      <section>
        {d.log.some(
          (r: Row) => r.unfamiliar && Date.parse(r.created_at) > Date.now() - 86400000,
        ) && (
          <p role="alert">
            Có đăng nhập từ thiết bị hoặc mạng mới trong 24 giờ qua. Nếu không nhận ra, hãy thu hồi
            phiên và đổi mật khẩu.
          </p>
        )}
        <h2>Xác thực hai lớp · {d.enabled ? 'Đang bật' : 'Đang tắt'}</h2>
        {result.recovery && (
          <>
            <p>
              Lưu mã dự phòng ngay. Khi dùng mã này để đăng nhập, bạn cần thiết lập lại xác thực hai
              lớp.
            </p>
            <code>{result.recovery}</code>
            <button onClick={clear}>Đã lưu</button>
          </>
        )}
        {result.uri && (
          <>
            <p>Quét mã bằng ứng dụng xác thực hoặc nhập khóa trong 10 phút.</p>
            <QR url={result.uri} />
            <code>{result.secret}</code>
          </>
        )}
        <Form
          password
          label={
            action === 'start' ? 'Tạo khóa' : action === 'enable' ? 'Bật xác thực' : 'Tắt xác thực'
          }
          submit={(f) => send({ ...f, action })}
        >
          {action !== 'start' && <Field type="password" n="otp" t="Mã xác thực" />}
        </Form>
      </section>
      <section>
        <h2>Thiết bị</h2>
        <Grid
          rows={d.sessions}
          cols={{ device: 'Thiết bị', created_at: 'Đăng nhập', expires_at: 'Hết hạn' }}
          action={(r) =>
            r.own ? (
              'Máy này'
            ) : (
              <Form
                label="Thu hồi"
                password
                submit={(f) => send({ ...f, id: r.id, action: 'revoke' })}
              />
            )
          }
        />
        <Form
          password
          label="Đăng xuất các máy khác"
          submit={(f) => send({ ...f, action: 'others' })}
        />
      </section>
      <section>
        <h2>Lịch sử đăng nhập</h2>
        <Grid
          rows={d.log}
          cols={{
            created_at: 'Thời gian',
            device: 'Thiết bị',
            success: 'Thành công',
            different: 'Khác mạng hiện tại',
            unfamiliar: 'Đăng nhập lạ',
          }}
        />
      </section>
    </div>
  );
}
export function CRM() {
  const { data: d, status } = useDesk('/crm/members'),
    [q, set] = useState('');
  if (!d) return status;
  return (
    <div className="desk">
      <h1>Khách hàng</h1>
      {status}
      <section>
        <label>
          Tìm khách đã đăng ký <input value={q} onChange={(e) => set(e.target.value)} />
        </label>
        <Grid
          rows={d.rows.filter((r: Row) =>
            (r.display_name + ' ' + (r.email ?? '')).toLowerCase().includes(q.trim().toLowerCase()),
          )}
          cols={{
            display_name: 'Khách',
            email: 'Email liên hệ',
            consent: 'Nhận tin',
            visits: 'Lượt ghé',
            balance: 'Điểm',
            earned: 'Đã tích',
            score: 'Điểm khảo sát',
          }}
        />
      </section>
      <section>
        <h2>Khảo sát gần đây</h2>
        <Grid rows={d.surveys} cols={{ created_at: 'Ngày', score: 'Điểm', comment: 'Góp ý' }} />
      </section>
    </div>
  );
}
export function Offers() {
  const { data: d, status, send, result, clear } = useDesk('/crm/offers');
  if (!d) return status;
  return (
    <div className="desk">
      <h1>Hạng và ưu đãi</h1>
      {status}
      {result.secret && (
        <section>
          Giao mã thẻ này cho khách ngay. Chỉ hiển thị một lần.<code>{result.secret}</code>
          <button onClick={clear}>Đã giao</button>
        </section>
      )}
      <details id="hang" open={location.hash === '#hang'}>
        <summary>Chính sách hạng</summary>
        <Grid rows={d.tiers} cols={tierCols} />
        {d.tiers.map((r: Row) => (
          <Form
            key={r.rank + '-' + r.version}
            label={'Lưu hạng ' + r.rank}
            submit={(f) => send({ ...f, action: 'tier', version: r.version, rank: r.rank })}
          >
            <Field n="name" t="Tên" v={r.name} />
            <Field n="minimum" type="number" t="Tối thiểu" v={r.minimum} />
            <label>
              <input type="checkbox" name="priority" defaultChecked={r.booking_priority} />
              Ưu tiên đặt bàn
            </label>
            <Field n="discount" type="number" t="Giảm %" v={r.discount} max={100} />
            <Field n="benefit" t="Quyền lợi" v={r.benefit} optional />
          </Form>
        ))}
      </details>
      <section>
        <h2>Voucher</h2>
        <Grid
          rows={d.vouchers}
          cols={{ ...offersCols, expiry: 'Hết hạn', quota: 'Hạn mức', used: 'Đã dùng' }}
          action={(r) => (
            <button
              onClick={() =>
                send({ action: 'toggle', code: r.code, active: !r.active, version: r.version })
              }
            >
              {r.active ? 'Tạm dừng' : 'Bật'}
            </button>
          )}
        />
        <Form
          label="Tạo ưu đãi"
          submit={(f) => send({ ...f, action: 'create', days: f.days.split(',').map(Number) })}
        >
          <Field n="code" t="Mã" />
          <Pick
            n="kind"
            t="Loại"
            options={{
              percent: 'Phần trăm',
              fixed: 'Giảm tiền',
              topping: 'Topping',
              trio: 'Combo ba món',
            }}
          />
          <Pick
            n="audience"
            t="Đối tượng"
            options={{
              all: 'Mọi thành viên',
              birthday: 'Sinh nhật',
              new: 'Khách mới',
              return: 'Quay lại',
            }}
          />
          <Field n="days" t="Ngày trong tuần (T2 = 1)" v="1,2,3,4,5,6,7" />
          {Object.entries({
            value: ['Giá trị', 5],
            rank: ['Từ hạng', 1],
            minimum: ['Đơn tối thiểu', 0],
            start: ['Từ giờ', 0],
            end: ['Trước giờ', 24],
            quota: ['Tổng lượt', 100],
            per: ['Lượt mỗi khách', 1],
          }).map(([n, [t, v]]) => (
            <Field key={n} n={n} t={String(t)} v={v} type="number" />
          ))}
          <Field n="starts" t="Bắt đầu" type="date" v={today()} />
          <Field n="ends" t="Kết thúc" type="date" v={today(30)} />
        </Form>
      </section>
      <section>
        <h2>Thẻ quà tặng</h2>
        <Form password label="Phát hành" submit={(f) => send({ ...f, action: 'gift' })}>
          <Field n="value" t="Mệnh giá" type="number" min={1} />
          <Field n="ends" type="date" t="Hạn thẻ" v={today(365)} />
        </Form>
        <Grid
          rows={d.cards}
          cols={{ suffix: 'Đuôi thẻ', issued: 'Mệnh giá', balance: 'Còn lại', expires: 'Hạn dùng' }}
        />
      </section>
    </div>
  );
}
