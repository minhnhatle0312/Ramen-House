import { Link } from 'react-router-dom';
import { useResource } from '../../../services/api/hooks';
import { money } from '../../../services/api/client';
import type { ContentData } from '../../../services/api/types';
import { Feedback } from '../../../components/feedback/Feedback';
export function StoryPage({ omakase = false }: { omakase?: boolean }) {
  const r = useResource<ContentData>('/public/content'),
    c = r.data?.content;
  return (
    <section className="section prose">
      <p className="eyebrow">{omakase ? 'お任せ · OMAKASE' : 'CÂU CHUYỆN NHATLEE'}</p>
      <h1>{omakase ? 'Để đầu bếp chọn món.' : 'Chậm lại, bên một tô mì.'}</h1>
      <Feedback error={r.error} loading={r.loading} />
      {omakase ? (
        <>
          <p className="lead">
            Một bữa ăn bắt đầu bằng sự tin tưởng. Ngồi bên quầy, theo dõi từng món được hoàn thiện
            và tận hưởng nhịp ăn do đầu bếp gợi ý.
          </p>
          <div className="metrics">
            <div>
              <span>GIÁ THEO NGƯỜI</span>
              <strong>{money(c?.omakasePrice ?? 0)}</strong>
            </div>
            <div>
              <span>THỜI LƯỢNG</span>
              <strong>{c?.omakaseDuration ?? 90} phút</strong>
            </div>
          </div>
          <p>
            Chọn khu vực Quầy Omakase khi đặt bàn. Báo trước dị ứng, món không ăn được và yêu cầu
            đặc biệt để nhân viên trao đổi trước khi xác nhận.
          </p>
        </>
      ) : (
        <>
          <p className="lead">{c?.story}</p>
          {c?.videoUrl ? (
            <video
              controls
              preload="none"
              poster={c.posterUrl || undefined}
              src={c.videoUrl}
              aria-label="Video câu chuyện nhà hàng"
            />
          ) : (
            <div className="empty">Quán đang chuẩn bị video câu chuyện của mình.</div>
          )}
          <p className="muted">Âm thanh và video chỉ phát khi bạn chủ động chọn.</p>
        </>
      )}
      <Link className="button" to="/dat-ban">
        Đặt một chỗ bên quầy
      </Link>
      {c?.isDemo && (
        <p className="small muted">
          Nội dung và giá minh họa, cần nhà hàng xác nhận trước vận hành.
        </p>
      )}
    </section>
  );
}
