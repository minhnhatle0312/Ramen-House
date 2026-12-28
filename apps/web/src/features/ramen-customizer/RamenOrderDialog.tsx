import { useEffect, useRef, useState } from 'react';
import type { DraftLine, Dish } from '../../services/api/types';
import { RamenBuilder } from './RamenBuilder';

export function RamenOrderDialog({
  line,
  dishes,
  onClose,
  onSave,
}: {
  line?: DraftLine;
  dishes: Dish[];
  onClose: () => void;
  onSave: (line: DraftLine) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [notes, setNotes] = useState(line?.notes ?? '');
  const [seatLabel, setSeat] = useState(line?.seatLabel ?? '');
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog ref={dialog} className="ramen-dialog" aria-labelledby="ramen-title" onCancel={onClose}>
      <div className="row between">
        <h2 id="ramen-title">Ramen theo yêu cầu</h2>
        <button className="button outline" onClick={onClose}>
          Đóng
        </button>
      </div>
      <div className="form-grid">
        <label>
          Vị trí khách
          <input maxLength={30} value={seatLabel} onChange={(e) => setSeat(e.target.value)} />
        </label>
        <label>
          Ghi chú riêng cho bếp
          <input maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
      </div>
      <p className="muted">Báo giá cho một tô. Kho cả lượt được kiểm tra khi gửi bếp.</p>
      <RamenBuilder
        dishes={dishes}
        editing={!!line}
        initial={
          line?.ramen
            ? { dishId: line.dishId, optionIds: line.optionIds, ramen: line.ramen }
            : undefined
        }
        onAdd={(value) => {
          if (dialog.current?.open)
            onSave({ ...value, notes, seatLabel, quantity: line?.quantity ?? 1 });
        }}
      />
    </dialog>
  );
}
