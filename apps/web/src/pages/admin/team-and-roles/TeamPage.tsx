import { useState } from 'react';
import { roleLabels, roles, type Role, type StaffUser } from '@nhatlee/contracts';
import { useAuth } from '../../../app/providers/auth';
import { useResource, useAction } from '../../../services/api/hooks';
import { api, post } from '../../../services/api/client';
import { Feedback } from '../../../components/feedback/Feedback';
export function TeamPage() {
  const r = useResource<{ users: StaffUser[] }>('/users'),
    a = useAction(),
    { user } = useAuth();
  const [show, setShow] = useState(false),
    [search, setSearch] = useState(''),
    [code, setCode] = useState(''),
    [name, setName] = useState(''),
    [login, setLogin] = useState(''),
    [password, setPassword] = useState(''),
    [role, setRole] = useState<Role>('service'),
    [selected, setSelected] = useState<StaffUser | null>(null),
    [reason, setReason] = useState('');
  const [resetUser, setResetUser] = useState<StaffUser | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [resetReason, setResetReason] = useState('');
  return (
    <>
      <div className="page-heading row between">
        <div>
          <p className="eyebrow">CON NGƯỜI LÀM NÊN NHATLEE</p>
          <h1>Nhân sự & phân quyền</h1>
        </div>
        <button className="button" onClick={() => setShow(!show)}>
          {show ? 'Đóng biểu mẫu' : 'Cấp tài khoản'}
        </button>
      </div>
      <Feedback error={r.error || a.error} message={a.message} />
      {resetUser && <form className="card" onSubmit={(event) => {
        event.preventDefault();
        void a.run(async () => {
          await post(`/users/${resetUser.id}/reset-password`, { password: temporaryPassword, reason: resetReason });
          setTemporaryPassword(''); setResetReason(''); setResetUser(null); await r.reload();
        }, 'Đã đặt lại mật khẩu và thu hồi phiên. Nhân viên cần đổi mật khẩu khi đăng nhập lại.');
      }}>
        <h2>Đặt lại mật khẩu · {resetUser.displayName}</h2>
        <p>Nhập mật khẩu tạm để bàn giao trực tiếp cho nhân viên. Các phiên đăng nhập hiện tại sẽ bị thu hồi.</p>
        <label>Mật khẩu tạm<input autoFocus required type="password" autoComplete="new-password" minLength={12} maxLength={128} value={temporaryPassword} onChange={(event) => setTemporaryPassword(event.target.value)} /></label>
        <label>Lý do đặt lại<input required minLength={3} maxLength={500} value={resetReason} onChange={(event) => setResetReason(event.target.value)} /></label>
        <div className="actions"><button className="button" disabled={a.busy}>Đặt lại mật khẩu</button><button type="button" className="button ghost" disabled={a.busy} onClick={() => { setResetUser(null); setTemporaryPassword(''); setResetReason(''); }}>Hủy</button></div>
      </form>}
      {show && (
        <section className="card">
          <h2>Tài khoản mới</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void a.run(async () => {
                await post('/users', {
                  employeeCode: code,
                  loginName: login,
                  displayName: name,
                  role,
                  password,
                });
                setPassword('');
                setShow(false);
                await r.reload();
              }, 'Đã cấp tài khoản. Nhân viên phải đổi mật khẩu lần đầu.');
            }}
          >
            <div className="form-grid">
              <label>
                Mã nhân viên
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
              </label>
              <label>
                Tên hiển thị
                <input required value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label>
                Tên đăng nhập
                <input
                  required
                  autoComplete="off"
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                />
              </label>
              <label>
                Mật khẩu ban đầu
                <input
                  required
                  type="password"
                  minLength={12}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <label>
                Vai trò
                <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {roleLabels[role]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button className="button" disabled={a.busy}>
              Tạo tài khoản
            </button>
          </form>
        </section>
      )}
      <label>
        Tìm nhân viên
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tên hoặc mã nhân viên…"
        />
      </label>
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nhân viên</th>
              <th>Đăng nhập</th>
              <th>Vai trò</th>
              <th>Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {r.data?.users
              .filter((u) =>
                (u.displayName + ' ' + u.employeeCode).toLowerCase().includes(search.toLowerCase()),
              )
              .map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.displayName}</strong>
                    <small>{u.employeeCode}</small>
                  </td>
                  <td>{u.loginName}</td>
                  <td>{roleLabels[u.role]}</td>
                  <td>
                    <span className={'badge ' + (u.status === 'active' ? 'green' : '')}>
                      {u.status === 'active' ? 'Hoạt động' : 'Đã khóa'}
                    </span>
                  </td>
                  <td>
                    <button className="button ghost" disabled={a.busy || u.id === user?.id} onClick={() => { setResetUser(u); setTemporaryPassword(''); setResetReason(''); window.scrollTo({ top: 0, behavior: 'instant' }); }}>Đặt lại mật khẩu</button>
                    <button
                      className="button ghost"
                      disabled={u.id === user?.id}
                      onClick={() => {
                        setSelected({ ...u });
                        setReason('');
                      }}
                    >
                      Chỉnh quyền
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {selected && (
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            void a.run(async () => {
              await api(`/users/${selected.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ role: selected.role, status: selected.status, reason }),
              });
              setSelected(null);
              await r.reload();
            });
          }}
        >
          <h2>{selected.displayName}</h2>
          <div className="form-grid">
            <label>
              Vai trò
              <select
                value={selected.role}
                onChange={(e) => setSelected({ ...selected, role: e.target.value as Role })}
              >
                {roles.map((role) => (
                  <option key={role} value={role}>
                    {roleLabels[role]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Trạng thái
              <select
                value={selected.status}
                onChange={(e) =>
                  setSelected({ ...selected, status: e.target.value as StaffUser['status'] })
                }
              >
                <option value="active">Hoạt động</option>
                <option value="locked">Khóa tài khoản</option>
              </select>
            </label>
            <label>
              Lý do
              <input
                required
                minLength={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
          </div>
          <p className="muted">Lưu thay đổi sẽ thu hồi các phiên đăng nhập của nhân viên này.</p>
          <div className="actions">
            <button className="button" disabled={a.busy}>
              Lưu quyền
            </button>
            <button type="button" className="button ghost" onClick={() => setSelected(null)}>
              Hủy
            </button>
          </div>
        </form>
      )}
    </>
  );
}
