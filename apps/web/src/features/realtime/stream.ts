import { useEffect, useRef, useState } from 'react';

export const changeEvent = 'nhatlee:live';
const resources: Record<string, string[]> = {
  reports: [
    'payment',
    'order',
    'kitchen',
    'reservation',
    'inventory',
    'session',
    'service',
    'table',
    'omakase',
  ],
  service: ['service', 'session', 'payment', 'order', 'kitchen', 'shift', 'qr'],
  floor: ['table', 'reservation', 'session', 'payment', 'order', 'omakase'],
  sessions: ['session', 'order', 'kitchen', 'payment'],
  expansion: ['service', 'kitchen', 'order', 'session', 'payment', 'table', 'reservation'],
  finance: ['session', 'payment'],
  invoices: ['payment'],
  supply: ['inventory', 'order', 'kitchen'],
  payments: ['session', 'order', 'kitchen', 'payment'],
  qr: ['qr', 'session', 'payment'],
  kitchen: ['order', 'kitchen', 'session'],
  reservations: ['reservation', 'session', 'omakase'],
  omakase: ['reservation', 'omakase'],
  inventory: ['inventory', 'kitchen', 'order'],
  shifts: ['shift'],
  menu: ['menu', 'sale-status', 'inventory', 'order', 'kitchen'],
  notifications: ['*'],
};
export function watchResource(path: string, refresh: () => void) {
  const topics = resources[path.split('/')[1] ?? ''];
  if (!topics) return;
  function changed(e: Event) {
    const types = (e as CustomEvent<string[]>).detail;
    if (
      types.includes('sync') ||
      topics!.includes('*') ||
      types.some((type) => topics!.includes(type.split('.')[0]!))
    )
      refresh();
  }
  window.addEventListener(changeEvent, changed);
  return () => window.removeEventListener(changeEvent, changed);
}

// Fetch keeps the QR credential in a header. Only the server's single-line JSON frames are used.
export function useStream(onChange: (types: string[]) => void, token?: string) {
  const callback = useRef(onChange);
  callback.current = onChange;
  const [state, setState] = useState('Đang kết nối');
  useEffect(() => {
    let stopped = false,
      connected = false,
      controller: AbortController | undefined;
    let retry = 0,
      watchdog = 0,
      attempts = 0,
      lastId = '';
    const sync = () => callback.current(['sync']);
    const fallback = window.setInterval(
      () => {
        if (!connected && !document.hidden) sync();
      },
      token ? 8000 : 10000,
    );
    const visible = () => {
      if (!document.hidden) sync();
    };
    document.addEventListener('visibilitychange', visible);
    function deadline() {
      clearTimeout(watchdog);
      watchdog = window.setTimeout(() => controller?.abort(), 25000);
    }
    async function connect() {
      controller = new AbortController();
      deadline();
      try {
        const headers = new Headers({ Accept: 'text/event-stream' });
        if (token) headers.set('X-Guest-Token', token);
        if (lastId) headers.set('Last-Event-ID', lastId);
        const res = await fetch('/api/v1/' + (token ? 'public/qr/' : '') + 'events', {
          headers,
          signal: controller.signal,
          cache: 'no-store',
        });
        if (res.status === 401 || res.status === 403) {
          setState('Phiên đã hết hạn');
          sync();
          return;
        }
        if (!res.ok || !res.body || !res.headers.get('content-type')?.includes('text/event-stream'))
          throw Error();
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let buffer = '';
        while (!stopped) {
          const { done, value } = await reader.read();
          if (done) break;
          deadline();
          buffer += value;
          const frames = buffer.split('\n\n');
          buffer = frames.pop()!;
          for (const frame of frames) {
            const lines = frame.split('\n');
            const id = lines.find((l) => l.startsWith('id: '))?.slice(4);
            const data = lines.find((l) => l.startsWith('data: '))?.slice(6);
            if (!data) continue;
            const types: string[] = JSON.parse(data);
            if (types.includes('expired')) {
              setState('Phiên đã hết hạn');
              sync();
              return;
            }
            if (id) lastId = id;
            connected = true;
            attempts = 0;
            setState('Trực tuyến');
            callback.current(types);
          }
        }
      } catch {
        controller.abort();
      } finally {
        clearTimeout(watchdog);
      }
      if (stopped) return;
      connected = false;
      setState('Cập nhật định kỳ');
      retry = window.setTimeout(connect, Math.min(15000, 1500 * 2 ** attempts++));
    }
    void connect();
    return () => {
      stopped = true;
      controller?.abort();
      clearTimeout(retry);
      clearTimeout(watchdog);
      clearInterval(fallback);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [token]);
  return state;
}
