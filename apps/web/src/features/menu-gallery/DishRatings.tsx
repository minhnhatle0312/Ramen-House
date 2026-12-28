import { useState } from 'react';
import { useResource } from '../../services/api/hooks';
import { post } from '../../services/api/client';
const fields = {
  broth: 'Nước dùng',
  noodle: 'Độ mềm của mì',
  topping: 'Topping',
  portion: 'Khẩu phần',
  value: 'Đáng tiền',
  speed: 'Tốc độ phục vụ',
};
export type DishRating = {
  name?: string;
  display_name?: string;
  rating: number;
  note?: string;
  photo?: string;
  aspects: Record<string, number>;
};
export function RatingCard({ entry }: { entry: DishRating }) {
  return (
    <div className="rating-note">
      <b>
        {entry.name ?? entry.display_name} · {entry.rating}/5
      </b>
      <p>
        {Object.entries(fields)
          .filter(([k]) => entry.aspects[k])
          .map(([k, v]) => v + ' ' + entry.aspects[k] + '/5')
          .join(' · ')}
      </p>
      {entry.note && <p>{entry.note}</p>}
      {entry.photo && <img loading="lazy" width={180} alt="Món khách đã dùng" src={entry.photo} />}
    </div>
  );
}
export function DishRatings({ dishId }: { dishId: string }) {
  const r = useResource<{ score: number | null; total: number; entries: DishRating[] }>(
    '/public/reviews/dish/' + dishId,
  );
  return (
    <div className="dish-ratings">
      <h3>Đánh giá món này</h3>
      {r.error ? (
        <p>Chưa tải được điểm món.</p>
      ) : !r.data ? (
        <p>Đang tải…</p>
      ) : r.data.total ? (
        <>
          <strong>
            ★ {r.data.score} / 5 · {r.data.total} lượt
          </strong>
          {r.data.entries.map((entry, i) => (
            <RatingCard key={i} entry={entry} />
          ))}
        </>
      ) : (
        <p>Chưa có đánh giá món được công bố.</p>
      )}
    </div>
  );
}
type Item = { lineId: string; name: string };
export type Score = DishRating & { lineId: string };
export async function compress(file: File) {
  if (file.size > 8 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/.test(file.type))
    throw Error('Chọn ảnh JPG, PNG hoặc WebP tối đa 8 MB.');
  const source = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    for (const side of [640, 480, 320, 220]) {
      const scale = Math.min(1, side / Math.max(source.width, source.height));
      canvas.width = Math.max(1, Math.round(source.width * scale));
      canvas.height = Math.max(1, Math.round(source.height * scale));
      canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height);
      const jpg = canvas.toDataURL('image/jpeg', 0.74);
      if (jpg.length <= 64000) return jpg;
    }
    throw Error('Không thể thu gọn ảnh này.');
  } finally {
    source.close();
  }
}
export function MealRatings({
  code,
  items,
  set,
}: {
  code: string;
  items: Score[];
  set: (s: Score[]) => void;
}) {
  const [rows, show] = useState<Item[]>(),
    [busy, lock] = useState(false),
    [error, say] = useState('');
  const update = (entry: Score) => set([...items.filter((x) => x.lineId !== entry.lineId), entry]);
  async function load() {
    lock(true);
    say('');
    try {
      show((await post<{ items: Item[] }>('/public/reviews/items', { code })).items);
    } catch (e) {
      say((e as Error).message);
    } finally {
      lock(false);
    }
  }
  return (
    <fieldset disabled={busy} className="meal-ratings">
      <legend>Chấm điểm món đã dùng · tùy chọn</legend>
      {!rows && (
        <button
          className="button outline"
          type="button"
          disabled={code.length < 20}
          onClick={() => void load()}
        >
          Xem món theo mã
        </button>
      )}
      {rows?.length === 0 && <p>Chưa có món đã phục vụ trong phiên này.</p>}
      {rows?.map(({ lineId, name }) => {
        const item = items.find((x) => x.lineId === lineId);
        return (
          <div key={lineId}>
            <label className="check">
              <input
                type="checkbox"
                checked={!!item}
                disabled={!item && items.length >= 30}
                onChange={() =>
                  item
                    ? set(items.filter((x) => x !== item))
                    : update({ lineId, rating: 5, aspects: {} })
                }
              />
              {name}
            </label>
            {item && (
              <>
                <label>
                  Điểm món
                  <select
                    value={item.rating}
                    onChange={(e) => update({ ...item, rating: +e.target.value })}
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} sao
                      </option>
                    ))}
                  </select>
                </label>
                <div className="score-grid">
                  {Object.entries(fields).map(([k, label]) => (
                    <label key={k}>
                      {label}
                      <select
                        value={item.aspects[k] ?? ''}
                        onChange={(e) => {
                          const aspects = { ...item.aspects };
                          if (e.target.value) aspects[k] = +e.target.value;
                          else delete aspects[k];
                          update({ ...item, aspects });
                        }}
                      >
                        <option value="">Bỏ qua</option>
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                <label>
                  Nhận xét món
                  <textarea
                    maxLength={500}
                    value={item.note ?? ''}
                    onChange={(e) => update({ ...item, note: e.target.value })}
                  />
                </label>
                <label>
                  Ảnh món để công khai sau khi duyệt · tối đa 4 món có ảnh
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={!item.photo && items.filter((x) => x.photo).length >= 4}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      lock(true);
                      say('');
                      try {
                        update({ ...item, photo: await compress(file) });
                      } catch (err) {
                        say((err as Error).message);
                      } finally {
                        lock(false);
                      }
                    }}
                  />
                </label>
                {item.photo && (
                  <>
                    <img alt="Xem trước" width={120} src={item.photo} />
                    <button type="button" onClick={() => update({ ...item, photo: undefined })}>
                      Bỏ ảnh
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        );
      })}
      {busy && <p role="status">Đang xử lý…</p>}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
export function RecipeFeedback() {
  const { data, error } = useResource<{
    rows: Array<
      { name: string; versions: string[]; score: number; total: number } & Record<string, unknown>
    >;
  }>('/reviews/recipes');
  return (
    <details className="card">
      <summary>Điểm món theo phiên bản công thức</summary>
      <p>Chỉ gồm các đánh giá đã công khai. Một nhóm có thể gồm công thức nền và phần thêm.</p>
      {error ||
        (!data
          ? 'Đang tải…'
          : !data.rows.length
            ? 'Chưa có điểm theo món.'
            : data.rows.map((r, i) => (
                <div key={i} className="rating-note">
                  <b>
                    {r.name} · {r.score}/5 · {r.total} lượt
                  </b>
                  <p>{r.versions?.map((id) => id.slice(0, 8)).join(' + ')}</p>
                  <p>
                    {Object.entries(fields)
                      .map(([k, v]) => v + ' ' + (r[k] ?? '—'))
                      .join(' · ')}
                  </p>
                </div>
              )))}
    </details>
  );
}
