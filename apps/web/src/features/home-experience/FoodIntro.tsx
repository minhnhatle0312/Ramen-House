import { lazy, Suspense, useState } from 'react';
import { SceneBoundary } from '../chef-scene/SceneBoundary';
const ChefScene = lazy(() => import('../chef-scene/ChefScene'));
import { Link } from 'react-router-dom';
import { useMotionPreference } from './useMotionPreference';

const stories = [
  {
    name: 'Shoyu',
    japanese: '醤油',
    image: 'shoyu',
    note: 'Thanh vị tương. Đậm một dấu nhớ.',
    description: 'Nước dùng trong, chashu mềm và một chút thanh nhẹ để bắt đầu.',
    slug: 'shoyu-ramen',
  },
  {
    name: 'Miso',
    japanese: '味噌',
    image: 'miso',
    note: 'Ấm, béo, đầy đặn.',
    description: 'Một lựa chọn đậm đà, dành cho những ngày muốn ăn thật ngon.',
    slug: 'miso-ramen',
  },
  {
    name: 'Tantan',
    japanese: '担々',
    image: 'tantan',
    note: 'Một chút cay. Nhiều cảm hứng.',
    description: 'Hương mè và vị cay quyện lại, đánh thức một buổi hẹn bên quầy.',
    slug: 'tantan-ramen',
  },
];
export function FoodIntro({ tagline }: { tagline?: string }) {
  const [selected, setSelected] = useState(0);
  const [paused, setPaused] = useState(false);
  const [view, setView] = useState<'room' | 'counter'>('room');
  const reduced = useMotionPreference();
  const story = stories[selected]!;
  return (
    <section className="editorial-hero cinematic-hero" aria-label="Khám phá NhatLee">
      <div className="hero-restaurant-background">
        <SceneBoundary>
          <Suspense fallback={<div className="restaurant-loading">Đang thắp đèn bên quầy…</div>}>
            <ChefScene paused={reduced || paused} view={view} />
          </Suspense>
        </SceneBoundary>
      </div>
      <div className="restaurant-atmosphere" aria-hidden="true">
        <span>日</span>
        <span>RAMEN AFTER HOURS</span>
        <span>麺</span>
      </div>
      <div className="scene-view-picker" role="group" aria-label="Góc nhìn không gian">
        <span>GHÉ MỘT GÓC NHẬT</span>
        <div>
          <button type="button" aria-pressed={view === 'room'} onClick={() => setView('room')}>
            Toàn quán
          </button>
          <button
            type="button"
            aria-pressed={view === 'counter'}
            onClick={() => setView('counter')}
          >
            Bên quầy
          </button>
        </div>
      </div>
      <div className="editorial-copy">
        <p className="eyebrow">
          <span className="tiny-seal">日</span> NHATLEE · RAMEN & OMAKASE
        </p>
        <h1>
          VỊ NHẬT.
          <br />
          <span>NHỊP</span> <em>riêng.</em>
        </h1>
        <p className="hero-description">
          {tagline ||
            'Một tô mì đủ đầy. Một cuộc hẹn không vội. Tìm hương vị của bạn giữa nhịp sống hôm nay.'}
        </p>
        <div className="actions">
          <Link className="button" to="/thuc-don">
            Chọn một tô mì
          </Link>
          <Link className="button outline" to="/dat-ban">
            Đặt chỗ bên quầy
          </Link>
        </div>
        <div className="hero-editor-note">
          <span>麺</span>
          <p>
            Không chỉ là một bữa ăn.
            <br />
            <strong>Là khoảng thời gian dành cho bạn.</strong>
          </p>
        </div>
        <a className="hero-explore" href="#home-menu">
          Khám phá thực đơn bên dưới
        </a>
      </div>
      <div className="food-stage" data-motion={reduced || paused ? 'off' : 'on'}>
        <div className="food-stage-image" key={story.image}>
          <img
            src={`/images/menu/${story.image}.jpg`}
            alt={`Ảnh minh họa ${story.name} Ramen`}
            fetchPriority="high"
          />
          <div className="food-steam" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        </div>
        <div className="food-stage-top">
          <span>BÊN QUẦY HÔM NAY</span>
          <span aria-hidden="true">{story.japanese}</span>
        </div>
        <div className="food-stage-copy">
          <p>{story.note}</p>
          <h2>
            {story.name}
            <span>RAMEN</span>
          </h2>
          <p className="food-caption">{story.description}</p>
        </div>
        <div className="food-stage-bottom">
          <span>Ảnh minh họa AI</span>
          <button aria-pressed={paused} disabled={reduced} onClick={() => setPaused(!paused)}>
            {reduced ? 'Chế độ tĩnh' : paused ? 'Bật chuyển động' : 'Tắt chuyển động'}
          </button>
        </div>
      </div>
      <div className="hero-selector" role="group" aria-label="Khám phá hương vị">
        <span>HÔM NAY, BẠN CHỌN?</span>
        {stories.map((item, index) => (
          <button
            key={item.image}
            aria-pressed={selected === index}
            onClick={() => setSelected(index)}
          >
            <img src={`/images/menu/${item.image}.jpg`} alt="" />
            <span>
              {item.name}
              <small>{item.japanese}</small>
            </span>
            <span className="selection-mark" aria-hidden="true">
              {selected === index ? '●' : '○'}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
