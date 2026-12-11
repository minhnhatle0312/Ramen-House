import { useEffect, useState } from 'react';
import { useResource, useAction } from '../../../services/api/hooks';
import { api, post, time } from '../../../services/api/client';
import type { RestaurantContent } from '../../../services/api/types';
import { Feedback } from '../../../components/feedback/Feedback';
export function ContentPage() {
  const r = useResource<{ draft: RestaurantContent; published: RestaurantContent }>('/content'),
    a = useAction();
  const [form, setForm] = useState<RestaurantContent | null>(null),
    [preview, setPreview] = useState(false);
  useEffect(() => {
    if (r.data) setForm(r.data.draft);
  }, [r.data]);
  return (
    <>
      <div className="page-heading row between">
        <div>
          <p className="eyebrow">CÂU CHUYỆN CÔNG KHAI</p>
          <h1>Nội dung website</h1>
        </div>
        <button className="button outline" onClick={() => setPreview(!preview)}>
          {preview ? 'Đóng xem trước' : 'Xem trước nội dung'}
        </button>
      </div>
      <Feedback error={r.error || a.error} message={a.message} />
      {form && (
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            void a.run(async () => {
              await api('/content', { method: 'PUT', body: JSON.stringify(form) });
              await r.reload();
            }, 'Đã lưu nháp, nội dung công khai chưa đổi.');
          }}
        >
          <div className="form-grid">
            {(
              [
                'name',
                'tagline',
                'address',
                'phone',
                'hours',
                'videoUrl',
                'posterUrl',
                'mapUrl',
              ] as const
            ).map((field, n) => (
              <label key={field}>
                {
                  [
                    'Tên quán',
                    'Câu giới thiệu',
                    'Địa chỉ',
                    'Điện thoại',
                    'Giờ phục vụ hiển thị',
                    'Video HTTPS có quyền sử dụng',
                    'Ảnh bìa video HTTPS',
                    'Liên kết bản đồ HTTPS',
                  ][n]
                }
                <input
                  value={form[field]}
                  onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                />
              </label>
            ))}
            <label>
              Giá Omakase / khách
              <input
                type="number"
                min={0}
                value={form.omakasePrice}
                onChange={(e) => setForm({ ...form, omakasePrice: Number(e.target.value) })}
              />
            </label>
            <label>
              Thời lượng Omakase (phút)
              <input
                type="number"
                min={30}
                max={240}
                value={form.omakaseDuration}
                onChange={(e) => setForm({ ...form, omakaseDuration: Number(e.target.value) })}
              />
            </label>
          </div>
          <label>
            Câu chuyện quán
            <textarea
              rows={6}
              value={form.story}
              onChange={(e) => setForm({ ...form, story: e.target.value })}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={form.isDemo}
              onChange={(e) => setForm({ ...form, isDemo: e.target.checked })}
            />
            Ghi rõ dữ liệu minh họa
          </label>
          <p className="muted">
            Trước khi xuất bản, xác nhận quyền sử dụng ảnh/video và nội dung thật của nhà hàng. Giờ
            phục vụ hiển thị chưa thay cấu hình khung đặt bàn.
          </p>
          <div className="actions">
            <button className="button outline" disabled={a.busy}>
              Lưu nháp
            </button>
            <button
              className="button"
              type="button"
              disabled={a.busy}
              onClick={() =>
                void a.run(async () => {
                  await api('/content', { method: 'PUT', body: JSON.stringify(form) });
                  await post('/content/publish', {});
                  await r.reload();
                }, 'Đã xuất bản nội dung.')
              }
            >
              Lưu & xuất bản
            </button>
          </div>
        </form>
      )}
      {preview && form && (
        <article className="card mobile-preview">
          <p className="eyebrow">XEM TRƯỚC NỘI DUNG</p>
          <h1>{form.name}</h1>
          <h2>{form.tagline}</h2>
          <p>{form.story}</p>
          <p>{form.address || 'Địa chỉ đang cập nhật'}</p>
          <p>
            {form.hours} · {form.phone}
          </p>
        </article>
      )}
    </>
  );
}
interface Review {
  id: string;
  display_name: string;
  rating: number;
  body: string;
  status: string;
  reply: string | null;
  created_at: string;
}
export function ReviewAdminPage() {
  const r = useResource<{ reviews: Review[] }>('/reviews'),
    a = useAction();
  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">LẮNG NGHE KHÁCH HÀNG</p>
        <h1>Kiểm duyệt đánh giá</h1>
      </div>
      <Feedback error={r.error || a.error} message={a.message} />
      {r.data?.reviews.map((rv) => (
        <article className="card" key={rv.id}>
          <div className="row between">
            <h2>
              {rv.display_name} · {rv.rating}/5
            </h2>
            <span className="badge">{rv.status}</span>
          </div>
          <p>{rv.body}</p>
          <small>{time(rv.created_at)}</small>
          {rv.reply && <blockquote>{rv.reply}</blockquote>}
          <div className="actions">
            {(['published', 'hidden'] as const).map((status) => (
              <button
                className="button outline"
                key={status}
                disabled={a.busy}
                onClick={() =>
                  void a.run(async () => {
                    const reason = window.prompt('Lý do kiểm duyệt:');
                    if (!reason) return;
                    const reply =
                      window.prompt('Phản hồi công khai (có thể để trống):', rv.reply ?? '') ?? '';
                    await api('/reviews/' + rv.id, {
                      method: 'PATCH',
                      body: JSON.stringify({ status, reason, reply }),
                    });
                    await r.reload();
                  })
                }
              >
                {status === 'published' ? 'Công bố / phản hồi' : 'Ẩn có lý do'}
              </button>
            ))}
          </div>
        </article>
      ))}
      {!r.data?.reviews.length && <p className="empty">Chưa có đánh giá gửi đến.</p>}
    </>
  );
}
