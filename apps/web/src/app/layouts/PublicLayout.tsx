import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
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
export function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const toggle = useRef<HTMLButtonElement>(null);
  const previousPath = useRef(location.pathname);
  useEffect(() => {
    setMenuOpen(false);
    if (previousPath.current !== location.pathname) {
      if (!location.hash) window.scrollTo({ top: 0, behavior: 'instant' });
      document.getElementById('main')?.focus({ preventScroll: true });
    }
    previousPath.current = location.pathname;
  }, [location.pathname, location.hash]);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 951px)');
    const close = () => {
      if (media.matches) setMenuOpen(false);
    };
    media.addEventListener('change', close);
    return () => media.removeEventListener('change', close);
  }, []);
  return (
    <div className="public-site">
      <header
        className="public-header"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && menuOpen) {
            setMenuOpen(false);
            toggle.current?.focus();
          }
        }}
      >
        <Brand />
        <button
          ref={toggle}
          className="menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="public-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span className="menu-lines" aria-hidden="true">
            <i />
            <i />
          </span>
          {menuOpen ? 'Đóng' : 'Menu'}
        </button>
        <nav
          id="public-navigation"
          className={menuOpen ? 'is-open' : ''}
          aria-label="Điều hướng chính"
          onClick={(event) => {
            if (menuOpen && event.target instanceof Element && event.target.closest('a')) {
              setMenuOpen(false);
              toggle.current?.focus();
            }
          }}
        >
          <NavLink to="/thuc-don">Thực đơn</NavLink>
          <NavLink to="/omakase">Omakase</NavLink>
          <NavLink to="/cau-chuyen">Câu chuyện</NavLink>
          <NavLink to="/ghe-quan">Ghé quán</NavLink>
        </nav>
        <Link className="button" to="/dat-ban">
          Đặt bàn
        </Link>
      </header>
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="public-footer">
        <Brand />
        <span>Một cuộc hẹn bên quầy mì.</span>
        <div>
          <Link to="/tra-cuu-dat-ban">Tra cứu đặt bàn</Link>
          <Link to="/dang-nhap">Dành cho nhân viên</Link>
        </div>
      </footer>
    </div>
  );
}
