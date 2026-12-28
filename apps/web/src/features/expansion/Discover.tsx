import { BrothLab } from './BrothLab';
import { lazy, Suspense } from 'react';
import { Showcase } from './Showcase';
import { TasteLab } from './TasteLab';
import { recommend } from './recommend';
import { saveTaste, taste, type Taste } from '../../experience/MealPlan';
import { DishGallery } from '../menu-gallery/DishGallery';
import { dishImages } from '../menu-gallery/dishImages';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money, normalize, post } from '../../services/api/client';
import { useResource } from '../../services/api/hooks';
import type { MenuData, Dish, ContentData } from '../../services/api/types';
import { Form, Field, Grid, Pick, useDesk, type Row } from '../p2/shared';
import { customizerPath } from '../ramen-customizer/recipes';
import { DishVisual } from '../menu-gallery/DishVisual';
import { apiRoot } from './Pickup';
import './discover.css';
const topics = (d: Dish) =>
  normalize([d.name, d.category_name, d.broth, d.description, d.allergens].join(' '));
function share(name: string, caption: string) {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1080;
  const g = c.getContext('2d')!;
  g.fillStyle = '#162f2c';
  g.fillRect(0, 0, 1080, 1080);
  g.strokeStyle = '#ffce88';
  g.lineWidth = 4;
  g.strokeRect(44, 44, 992, 992);
  g.textAlign = 'center';
  g.fillStyle = '#ffce88';
  g.font = '34px Georgia';
  g.fillText('N H A T L E E   /   ラーメン', 540, 160);
  g.fillStyle = '#c85b35';
  g.beginPath();
  g.arc(540, 420, 182, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffedc9';
  g.beginPath();
  g.arc(540, 420, 130, 0, Math.PI);
  g.fill();
  g.lineWidth = 10;
  for (let x = 500; x <= 580; x += 40) {
    g.beginPath();
    g.moveTo(x, 395);
    g.bezierCurveTo(x + 40, 360, x - 40, 350, x, 306);
    g.stroke();
  }
  g.font = 'bold 74px Georgia';
  g.fillText(name, 540, 740, 940);
  g.font = '38px sans-serif';
  g.fillText(caption, 540, 830, 930);
  g.fillText(location.host, 540, 954, 920);
  const a = document.createElement('a');
  a.href = c.toDataURL();
  a.download = 'nhatlee.png';
  a.click();
}
const PreviewBowl = lazy(() => import('./Studio').then((m) => ({ default: m.Bowl })));
function Assistant({ menu, account }: { menu: Dish[]; account: Row }) {
  const info = useResource<ContentData>('/public/content').data?.content,
    [reply, set] = useState('');
  const [suggestions, suggest] = useState<ReturnType<typeof recommend>>([]);
  function ask(f: Row) {
    suggest([]);
    const q = normalize(f.question.trim().toLowerCase());
    if (/di ung|an toan|gluten|dau phong|hai san/.test(q))
      return set(
        'Hãy báo rõ dị ứng cho nhân viên và xác nhận với bếp trước khi gọi. Thực đơn không loại trừ nguy cơ tiếp xúc chéo.',
      );
    if (/gio (mo|dong)|mo cua|may gio|lien he|dia chi|o dau/.test(q))
      return set(
        [info?.hours, info?.address, info?.phone].filter(Boolean).join(' · ') ||
          'Mở trang Ghé quán để xem liên hệ.',
      );
    if (/dat ban/.test(q))
      return set('Mở Đặt bàn, chọn ngày, khung giờ, số khách và lưu mã tra cứu sau khi gửi.');
    if (/voucher|uu dai|diem/.test(q))
      return set(
        'Vào Thành viên để xem mã, hạn, hạng và giá tối thiểu. Tạo mã thành viên một lần rồi đưa cùng voucher cho thu ngân.',
      );
    if (/don (hang|cua)|hoa don/.test(q))
      return set(
        account.account
          ? 'Hóa đơn gần nhất của bạn · ' +
              (account.invoices
                .slice(0, 3)
                .map((i: Row) => '#' + i.invoice_number + ' ' + money(i.total))
                .join(', ') || 'Chưa có hóa đơn')
          : 'Đăng nhập thành viên để xem hóa đơn của bạn hoặc dùng mã nhận riêng tại trang Mang đi.',
      );
    const results = recommend(menu, q);
    suggest(results);
    set(
      results.length
        ? 'Món phù hợp theo thực đơn hiện có. Chọn món để xem hoặc chỉnh công thức.'
        : 'Chưa có món thỏa các điều kiện. Thử tăng ngân sách hoặc đổi lựa chọn.',
    );
  }
  return (
    <section id="tro-ly">
      <h2>Hỏi NhatLee</h2>
      <p>Tra cứu nhanh bằng từ khóa về tên món, giá, giờ mở cửa, đặt bàn hoặc hóa đơn của bạn.</p>
      <Form label="Hỏi" submit={ask}>
        <Field n="question" t="Ví dụ · Mì cay dưới 120k" />
      </Form>
      <p role="status">{reply}</p>
      {suggestions.map((r) => (
        <article key={r.dish.id} className="meal-plan">
          <Link to={r.to}>{r.label} →</Link>
          {r.dish.broth && (
            <Suspense fallback="Đang chuẩn bị ảnh món…">
              <PreviewBowl
                dish={r.dish}
                p={r.recipe.ramen}
                toppings={r.extras}
                price={r.subtotal}
              />
            </Suspense>
          )}
        </article>
      ))}
      <div className="desk-row">
        <Link to="/dat-ban">Đặt bàn</Link>
        <Link to="/khach-hang/lich-su">Hóa đơn của tôi</Link>
        <Link to="/tai-ban/don-hang">Đơn tại bàn</Link>
      </div>
    </section>
  );
}
export function Discover() {
  const { data: d, status, run, reload } = useDesk(apiRoot + '/discover'),
    customer = useResource<Row>('/customers'),
    menu = useResource<MenuData>('/public/menu');
  const [filters, apply] = useState<Row | undefined>(() => taste() ?? undefined),
    [random, pick] = useState(''),
    [rated, rate] = useState<string[]>([]);
  const visible = !!d && !!menu.data;
  useEffect(() => {
    if (visible && ['#tro-ly', '#ho-chieu'].includes(location.hash))
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [visible]);
  if (!d || !menu.data)
    return (
      <>
        {status}
        {menu.error || 'Đang tải thực đơn…'}
      </>
    );
  const pref = d.account?.preferences ?? {},
    f = filters ?? {
      heat: pref.heat ?? 1,
      rich: 2,
      want: pref.broth ?? '',
      avoid: pref.avoid ?? '',
      budget: pref.budget || 150000,
    };
  const dishes = menu.data.dishes.filter((x) => x.available);
  const wanted = normalize(String(f.want)).split(/[, ]+/).filter(Boolean),
    avoid = normalize(String(f.avoid))
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
  const ranked = dishes
    .filter((x) => +x.price <= f.budget && !avoid.some((k) => topics(x).includes(k)))
    .map((x) => ({
      x,
      score: Math.max(
        0,
        100 -
          10 * Math.abs(Math.round((x.spicy * 5) / 3) - f.heat) -
          8 * Math.abs(x.richness - f.rich) -
          Math.min(40, wanted.filter((k) => !topics(x).includes(k)).length * 10),
      ),
    }))
    .sort((a, b) => b.score - a.score || +a.x.price - +b.x.price);
  const shown = random ? ranked.filter((r) => r.x.id === random) : ranked.slice(0, 6);
  const bases = ranked.filter((r) => r.x.broth),
    pair = bases.slice(0, 2),
    lowest = [...bases].sort((a, b) => +a.x.price - +b.x.price)[0],
    side = ranked.filter((r) => !r.x.broth).sort((a, b) => +a.x.price - +b.x.price)[0];
  const missions: [string, boolean][] = d.account
    ? [
        ['Tô đầu tiên', !!d.stamps.length],
        ['Thử 5 loại ramen', +d.stats.ramen >= 5],
        ['Ba lần trong tháng', +d.stats.visits >= 3],
        ['Tác giả ramen', !!d.account.recipes],
        ['Đánh giá được đăng', d.account.reviewed],
        ['Mời bạn', d.account.friend],
        ['Món theo mùa', d.stats.seasonal],
        ['Khám phá Omakase', d.stats.omakase],
        ['Thử thách cay', d.stamps.some((x: Row) => x.heat >= 3)],
        ['Sưu tầm topping', d.stamps.some((x: Row) => x.topping)],
      ]
    : [];
  return (
    <div className="desk">
      <div className="chapter discover-cover">
        <div className="chapter-text">
          <small>{d.branch}　/　味の旅</small>
          <h1>Hành trình vị giác</h1>
          <p>Tìm một tô mì hợp gu, ghé quầy bếp 3D hoặc xem những dấu mộc đã sưu tầm.</p>
          {!!d.locations?.length && (
            <div className="desk-row">
              Chọn cơ sở{' '}
              {d.locations.map((b: Row) => (
                <a key={b.url} href={b.url} rel="noreferrer">
                  {b.name}
                </a>
              ))}
            </div>
          )}
          <div className="chapter-links">
            <a href="#tim-vi">Tìm vị của bạn ↓</a>
            <Link to="/kham-pha-3d">Ghé quán 3D</Link>
            <Link to="/mang-di">Mang đi</Link>
            <Link to="/hen-nhom">Hẹn nhóm</Link>
            <a href="#ho-chieu">Hộ chiếu</a>
            <a href="#tro-ly">Trợ lý</a>
            <Link to="/tuyen-dung">Tuyển dụng</Link>
          </div>
        </div>
        <div className="chapter-art">
          <img src="/images/lanterns.jpg" alt="Đèn lồng bên hiên quán" />
          <div className="rain" aria-hidden="true" />
        </div>
      </div>
      {status}
      <TasteLab dishes={dishes} />
      <BrothLab dishes={dishes} />
      <section id="tim-vi">
        <h2>Hôm nay bạn thích gì?</h2>
        <Form
          label="Tìm món"
          submit={(v) => {
            saveTaste(v as Taste);
            apply(v);
            pick('');
          }}
        >
          <div className="quick-taste">
            {(
              [
                ['Vị nhẹ', 0, 1],
                ['Béo đậm', 1, 3],
                ['Thử vị cay', 5, 3],
              ] as const
            ).map(([text, heat, rich]) => (
              <button
                type="button"
                key={text}
                aria-pressed={+f.heat === heat && +f.rich === rich}
                onClick={(e) => {
                  const form = e.currentTarget.form!;
                  (form.elements.namedItem('heat') as HTMLInputElement).value = String(heat);
                  (form.elements.namedItem('rich') as HTMLInputElement).value = String(rich);
                  form.requestSubmit();
                }}
              >
                {text}
              </button>
            ))}
          </div>
          <Field n="heat" t="Cay 0–5" type="number" max={5} v={f.heat} />
          <Field n="rich" t="Đậm 0–3" type="number" max={3} v={f.rich} />
          <Field n="budget" type="number" t="Ngân sách mỗi món" v={f.budget} />
          <Field n="want" t="Vị hoặc nguyên liệu thích" optional v={f.want} />
          <Field n="avoid" t="Tránh, cách bằng dấu phẩy" optional v={f.avoid} />
        </Form>
        <p>Lọc theo mô tả, vị và giá niêm yết. Nếu có dị ứng, hãy xác nhận với bếp.</p>
        <button
          disabled={!ranked.length}
          onClick={() =>
            pick(random ? '' : ranked[Math.floor(Math.random() * ranked.length)]!.x.id)
          }
        >
          {random ? 'Xem danh sách' : 'Chọn ngẫu nhiên'}
        </button>
        {!shown.length && <p>Chưa có món phù hợp. Hãy thay đổi bộ lọc.</p>}
        <div className="p3-food">
          {shown.map(({ x, score }) => (
            <article key={x.id + '-' + score}>
              {dishImages(x).length ? (
                <DishGallery dish={x}>
                  <DishVisual dish={x} />
                </DishGallery>
              ) : (
                <DishVisual dish={x} />
              )}
              <progress aria-label={'Độ phù hợp của ' + x.name} value={score} max={100} />
              <small>
                {d.season.find((s: Row) => s.dish_id === x.id)?.label} · {score}/100 phù hợp
              </small>
              <h3>
                <Link to={'/thuc-don/' + x.slug}>{x.name}</Link>
              </h3>
              <strong>{money(x.price)}</strong>
              <div>
                <button onClick={() => share(x.name, infoText(x))}>Tải thẻ PNG</button>
                {!rated.includes(x.id)
                  ? [true, false].map((liked) => (
                      <button
                        key={String(liked)}
                        onClick={() =>
                          run(async () => {
                            await post(apiRoot + '/feedback', {
                              id: crypto.randomUUID(),
                              dish: x.id,
                              liked,
                            });
                            rate([...rated, x.id]);
                          }, 'Đã nhận góp ý.')
                        }
                      >
                        {liked ? 'Hợp gu' : 'Chưa hợp'}
                      </button>
                    ))
                  : 'Đã góp ý'}
              </div>
            </article>
          ))}
        </div>
        {pair.length === 2 && (
          <p>
            Combo đôi · {pair.map((r) => r.x.name).join(' + ')} ·{' '}
            {money(pair.reduce((n, r) => n + Number(r.x.price), 0))}
          </p>
        )}
        {lowest && side && (
          <p>
            Combo tiết kiệm theo giá thấp nhất · {lowest.x.name} + {side.x.name} ·{' '}
            {money(+lowest.x.price + +side.x.price)}
          </p>
        )}
      </section>
      <section id="ho-chieu">
        <h2>Hộ chiếu ramen</h2>
        {d.account ? (
          <>
            <Showcase key={d.account.referral} data={d} />
            <div className="stamps">
              {missions.map(([label, ok]) => (
                <span key={label} data-earned={!!ok}>
                  {ok ? '✓' : '○'} {label}
                </span>
              ))}
            </div>
            <p>Mời bạn đăng ký qua liên kết này</p>
            <code>{location.origin + '/dang-ky?invite=' + d.account.referral}</code>
            <Grid
              rows={d.stamps}
              cols={{ name: 'Dấu món', first_day: 'Thử lần đầu', visits: 'Lượt' }}
            />
            <button
              onClick={() =>
                share(
                  'Hộ chiếu ramen',
                  d.stamps.length + ' dấu · ' + missions.filter((m) => m[1]).length + ' huy hiệu',
                )
              }
            >
              Tải thẻ thành tích
            </button>
            {d.special ? (
              <Link to={customizerPath(d.special.id, [d.special.topping])}>
                Công thức bí mật · {d.special.name} + {d.special.extra}
              </Link>
            ) : (
              <p>Sưu tập ba dấu món để mở công thức bí mật khi quán có topping phù hợp.</p>
            )}
            <Form
              label="Bình chọn tháng này"
              submit={(v) =>
                run(async () => {
                  await api(apiRoot + '/vote', {
                    method: 'POST',
                    headers: { 'X-Customer-CSRF': customer.data?.csrf },
                    body: JSON.stringify(v),
                  });
                  await reload();
                }, 'Đã ghi phiếu.')
              }
            >
              <Pick
                n="dish"
                t="Món yêu thích"
                options={Object.fromEntries(dishes.map((x) => [x.id, x.name]))}
                v={d.account.vote}
              />
            </Form>
          </>
        ) : (
          <Link to="/thanh-vien">Đăng nhập để sưu tập dấu và bình chọn</Link>
        )}
        <Grid rows={d.votes} cols={{ name: 'Bình chọn tháng', votes: 'Phiếu' }} />
      </section>
      <Assistant menu={dishes} account={customer.data ?? {}} />
    </div>
  );
}
function infoText(x: Dish) {
  return [x.broth || x.category_name, money(x.price)].join(' · ');
}
export function Jobs() {
  const { data, status } = useDesk(apiRoot + '/discover');
  return (
    <div className="desk">
      <h1>Gia nhập NhatLee</h1>
      {status}
      {data && !data.jobs.length && <p>Hiện chưa có vị trí đang tuyển.</p>}
      {data?.jobs.map((r: Row) => (
        <section key={r.id}>
          <h2>{r.title}</h2>
          <p style={{ whiteSpace: 'pre-wrap' }}>{r.body}</p>
          {r.due && <small>Hạn ứng tuyển {r.due}</small>}
        </section>
      ))}
    </div>
  );
}
export function Media() {
  const { data } = useDesk(apiRoot + '/discover'),
    [song, set] = useState('');
  useEffect(
    () => () => {
      if (song) URL.revokeObjectURL(song);
    },
    [song],
  );
  const video = data?.video ? '/api/v1/customers/experience/video' : '';
  return (
    <details className="desk-group">
      <summary>Âm nhạc và góc bếp</summary>
      <p>Chọn nhạc bạn có quyền sử dụng. Tệp chỉ phát trên máy này.</p>
      <input
        type="file"
        accept="audio/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          set(f ? URL.createObjectURL(f) : '');
        }}
      />
      {song && <audio controls loop src={song} />}
      {video ? (
        <video controls playsInline preload="none" src={video} />
      ) : (
        <p>Quán chưa mở video bếp công khai.</p>
      )}
    </details>
  );
}
