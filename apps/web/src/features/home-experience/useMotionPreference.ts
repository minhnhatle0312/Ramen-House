import { useEffect, useState } from 'react';

export function useMotionPreference() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () =>
      setReduced(query.matches || document.documentElement.dataset.reducedMotion === 'true');
    sync();
    query.addEventListener('change', sync);
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-reduced-motion'],
    });
    return () => {
      query.removeEventListener('change', sync);
      observer.disconnect();
    };
  }, []);
  return reduced;
}
