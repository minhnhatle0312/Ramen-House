import { StoryFilm } from '../../../features/story/StoryFilm';
import { useMotion } from '../../../experience/MotionProvider';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useDiningContent } from '../../../features/dining-theme/useDiningTheme';
import { Feedback } from '../../../components/feedback/Feedback';
import { useMotionPreference } from '../../../features/home-experience/useMotionPreference';
const chapters = [
  [
    '灯',
    'Cửa quán',
    'lanterns',
    'Khi đèn lồng lên màu, hãy vén tấm rèm noren. Qua ngưỡng cửa, tiếng nước sôi và tiếng bát đũa dần át tiếng phố.',
  ],
  [
    '麺',
    'Sợi mì',
    'noodles',
    'Từ khối bột đến những sợi mì vàng là từng lượt cán và cắt. Nhấc một đũa mì lên, bạn sẽ thấy nước dùng bám trong từng nếp uốn.',
  ],
  [
    '出汁',
    'Nước dùng',
    'broth',
    'Hãy thử một thìa nước dùng trước khi trộn mì. Vị đầu tiên là vị của nước cốt, sau đó là hương dầu thơm và phần gia vị dưới đáy tô.',
  ],
  [
    '一杯',
    'Tô mì',
    'menu/shoyu-detail',
    'Cuộn một ít mì cùng hành lá, nếm miếng thịt rồi thử lòng đỏ trứng với nước dùng. Mỗi đũa mì lại có một vị khác.',
  ],
] as const;
export function StoryPage() {
  const r = useDiningContent(),
    c = r.data?.content;
  const [index, select] = useState(() =>
      new URLSearchParams(location.search).get('chapter') === '2' ? 2 : 0,
    ),
    [playing, play] = useState(false);
  const motion = useMotion();
  const reduced = useMotionPreference() || !motion.background;
  const [mark, title, image, copy] = chapters[index]!;
  useEffect(() => {
    if (!playing || reduced) return;
    const timer = setTimeout(() => {
      if (index === chapters.length - 1) play(false);
      else select(index + 1);
    }, 7000);
    return () => clearTimeout(timer);
  }, [playing, index, reduced]);
  return (
    <section className="section story-book">
      <StoryFilm />
      <Feedback error={r.error} loading={r.loading} />
      <div className="chapter">
        <div className="chapter-art">
          <img key={image} src={'/images/' + image + '.jpg'} alt={title} />
          {index >= 2 && (
            <div className="vapor" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          )}
        </div>
        <div className="chapter-text">
          <small>
            第 0{index + 1} 章　/　{mark}
          </small>
          <div className="chapter-change" key={title} aria-live="polite">
            <h2>{title}</h2>
            <p>{copy}</p>
          </div>
          <div className="chapter-tabs">
            {chapters.map((ch, i) => (
              <button
                key={ch[0]}
                aria-pressed={index === i}
                onClick={() => {
                  play(false);
                  select(i);
                }}
              >
                {ch[1]}
              </button>
            ))}
          </div>
          <div className="chapter-links">
            {!reduced && (
              <button
                onClick={() => {
                  if (!playing && index === chapters.length - 1) select(0);
                  play(!playing);
                }}
              >
                {playing ? 'Tạm dừng câu chuyện' : 'Tự chuyển chương'}
              </button>
            )}
            <Link to="/tu-tao-ramen">Tạo tô mì của bạn →</Link>
          </div>
          {playing && !reduced && <div key={index} className="story-timer" />}
        </div>
      </div>
      <div className="story-note">
        <h2>Chuyện của NhatLee</h2>
        <article className="needle-story">
          <small>TRUYỆN NGẮN　 /　暖簾</small>
          <h3>Đường chỉ đỏ dưới tấm rèm</h3>
          <p>Đêm An định trả mặt bằng, cô thợ may mang một cây kéo sang quán.</p>
          <p>“Cô cắt ngắn cái rèm cho cháu nhé?”</p>
          <p>
            An nhìn tấm rèm xanh tự tay mẹ may. Sáng mai phải dỡ biển rồi, cắt làm gì nữa. Nhưng cô
            đã kê ghế, lấy phấn vạch một đường ngang tầm mắt. “Tối nào cô đi ngang cũng chỉ nhìn
            thấy chân ghế úp trên bàn. Cô cứ tưởng cháu đóng cửa.”
          </p>
          <p>
            An cúi xuống nhìn từ ngoài phố. Quả thật, cả căn bếp sáng đèn biến mất sau một mảnh vải.
          </p>
          <p>
            Cậu hạ chiếc ghế bên trái, vét chỗ mì cuối cùng. Cô ăn hết mì, chừa lại nửa tô nước.
            “Mai cô sang khâu viền. Cháu cho cô ăn lại tô này, bớt một chút mặn được không?”
          </p>
          <blockquote>Thế là An có một việc phải làm vào sáng mai.</blockquote>
          <p>
            Cậu dậy lúc bốn giờ. Khi cô sang, trên quầy có ba chiếc chén nhỏ, mỗi chén bớt một ít
            tương. Cô chọn chén giữa. Cậu nấu mì. Lần này, khi cô nâng tô lên uống, An nhìn thấy một
            đường chỉ đỏ mảnh chạy dưới mép rèm. Cô bảo hết chỉ xanh rồi, mai cô thay.
          </p>
          <p>“Cô cứ để vậy cho cháu.”</p>
          <p>
            Nhiều năm sau, một cậu học việc hỏi tại sao tấm rèm nào của NhatLee cũng phải khâu một
            đường chỉ đỏ. An dẫn cậu ra phố, bảo đứng bên kia đường. Qua khoảng hở dưới rèm, họ thấy
            người khách cuối ngày đang ngồi một mình. Anh vừa ngước lên, người trong bếp đã mỉm
            cười.
          </p>
          <p>“Đứng đây mà thấy nhau là vừa.”</p>
        </article>
        {c?.story && !c.isDemo && <p className="lead">{c.story}</p>}
        {c?.videoUrl && (
          <video
            controls
            preload="none"
            poster={c.posterUrl || undefined}
            src={c.videoUrl}
            aria-label="Video câu chuyện nhà hàng"
          />
        )}
        <Link className="button" to="/omakase">
          Đặt một chỗ bên quầy
        </Link>
        {c?.isDemo && <p className="small muted">Nội dung và giá đang ở chế độ dùng thử.</p>}
      </div>
    </section>
  );
}
