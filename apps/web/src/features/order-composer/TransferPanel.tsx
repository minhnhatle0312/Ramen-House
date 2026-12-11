import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useResource, useAction } from '../../services/api/hooks';
import { api, post, time } from '../../services/api/client';
import type { FloorData, SessionData } from '../../services/api/types';
import { Feedback } from '../../components/feedback/Feedback';

export function TransferPanel({
  sessionId,
  version,
  onClose,
}: {
  sessionId: string;
  version: number;
  onClose: () => void;
}) {
  const floor = useResource<FloorData>('/floor'),
    action = useAction(),
    navigate = useNavigate();
  const [kind, setKind] = useState<'move' | 'attach' | 'merge'>('move'),
    [target, setTarget] = useState(''),
    [reason, setReason] = useState(''),
    [minutes, setMinutes] = useState(90);
  const key = useRef(crypto.randomUUID());
  const selected = floor.data?.tables.find((t) => t.id === target);
  function changed() {
    key.current = crypto.randomUUID();
  }
  return (
    <section className="card">
      <div className="row between">
        <h2>Chuyển / ghép bàn</h2>
        <button className="button ghost" onClick={onClose}>
          Đóng
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(async () => {
            const targetSession =
              kind === 'merge' && selected?.session_id
                ? await api<SessionData>('/sessions/' + selected.session_id)
                : null;
            const result = await post<{ sessionId: string }>(
              `/sessions/${sessionId}/transfer`,
              {
                action: kind,
                targetTableId: target,
                expectedVersion: version,
                targetVersion: targetSession?.session.version,
                expectedRemainingMinutes: minutes,
                reason,
              },
              key.current,
            );
            onClose();
            navigate('/phuc-vu/phien/' + result.sessionId);
            window.dispatchEvent(new CustomEvent('nhatlee:session-refresh'));
          }, 'Đã cập nhật bàn và đích giao món.');
        }}
      >
        <div className="form-grid">
          <label>
            Nghiệp vụ
            <select
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as typeof kind);
                setTarget('');
                changed();
              }}
            >
              <option value="move">Chuyển toàn bộ khách sang bàn trống</option>
              <option value="attach">Thêm bàn trống vào phiên hiện tại</option>
              <option value="merge">Ghép hai phiên đang phục vụ</option>
            </select>
          </label>
          <label>
            Bàn đích
            <select
              required
              value={target}
              onChange={(e) => {
                setTarget(e.target.value);
                changed();
              }}
            >
              <option value="">Chọn bàn đích</option>
              {floor.data?.tables
                .filter(
                  (t) =>
                    t.session_id !== sessionId &&
                    (kind === 'merge' ? t.status === 'serving' : t.status === 'empty'),
                )
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code} · {t.capacity} chỗ · {t.area_name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Thời gian phục vụ còn lại (phút)
            <input
              required
              type="number"
              min={15}
              max={240}
              value={minutes}
              onChange={(e) => {
                setMinutes(Number(e.target.value));
                changed();
              }}
            />
          </label>
        </div>
        {selected?.next_reservation && (
          <p className="notice">Bàn đích có lịch lúc {time(selected.next_reservation)}.</p>
        )}
        <label>
          Lý do
          <input
            required
            minLength={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              changed();
            }}
          />
        </label>
        {kind === 'merge' && (
          <p className="notice">
            Phiên hiện tại sẽ nhập vào phiên bàn đích. Người phụ trách phiên đích tiếp tục chịu
            trách nhiệm; các lượt gọi, giá đã chốt và lịch sử bàn được giữ nguyên. Hai bản nháp được
            gộp để tiếp tục chỉnh sửa.
          </p>
        )}
        <button className="button" disabled={action.busy || !target}>
          Xác nhận{' '}
          {kind === 'move' ? 'chuyển bàn' : kind === 'attach' ? 'thêm bàn' : 'ghép hai phiên'}
        </button>
      </form>
      <Feedback error={floor.error || action.error} message={action.message} />
    </section>
  );
}
