import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../../services/api/client';
import type { DraftLine, SessionData } from '../../services/api/types';

// Keep one immutable request until acknowledged; a retry must reuse its body and key.
export function useDraft(id: string | undefined, server: SessionData['draft'] | undefined) {
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [status, setStatus] = useState('Đang tải nháp…');
  const [error, setError] = useState('');
  const state = useRef({
    id,
    version: 0,
    initialized: false,
    dirty: false,
    conflict: false,
    lines: [] as DraftLine[],
    pending: null as null | { key: string; body: string; lines: DraftLine[] },
  });
  const flight = useRef<Promise<number> | null>(null);
  useEffect(() => {
    if (state.current.id !== id) {
      state.current = {
        id,
        version: 0,
        initialized: false,
        dirty: false,
        conflict: false,
        lines: [],
        pending: null,
      };
      setLines([]);
    }
    const s = state.current;
    if (server && !s.dirty && !s.pending && !flight.current) {
      s.initialized = true;
      s.version = server.version;
      s.lines = server.lines;
      setLines(server.lines);
      setStatus('Đã lưu trên máy chủ');
    }
  }, [id, server]);
  const change = useCallback((next: DraftLine[]) => {
    const s = state.current;
    s.lines = next;
    s.dirty = true;
    setLines(next);
    setStatus('Có thay đổi chưa lưu');
  }, []);
  const save = useCallback(async (): Promise<number> => {
    if (flight.current) return flight.current;
    const s = state.current;
    if (!s.initialized) throw new Error('Chờ tải nháp trước khi sửa.');
    if (s.conflict)
      throw new Error(
        'Nháp đã đổi trên thiết bị khác. Sao chép ghi chú cần giữ rồi tải lại trang để lấy bản mới.',
      );
    const work = async () => {
      try {
        while (s.dirty || s.pending) {
          s.pending ??= {
            key: crypto.randomUUID(),
            body: JSON.stringify({ expectedVersion: s.version, lines: s.lines }),
            lines: s.lines,
          };
          const pending = s.pending;
          setStatus('Đang lưu nháp…');
          const result = await api<{ draft: SessionData['draft'] }>(`/orders/${s.id}/draft`, {
            method: 'PUT',
            headers: { 'Idempotency-Key': pending.key },
            body: pending.body,
          });
          s.version = result.draft.version;
          s.pending = null;
          s.dirty = s.lines !== pending.lines;
        }
        setError('');
        setStatus('Đã lưu trên máy chủ');
        return s.version;
      } catch (e) {
        if (e instanceof ApiError && e.code === 'VERSION_CONFLICT') s.conflict = true;
        // A rejected transaction did not save anything; allow corrected input to form a new request.
        if (e instanceof ApiError && e.status >= 400 && e.status < 500 && !s.conflict)
          s.pending = null;
        setError((e as Error).message);
        setStatus('Chưa lưu được — giữ màn hình và thử lại');
        throw e;
      }
    };
    flight.current = work();
    try {
      return await flight.current;
    } finally {
      flight.current = null;
    }
  }, []);
  useEffect(() => {
    if (!state.current.dirty) return;
    const timer = window.setTimeout(() => {
      void save().catch(() => {});
    }, 800);
    return () => clearTimeout(timer);
  }, [lines, save]);
  useEffect(() => {
    const retry = () => {
      if (state.current.dirty) void save().catch(() => {});
    };
    const guard = (event: BeforeUnloadEvent) => {
      if (state.current.dirty || state.current.pending) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    const guardLink = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('a[href]')) return;
      if (state.current.dirty || state.current.pending) {
        event.preventDefault();
        event.stopPropagation();
        setError('Nháp chưa lưu xong. Chờ lưu hoặc bấm Lưu nháp trước khi chuyển trang.');
        void save().catch(() => {});
      }
    };
    window.addEventListener('online', retry);
    window.addEventListener('beforeunload', guard);
    document.addEventListener('click', guardLink, true);
    return () => {
      window.removeEventListener('online', retry);
      window.removeEventListener('beforeunload', guard);
      document.removeEventListener('click', guardLink, true);
    };
  }, [save]);
  const submitted = () => {
    state.current.lines = [];
    state.current.dirty = false;
    state.current.pending = null;
    state.current.version += 1;
    setLines([]);
  };
  return { lines, change, save, status, error, submitted };
}
