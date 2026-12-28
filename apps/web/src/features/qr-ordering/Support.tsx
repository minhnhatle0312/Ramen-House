import { useLocation } from 'react-router-dom';
import { useRef, useState } from 'react';
import {
  supportKinds,
  supportLabels,
  supportStates,
  type SupportRequest,
  type SupportKind,
} from '@nhatlee/contracts';
import { api, time } from '../../services/api/client';
import { useAction } from '../../services/api/hooks';
import { Feedback } from '../../components/feedback/Feedback';

export function Support({
  bill,
  split = false,
  requests,
  token,
  reload,
}: {
  bill: boolean;
  split?: boolean;
  requests: SupportRequest[];
  token: string;
  reload: () => void;
}) {
  const food = useLocation().state?.food;
  const line = typeof food === 'string' && !bill ? food.slice(0, 250) : '';
  const [kind, choose] = useState<SupportKind>(
    split ? 'split' : bill ? 'checkout' : line ? 'food' : 'staff',
  );
  const [notes, edit] = useState(line);
  const key = useRef(crypto.randomUUID());
  const a = useAction();
  const open = requests.filter((r) => r.status === 'waiting' || r.status === 'working');
  const duplicate = open.some((r) =>
    bill ? ['checkout', 'split'].includes(r.kind) : r.kind === kind,
  );
  return (
    <>
      <form
        className="qr-box"
        onSubmit={(e) => {
          e.preventDefault();
          void a.run(async () => {
            await api('/public/qr/support', {
              method: 'POST',
              headers: { 'X-Guest-Token': token },
              body: JSON.stringify({ kind, notes, key: key.current }),
            });
            key.current = crypto.randomUUID();
            edit('');
            reload();
          }, 'Đã báo nhân viên. Bạn có thể theo dõi bên dưới.');
        }}
      >
        {bill && (
          <p>Nhân viên sẽ đến xác nhận hóa đơn tại bàn. Bạn chưa bị trừ tiền khi gửi yêu cầu.</p>
        )}
        <div className="ops-options">
          {supportKinds
            .filter((k) => ['checkout', 'split'].includes(k) === bill)
            .map((k) => (
              <button
                key={k}
                type="button"
                className={'button ' + (kind === k ? '' : 'outline')}
                aria-pressed={kind === k}
                disabled={a.busy}
                onClick={() => {
                  choose(k);
                  key.current = crypto.randomUUID();
                }}
              >
                {supportLabels[k]}
              </button>
            ))}
        </div>
        <label>
          Ghi chú cho nhân viên
          <textarea
            disabled={a.busy}
            maxLength={300}
            value={notes}
            onChange={(e) => {
              edit(e.target.value);
              key.current = crypto.randomUUID();
            }}
            placeholder={bill ? 'Ví dụ, cần hai phần hóa đơn' : 'Ví dụ, thêm hai ly nước'}
          />
        </label>
        <button className="button" disabled={duplicate || a.busy}>
          {duplicate ? 'Đang chờ nhân viên' : 'Gửi yêu cầu'}
        </button>
        <Feedback message={a.message} error={a.error} />
      </form>
      {requests.length > 0 && <h2>Yêu cầu của bạn</h2>}
      {requests.map((r) => (
        <article className="qr-box" key={r.id}>
          <div className="row between">
            <strong>{supportLabels[r.kind]}</strong>
            <span className="badge">{supportStates[r.status]}</span>
          </div>
          {r.notes && <div>{r.notes}</div>}
          <small>{time(r.created_at)}</small>
        </article>
      ))}
    </>
  );
}
