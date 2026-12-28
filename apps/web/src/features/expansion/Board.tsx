import { useState } from 'react';
import { useAuth } from '../../app/providers/auth';
import { time } from '../../services/api/client';
import { Field, Form, Grid, Pick, choices, today, useDesk, type Row } from '../p2/shared';
import { useSync } from './Pickup';
const labels: Record<string, string> = {
  chat: 'Trao đổi',
  lesson: 'Đào tạo',
  job: 'Tuyển dụng',
  equipment: 'Thiết bị',
  maintenance: 'Bảo trì',
  clean: 'Vệ sinh',
  lost: 'Đồ thất lạc',
};
export function Board() {
  const { user } = useAuth(),
    { data: d, status, send, reload } = useDesk('/expansion/board'),
    [kind, set] = useState(
      Object.hasOwn(labels, location.hash.slice(1)) ? location.hash.slice(1) : 'chat',
    );
  useSync(reload, 10000);
  if (!d) return status;
  const rows: Row[] = d.rows.filter((r: Row) => r.kind === kind);
  const create = kind === 'chat' || (['job', 'lesson'].includes(kind) ? d.train : d.manage);
  return (
    <div className="desk">
      <h1>Sổ nội bộ</h1>
      {status}
      <div className="desk-row">
        {Object.entries(labels)
          .filter(([k]) => d.manage || ['chat', 'lesson', 'job'].includes(k))
          .map(([k, t]) => (
            <button key={k} aria-pressed={kind === k} onClick={() => set(k)}>
              {t}
            </button>
          ))}
      </div>
      {d.manage && (
        <details>
          <summary>Đến hạn hôm nay hoặc quá hạn</summary>
          <Grid
            rows={d.rows.filter(
              (r: Row) =>
                ['clean', 'maintenance'].includes(r.kind) &&
                r.deadline <= today() &&
                !r.completed_at,
            )}
            cols={{ deadline: 'Ngày', equipment: 'Thiết bị', title: 'Công việc' }}
          />
        </details>
      )}
      <section key={kind}>
        <h2>{labels[kind]}</h2>
        {kind === 'job' && (
          <p>Tin còn hạn được công khai tại trang tuyển dụng. Ghi cách ứng tuyển trong nội dung.</p>
        )}
        {create && (
          <Form
            key={kind + '-' + rows.length}
            label={kind === 'chat' ? 'Gửi cho nhóm' : 'Thêm mục'}
            submit={(f) =>
              send({
                ...f,
                action: 'new',
                kind,
                due: f.due || null,
                parent: f.parent || null,
                title: kind === 'chat' ? 'Trao đổi' : f.title,
              })
            }
          >
            {kind !== 'chat' && <Field n="title" t="Tiêu đề" />}
            {kind === 'maintenance' && (
              <Pick
                n="parent"
                t="Thiết bị"
                options={choices(
                  d.rows.filter((r: Row) => r.kind === 'equipment' && !r.completed_at),
                  'title',
                )}
              />
            )}
            {!['lesson', 'chat', 'equipment'].includes(kind) && (
              <Field
                n="due"
                type="date"
                t="Ngày thực hiện / hạn"
                optional={!['maintenance', 'clean'].includes(kind)}
              />
            )}
            <label>
              Nội dung
              <textarea name="body" required maxLength={3000} />
            </label>
          </Form>
        )}
        {!rows.length && <p>Chưa có mục nào.</p>}
        {rows.map((r) => (
          <article className="desk-group" key={r.id}>
            <small>
              {r.display_name} · {time(r.created_at)} {r.deadline && ' · ' + r.deadline}
            </small>
            <h3>
              {r.equipment} {r.title}
            </h3>
            <p style={{ whiteSpace: 'pre-wrap' }}>{r.body}</p>
            {r.completed_at ? (
              <p>
                Đã đóng {time(r.completed_at)} · {r.resolution}
              </p>
            ) : (
              <>
                {kind === 'lesson' && (
                  <>
                    {r.readers} lượt đọc{' '}
                    {r.seen ? (
                      ' · Bạn đã đọc'
                    ) : (
                      <button onClick={() => send({ action: 'read', kind, id: r.id })}>
                        Xác nhận đã đọc
                      </button>
                    )}
                  </>
                )}
                {create && (kind !== 'chat' || r.actor === user?.id) && (
                  <details>
                    <summary>Hoàn thành / đóng</summary>
                    <Form
                      label="Xác nhận"
                      submit={(f) =>
                        send({ ...f, kind, action: 'done', id: r.id, version: r.version })
                      }
                    >
                      <Field n="reason" t="Kết quả hoặc lý do" />
                    </Form>
                  </details>
                )}
              </>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
export function Insights() {
  const { data: d, status } = useDesk('/expansion/insights');
  if (!d) return status;
  const max = Math.max(1, ...d.forecast.map((r: Row) => r.net));
  return (
    <div className="desk">
      <h1>Dự báo và phản hồi</h1>
      {status}
      <section>
        <h2>Bảy ngày tới</h2>
        <p>
          Trung bình tối đa bốn ngày cùng thứ, dùng tối đa bảy ngày gần nhất nếu chưa đủ lịch sử
          cùng thứ. Doanh thu sau hoàn, loại QR mô phỏng. Dự báo chỉ để tham khảo.
        </p>
        {d.days ? (
          <>
            {d.forecast.map((r: Row) => (
              <div key={r.day} className="desk-row">
                <span>{r.day}</span>
                <meter min={0} max={max} value={Math.max(0, r.net)} style={{ width: '55%' }} />
                <strong>{Number(r.net).toLocaleString('vi-VN')} đ</strong>
              </div>
            ))}
            <Grid
              title="Dự báo"
              rows={d.forecast}
              cols={{
                day: 'Ngày',
                net: 'Doanh thu',
                guests: 'Khách',
                method: 'Cách tính',
                samples: 'Số mẫu',
              }}
            />
          </>
        ) : (
          <p>Chưa có ngày bán hàng hoàn chỉnh.</p>
        )}
        <details>
          <summary>Dữ liệu dùng để dự báo</summary>
          <Grid rows={d.history} cols={{ day: 'Ngày', net: 'Thuần', guests: 'Khách' }} />
        </details>
      </section>
      <section>
        <h2>Kế hoạch theo {d.days} ngày qua</h2>
        <p>
          Gợi ý một nhân viên cho mỗi tám khách trong giờ. Lượng mua cho tuần tới đã trừ tồn khả
          dụng.
        </p>
        <Grid
          title="Giờ đông"
          rows={d.hours}
          cols={{ hour: 'Giờ', guests: 'Khách trung bình', staff: 'Nhân viên' }}
        />
        <Grid
          title="Mua dự kiến"
          rows={d.supplies}
          cols={{ name: 'Nguyên liệu', daily: 'Mỗi ngày', unit: 'Đơn vị', purchase: 'Cần mua' }}
        />
        <Grid
          title="Dự báo món"
          rows={d.dishes}
          cols={{ name: 'Món', portions: 'Phần mỗi tuần' }}
        />
      </section>
      <section>
        <h2>Cảm xúc theo chủ đề</h2>
        <p>
          Ước lượng bằng từ khóa và điểm sao trên tối đa 1.000 nhận xét gần nhất. Một nhận xét có
          thể thuộc nhiều chủ đề. Đọc nội dung gốc trước khi kết luận.
        </p>
        <Grid
          title="Cảm xúc"
          rows={d.topics}
          cols={{
            name: 'Chủ đề',
            positive: 'Tích cực',
            neutral: 'Trung lập',
            negative: 'Tiêu cực',
          }}
        />
        <details>
          <summary>Nội dung gốc</summary>
          <Grid
            rows={d.comments.map((r: Row) => ({
              ...r,
              kind: ({ positive: 'Tích cực', negative: 'Tiêu cực', neutral: 'Trung lập' } as Row)[
                r.kind
              ],
            }))}
            cols={{
              created_at: 'Ngày',
              rating: 'Sao',
              body: 'Nhận xét',
              topics: 'Chủ đề',
              kind: 'Sắc thái',
            }}
          />
        </details>
        <h2>Phản hồi gợi ý món</h2>
        <Grid rows={d.reactions} cols={{ name: 'Món', liked: 'Thích', skipped: 'Chưa hợp' }} />
      </section>
    </div>
  );
}
