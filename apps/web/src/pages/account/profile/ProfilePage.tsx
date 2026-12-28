import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { SessionResponse, Theme } from '@nhatlee/contracts';
import { roleLabels } from '@nhatlee/contracts';
import { useAuth } from '../../../app/providers/auth';
import { api, post } from '../../../services/api/client';
import { useAction } from '../../../services/api/hooks';
import { Feedback } from '../../../components/feedback/Feedback';
import { DisplayOptions } from '../../../features/accessibility/DisplayOptions';

export function PasswordPage() {
  const { refresh } = useAuth(),
    navigate = useNavigate(),
    a = useAction();
  const [old, setOld] = useState(''),
    [password, setPassword] = useState(''),
    [repeat, setRepeat] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    void a.run(async () => {
      if (password !== repeat) throw new Error('Hai mật khẩu mới chưa giống nhau.');
      await post('/auth/change-password', { currentPassword: old, newPassword: password });
      await refresh();
      navigate('/dang-nhap');
    }, '');
  }
  return (
    <section id="main" tabIndex={-1} lang="vi" className="narrow card">
      <DisplayOptions />
      <p className="eyebrow">BẢO VỆ TÀI KHOẢN</p>
      <h1>Đổi mật khẩu</h1>
      <p>Mật khẩu mới cần từ 12 ký tự. Sau khi đổi, đăng nhập lại trên các thiết bị.</p>
      <form onSubmit={submit}>
        <label>
          Mật khẩu hiện tại
          <input
            required
            type="password"
            autoComplete="current-password"
            value={old}
            onChange={(e) => setOld(e.target.value)}
          />
        </label>
        <label>
          Mật khẩu mới
          <input
            required
            type="password"
            minLength={12}
            maxLength={128}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label>
          Nhập lại mật khẩu mới
          <input
            required
            type="password"
            autoComplete="new-password"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
          />
        </label>
        <Feedback error={a.error} />
        <button className="button" disabled={a.busy}>
          Lưu mật khẩu
        </button>
      </form>
    </section>
  );
}
export function ProfilePage() {
  const { user, accept } = useAuth(),
    a = useAction();
  const [name, setName] = useState(user!.displayName),
    [theme, setTheme] = useState<Theme>(user!.theme),
    [motion, setMotion] = useState(user!.reducedMotion);
  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">CÁ NHÂN</p>
        <h1>Tài khoản & giao diện</h1>
      </div>
      <div className="two-columns">
        <section className="card">
          <h2>Hồ sơ của bạn</h2>
          <p>
            {user!.employeeCode} · {roleLabels[user!.role]}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void a.run(async () =>
                accept(
                  await api<SessionResponse>('/auth/me', {
                    method: 'PATCH',
                    body: JSON.stringify({ displayName: name }),
                  }),
                ),
              );
            }}
          >
            <label>
              Tên hiển thị
              <input required value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <button className="button" disabled={a.busy}>
              Lưu hồ sơ
            </button>
          </form>
          <a href="/doi-mat-khau">Đổi mật khẩu</a>
        </section>
        <section className="card">
          <h2>Thoải mái trong mỗi ca</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void a.run(async () => {
                accept(
                  await api<SessionResponse>('/auth/preferences', {
                    method: 'PATCH',
                    body: JSON.stringify({ theme, reducedMotion: motion }),
                  }),
                );
                localStorage.setItem('nhatlee-theme', theme);
              });
            }}
          >
            <label>
              Giao diện
              <select value={theme} onChange={(e) => setTheme(e.target.value as Theme)}>
                <option value="system">Theo hệ thống</option>
                <option value="light">Kyoto Morning · Sáng</option>
                <option value="dark">Midnight Tokyo · Tối</option>
              </select>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={motion}
                onChange={(e) => setMotion(e.target.checked)}
              />
              Giảm chuyển động
            </label>
            <button className="button" disabled={a.busy}>
              Lưu tùy chọn
            </button>
          </form>
        </section>
      </div>
      <Feedback error={a.error} message={a.message} />
    </>
  );
}
