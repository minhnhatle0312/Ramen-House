import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { useMotion } from './MotionProvider';

export function remember(key: string, value: unknown) {
  try {
    sessionStorage.setItem('nhatlee.visit.' + key, JSON.stringify(value));
  } catch {}
}
export function recall<T>(key: string, initial: T): T {
  try {
    return JSON.parse(sessionStorage.getItem('nhatlee.visit.' + key) ?? 'null') ?? initial;
  } catch {
    return initial;
  }
}
const styles: Record<string, string> = {
  '/': 'door',
  '/thuc-don': 'paper',
  '/kham-pha': 'ink',
  '/kham-pha-3d': 'door',
  '/omakase': 'curtain',
  '/cau-chuyen': 'lantern',
  '/ghe-quan': 'brush',
  '/dat-ban': 'stamp',
  '/thanh-vien': 'flip',
  '/uu-dai': 'flip',
  '/tu-tao-ramen': 'steam',
  '/tai-ban/gio-hang': 'paper',
  '/hoa-don': 'paper',
  '/viet-danh-gia': 'fold',
};
export function TransitionManager() {
  const { pathname, search, key, hash } = useLocation(),
    navigation = useNavigationType(),
    mode = useMotion();
  const previous = useRef(pathname);
  const effect = useRef<HTMLDivElement>(null);
  const preview = useRef<{ src: string; box: DOMRect; to: string } | undefined>(undefined);
  useLayoutEffect(() => {
    const old = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    function capture(e: MouseEvent) {
      preview.current = undefined;
      if (!(e.target instanceof Element) || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const link = e.target.closest('a');
      if (!link) return;
      const to = new URL(link.href).pathname;
      const img = link
        .closest('article,.menu-feature,.dish-detail,.bowl-hero')
        ?.querySelector<HTMLImageElement>('img');
      if (
        img?.complete &&
        img.naturalWidth &&
        (to.startsWith('/thuc-don') || to === '/tu-tao-ramen')
      )
        preview.current = { src: img.currentSrc, box: img.getBoundingClientRect(), to };
    }
    document.addEventListener('click', capture, true);
    return () => {
      history.scrollRestoration = old;
      document.removeEventListener('click', capture, true);
    };
  }, []);
  useLayoutEffect(() => {
    const main = document.getElementById('main')!;
    const changed = previous.current !== pathname;
    const backToMenu = previous.current.startsWith('/thuc-don/') && pathname === '/thuc-don';
    previous.current = pathname;
    const snapshot = preview.current;
    preview.current = undefined;
    const posKey = 'scroll.' + key;
    const menuKey = 'menu.' + search;
    let target = hash
      ? 0
      : backToMenu
        ? recall(menuKey, 0)
        : navigation === 'POP'
          ? recall(posKey, 0)
          : 0;
    let last = changed ? 0 : scrollY;
    const controller = new AbortController(),
      signal = controller.signal;
    let pending = true;
    const cancel = () => {
      pending = false;
    };
    for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown'])
      window.addEventListener(event, cancel, { signal, passive: true });
    window.addEventListener(
      'scroll',
      () => {
        last = scrollY;
      },
      { signal, passive: true },
    );
    if (changed && !hash) window.scrollTo({ top: 0, behavior: 'instant' });
    const node = effect.current!;
    if (changed && mode.active) {
      node.dataset.transition = mode.lite ? 'fade' : (styles[pathname] ?? 'circle');
      node.getAnimations({ subtree: true }).forEach((a) => {
        a.cancel();
        a.play();
      });
    }
    let animation: Animation | undefined, ghost: HTMLImageElement | undefined;
    function restore() {
      if (!pending) return;
      if (hash && /^#[a-z0-9-]+$/i.test(hash)) {
        const el = document.getElementById(hash.slice(1));
        if (el) {
          el.scrollIntoView({ behavior: 'instant' });
          pending = false;
        }
      } else if (target > 0) {
        window.scrollTo({ top: target, behavior: 'instant' });
        if (scrollY >= target - 1) target = 0;
      }
      if (snapshot?.to === pathname && !ghost && mode.camera && changed) {
        const dest = main.querySelector<HTMLImageElement>(
          '.detail-photo,.menu-feature img,.p3-bowl img',
        );
        if (!dest) return;
        const a = snapshot.box,
          b = dest.getBoundingClientRect();
        if (b.width < 2 || b.height < 2 || a.width < 2 || a.bottom < 0 || a.top > innerHeight)
          return;
        ghost = new Image();
        ghost.src = snapshot.src;
        ghost.alt = '';
        Object.assign(ghost.style, {
          pointerEvents: 'none',
          position: 'fixed',
          zIndex: '998',
          objectFit: 'cover',
          borderRadius: '18px',
          left: b.x + 'px',
          top: b.y + 'px',
          width: b.width + 'px',
          height: b.height + 'px',
          transformOrigin: 'top left',
        });
        document.body.append(ghost);
        animation = ghost.animate(
          [
            {
              transform:
                'translate(' +
                (a.x - b.x) +
                'px,' +
                (a.y - b.y) +
                'px) scale(' +
                a.width / b.width +
                ',' +
                a.height / b.height +
                ')',
            },
            { transform: 'none', offset: 0.84 },
            { opacity: 0 },
          ],
          { duration: 600, easing: 'cubic-bezier(.2,.7,.2,1)' },
        );
        animation.onfinish = () => ghost?.remove();
      }
    }
    const observer = new ResizeObserver(restore);
    observer.observe(main);
    const timeout = setTimeout(() => observer.disconnect(), 3000);
    return () => {
      remember(posKey, last);
      if (pathname === '/thuc-don') remember(menuKey, last);
      clearTimeout(timeout);
      controller.abort();
      observer.disconnect();
      animation?.cancel();
      ghost?.remove();
    };
  }, [key, pathname, search, hash, navigation]);
  return (
    <div className="route-veil" ref={effect} aria-hidden="true">
      <i />
      <i />
    </div>
  );
}
