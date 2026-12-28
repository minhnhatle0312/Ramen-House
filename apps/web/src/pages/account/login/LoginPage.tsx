import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { DisplayOptions } from '../../../features/accessibility/DisplayOptions';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { roleHomes } from '@nhatlee/contracts';
import { useAuth } from '../../../app/providers/auth';
import { Brand } from '../../../app/layouts/PublicLayout';
import { useAction } from '../../../services/api/hooks';
import { Feedback } from '../../../components/feedback/Feedback';

export function LoginPage() {
  const { t } = useTranslation();
  const [otp, setOtp] = useState('');
  const { user, login } = useAuth(),
    navigate = useNavigate(),
    a = useAction();
  const [name, setName] = useState(''),
    [password, setPassword] = useState('');
  if (user)
    return (
      <Navigate to={user.mustChangePassword ? '/doi-mat-khau' : roleHomes[user.role]} replace />
    );
  function submit(e: FormEvent) {
    e.preventDefault();
    void a.run(async () => {
      const u = await login(name, password, otp);
      navigate(u.mustChangePassword ? '/doi-mat-khau' : roleHomes[u.role]);
    }, '');
  }
  return (
    <div className="login-page">
      <section className="login-story" lang="vi">
        <Brand />
        <div>
          <p className="eyebrow">BÊN TRONG NHATLEE</p>
          <h1>
            Một đội ngũ.
            <br />
            Cùng một
            <br />
            <em>nhịp phục vụ.</em>
          </h1>
          <p>
            Từ lời chào đầu tiên đến tô mì cuối cùng,
            <br />
            mọi chi tiết đều được chăm chút.
          </p>
        </div>
        <span>日 · 麺 · 心</span>
      </section>
      <main id="main" tabIndex={-1} className="login-form">
        <DisplayOptions />
        <p className="eyebrow">{t('CHÀO MỪNG TRỞ LẠI')}</p>
        <h2>{t('Bắt đầu ca làm việc')}</h2>
        <p className="muted">{t('Đăng nhập bằng tài khoản được quản trị viên cấp.')}</p>
        <form onSubmit={submit}>
          <label>
            {t('Tên đăng nhập')}
            <input
              autoComplete="username"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            {t('Mật khẩu')}
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <Feedback error={a.error} />
          <label>
            Mã xác thực nếu đã bật MFA
            <input
              value={otp}
              autoComplete="one-time-code"
              onChange={(e) => setOtp(e.target.value)}
            />
          </label>
          <button className="button full" disabled={a.busy}>
            {t(a.busy ? 'Đang đăng nhập…' : 'Đăng nhập')}
          </button>
        </form>
        <p className="muted small">{t('Quên mật khẩu? Liên hệ quản trị viên nhà hàng.')}</p>
        <Link to="/">{t('Về trang nhà hàng')}</Link>
      </main>
    </div>
  );
}
