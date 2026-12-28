import { useState } from 'react';
import { Link } from 'react-router-dom';
const courses = [
  {
    slug: 'sakura-ebi',
    name: 'Tempura tôm sakura',
    ja: '桜海老の天ぷら',
    copy: 'Tôm nhỏ kết thành lớp ren giòn, chấm nhẹ muối vỏ chanh.',
    allergens: 'Tôm, lúa mì, trứng',
  },
  {
    slug: 'tai-sashimi',
    name: 'Sashimi cá tráp',
    ja: '鯛の刺身',
    copy: 'Cá tráp thái mỏng, gắp cùng lá tía tô và một giọt ponzu.',
    allergens: 'Cá, đậu nành, lúa mì',
  },
  {
    slug: 'takenoko',
    name: 'Cơm măng non',
    ja: '筍ご飯',
    copy: 'Măng non ngọt giòn hấp cùng gạo Nhật và nước dashi.',
    allergens: 'Cá, đậu nành, lúa mì',
  },
  {
    slug: 'sakura-mochi',
    name: 'Mochi hoa anh đào',
    ja: '桜餅',
    copy: 'Nếp hồng ôm nhân đậu đỏ, thoảng vị mặn của lá anh đào.',
    allergens: 'Đậu đỏ',
  },
  {
    slug: 'hiyayakko',
    name: 'Đậu hũ lạnh',
    ja: '冷奴',
    copy: 'Đậu non mát mịn cùng dưa leo, gừng và hành lá.',
    allergens: 'Đậu nành, lúa mì',
  },
  {
    slug: 'unagi-kushi',
    name: 'Xiên lươn nướng',
    ja: 'うなぎ串',
    copy: 'Lươn nướng quét tare từng lớp, rắc tiêu sansho.',
    allergens: 'Cá, đậu nành, lúa mì',
  },
  {
    slug: 'hiyashi',
    name: 'Mì lạnh Hiyashi Chuka',
    ja: '冷やし中華',
    copy: 'Mì lạnh trộn giấm gạo với trứng thái sợi và rau củ giòn.',
    allergens: 'Lúa mì, trứng, mè, đậu nành',
  },
  {
    slug: 'melon-ice',
    name: 'Đá bào dưa lưới',
    ja: 'メロンかき氷',
    copy: 'Đá bào mỏng như tuyết, phủ sốt dưa lưới và sữa.',
    allergens: 'Sữa',
  },
  {
    slug: 'yaki-shiitake',
    name: 'Nấm hương nướng',
    ja: '焼き椎茸',
    copy: 'Nấm nướng úp trên than, giữ giọt nước ngọt trong lòng mũ nấm.',
    allergens: 'Đậu nành, lúa mì',
  },
  {
    slug: 'sanma',
    name: 'Cá thu đao nướng muối',
    ja: '秋刀魚の塩焼き',
    copy: 'Da cá xém giòn, ăn cùng củ cải bào và chanh.',
    allergens: 'Cá',
  },
  {
    slug: 'kuri-gohan',
    name: 'Cơm hạt dẻ',
    ja: '栗ご飯',
    copy: 'Hạt dẻ bùi hấp cùng gạo dẻo, điểm vài hạt mè đen.',
    allergens: 'Hạt dẻ, mè',
  },
  {
    slug: 'kaki-purin',
    name: 'Pudding hồng chín',
    ja: '柿プリン',
    copy: 'Hồng chín xay cùng sữa, để lạnh đến khi vừa đông nhẹ.',
    allergens: 'Sữa',
  },
  {
    slug: 'tamagoyaki',
    name: 'Trứng cuộn dashi',
    ja: 'だし巻き卵',
    copy: 'Trứng cuộn từng lớp mềm mọng nước dùng cá bào.',
    allergens: 'Trứng, cá, đậu nành, lúa mì',
  },
  {
    slug: 'zuwai',
    name: 'Cua tuyết hấp',
    ja: 'ズワイガニ',
    copy: 'Chân cua hấp, tách thớ thịt ngọt chấm giấm gạo.',
    allergens: 'Cua',
  },
  {
    slug: 'sukiyaki',
    name: 'Lẩu bò Sukiyaki',
    ja: 'すき焼き',
    copy: 'Thịt bò thái mỏng, hành boa rô và đậu hũ trong nước tương ngọt.',
    allergens: 'Đậu nành, lúa mì',
  },
  {
    slug: 'zenzai',
    name: 'Chè đậu đỏ Zenzai',
    ja: 'ぜんざい',
    copy: 'Đậu đỏ nấu chậm, thêm bánh nếp trắng khi còn ấm.',
    allergens: 'Đậu đỏ',
  },
];
const seasons = [
  [
    '春',
    'Xuân',
    'Tháng 3 – 5',
    'Măng vừa nhú',
    'Mở đầu bằng tiếng vỡ giòn của lớp bột mỏng, khép lại bằng vị mặn rất nhẹ của lá anh đào.',
    'Sencha ấm · Hương cỏ non nâng vị ngọt của cá tráp.',
    '#542835',
  ],
  [
    '夏',
    'Hạ',
    'Tháng 6 – 8',
    'Gió qua rèm trúc',
    'Giữa hai món lạnh là một xiên lươn vừa rời bếp than. Hãy ăn khi lớp sốt vẫn còn óng.',
    'Sencha ủ lạnh · Nhấp một ngụm sau món lươn để đón vị chua dịu của mì.',
    '#133e40',
  ],
  [
    '秋',
    'Thu',
    'Tháng 9 – 11',
    'Khói thơm đầu ngõ',
    'Mùi nấm nướng dẫn đến cá thu đao béo và nồi cơm hạt dẻ vừa mở nắp.',
    'Hojicha · Hương trà rang đi cùng vị bùi của hạt dẻ.',
    '#5b311d',
  ],
  [
    '冬',
    'Đông',
    'Tháng 12 – 2',
    'Quây bên nồi lẩu',
    'Từ cuộn trứng mềm đến bát chè ấm, bếp mang từng món ra khi khách vừa đặt đũa xuống.',
    'Genmaicha · Mùi gạo rang dịu lại sau nước lẩu ngọt đậm.',
    '#1a3046',
  ],
] as const;
export function Seasons() {
  const [season, choose] = useState(() => Math.floor(((new Date().getMonth() + 10) % 12) / 3));
  const [step, pick] = useState(0);
  const [mark, title, dates, name, copy, tea, color] = seasons[season]!;
  const i = season * 4 + step,
    dish = courses[i]!;
  return (
    <section className="four-seasons" style={{ backgroundColor: color }}>
      <div className="season-copy">
        <small>四季　 /　OMAKASE THEO MÙA</small>
        <nav aria-label="Chọn mùa">
          {seasons.map(([kanji, label], n) => (
            <button
              key={kanji}
              aria-pressed={season === n}
              onClick={() => {
                choose(n);
                pick(0);
              }}
            >
              {kanji} {label}
            </button>
          ))}
        </nav>
        <small>
          Mùa {title.toLowerCase()} · {dates}
        </small>
        <h2>{name}</h2>
        <p>{copy}</p>
        <div className="season-steps">
          {courses.slice(season * 4, season * 4 + 4).map((item, n) => (
            <button key={item.slug} aria-pressed={n === step} onClick={() => pick(n)}>
              0{n + 1}　{item.name}
            </button>
          ))}
        </div>
        <p>{tea}</p>
        <a href="#lich-quay">Xem lịch tại quầy ↓</a>
        <p>
          <small>Thực đơn gợi ý. Món phục vụ và giá theo từng suất bên dưới.</small>
        </p>
      </div>
      <article key={i} aria-live="polite">
        <img src={'/images/menu/season-' + i + '.jpg'} alt={dish.name} />
        <b aria-hidden="true">{mark}</b>
        <small>
          {dish.ja}　/　0{step + 1} · 04
        </small>
        <h3>{dish.name}</h3>
        <p>{dish.copy}</p>
        <small>Thành phần cần lưu ý · {dish.allergens}</small>
        <footer>
          <Link to={'/thuc-don/' + dish.slug}>Chi tiết món</Link>
          <button onClick={() => pick((step + 1) % 4)}>
            {step === 3 ? 'Về món đầu' : 'Món tiếp'} →
          </button>
        </footer>
      </article>
    </section>
  );
}
