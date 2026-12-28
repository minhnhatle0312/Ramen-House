import { Link, useLocation } from 'react-router-dom';
import { useResource } from '../../../services/api/hooks';
import type { MenuData } from '../../../services/api/types';
import { Feedback } from '../../../components/feedback/Feedback';
import { RamenBuilder } from '../../../features/ramen-customizer/RamenBuilder';
import { createRecipe, readLink } from '../../../features/ramen-customizer/recipes';

export function RamenPage() {
  const menu = useResource<MenuData>('/public/menu');
  const { hash, search } = useLocation();
  const params = new URLSearchParams(search);
  const dish = menu.data?.dishes.find((d) => d.id === params.get('dish') && d.broth.trim());
  const ids = params.getAll('option').filter((id) => dish?.options.some((o) => o.id === id));
  const shared = hash ? readLink(hash) : null;
  const initial = shared ?? (dish ? createRecipe(dish, [...new Set(ids)]) : undefined);
  return (
    <section className="section ramen-page">
      <p className="eyebrow">お好み · NHATLEE RAMEN HOUSE</p>
      <h1>Tự tạo tô ramen</h1>
      <p>Chọn món nền, điều chỉnh từng vị rồi lưu công thức hoặc chia sẻ với nhân viên tại quán.</p>
      <Feedback loading={menu.loading} error={menu.error} />
      {menu.error && (
        <button className="button outline" onClick={() => void menu.reload()}>
          Tải lại thực đơn
        </button>
      )}
      {hash && !shared && (
        <p role="alert">Liên kết công thức không hợp lệ. Bạn có thể tạo tô mới.</p>
      )}
      {menu.data && (
        <RamenBuilder key={hash + search} dishes={menu.data.dishes} initial={initial} />
      )}
      <Link to="/thuc-don">← Trở lại thực đơn</Link>
    </section>
  );
}
