import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useMotion } from '../experience/MotionProvider';

const zones = [
  ['.viewer-stage', '↔', 'Kéo'],
  ['.bowl-portrait,.p3-stage canvas,.restaurant-canvas', '⟳', 'Xoay'],
  ['.bowl-stage,.p3-bowl', '〢', 'Xem'],
  ['.dish-zoom,.dish-photo,.menu-image', '⌕', 'Xem'],
  ['.counter-seats,.seat-picker,.visual-booking .card', '席', 'Chọn ghế'],
  ['.visit-address a[target],.floor-map', '⌖', 'Vị trí'],
  ['.club-pass,.member-pass', '印', 'Thành viên'],
  ['[draggable=true]', '✋', 'Kéo'],
  ['.toppings,[data-topping]', '＋', 'Thêm'],
  ['video', '▷', 'Phát'],
  ['a[href*="kham-pha"]', '↗', 'Khám phá'],
  ['a,button,summary', '↗', 'Mở'],
] as const;
const scenes =
  '.bowl-hero,.chapter,.restaurant-banner,.club-pass,.street-frame,.cook-frame,.signature-photo,.member-pass,.visit-photo';
const controls = 'button:not(:disabled),a[href],summary';
export function PointerLayer() {
  const { pathname } = useLocation();
  const { active, cursor, particles, camera, options } = useMotion();
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (
      !active ||
      !host.current ||
      !matchMedia('(any-pointer:fine)').matches ||
      !/^\/(?:$|thuc-don(?:\/|$)|kham-pha|omakase|cau-chuyen|thanh-vien|ghe-quan|dat-ban|tu-tao-ramen)/.test(
        pathname,
      )
    )
      return;
    const layer = host.current,
      dot = layer.querySelector('b')!,
      ring = layer.querySelector('span')!,
      tag = layer.querySelector('em')!;
    const root = document.documentElement;
    const controller = new AbortController(),
      signal = controller.signal;
    let frame = 0,
      x = 0,
      y = 0,
      fx = 0,
      fy = 0,
      last = 0,
      speed = 0,
      wind = 0;
    let scene: HTMLElement | null = null,
      control: HTMLElement | null = null,
      hover: HTMLElement | null = null;
    const intensity = options.intensity / 100;
    const reset = (el: HTMLElement | null) => {
      if (!el) return;
      for (const prop of ['--rx', '--ry', '--shine-x', '--shine-y', '--wind'])
        el.style.removeProperty(prop);
      el.removeAttribute('data-near');
    };
    const hide = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      reset(scene);
      reset(control);
      scene = null;
      control = null;
      hover = null;
      root.removeAttribute('data-nhat-pointer');
      layer.hidden = true;
    };
    const scatter = (px: number, py: number) => {
      if (!particles || layer.childElementCount > 22) return;
      const flake = document.createElement('i');
      flake.style.left = px + 'px';
      flake.style.top = py + 'px';
      layer.append(flake);
      const dx = (Math.random() - 0.5) * 130 + wind * 10;
      const motion = flake.animate(
        [
          { opacity: 0.9, transform: 'rotate(0) scale(1)' },
          {
            opacity: 0,
            transform:
              'translate(' + dx + 'px,' + -Math.random() * 80 + 'px) rotate(230deg) scale(.25)',
          },
        ],
        { duration: 620, easing: 'ease-out' },
      );
      motion.onfinish = () => flake.remove();
    };
    function light(node: HTMLElement) {
      const box = node.getBoundingClientRect();
      const u = Math.max(0, Math.min(1, (fx - box.left) / (box.width || 1))),
        v = Math.max(0, Math.min(1, (fy - box.top) / (box.height || 1)));
      node.style.setProperty('--rx', String((u * 2 - 1) * intensity));
      node.style.setProperty('--ry', String((v * 2 - 1) * intensity));
      node.style.setProperty('--shine-x', u * 100 + '%');
      node.style.setProperty('--shine-y', v * 100 + '%');
      node.style.setProperty('--wind', String(wind * intensity));
      if (!node.dataset.near) node.dataset.near = 'true';
    }
    let previous = 0;
    function draw(ms: number) {
      frame = 0;
      const dt = Math.min(48, ms - previous || 16);
      previous = ms;
      const ease = 1 - Math.exp(-dt / 24);
      fx += (x - fx) * ease;
      fy += (y - fy) * ease;
      if (cursor) {
        dot.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
        ring.style.transform =
          'translate3d(' + fx + 'px,' + fy + 'px,0) scale(' + (1 + speed * 0.12) + ')';
        tag.style.transform =
          'translate3d(' +
          (x > innerWidth - 110 ? x - 94 : x + 20) +
          'px,' +
          (y > innerHeight - 55 ? y - 36 : y + 16) +
          'px,0)';
      }
      if (scene && camera && last > ms - 40) light(scene);
      if (control && last > ms - 40) light(control);

      speed *= Math.exp(-dt / 72);
      wind *= Math.exp(-dt / 80);
      if (Math.abs(x - fx) + Math.abs(y - fy) > 0.35 || speed > 0.02)
        frame = requestAnimationFrame(draw);
    }
    function move(e: PointerEvent) {
      const t = e.target;
      if (
        e.pointerType !== 'mouse' ||
        !(t instanceof HTMLElement || t instanceof SVGElement) ||
        !t.closest('.public-site,.dish-viewer') ||
        t.closest(
          'input,textarea,select,option,form,[contenteditable],.display-dialog,.public-header nav[aria-hidden=true]',
        )
      ) {
        hide();
        return;
      }
      const now = performance.now(),
        dt = Math.max(8, now - last);
      if (!last) {
        fx = e.clientX;
        fy = e.clientY;
      }
      speed = last ? Math.min(3, Math.hypot(x - e.clientX, y - e.clientY) / dt) : 0;
      wind = last ? Math.max(-3, Math.min(3, (e.clientX - x) / dt)) : 0;
      x = e.clientX;
      y = e.clientY;
      last = now;
      if (hover === t) {
        if (!frame) frame = requestAnimationFrame(draw);
        return;
      }
      const next = t.closest<HTMLElement>(scenes),
        button = t.closest<HTMLElement>(controls);
      if (next !== scene) {
        reset(scene);
        scene = next;
      }
      if (button !== control) {
        reset(control);
        control = button;
      }
      if (hover !== t) {
        hover = t as HTMLElement;
        const zone = zones.find(([selector]) => t.closest(selector));
        ring.textContent = zone?.[1] ?? '';
        tag.textContent = zone?.[2] ?? '';
        layer.dataset.mark = String(!!zone);
      }
      // Native controls and top-layer dialogs keep the platform pointer.
      const custom = cursor && !t.closest('dialog,video,audio');
      if (layer.hidden === custom) layer.hidden = !custom;
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function click(e: PointerEvent) {
      if (
        !(e.target instanceof Element) ||
        !e.target.closest('.public-site') ||
        e.target.closest('form,input,textarea,select,dialog')
      )
        return;
      const pulse = document.createElement('u');
      pulse.style.left = e.clientX + 'px';
      pulse.style.top = e.clientY + 'px';
      document.body.append(pulse);
      pulse.className = 'touch-ink';
      pulse.animate(
        [
          { opacity: 0.65, scale: 0.2 },
          { opacity: 0, scale: 2.3 },
        ],
        { duration: 460, easing: 'ease-out' },
      ).onfinish = () => pulse.remove();
      if (e.target.closest('.save-dish[aria-pressed=false],.menu-favorite[aria-pressed=false]'))
        for (let i = 0; i < 7; i++) scatter(e.clientX, e.clientY);
    }
    document.addEventListener('pointermove', move, { signal, passive: true });
    document.addEventListener('pointerdown', click, { signal, passive: true });
    document.addEventListener('pointerleave', hide, { signal });
    document.addEventListener('visibilitychange', hide, { signal });
    window.addEventListener('blur', hide, { signal });
    document.addEventListener('keydown', hide, { signal });
    return () => {
      controller.abort();
      hide();
    };
  }, [active, cursor, particles, camera, options.intensity, pathname]);
  return (
    <div ref={host} className="nhat-pointer" hidden aria-hidden="true">
      <b />
      <span />
      <em />
    </div>
  );
}
