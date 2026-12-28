import { useRef } from 'react';
import { useAction, useResource } from '../../services/api/hooks';
import { post, time } from '../../services/api/client';
import { changeEvent, useStream } from './stream';
import './notifications.css';

type Inbox = {
  unread: number;
  through: string;
  entries: { id: string; read: boolean; title: string; time: string }[];
};
export function Notifications() {
  const dialog = useRef<HTMLDialogElement>(null);
  const r = useResource<Inbox>('/notifications');
  const a = useAction();
  const state = useStream((types) =>
    window.dispatchEvent(new CustomEvent(changeEvent, { detail: types })),
  );
  const count = r.data?.unread ?? 0;
  function read(body: object) {
    void a.run(async () => {
      await post('/notifications/read', body);
      await r.reload();
    }, '');
  }
  return (
    <div className="live-inbox">
      <button
        className="button outline"
        title={state}
        aria-label={'Thông báo, ' + count + ' chưa đọc'}
        onClick={() => dialog.current?.showModal()}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path d="M3 18h18l-2-4V9a7 7 0 0 0-14 0v5zM10 21h4M12 2V0" />
        </svg>
        {count > 0 && <span>{count > 99 ? '99+' : count}</span>}
      </button>
      <dialog ref={dialog} aria-label="Thông báo">
        <div className="row between">
          <h2>Thông báo</h2>
          <button className="button outline" onClick={() => dialog.current?.close()}>
            Đóng
          </button>
        </div>
        <p role="status">
          {state} · {count} chưa đọc
        </p>
        {count > 0 && (
          <button
            className="button"
            disabled={a.busy}
            onClick={() => read({ through: r.data?.through })}
          >
            Đánh dấu tất cả đã đọc
          </button>
        )}
        {(r.error || a.error) && <p role="alert">{r.error || a.error}</p>}
        {r.data?.entries.length === 0 && <p>Chưa có thông báo.</p>}
        {r.data?.entries.map((item) => (
          <div className="live-entry" key={item.id}>
            <div>
              <strong>{item.title}</strong>
              <small>{time(item.time)}</small>
            </div>
            {item.read ? (
              <small>Đã đọc</small>
            ) : (
              <button
                className="button outline"
                disabled={a.busy}
                onClick={() => read({ id: item.id })}
              >
                Đánh dấu đã đọc
              </button>
            )}
          </div>
        ))}
        {r.data?.entries.length === 50 && <small>Đang hiển thị 50 thông báo mới nhất.</small>}
      </dialog>
    </div>
  );
}
