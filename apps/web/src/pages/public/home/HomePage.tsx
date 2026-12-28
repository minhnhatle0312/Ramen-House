import { NoodleBench } from '../../../scenes/NoodleBench';
import { Familiar } from '../../../experience/MealPlan';
import { JumpBar, Entrance, Assembly, QuickSeat } from '../../../scenes/Journey';
import { DishGallery } from '../../../features/menu-gallery/DishGallery';
import { useEffect, useState } from 'react';
import { saveMenu } from '../../../features/offline/menu';
import { Link } from 'react-router-dom';
import { useResource } from '../../../services/api/hooks';
import { money } from '../../../services/api/client';
import type { MenuData } from '../../../services/api/types';
import { useDiningContent } from '../../../features/dining-theme/useDiningTheme';
import { Feedback } from '../../../components/feedback/Feedback';
import { Reveal } from '../../../features/home-experience/Reveal';
import { CinematicHero } from '../../../features/home-experience/CinematicHero';
import { VirtualRestaurant } from '../../../features/home-experience/VirtualRestaurant';
import {
  RestaurantPulse,
  Community,
  useRestaurantPulse,
} from '../../../features/home-experience/RestaurantPulse';
import { SignatureRamen, BowlPreview } from '../../../features/home-experience/SignatureRamen';
const steps = [
  ['Chọn nguyên liệu', 'Bắt đầu từ những thứ nhỏ nhất, từ lá hành tươi đến miếng tảo khô.'],
  ['Ninh nước dùng', 'Giữ lửa đều, để vị ngọt dần hòa vào nồi nước dùng.'],
  ['Làm sợi mì', 'Cán bột, cắt sợi và thử độ dai cho từng kiểu nước dùng.'],
  ['Chuẩn bị chashu', 'Thái thịt thành lát vừa đủ để giữ phần mềm mọng ở giữa.'],
  ['Sắp topping', 'Trứng, hành và rong biển tạo những lớp vị khác nhau.'],
  ['Hoàn thiện tô mì', 'Chan nước dùng nóng và đặt từng phần ăn kèm lên mặt mì.'],
  ['Mang ra bàn', 'Thưởng thức ngay khi sợi mì còn giữ độ đàn hồi.'],
] as const;

export function HomePage() {
  const content = useDiningContent(),
    menu = useResource<MenuData>('/public/menu');
  const c = content.data?.content;
  useEffect(() => {
    if (menu.data) saveMenu(menu.data);
  }, [menu.data]);
  const pulse = useRestaurantPulse(menu.reload);
  const day = pulse.clock >= '06:00' && pulse.clock < '18:00';
  const [base, choose] = useState('');
  const [preview, showPreview] = useState(0);
  const counter = content.data?.areas.find((a) => /omakase/i.test(a.name));
  const counterInfo = !pulse.error && pulse.data?.areas.find((a) => a.id === counter?.id);
  const [taste, setTaste] = useState('featured');
  const filters = [
    { id: 'featured', label: 'Gợi ý từ quầy' },
    { id: 'mild', label: 'Không cay' },
    { id: 'spicy', label: 'Một chút cay' },
    { id: 'available', label: 'Đang phục vụ' },
  ];
  const dishes = menu.data?.dishes ?? [];
  const craftPhoto = <img loading="lazy" src="/images/menu/shoyu.jpg" alt="Shoyu Ramen" />;
  const shoyu = dishes.find((d) => d.code === 'SHOYU');
  const featured = dishes.filter((dish) => dish.featured && dish.broth);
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
      <JumpBar />
      <CinematicHero dishes={dishes} day={day} preview={preview} />
      {content.error && (
        <p className="empty">
          Không tải được thông tin quán.{' '}
          <button className="text-link" onClick={() => void content.reload()}>
            Thử lại
          </button>
        </p>
      )}
      <Familiar dishes={dishes} />
      <RestaurantPulse pulse={pulse} dishes={dishes} content={c} />
      <Entrance day={day} />{' '}
      <section id="craft" className="journey craft-journey">
        <div>
          <p className="eyebrow">04 / 手仕事 · NGHỆ THUẬT RAMEN</p>
          <h2>Từ nồi nước dùng đến bàn ăn.</h2>
          {shoyu ? <DishGallery dish={shoyu}>{craftPhoto}</DishGallery> : craftPhoto}
          <Link to="/cau-chuyen">Câu chuyện của NhatLee</Link>
        </div>
        <div>
          {steps.map(([name, detail], i) => (
            <Reveal key={name}>
              <article>
                <span>0{i + 1}</span>
                <div>
                  <h3>{name}</h3>
                  <p>{detail}</p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>
      <NoodleBench />
      <Assembly day={day} />
      <Reveal>
        <section className="section home-menu" id="home-menu" aria-labelledby="home-menu-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">06 / 看板料理 · RAMEN ĐẶC TRƯNG</p>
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
          <div className="signature-grid">
            {selection.map((d) => (
              <SignatureRamen
                key={d.id}
                dish={d}
                customize={() => choose(d.id)}
                preview={() => showPreview((n) => n + 1)}
              />
            ))}
          </div>
          {!menu.loading && !menu.error && !selection.length && (
            <p className="empty" role="status">
              Chưa có món phù hợp trong nhóm này. Bạn có thể chọn khẩu vị khác hoặc xem toàn bộ thực
              đơn.
            </p>
          )}
        </section>
      </Reveal>
      <BowlPreview dishes={dishes} selected={base} choose={choose} />
      <Reveal>
        <section id="supper" className="journey counter-story">
          <div>
            <p className="eyebrow">07 / お任せ · OMAKASE</p>
            <h2>Một chỗ bên quầy.</h2>
            <p>
              Để đầu bếp chọn món theo mùa và trò chuyện cùng bạn qua từng lượt phục vụ. Hãy báo
              trước những món bạn không ăn được.
            </p>
            {c?.chefIntro && <p>{c.chefIntro}</p>}
            {c?.seasonalMenu && (
              <p>
                <strong>Thực đơn mùa này</strong> · {c.seasonalMenu}
              </p>
            )}
            {c && (
              <p>
                <strong>{money(c.omakasePrice)} / khách</strong> · {c.omakaseDuration} phút{' '}
                {c.isDemo && '· Giá minh họa'}
              </p>
            )}
            {counterInfo && (
              <p>
                Hiện có {counterInfo.seats} chỗ cho khách lẻ tại quầy. Xem lịch suất để chọn ghế
                Omakase.
              </p>
            )}
            <div className="actions">
              <QuickSeat />
              <Link className="button" to="/omakase">
                Chọn suất Omakase
              </Link>
              <Link to={counter ? '/dat-ban?area=' + counter.id : '/dat-ban'}>Đặt bàn thường</Link>
            </div>
          </div>
          {c?.videoUrl ? (
            <video
              controls
              preload="none"
              poster={c.posterUrl || undefined}
              src={c.videoUrl}
              aria-label="Câu chuyện của NhatLee"
            />
          ) : (
            <img src={c?.posterUrl || '/images/counter.jpg'} alt="Món ăn tại quầy" loading="lazy" />
          )}
        </section>
      </Reveal>
      <VirtualRestaurant day={day} areas={content.data?.areas ?? []} />
      <Community popular={pulse.error ? [] : (pulse.data?.popular ?? [])} />
      <section className="journey member-story">
        <div>
          <p className="eyebrow">09 / 会員 · THÀNH VIÊN</p>
          <h2>Hẹn bạn lần sau.</h2>
          <p>
            Xem hạng thẻ, lưu công thức yêu thích và sưu tập những con dấu trong hộ chiếu ramen.
          </p>
          <Link to="/thanh-vien">Mở góc thành viên →</Link>
        </div>
        <div className="member-pass" aria-hidden="true">
          <span>日　麺　心</span>
          <strong>NHATLEE</strong>
          <small>RAMEN HOUSE　 /　 THẺ MẪU</small>
        </div>
      </section>
      <section id="farewell" className="farewell">
        <div>
          <small>09　/　またね</small>
          <h2>Hẹn bạn bên quầy.</h2>
          <p>{c?.address}</p>
          <p>{c?.hours}</p>
          <div className="actions">
            <Link className="button" to="/dat-ban">
              Đặt bàn
            </Link>
            <Link to="/mang-di">Mang đi</Link>
            <Link to="/tu-tao-ramen">Tạo ramen</Link>
          </div>
        </div>
        <img alt="NhatLee" loading="lazy" src="/brand/nhatlee-192.png" />
        <div className="street-fall" aria-hidden="true">
          {Array.from({ length: 15 }, (_, i) => (
            <i key={i} style={{ left: ((i * 37) % 100) + '%', animationDelay: -i * 0.71 + 's' }} />
          ))}
        </div>
      </section>
    </div>
  );
}
