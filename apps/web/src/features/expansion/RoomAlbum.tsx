import { useState, useRef } from 'react';
import { compress } from '../menu-gallery/DishRatings';
import { post, time } from '../../services/api/client';
type Photo = {
  id: string;
  caption: string;
  photo: string;
  mine: boolean;
  nickname?: string;
  created_at: string;
};
type Change = { action: 'add'; photo: string; caption: string } | { action: 'remove'; id: string };
export function RoomAlbum({
  token,
  voter,
  member,
}: {
  token: string;
  voter: string;
  member: boolean;
}) {
  const [photos, set] = useState<Photo[]>([]),
    [busy, lock] = useState(false),
    [note, report] = useState('');
  const pending = useRef(false);
  async function load(change?: Change | FormData) {
    if (pending.current) return false;
    pending.current = true;
    lock(true);
    report('');
    try {
      let action: Change | undefined;
      if (change instanceof FormData) {
        const file = change.get('photo');
        if (!(file instanceof File) || !file.size) throw Error('Hãy chọn một ảnh.');
        action = {
          action: 'add',
          caption: String(change.get('caption') ?? ''),
          photo: await compress(file),
        };
      } else action = change;
      const r = await post<{ photos: Photo[] }>('/customers/experience/plans/album', {
        token,
        voter,
        change: action,
      });
      set(r.photos);
      report(
        action?.action === 'add' ? 'Đã thêm ảnh.' : action ? 'Đã gỡ ảnh.' : 'Đã cập nhật album.',
      );
      return true;
    } catch (e) {
      report((e as Error).message);
      return false;
    } finally {
      pending.current = false;
      lock(false);
    }
  }
  return (
    <details
      className="taste-lab"
      onToggle={(e) => {
        if (e.currentTarget.open) void load();
        else set([]);
      }}
    >
      <summary>Album buổi hẹn</summary>
      <p>
        Tối đa 12 ảnh thu nhỏ. Ai có liên kết phòng đều xem và tải được ảnh cho tới khi phòng hết
        hạn. Hãy xin phép người trong ảnh trước khi đăng.
      </p>
      {member ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            if (await load(new FormData(form))) form.reset();
          }}
        >
          <label>
            Ảnh kỷ niệm · JPG, PNG hoặc WebP dưới 8 MB
            <input type="file" name="photo" required accept="image/jpeg,image/png,image/webp" />
          </label>
          <label>
            Lời nhắn
            <input name="caption" maxLength={120} />
          </label>
          <button className="button" disabled={busy || photos.length >= 12}>
            Chia sẻ ảnh với phòng
          </button>
        </form>
      ) : (
        <p>Lưu phiếu để thêm ảnh.</p>
      )}
      <button className="text-link" disabled={busy} onClick={() => void load()}>
        Làm mới album
      </button>
      <p role="status">{note}</p>
      <div className="score-grid">
        {photos.map((p) => (
          <figure key={p.id} style={{ margin: 0 }}>
            <a href={p.photo} download={'nhatlee-' + p.id + '.jpg'}>
              <img
                style={{ width: '100%', aspectRatio: 1, objectFit: 'cover', borderRadius: 12 }}
                src={p.photo}
                alt={p.caption || 'Ảnh trong album'}
              />
            </a>
            <figcaption>
              {p.caption}
              <br />
              <small>
                {p.nickname ?? 'Khách'} · {time(p.created_at)}
              </small>
            </figcaption>
            {p.mine && (
              <button
                type="button"
                className="text-link"
                disabled={busy}
                onClick={() => {
                  if (confirm('Gỡ ảnh của bạn khỏi album?'))
                    void load({ action: 'remove', id: p.id });
                }}
              >
                Gỡ ảnh
              </button>
            )}
          </figure>
        ))}
      </div>
    </details>
  );
}
