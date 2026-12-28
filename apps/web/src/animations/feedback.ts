export function flyToCart(button: HTMLElement) {
  const from = button.closest('article')?.querySelector('img');
  const cart = document.querySelector('a[href="/tai-ban/gio-hang"]');
  if (!from || !cart || document.documentElement.dataset.effects !== 'true') return;
  const a = from.getBoundingClientRect(),
    b = cart.getBoundingClientRect(),
    thumb = from.cloneNode() as HTMLImageElement;
  const p = button.getBoundingClientRect();
  const x = a.bottom > 0 ? a.left + a.width / 2 : p.left + p.width / 2,
    y = a.bottom > 0 ? a.top + a.height / 2 : p.top;
  const dx = b.left + b.width / 2 - x,
    dy = Math.max(40, b.top + b.height / 2) - y;
  thumb.alt = '';
  Object.assign(thumb.style, {
    position: 'fixed',
    left: x - 32 + 'px',
    top: y - 32 + 'px',
    width: '64px',
    height: '64px',
    objectFit: 'cover',
    borderRadius: '50%',
    pointerEvents: 'none',
    zIndex: '900',
  });
  document.body.append(thumb);
  const anim = thumb.animate(
    [
      { transform: 'scale(1)' },
      { transform: 'translate(' + dx / 2 + 'px,' + (dy / 2 - 64) + 'px) scale(.85)' },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.18)', opacity: 0.2 },
    ],
    { duration: 500, easing: 'ease-in' },
  );
  anim.onfinish = () => thumb.remove();
  anim.oncancel = () => thumb.remove();
}
