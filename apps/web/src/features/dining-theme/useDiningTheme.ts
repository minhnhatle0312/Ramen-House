import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { DiningAppearance } from '@nhatlee/contracts';
import type { ContentData } from '../../services/api/types';
import type { useResource } from '../../services/api/hooks';

export function useDiningContent() {
  return useOutletContext<ReturnType<typeof useResource<ContentData>>>();
}

const restaurantDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function useDiningTheme(appearance?: DiningAppearance) {
  const [today, setToday] = useState(() => restaurantDate.format(new Date()));
  useEffect(() => {
    const update = () => setToday(restaurantDate.format(new Date()));
    const timer = window.setInterval(update, 30_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  const active = appearance?.events.find(({ start, end }) => start <= today && today <= end);
  return active?.theme ?? appearance?.theme ?? 'system';
}
