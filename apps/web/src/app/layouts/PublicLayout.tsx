import '../../animations/seasons.css';
import { useMotion } from '../../experience/MotionProvider';
import { TransitionManager } from '../../experience/TransitionManager';
import { PointerLayer } from '../../animations/PointerLayer';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DisplayOptions } from '../../features/accessibility/DisplayOptions';
import { Link, NavLink, Outlet, useLocation, matchPath } from 'react-router-dom';
import { RestaurantBanner } from '../../features/chef-scene/RestaurantBanner';
import { useDiningTheme } from '../../features/dining-theme/useDiningTheme';
import { Install } from '../../features/offline/Pwa';
import { useResource } from '../../services/api/hooks';
import type { ContentData } from '../../services/api/types';

const sections = [
  {
    to: '/kham-pha',
    label: 'Khám phá',
    japanese: '体験',
    title: 'Thế giới NhatLee',
    counter: false,
    icon: 'M12 2l10 10-10 10L2 12zM9 15l2-5 4-1-2 5z',
  },
  {
    to: '/thuc-don',
    label: 'Thực đơn',
    japanese: 'お品書き',
    title: 'Bạn thích vị gì hôm nay?',
    counter: true,
    icon: 'M2 12h20c-1 5-4 8-10 8S3 17 2 12ZM9 22h6M6 12l13-9M10 12l11-6',
  },
  {
    to: '/omakase',
    label: 'Omakase',
    japanese: 'お任せ',
    title: 'Để đầu bếp chọn món.',
    counter: true,
    icon: 'M3 15C3 8 7 6 12 6s9 2 9 9ZM2 18h20M12 6V3M10 3h4M6 21h12',
  },
  {
    to: '/cau-chuyen',
    label: 'Câu chuyện',
    japanese: '物語',
    title: 'Chậm lại, bên một tô mì.',
    counter: false,
    icon: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M6 9l2 .3M6 13l2 .3',
  },
  {
    to: '/ghe-quan',
    label: 'Ghé quán',
    japanese: 'ご案内',
    title: 'Đường đến một tô mì ngon.',
    counter: false,
    icon: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  },
  {
    to: '/thanh-vien',
    label: 'Thành viên',
    japanese: '会員',
    title: 'Góc thành viên',
    counter: false,
    icon: 'M4 21a8 8 0 0 1 16 0M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  },
];
const booking = {
  to: '/dat-ban',
  label: 'Đặt bàn',
  japanese: 'ご予約',
  title: 'Chừa một chỗ cho bạn.',
  counter: false,
  icon: 'M3 6h18v15H3zM3 10h18M8 3v5m8-5v5M8 15l3 3 5-5',
};

function NavIcon({ path }: { path: string }) {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      stroke="currentColor"
      fill="none"
      strokeWidth="1.65"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

export function Brand() {
  return (
    <Link to="/" className="brand">
      <span className="brand-seal" aria-hidden="true">
        日
      </span>
      <span>
        NHATLEE<small>RAMEN HOUSE</small>
      </span>
    </Link>
  );
}
function RamenIntro() {
  const { options, lite } = useMotion();
  const [visible, show] = useState(() => {
    if (
      !options.automatic ||
      lite ||
      !options.intensity ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.dataset.reducedMotion === 'true'
    )
      return false;
    try {
      return !sessionStorage.getItem('nhatlee:intro');
    } catch {
      return true;
    }
  });
  useEffect(() => {
    if (!visible) return;
    try {
      sessionStorage.setItem('nhatlee:intro', '1');
    } catch {
      /* Storage is optional. */
    }
    const hide = () => show(false);
    const timer = setTimeout(hide, 1900);
    window.addEventListener('pointerdown', hide);
    window.addEventListener('keydown', hide);
    window.addEventListener('scroll', hide);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointerdown', hide);
      window.removeEventListener('keydown', hide);
      window.removeEventListener('scroll', hide);
    };
  }, [visible]);
  return visible ? (
    <div className="ramen-intro" aria-hidden="true">
      <img src="/brand/nhatlee-512.png" alt="" />
    </div>
  ) : null;
}

export function PublicLayout() {
  const { t, i18n } = useTranslation();
  const content = useResource<ContentData>('/public/content');
  const theme = useDiningTheme(content.data?.content?.appearance);
  const info = content.data?.content;
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const section = [...sections, booking].find((item) => matchPath(item.to, location.pathname));
  const toggle = useRef<HTMLButtonElement>(null);
  const previousPath = useRef(location.pathname);
  useEffect(() => {
    setMenuOpen(false);
    if (previousPath.current !== location.pathname) {
      document.getElementById('main')?.focus({ preventScroll: true });
    }
    previousPath.current = location.pathname;
  }, [location.pathname, location.hash]);
  useEffect(() => {
    if (!menuOpen) return;
    const dismiss = (event: PointerEvent) => {
      if (
        event.target instanceof Element &&
        !event.target.closest('.public-header nav, .menu-toggle')
      )
        setMenuOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [menuOpen]);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 951px)');
    const close = () => {
      if (media.matches) setMenuOpen(false);
    };
    media.addEventListener('change', close);
    return () => media.removeEventListener('change', close);
  }, []);
  return (
    <div className="public-site" data-dining-theme={theme}>
      {location.pathname === '/' && !location.hash && <RamenIntro />}
      <TransitionManager />
      <PointerLayer />
      <header
        className="public-header"
        onBlur={(event) => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
            setMenuOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && menuOpen) {
            setMenuOpen(false);
            toggle.current?.focus();
          }
        }}
      >
        <Brand />
        <DisplayOptions />
        <button
          ref={toggle}
          className="menu-toggle"
          aria-label={t(menuOpen ? 'Đóng' : 'Menu')}
          aria-expanded={menuOpen}
          aria-controls="public-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span className="menu-lines" aria-hidden="true">
            <i />
            <i />
          </span>
          <span className="menu-text">{t(menuOpen ? 'Đóng' : 'Menu')}</span>
        </button>
        <nav
          id="public-navigation"
          className={menuOpen ? 'is-open' : ''}
          aria-label={t('Điều hướng chính')}
          onClick={(event) => {
            if (menuOpen && event.target instanceof Element && event.target.closest('a')) {
              setMenuOpen(false);
              toggle.current?.focus();
            }
          }}
        >
          {sections.map((item) => (
            <NavLink key={item.to} to={item.to}>
              <NavIcon path={item.icon} />
              <span>
                {t(item.label)}
                <small aria-hidden="true" lang={i18n.language === 'ja' ? 'vi' : 'ja'}>
                  {i18n.language === 'ja' ? item.label : item.japanese}
                </small>
              </span>
            </NavLink>
          ))}
        </nav>
        <NavLink className="button" to={booking.to}>
          <NavIcon path={booking.icon} />
          {t(booking.label)}
        </NavLink>
      </header>
      <main
        id="main"
        lang="vi"
        tabIndex={-1}
        data-page={location.pathname}
        className={location.pathname === '/' ? undefined : 'inner-pages'}
      >
        {section && !['/kham-pha', '/cau-chuyen', '/ghe-quan'].includes(section.to) && (
          <RestaurantBanner {...section} title={t(section.title)} label={t(section.label)} />
        )}
        <Outlet context={content} />
      </main>
      <footer className="public-footer journey-footer">
        <Brand />
        <div lang="vi">
          <strong>{info?.hours || 'Giờ phục vụ đang cập nhật'}</strong>
          {info?.address && <span>{info.address}</span>}
          {info?.phone && <a href={'tel:' + info.phone.replace(/[^+0-9]/g, '')}>{info.phone}</a>}
          {info?.mapUrl && (
            <a href={info.mapUrl} target="_blank" rel="noreferrer">
              Bản đồ & chỉ đường
            </a>
          )}
          <Link to="/ghe-quan">Liên hệ quán</Link>
          {info?.socialUrl && (
            <a href={info.socialUrl} target="_blank" rel="noreferrer">
              Mạng xã hội
            </a>
          )}
          {info?.careersUrl && (
            <a href={info.careersUrl} target="_blank" rel="noreferrer">
              Tuyển dụng
            </a>
          )}
          {info?.policyUrl && (
            <a href={info.policyUrl} target="_blank" rel="noreferrer">
              Chính sách
            </a>
          )}
        </div>
        <div lang="vi">
          <details>
            <summary>Đã gửi yêu cầu là có bàn chưa?</summary>
            <p>Quán sẽ liên hệ xác nhận. Dùng mã đã nhận để tra cứu lịch hẹn.</p>
          </details>
          <details>
            <summary>Nếu cần đổi lịch?</summary>
            <p>Liên hệ quán và cung cấp mã đặt bàn để được hỗ trợ kiểm tra chỗ trống.</p>
          </details>
          <details>
            <summary>Có thể báo dị ứng ở đâu?</summary>
            <p>Ghi chú trong yêu cầu đặt bàn và trao đổi với nhân viên trước khi gọi món.</p>
          </details>
        </div>
        <div>
          <Link to="/tu-tao-ramen">{t('Tự tạo tô ramen')}</Link>
          <Link to="/dat-ban">{t('Đặt bàn')}</Link>
          <Link to="/tra-cuu-dat-ban">{t('Tra cứu đặt bàn')}</Link>
          <Link to="/kham-pha-3d">Tham quan 3D</Link>
          <Link to="/mang-di">Đặt mang đi</Link>
          <Link to="/tro-ly">Trợ lý NhatLee</Link>
          <Link to="/tuyen-dung">Tuyển dụng</Link>
          <Link to="/thanh-vien">Thành viên và ưu đãi</Link>
          <Link to="/dang-nhap">{t('Dành cho nhân viên')}</Link>
          {location.pathname !== '/thuc-don' && <Install />}
        </div>
      </footer>
    </div>
  );
}
