import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DisplayOptions } from '../../features/accessibility/DisplayOptions';
import { roleLabels, type Permission } from '@nhatlee/contracts';
import { useAuth } from '../providers/auth';
import { Brand } from './PublicLayout';
import { Notifications } from '../../features/realtime/Notifications';
import { useAction } from '../../services/api/hooks';
import { Feedback } from '../../components/feedback/Feedback';

const icons: Record<string, string> = {
  '/phuc-vu': 'M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v5H3zM14 15h7v5h-7z',
  '/quan-tri/tong-quan': 'M4 20V10h4v10zm6 0V4h4v16zm6 0v-7h4v7z',
  '/phuc-vu/ca': 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  '/phuc-vu/so-do': 'M6 6h12v12H6zM10 3h4M10 21h4M3 10v4m18-4v4',
  '/phuc-vu/omakase': 'M3 7h18v6H3zM5 17h3m3 0h3m3 0h3',
  '/phuc-vu/dat-ban': 'M3 6h18v15H3zM3 10h18M8 3v5m8-5v5M8 15l3 3 5-5',
  '/bep': 'M6 17v-5C0 10 3 3 8 5Q12 0 16 5C21 3 24 10 18 12v8H6zM6 16h12',
  '/phuc-vu/cho-bung': 'M2 18h20M4 15a8 8 0 0 1 16 0zM12 7V4m-2 0h4',
  '/thu-ngan/lich-su': 'M5 3h14v18l-4-2-3 2-3-2-4 2zM9 8h6m-6 4h6',
  '/bep/kho': 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10',
  '/quan-tri/nhan-su': 'M4 20a7 7 0 0 1 14 0M15 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M18 10h5m-2.5-2.5v5',
  '/quan-tri/thuc-don': 'M4 4h13a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3zM4 17q0-3 3-3h13M9 8h6',
  '/bep/trang-thai-ban':
    'M4 7h8m4 0h4M4 17h4m4 0h8M16 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M12 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  '/quan-tri/mat-bang': 'M3 3h18v18H3zM3 10h18M11 10v11',
  '/quan-tri/noi-dung': 'M3 4h18v16H3zM3 17l5-5 4 4 4-6 5 7M10 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  '/quan-tri/danh-gia': 'M12 2l3 7 7 .6-5 5 1.5 7L12 18l-6.5 3.6 1.5-7-5-5L9 9z',
  '/bep/gop-y': 'M3 4h18v13H9l-6 4zM7 9h10M7 13h7',
  '/quan-tri/nhat-ky': 'M3 5v5h5M3 10a9 9 0 1 1 2 8M12 7v6l3 2',
  '/tai-khoan': 'M4 21a8 8 0 0 1 16 0M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
};
const links: { to: string; label: string; permission?: Permission }[] = [
  { to: '/quan-tri/tong-quan', label: 'Tổng quan', permission: 'reports.read' },
  { to: '/phuc-vu/3d', label: 'Sơ đồ 3D', permission: 'service.write' },
  { to: '/phuc-vu/mang-di', label: 'Đơn mang đi', permission: 'service.write' },
  { to: '/noi-bo', label: 'Sổ nội bộ', permission: 'shift.own' },
  { to: '/quan-tri/du-bao', label: 'Dự báo và phản hồi', permission: 'reports.read' },
  { to: '/quan-tri/chi-nhanh', label: 'Chi nhánh', permission: 'branches.read' },
  { to: '/quan-tri/theo-mua', label: 'Theo mùa', permission: 'menu.manage' },
  { to: '/lich-lam', label: 'Lịch và chấm công', permission: 'shift.own' },
  { to: '/tai-khoan/bao-mat', label: 'Bảo mật' },
  { to: '/thu-ngan/doi-soat', label: 'Thu ngân và đối soát' },
  { to: '/bep/lo-hang', label: 'Lô hàng và mua hàng', permission: 'inventory.manage' },
  { to: '/quan-tri/phan-tich', label: 'Giá vốn và phân tích', permission: 'reports.read' },
  { to: '/quan-tri/uu-dai', label: 'Hạng và ưu đãi', permission: 'offers.manage' },
  { to: '/quan-tri/khach-hang', label: 'Khách hàng', permission: 'crm.manage' },
  { to: '/phuc-vu/ca', label: 'Ca làm việc', permission: 'shift.own' },
  { to: '/phuc-vu', label: 'Ca của tôi', permission: 'service.write' },
  { to: '/phuc-vu/so-do', label: 'Sơ đồ bàn', permission: 'service.write' },
  { to: '/phuc-vu/dat-ban', label: 'Lịch đặt bàn', permission: 'reservations.manage' },
  { to: '/phuc-vu/omakase', label: 'Lịch Omakase', permission: 'reservations.manage' },
  { to: '/bep', label: 'Bảng điều phối bếp', permission: 'kitchen.read' },
  { to: '/phuc-vu/cho-bung', label: 'Món chờ bưng', permission: 'service.write' },
  { to: '/thu-ngan/lich-su', label: 'Hóa đơn', permission: 'payment.collect' },
  { to: '/quan-tri/thuc-don', label: 'Thực đơn & công thức', permission: 'menu.manage' },
  { to: '/bep/kho', label: 'Kho nguyên liệu', permission: 'inventory.manage' },
  { to: '/bep/trang-thai-ban', label: 'Trạng thái & giới hạn bán', permission: 'kitchen.write' },
  { to: '/quan-tri/mat-bang', label: 'Bàn & thiết bị', permission: 'floor.manage' },
  { to: '/quan-tri/nhan-su', label: 'Nhân sự & quyền', permission: 'users.manage' },
  { to: '/quan-tri/noi-dung', label: 'Nội dung website', permission: 'content.manage' },
  { to: '/quan-tri/danh-gia', label: 'Duyệt đánh giá', permission: 'content.manage' },
  { to: '/bep/gop-y', label: 'Góp ý nội bộ', permission: 'kitchen.read' },
  { to: '/quan-tri/nhat-ky', label: 'Nhật ký thao tác', permission: 'audit.read' },
  { to: '/tai-khoan', label: 'Tài khoản & giao diện' },
];
export function WorkspaceLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const toggle = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 951px)');
    const collapse = () => setExpanded(false);
    wide.addEventListener('change', collapse);
    return () => wide.removeEventListener('change', collapse);
  }, []);
  useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      setExpanded(false);
      window.scrollTo({ top: 0, behavior: 'instant' });
      document.getElementById('main')?.focus({ preventScroll: true });
    }
  }, [pathname]);
  const { user, logout } = useAuth(),
    navigate = useNavigate(),
    a = useAction();
  return (
    <div className="workspace">
      <aside
        className="sidebar"
        onBlur={(event) => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
            setExpanded(false);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && expanded) {
            setExpanded(false);
            toggle.current?.focus();
          }
        }}
      >
        <Brand />
        <button
          className="workspace-menu"
          ref={toggle}
          aria-expanded={expanded}
          aria-controls="operations"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? t('Đóng') : t('Tất cả mục')} {expanded ? '↑' : '↓'}
        </button>
        <div className="sidebar-label">{t('Vận hành')}</div>
        <nav
          id="operations"
          className={expanded ? 'expanded' : ''}
          aria-label={t('Nghiệp vụ nhà hàng')}
        >
          {links
            .filter((l) =>
              l.to === '/thu-ngan/doi-soat'
                ? user?.permissions.some((p) =>
                    ['payment.collect', 'refund.approve', 'reports.read'].includes(p),
                  )
                : !l.permission || user?.permissions.includes(l.permission),
            )
            .map((l) => (
              <NavLink
                key={l.to}
                end
                to={l.to}
                onClick={() => {
                  if (expanded) toggle.current?.focus();
                  setExpanded(false);
                }}
              >
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d={icons[l.to] ?? icons['/tai-khoan']} />
                </svg>
                {t(l.label)}
              </NavLink>
            ))}
        </nav>
        <Link className="back-site" to="/">
          {t('Xem website nhà hàng')}
        </Link>
      </aside>
      <div className="workspace-main">
        <header className="workspace-header">
          <span className="eyebrow">NHATLEE　 /　 {user && t(roleLabels[user.role])}</span>
          <div className="user-info">
            <b aria-hidden="true">
              {user?.displayName.trim().split(/\s+/).at(-1)?.[0]?.toUpperCase()}
            </b>
            <span>
              {user?.displayName}
              <small>{user && t(roleLabels[user.role])}</small>
            </span>
            {user && <Notifications key={user.id} />}
            <DisplayOptions />
            <button
              className="button ghost"
              disabled={a.busy}
              onClick={() =>
                void a.run(async () => {
                  await logout();
                  navigate('/dang-nhap');
                }, '')
              }
            >
              {t('Đăng xuất')}
            </button>
          </div>
        </header>
        <main id="main" lang="vi" tabIndex={-1} className="workspace-content">
          <Feedback error={a.error} />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
