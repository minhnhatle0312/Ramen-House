import { useEffect } from 'react';
import { useResource } from '../../services/api/hooks';

export const kinds = { omakase: 'Omakase', workshop: 'Lớp làm ramen', chef: 'Gặp đầu bếp' };
export type Slot = {
  experience_kind: keyof typeof kinds;
  id: string;
  table_id: string;
  counter: string;
  area_name: string;
  package_name: string;
  chef: string;
  seasonal_menu: string;
  price: number;
  deposit_policy: string;
  capacity: number;
  start_at: string;
  end_at: string;
  state: 'open' | 'paused' | 'cancelled';
  available: number[];
};
export type Guest = {
  id: string;
  omakase_id: string;
  customer_name: string;
  contact: string;
  guest_count: number;
  status: string;
  ticket: number | null;
  offer_until: string | null;
  version: number;
  seat_numbers: number[];
  avoid_ingredients: string;
  notes: string;
};
export const minutes = (slot: Slot) =>
  Math.round((Date.parse(slot.end_at) - Date.parse(slot.start_at)) / 60000);
export function useSchedule<T extends { slots: Slot[] }>(path: string) {
  const r = useResource<T>(path);
  const { reload } = r;
  useEffect(() => {
    if (!path.startsWith('/public/')) return;
    const refresh = () => {
      if (!document.hidden) void reload();
    };
    const timer = window.setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [reload, path]);
  return r;
}
