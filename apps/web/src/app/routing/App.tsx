import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Permission } from '@nhatlee/contracts';
import { useAuth } from '../providers/auth';
import { PublicLayout } from '../layouts/PublicLayout';
import { Connectivity } from '../../features/offline/Pwa';
import { WorkspaceLayout } from '../layouts/WorkspaceLayout';
import { HomePage } from '../../pages/public/home/HomePage';
import { MenuPage, DishPage } from '../../pages/public/menu/MenuPage';

const Tour = lazy(() =>
  import('../../features/expansion/Studio').then((module) => ({ default: module.Tour })),
);
const MealRoom = lazy(() =>
  import('../../features/expansion/MealRoom').then((m) => ({ default: m.MealRoom })),
);
const Discover = lazy(() =>
  import('../../features/expansion/Discover').then((module) => ({ default: module.Discover })),
);
const Jobs = lazy(() =>
  import('../../features/expansion/Discover').then((module) => ({ default: module.Jobs })),
);
const Pickup = lazy(() =>
  import('../../features/expansion/Pickup').then((module) => ({ default: module.Pickup })),
);
const PickupDesk = lazy(() =>
  import('../../features/expansion/Pickup').then((module) => ({ default: module.PickupDesk })),
);
const Board = lazy(() =>
  import('../../features/expansion/Board').then((module) => ({ default: module.Board })),
);
const Insights = lazy(() =>
  import('../../features/expansion/Board').then((module) => ({ default: module.Insights })),
);
const Season = lazy(() =>
  import('../../features/expansion/Branches').then((module) => ({ default: module.Season })),
);
const Branches = lazy(() =>
  import('../../features/expansion/Branches').then((module) => ({ default: module.Branches })),
);
const People = lazy(() =>
  import('../../features/p2/People').then((module) => ({ default: module.People })),
);
const Finance = lazy(() =>
  import('../../features/p2/Finance').then((module) => ({ default: module.Finance })),
);
const Supply = lazy(() =>
  import('../../features/p2/Supply').then((module) => ({ default: module.Supply })),
);
const Analysis = lazy(() =>
  import('../../features/p2/Analysis').then((module) => ({ default: module.Analysis })),
);
const Security = lazy(() =>
  import('../../features/p2/Accounts').then((module) => ({ default: module.Security })),
);
const Offers = lazy(() =>
  import('../../features/p2/Accounts').then((module) => ({ default: module.Offers })),
);
const CRM = lazy(() =>
  import('../../features/p2/Accounts').then((module) => ({ default: module.CRM })),
);
const Members = lazy(() =>
  import('../../features/p2/Members').then((module) => ({ default: module.Members })),
);
const BillPage = lazy(() =>
  import('../../features/p2/Members').then((module) => ({ default: module.BillPage })),
);
const GuestPage = lazy(() =>
  import('../../features/qr-ordering/GuestPage').then((module) => ({ default: module.GuestPage })),
);
const ServicePage = lazy(() =>
  import('../../pages/service/dashboard/ServicePage').then((module) => ({
    default: module.ServicePage,
  })),
);
const RamenPage = lazy(() =>
  import('../../pages/public/ramen-customizer/RamenPage').then((module) => ({
    default: module.RamenPage,
  })),
);
const ReservationPage = lazy(() =>
  import('../../pages/public/reservation/ReservationPage').then((module) => ({
    default: module.ReservationPage,
  })),
);
const LookupPage = lazy(() =>
  import('../../pages/public/reservation/ReservationPage').then((module) => ({
    default: module.LookupPage,
  })),
);
const OmakasePage = lazy(() =>
  import('../../features/omakase/OmakasePage').then((module) => ({ default: module.OmakasePage })),
);
const OmakaseSchedule = lazy(() =>
  import('../../features/omakase/OmakaseSchedule').then((module) => ({
    default: module.OmakaseSchedule,
  })),
);
const StoryPage = lazy(() =>
  import('../../pages/public/story-and-video/StoryPage').then((module) => ({
    default: module.StoryPage,
  })),
);
const VisitPage = lazy(() =>
  import('../../pages/public/visit-and-reviews/VisitPage').then((module) => ({
    default: module.VisitPage,
  })),
);
const WriteReviewPage = lazy(() =>
  import('../../pages/public/visit-and-reviews/VisitPage').then((module) => ({
    default: module.WriteReviewPage,
  })),
);
const LoginPage = lazy(() =>
  import('../../pages/account/login/LoginPage').then((module) => ({ default: module.LoginPage })),
);
const PasswordPage = lazy(() =>
  import('../../pages/account/profile/ProfilePage').then((module) => ({
    default: module.PasswordPage,
  })),
);
const ProfilePage = lazy(() =>
  import('../../pages/account/profile/ProfilePage').then((module) => ({
    default: module.ProfilePage,
  })),
);
const ShiftPage = lazy(() =>
  import('../../pages/service/shift/ShiftPage').then((module) => ({ default: module.ShiftPage })),
);
const FloorPage = lazy(() =>
  import('../../pages/service/floor-plan/FloorPage').then((module) => ({
    default: module.FloorPage,
  })),
);
const ReservationsPage = lazy(() =>
  import('../../pages/service/reservations/ReservationsPage').then((module) => ({
    default: module.ReservationsPage,
  })),
);
const OrderPage = lazy(() =>
  import('../../pages/service/table-order/OrderPage').then((module) => ({
    default: module.OrderPage,
  })),
);
const KitchenPage = lazy(() =>
  import('../../pages/kitchen/queue/KitchenPage').then((module) => ({
    default: module.KitchenPage,
  })),
);
const CheckoutPage = lazy(() =>
  import('../../pages/cashier/checkout/CheckoutPage').then((module) => ({
    default: module.CheckoutPage,
  })),
);
const InvoicePage = lazy(() =>
  import('../../pages/cashier/receipt/InvoicePage').then((module) => ({
    default: module.InvoicePage,
  })),
);
const InvoiceHistoryPage = lazy(() =>
  import('../../pages/cashier/receipt/InvoicePage').then((module) => ({
    default: module.InvoiceHistoryPage,
  })),
);
const OverviewPage = lazy(() =>
  import('../../pages/admin/overview/OverviewPage').then((module) => ({
    default: module.OverviewPage,
  })),
);
const TeamPage = lazy(() =>
  import('../../pages/admin/team-and-roles/TeamPage').then((module) => ({
    default: module.TeamPage,
  })),
);
const StockPage = lazy(() =>
  import('../../pages/kitchen/stock/StockPage').then((module) => ({ default: module.StockPage })),
);
const CatalogPage = lazy(() =>
  import('../../pages/admin/catalog-and-recipes/CatalogPage').then((module) => ({
    default: module.CatalogPage,
  })),
);
const FloorAdminPage = lazy(() =>
  import('../../pages/admin/tables-and-devices/FloorAdminPage').then((module) => ({
    default: module.FloorAdminPage,
  })),
);
const ContentPage = lazy(() =>
  import('../../pages/admin/media-and-reviews/ContentPage').then((module) => ({
    default: module.ContentPage,
  })),
);
const ReviewAdminPage = lazy(() =>
  import('../../pages/admin/media-and-reviews/ContentPage').then((module) => ({
    default: module.ReviewAdminPage,
  })),
);
const AuditPage = lazy(() =>
  import('../../pages/admin/audit-log/AuditPage').then((module) => ({ default: module.AuditPage })),
);
const FeedbackPage = lazy(() =>
  import('../../pages/kitchen/feedback/FeedbackPage').then((module) => ({
    default: module.FeedbackPage,
  })),
);
const SaleStatusPage = lazy(() =>
  import('../../pages/kitchen/stock/SaleStatusPage').then((module) => ({
    default: module.SaleStatusPage,
  })),
);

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
  const { t } = useTranslation();
  return (
    <>
      <a className="skip-link" href="#main">
        {t('Đến nội dung chính')}
      </a>
      <Connectivity />
      <Suspense
        fallback={
          <p className="empty" role="status">
            Đang tải trang…
          </p>
        }
      >
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="hen-nhom" element={<MealRoom />} />
            <Route path="kham-pha-3d" element={<Tour />} />
            <Route path="kham-pha" element={<Discover />} />
            <Route
              path="khach-hang/thanh-tich"
              element={<Navigate to="/kham-pha#ho-chieu" replace />}
            />
            <Route path="tro-ly" element={<Navigate to="/kham-pha#tro-ly" replace />} />
            <Route path="mang-di" element={<Pickup />} />
            <Route path="tuyen-dung" element={<Jobs />} />
            {['thanh-vien', 'dang-ky', 'uu-dai', 'khach-hang/*'].map((path) => (
              <Route key={path} path={path} element={<Members />} />
            ))}
            <Route path="hoa-don" element={<BillPage />} />
            <Route path="ban/:tableCode" element={<GuestPage />} />
            <Route path="tai-ban/thuc-don" element={<GuestPage />} />
            <Route path="tai-ban/gio-hang" element={<GuestPage />} />
            <Route path="tai-ban/nhom" element={<GuestPage />} />
            <Route path="tai-ban/don-hang" element={<GuestPage />} />
            <Route path="tai-ban/ho-tro" element={<GuestPage />} />
            <Route path="tai-ban/chia-tien" element={<GuestPage />} />
            <Route path="tai-ban/thanh-toan" element={<GuestPage />} />
            <Route index element={<HomePage />} />
            <Route path="thuc-don" element={<MenuPage />} />
            <Route path="tu-tao-ramen" element={<RamenPage />} />
            <Route path="thuc-don/:slug" element={<DishPage />} />
            <Route path="dat-ban" element={<ReservationPage />} />
            <Route path="tra-cuu-dat-ban" element={<LookupPage />} />
            <Route path="omakase" element={<OmakasePage />} />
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
              <Route element={<Guard permission="service.write" />}>
                <Route path="phuc-vu/3d" element={<Tour staff />} />
              </Route>
              <Route element={<Guard permission="service.write" />}>
                <Route path="phuc-vu/mang-di" element={<PickupDesk />} />
              </Route>
              <Route element={<Guard permission="shift.own" />}>
                <Route path="noi-bo" element={<Board />} />
              </Route>
              <Route element={<Guard permission="reports.read" />}>
                <Route path="quan-tri/du-bao" element={<Insights />} />
              </Route>
              <Route element={<Guard permission="branches.read" />}>
                <Route path="quan-tri/chi-nhanh" element={<Branches />} />
              </Route>
              <Route element={<Guard permission="menu.manage" />}>
                <Route path="quan-tri/theo-mua" element={<Season />} />
              </Route>
              <Route
                path="quan-tri/thiet-bi"
                element={<Navigate to="/noi-bo#equipment" replace />}
              />
              {Object.entries({
                'thanh-vien': '/quan-tri/uu-dai#hang',
                voucher: '/quan-tri/uu-dai',
                'khuyen-mai': '/quan-tri/uu-dai',
                'nha-cung-cap': '/bep/lo-hang#doi-tac',
                'nhap-hang': '/bep/lo-hang#nhap',
                'kiem-ke': '/bep/lo-hang#kiem-ke',
                'lich-lam': '/lich-lam',
                'cham-cong': '/lich-lam',
                'bang-luong': '/lich-lam#luong',
                'chi-phi': '/quan-tri/phan-tich#chi-phi',
                'loi-nhuan': '/quan-tri/phan-tich',
                'bao-mat': '/tai-khoan/bao-mat',
              }).map(([k, v]) => (
                <Route key={k} path={'quan-tri/' + k} element={<Navigate replace to={v} />} />
              ))}
              <Route element={<Guard permission="shift.own" />}>
                <Route path="lich-lam" element={<People />} />
              </Route>
              <Route path="tai-khoan/bao-mat" element={<Security />} />
              <Route path="thu-ngan/doi-soat" element={<Finance />} />
              <Route element={<Guard permission="inventory.manage" />}>
                <Route path="bep/lo-hang" element={<Supply />} />
              </Route>
              <Route element={<Guard permission="reports.read" />}>
                <Route path="quan-tri/phan-tich" element={<Analysis />} />
              </Route>
              <Route element={<Guard permission="offers.manage" />}>
                <Route path="quan-tri/uu-dai" element={<Offers />} />
              </Route>
              <Route element={<Guard permission="crm.manage" />}>
                <Route path="quan-tri/khach-hang" element={<CRM />} />
              </Route>
              <Route path="tai-khoan" element={<ProfilePage />} />
              <Route path="phuc-vu/ca" element={<ShiftPage />} />
              <Route element={<Guard permission="service.write" />}>
                <Route path="phuc-vu" element={<ServicePage />} />
                <Route path="phuc-vu/so-do" element={<FloorPage />} />
                <Route path="phuc-vu/phien/:id" element={<OrderPage />} />
                <Route path="phuc-vu/cho-bung" element={<KitchenPage service />} />
              </Route>
              <Route element={<Guard permission="reservations.manage" />}>
                <Route path="phuc-vu/omakase" element={<OmakaseSchedule />} />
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
                <Route path="quan-tri/tong-quan" element={<OverviewPage />} />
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
      </Suspense>
    </>
  );
}
