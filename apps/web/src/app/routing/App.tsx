import { Navigate, Outlet, Route, Routes, Link } from 'react-router-dom';
import type { Permission } from '@nhatlee/contracts';
import { useAuth } from '../providers/auth';
import { PublicLayout } from '../layouts/PublicLayout';
import { WorkspaceLayout } from '../layouts/WorkspaceLayout';
import { HomePage } from '../../pages/public/home/HomePage';
import { MenuPage, DishPage } from '../../pages/public/menu/MenuPage';
import { ReservationPage, LookupPage } from '../../pages/public/reservation/ReservationPage';
import { StoryPage } from '../../pages/public/story-and-video/StoryPage';
import { VisitPage, WriteReviewPage } from '../../pages/public/visit-and-reviews/VisitPage';
import { LoginPage } from '../../pages/account/login/LoginPage';
import { PasswordPage, ProfilePage } from '../../pages/account/profile/ProfilePage';
import { ShiftPage } from '../../pages/service/shift/ShiftPage';
import { FloorPage } from '../../pages/service/floor-plan/FloorPage';
import { ReservationsPage } from '../../pages/service/reservations/ReservationsPage';
import { OrderPage } from '../../pages/service/table-order/OrderPage';
import { KitchenPage } from '../../pages/kitchen/queue/KitchenPage';
import { CheckoutPage } from '../../pages/cashier/checkout/CheckoutPage';
import { InvoicePage, InvoiceHistoryPage } from '../../pages/cashier/receipt/InvoicePage';
import { OverviewPage } from '../../pages/admin/overview/OverviewPage';
import { TeamPage } from '../../pages/admin/team-and-roles/TeamPage';
import { StockPage } from '../../pages/kitchen/stock/StockPage';
import { CatalogPage } from '../../pages/admin/catalog-and-recipes/CatalogPage';
import { FloorAdminPage } from '../../pages/admin/tables-and-devices/FloorAdminPage';
import { ContentPage, ReviewAdminPage } from '../../pages/admin/media-and-reviews/ContentPage';
import { AuditPage } from '../../pages/admin/audit-log/AuditPage';
import { FeedbackPage } from '../../pages/kitchen/feedback/FeedbackPage';
import { SaleStatusPage } from '../../pages/kitchen/stock/SaleStatusPage';

function Guard({
  permission,
  allowPasswordChange = false,
}: {
  permission?: Permission;
  allowPasswordChange?: boolean;
}) {
  const { user, loading, error, refresh } = useAuth();
  if (loading) return <p className="empty">Đang xác thực tài khoản…</p>;
  if (error)
    return (
      <div className="narrow card">
        <p role="alert">{error}</p>
        <button className="button" onClick={() => void refresh()}>
          Kết nối lại
        </button>
      </div>
    );
  if (!user) return <Navigate to="/dang-nhap" replace />;
  if (user.mustChangePassword && !allowPasswordChange)
    return <Navigate to="/doi-mat-khau" replace />;
  if (permission && !user.permissions.includes(permission))
    return (
      <div className="narrow card">
        <h1>Không có quyền truy cập</h1>
        <Link to="/tai-khoan">Về tài khoản</Link>
      </div>
    );
  return <Outlet />;
}
export function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Đến nội dung chính
      </a>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="thuc-don" element={<MenuPage />} />
          <Route path="thuc-don/:slug" element={<DishPage />} />
          <Route path="dat-ban" element={<ReservationPage />} />
          <Route path="tra-cuu-dat-ban" element={<LookupPage />} />
          <Route path="omakase" element={<StoryPage omakase />} />
          <Route path="cau-chuyen" element={<StoryPage />} />
          <Route path="ghe-quan" element={<VisitPage />} />
          <Route path="viet-danh-gia" element={<WriteReviewPage />} />
        </Route>
        <Route path="dang-nhap" element={<LoginPage />} />
        <Route element={<Guard allowPasswordChange />}>
          <Route path="doi-mat-khau" element={<PasswordPage />} />
        </Route>
        <Route element={<Guard />}>
          <Route element={<WorkspaceLayout />}>
            <Route path="tai-khoan" element={<ProfilePage />} />
            <Route path="phuc-vu/ca" element={<ShiftPage />} />
            <Route element={<Guard permission="service.write" />}>
              <Route path="phuc-vu/so-do" element={<FloorPage />} />
              <Route path="phuc-vu/phien/:id" element={<OrderPage />} />
              <Route path="phuc-vu/cho-bung" element={<KitchenPage service />} />
            </Route>
            <Route element={<Guard permission="reservations.manage" />}>
              <Route path="phuc-vu/dat-ban" element={<ReservationsPage />} />
            </Route>
            <Route element={<Guard permission="kitchen.read" />}>
              <Route path="bep" element={<KitchenPage />} />
              <Route path="bep/trang-thai-ban" element={<SaleStatusPage />} />
              <Route path="bep/gop-y" element={<FeedbackPage />} />
            </Route>
            <Route element={<Guard permission="inventory.manage" />}>
              <Route path="bep/kho" element={<StockPage />} />
            </Route>
            <Route element={<Guard permission="payment.collect" />}>
              <Route path="thu-ngan/phien/:id" element={<CheckoutPage />} />
              <Route path="thu-ngan/hoa-don/:id" element={<InvoicePage />} />
              <Route path="thu-ngan/lich-su" element={<InvoiceHistoryPage />} />
            </Route>
            <Route element={<Guard permission="reports.read" />}>
              <Route path="quan-tri" element={<OverviewPage />} />
            </Route>
            <Route element={<Guard permission="users.manage" />}>
              <Route path="quan-tri/nhan-su" element={<TeamPage />} />
            </Route>
            <Route element={<Guard permission="menu.manage" />}>
              <Route path="quan-tri/thuc-don" element={<CatalogPage />} />
            </Route>
            <Route element={<Guard permission="floor.manage" />}>
              <Route path="quan-tri/mat-bang" element={<FloorAdminPage />} />
            </Route>
            <Route element={<Guard permission="content.manage" />}>
              <Route path="quan-tri/noi-dung" element={<ContentPage />} />
              <Route path="quan-tri/danh-gia" element={<ReviewAdminPage />} />
            </Route>
            <Route element={<Guard permission="audit.read" />}>
              <Route path="quan-tri/nhat-ky" element={<AuditPage />} />
            </Route>
          </Route>
        </Route>
        <Route
          path="*"
          element={
            <section className="section">
              <h1>Không tìm thấy trang.</h1>
              <Link className="button" to="/">
                Về trang chủ
              </Link>
            </section>
          }
        />
      </Routes>
    </>
  );
}
