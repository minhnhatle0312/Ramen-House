import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import { roleLabels, type Permission } from '@nhatlee/contracts';
import { useAuth } from '../providers/auth';
import { Brand } from './PublicLayout';
import { useAction } from '../../services/api/hooks';
import { Feedback } from '../../components/feedback/Feedback';

const links: { to: string; label: string; permission?: Permission }[] = [
  { to: '/quan-tri', label: 'Tổng quan', permission: 'reports.read' },
  { to: '/phuc-vu/ca', label: 'Ca làm việc', permission: 'shift.own' },
  { to: '/phuc-vu/so-do', label: 'Sơ đồ bàn', permission: 'service.write' },
  { to: '/phuc-vu/dat-ban', label: 'Lịch đặt bàn', permission: 'reservations.manage' },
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
  const { user, logout } = useAuth(),
    navigate = useNavigate(),
    a = useAction();
  return (
    <div className="workspace">
      <aside className="sidebar">
        <Brand />
        <div className="sidebar-label">KHÔNG GIAN VẬN HÀNH</div>
        <nav aria-label="Nghiệp vụ nhà hàng">
          {links
            .filter((l) => !l.permission || user?.permissions.includes(l.permission))
            .map((l) => (
              <NavLink key={l.to} end to={l.to}>
                {l.label}
              </NavLink>
            ))}
        </nav>
        <Link className="back-site" to="/">
          Xem website nhà hàng
        </Link>
      </aside>
      <div className="workspace-main">
        <header className="workspace-header">
          <span className="eyebrow">NHATLEE · MỖI PHẦN MÓN, MỘT SỰ CHĂM CHÚT</span>
          <div className="user-info">
            <span>
              {user?.displayName}
              <small>{user && roleLabels[user.role]}</small>
            </span>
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
              Đăng xuất
            </button>
          </div>
        </header>
        <main id="main" className="workspace-content">
          <Feedback error={a.error} />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
