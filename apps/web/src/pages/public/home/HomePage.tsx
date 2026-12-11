import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useResource } from '../../../services/api/hooks';
import { money } from '../../../services/api/client';
import type { ContentData, MenuData, Dish } from '../../../services/api/types';
import { Feedback } from '../../../components/feedback/Feedback';
import { Reveal } from '../../../features/home-experience/Reveal';
import { FoodIntro } from '../../../features/home-experience/FoodIntro';
import { dishImages } from '../../../features/menu-gallery/dishImages';
export function DishVisual({ dish }: { dish: Dish }) {
  const [failedUrl, setFailedUrl] = useState('');
  const images = dishImages(dish);
  return images[0]?.url && failedUrl !== images[0].url ? (
    <img
      className="dish-photo"
      src={images[0].url}
      alt={images[0].alt || dish.name}
      loading="lazy"
      decoding="async"
      onError={() => setFailedUrl(images[0]?.url ?? '')}
    />
  ) : (
    <div
      className={`dish-art spice-${dish.spicy}`}
      role="img"
      aria-label={`Hình minh họa ${dish.name}`}
    >
      <div className="bowl">
        <span className="noodles" />
        <span className="egg" />
        <span className="greens" />
        <span className="chashu" />
      </div>
      <div className="dish-steam" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <small>Hình minh họa</small>
    </div>
  );
}
export function DishCard({ dish }: { dish: Dish }) {
  return (
    <article className="dish-card">
      <Link to={'/thuc-don/' + dish.slug}>
        <DishVisual dish={dish} />
      </Link>
      <div className="dish-card-body">
        <p className="eyebrow">{dish.name_ja || dish.category_name}</p>
        <div className="row between">
          <h3>
            <Link to={'/thuc-don/' + dish.slug}>{dish.name}</Link>
          </h3>
          <strong>{money(dish.price)}</strong>
        </div>
        <p>{dish.description}</p>
        <span className={'badge ' + (dish.available ? 'green' : '')}>
          {dish.available ? 'Đang phục vụ' : 'Tạm hết'}
        </span>
      </div>
    </article>
  );
}
export function HomePage() {
  const content = useResource<ContentData>('/public/content'),
    menu = useResource<MenuData>('/public/menu');
  const c = content.data?.content;
  const [taste, setTaste] = useState('featured');
  const filters = [
    { id: 'featured', label: 'Gợi ý từ quầy' },
    { id: 'mild', label: 'Không cay' },
    { id: 'spicy', label: 'Một chút cay' },
    { id: 'available', label: 'Đang phục vụ' },
  ];
  const dishes = menu.data?.dishes ?? [];
  const featured = dishes.filter((dish) => dish.featured);
  const selection = (
    taste === 'featured'
      ? featured.length
        ? featured
        : dishes
      : dishes.filter((dish) =>
          taste === 'mild' ? dish.spicy === 0 : taste === 'spicy' ? dish.spicy > 0 : dish.available,
        )
  ).slice(0, 3);
  return (
    <div className="home-experience">
      <FoodIntro tagline={c?.tagline} />
      <div className="brand-strip">
        <span>NƯỚC DÙNG</span>
        <span>出汁</span>
        <span>SỢI MÌ</span>
        <span>麺</span>
        <span>MỘT CHÚT TẬN TÂM</span>
        <span>心</span>
      </div>
      <Reveal>
        <section className="section home-menu" id="home-menu" aria-labelledby="home-menu-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">TÌM TÔ MÌ CỦA BẠN</p>
              <h2 id="home-menu-title">Mỗi vị, một câu chuyện.</h2>
            </div>
            <Link to="/thuc-don">Xem toàn bộ thực đơn</Link>
          </div>
          <div className="taste-filters" role="group" aria-label="Chọn theo khẩu vị">
            {filters.map((filter) => (
              <button
                key={filter.id}
                aria-pressed={taste === filter.id}
                onClick={() => setTaste(filter.id)}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <Feedback error={menu.error} />
          {menu.error && (
            <button className="button outline" onClick={() => void menu.reload()}>
              Tải lại thực đơn
            </button>
          )}
          {menu.loading && !menu.data && (
            <div className="dish-grid menu-skeleton" role="status" aria-label="Đang tải thực đơn">
              {[0, 1, 2].map((n) => (
                <div key={n} className="skeleton-card" aria-hidden="true">
                  <div />
                  <span />
                  <span />
                </div>
              ))}
            </div>
          )}
          <div className="dish-grid">
            {selection.map((d) => (
              <DishCard key={d.id} dish={d} />
            ))}
          </div>
          {!menu.loading && !menu.error && !selection.length && (
            <p className="empty" role="status">
              Chưa có món phù hợp trong nhóm này. Bạn có thể chọn khẩu vị khác hoặc xem toàn bộ thực
              đơn.
            </p>
          )}
          <p className="menu-footnote">
            Mỗi tô có một cá tính. Xem chi tiết món để chọn topping và đọc thông tin thành phần.
          </p>
        </section>
      </Reveal>
      <Reveal>
        <section className="craft-story section" aria-labelledby="craft-title">
          <div className="craft-photo">
            <img src="/images/menu/gyoza.jpg" alt="Ảnh minh họa Gyoza áp chảo" loading="lazy" />
            <span>GYOZA / 餃子</span>
            <small>Ảnh minh họa AI</small>
          </div>
          <div className="craft-copy">
            <p className="eyebrow">CHẬM LẠI MỘT NHỊP</p>
            <h2 id="craft-title">
              Điều thú vị nằm
              <br />
              trong từng lớp vị.
            </h2>
            <p>
              Bắt đầu bằng một ngụm nước dùng. Nếm sợi mì, rồi thử cùng topping. Một tô mì quen
              thuộc vẫn có thể mang đến một cảm nhận mới.
            </p>
            <div className="craft-notes">
              <div>
                <span>出汁</span>
                <strong>Nước dùng</strong>
                <p>Thanh nhẹ hay đậm đà, chọn theo vị bạn thích.</p>
              </div>
              <div>
                <span>麺</span>
                <strong>Sợi mì</strong>
                <p>Khám phá kết cấu và cách thưởng thức trong từng món.</p>
              </div>
            </div>
            <Link className="text-link" to="/cau-chuyen">
              Câu chuyện của NhatLee
            </Link>
          </div>
        </section>
      </Reveal>
      <Reveal>
        <section className="omakase-band">
          <div className="vertical-ja" aria-hidden="true">
            おまかせ
          </div>
          <div>
            <p className="eyebrow">HÃY ĐỂ ĐẦU BẾP DẪN DẮT</p>
            <h2>
              Một chỗ ngồi.
              <br />
              Nhiều điều để khám phá.
            </h2>
            <p>
              Ngồi gần hơn, trò chuyện nhiều hơn. Trải nghiệm Omakase tại quầy, với các món được lựa
              chọn theo nhịp bữa ăn.
            </p>
            <Link className="button" to="/omakase">
              Khám phá Omakase
            </Link>
          </div>
          <div className="omakase-detail">
            <span>お任せ</span>
            <p>
              {c ? `${money(c.omakasePrice)} / khách` : 'Khám phá trải nghiệm tại quầy'}
              <br />
              {c?.omakaseDuration ?? 90} phút bên quầy
            </p>
          </div>
        </section>
      </Reveal>
      <Reveal>
        <section className="section visit-intro">
          <p className="eyebrow">CHÚNG MÌNH HẸN NHAU NHÉ</p>
          <h2>
            Để dành một buổi tối
            <br />
            cho những điều giản dị.
          </h2>
          <Link className="button" to="/dat-ban">
            Đặt bàn tại NhatLee
          </Link>
          {c?.isDemo && (
            <p className="small muted">Website đang sử dụng nội dung, giá và công thức minh họa.</p>
          )}
          <div className="visit-shortcuts">
            <Link to="/ghe-quan">Địa chỉ & giờ mở cửa</Link>
            <Link to="/tra-cuu-dat-ban">Tra cứu lịch hẹn</Link>
          </div>
          {content.error && (
            <p className="small muted">
              Thông tin nhà hàng chưa tải được.{' '}
              <button className="text-link" onClick={() => void content.reload()}>
                Thử lại
              </button>
            </p>
          )}
        </section>
      </Reveal>
    </div>
  );
}
