import { useEffect, useRef, type ReactNode } from 'react';
import { useMotionPreference } from './useMotionPreference';

// Content stays visible without IntersectionObserver or the animation API.
export function Reveal({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useMotionPreference();
  useEffect(() => {
    const node = ref.current;
    if (
      CSS.supports('animation-timeline:view()') ||
      !node ||
      reduced ||
      !('IntersectionObserver' in window) ||
      !node.animate
    )
      return;
    let animation: Animation | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        animation = node.animate(
          [
            { opacity: 0.25, transform: 'translateY(24px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ],
          { duration: 650, delay, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' },
        );
        observer.disconnect();
      },
      { threshold: 0.12 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      animation?.cancel();
    };
  }, [reduced, delay]);
  return (
    <div ref={ref} className="reveal-section">
      {children}
    </div>
  );
}
