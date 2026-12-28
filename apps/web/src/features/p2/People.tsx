import { roles, roleLabels } from '@nhatlee/contracts';
import { Field, Form, Pick, Grid, usePeriod, useDesk, choices, type Row } from './shared';

const stamp = (s: string) => new Date(s + ':00+07:00').toISOString();
export function People() {
  const { query, filter } = usePeriod(),
    { data: d, status, send } = useDesk('/people' + query);
  if (!d) return status;
  const options = choices(d.staff),
    pay = d.staff.flatMap((s: Row) => {
      const shifts: Row[] = d.roster.filter((r: Row) => r.user_id === s.id && r.checked_out);
      const sum = (k: string) => shifts.reduce((n, r) => n + Number(r[k]), 0);
      return shifts.length
        ? [
            {
              name: s.display_name,
              count: shifts.length,
              early: shifts.filter((r) => Date.parse(r.checked_out) < Date.parse(r.ends)).length,
              extra: (
                shifts.reduce(
                  (n, r) =>
                    n +
                    Math.max(0, Date.parse(r.checked_out) - Date.parse(r.ends)) +
                    Math.max(0, Date.parse(r.starts) - Date.parse(r.checked_in)),
                  0,
                ) / 3600000
              ).toFixed(2),
              hours: sum('hours').toFixed(2),
              bonus: sum('bonus'),
              advance: sum('advance'),
              due: sum('due'),
              late: shifts.filter((r) => Date.parse(r.checked_in) > Date.parse(r.starts)).length,
            },
          ]
        : [];
    });
  return (
    <div className="desk">
      <h1>Lịch làm và chấm công</h1>
      {status}
      {filter}
      {d.manage && (
        <details>
          <summary>Xếp ca · giờ Việt Nam</summary>
          <Form
            label="Tạo ca"
            submit={(f) =>
              send({
                ...f,
                action: 'schedule',
                user: f.user || null,
                starts: stamp(f.starts),
                ends: stamp(f.ends),
              })
            }
          >
            <Pick n="user" t="Nhân viên" options={{ '': 'Để trống cho nhận ca', ...options }} />
            <Field n="job" t="Vị trí" />
            <Field n="starts" t="Bắt đầu" type="datetime-local" />
            <Field n="ends" t="Kết thúc" type="datetime-local" />
          </Form>
        </details>
      )}
      <section>
        <h2>Ca trong kỳ</h2>
        <p>Cho phép vào ca sớm tối đa 15 phút. Chấm công độc lập với ca thu ngân.</p>
        <Grid
          title="Bảng công"
          rows={d.roster}
          cols={{
            display_name: 'Người làm',
            job: 'Vị trí',
            starts: 'Bắt đầu',
            ends: 'Kết thúc',
            checked_in: 'Vào',
            checked_out: 'Ra',
            hours: 'Giờ',
            hourly: 'Đơn giá',
            due: 'Thực lĩnh',
          }}
          action={(r) => {
            const ref = { id: r.id, version: r.version },
              own = r.user_id === d.uid;
            if (!r.user_id)
              return <button onClick={() => send({ ...ref, action: 'claim' })}>Nhận ca</button>;
            if (r.checked_out)
              return (
                d.manage && (
                  <details key={r.version}>
                    <summary>Thưởng và tạm ứng</summary>
                    <Form
                      password
                      label="Lưu"
                      submit={(f) => send({ ...f, ...ref, action: 'payroll' })}
                    >
                      <Field n="bonus" t="Thưởng" type="number" v={r.bonus} />
                      <Field n="advance" t="Tạm ứng" type="number" v={r.advance} />
                    </Form>
                  </details>
                )
              );
            if (!own) return null;
            if (r.checked_in)
              return <button onClick={() => send({ ...ref, action: 'out' })}>Ra ca</button>;
            return (
              <>
                <button onClick={() => send({ ...ref, action: 'in' })}>Vào ca</button>
                <details>
                  <summary>Xin nghỉ / đổi ca</summary>
                  <Form
                    label="Gửi"
                    submit={(f) =>
                      send({ ...f, ...ref, substitute: f.substitute || null, action: 'leave' })
                    }
                  >
                    <Pick
                      n="substitute"
                      t="Thay ca"
                      options={{
                        '': 'Xin nghỉ',
                        ...choices(d.staff.filter((x: Row) => x.id !== d.uid)),
                      }}
                    />
                    <Field n="reason" t="Lý do" />
                  </Form>
                </details>
              </>
            );
          }}
        />
      </section>
      <details>
        <summary>Đơn nghỉ và đổi ca</summary>
        <Grid
          rows={d.requests}
          cols={{
            display_name: 'Nhân viên',
            starts: 'Ca',
            reason: 'Lý do',
            replacement: 'Người thay',
            status: 'Trạng thái',
          }}
          action={(r) =>
            d.manage &&
            r.status === 'pending' &&
            r.requested_by !== d.uid &&
            [true, false].map((approve) => (
              <button
                key={String(approve)}
                onClick={() => send({ id: r.id, approve, action: 'decide' })}
              >
                {approve ? 'Duyệt' : 'Từ chối'}
              </button>
            ))
          }
        />
      </details>
      <section>
        <h2 id="luong">Bảng lương theo ca đã kết thúc</h2>
        <Grid
          title="Bảng lương"
          rows={pay}
          cols={{
            name: 'Nhân viên',
            count: 'Ca',
            hours: 'Giờ',
            late: 'Vào trễ',
            early: 'Về sớm',
            extra: 'Giờ ngoài lịch',
            bonus: 'Thưởng',
            advance: 'Ứng',
            due: 'Thực lĩnh',
          }}
        />
      </section>
      {(d.manage || d.admin) && (
        <details>
          <summary>Hồ sơ và quyền theo nhân viên</summary>
          {d.staff.map((r: Row) => {
            const ref = { id: r.id, version: r.version };
            return (
              <details key={r.id + r.version}>
                <summary>
                  {r.display_name} · {r.position_name || r.role_code}
                </summary>
                {d.manage && (
                  <Form
                    password
                    label="Lưu hồ sơ"
                    submit={(f) => send({ ...ref, ...f, action: 'profile' })}
                  >
                    <Field n="phone" t="Điện thoại" v={r.phone} optional />
                    <Field n="position" t="Chức danh" v={r.position_name} />
                    <Field n="hourly" t="Lương giờ" type="number" v={r.hourly ?? 0} />
                  </Form>
                )}
                {d.admin && r.id !== d.uid && r.role_code !== 'admin' && (
                  <>
                    <p>
                      Đang có ·{' '}
                      {d.permissions
                        .filter((x: Row) => r.effective.includes(x.code))
                        .map((x: Row) => x.name)
                        .join(', ')}
                    </p>
                    <Form
                      password
                      label="Cập nhật quyền và thu hồi phiên"
                      submit={(f) =>
                        send({
                          ...ref,
                          password: f.password,
                          action: 'access',
                          roles: roles.filter((k) => f[k] === true),
                          overrides: Object.fromEntries(
                            Object.entries(f)
                              .filter(([k, v]) => k.includes('.') && v !== 'auto')
                              .map(([k, v]) => [k, v === 'allow']),
                          ),
                        })
                      }
                    >
                      {roles
                        .filter((k) => k !== 'admin' && k !== r.role_code)
                        .map((k) => (
                          <label key={k}>
                            <input type="checkbox" name={k} defaultChecked={r.roles.includes(k)} />
                            {roleLabels[k]}
                          </label>
                        ))}
                      {d.permissions
                        .filter((p: Row) => !['users.manage', 'shift.own'].includes(p.code))
                        .map((p: Row) => (
                          <Pick
                            key={p.code}
                            n={p.code}
                            t={p.name}
                            v={
                              r.overrides?.[p.code] == null
                                ? 'auto'
                                : r.overrides[p.code]
                                  ? 'allow'
                                  : 'deny'
                            }
                            options={{ auto: 'Theo vai trò', allow: 'Cấp thêm', deny: 'Thu hồi' }}
                          />
                        ))}
                    </Form>
                  </>
                )}
              </details>
            );
          })}
        </details>
      )}
    </div>
  );
}
