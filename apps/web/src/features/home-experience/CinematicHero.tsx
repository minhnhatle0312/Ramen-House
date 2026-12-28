import { useMotion } from '../../experience/MotionProvider';
import { DishGallery } from '../menu-gallery/DishGallery';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AudioLines, Camera, Box, Pause, Play, VolumeX } from 'lucide-react';
import { useMotionPreference } from './useMotionPreference';
import { dishImages } from '../menu-gallery/dishImages';
import type { Dish } from '../../services/api/types';
import { SceneBoundary } from '../chef-scene/SceneBoundary';
const Bowl = lazy(() => import('./BowlPortrait'));

export function localClock() {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date());
}

function SoundButton() {
  const { options } = useMotion();
  const context = useRef<AudioContext | null>(null);
  const [sound, setSound] = useState(false);
  const [failed, setFailed] = useState(false);
  const stop = useCallback(() => {
    if (context.current) void context.current.close();
    context.current = null;
    setSound(false);
  }, []);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      stop();
    };
  }, [stop]);
  useEffect(() => {
    if (!options.audio) stop();
  }, [options.audio, stop]);
  async function toggle() {
    if (context.current) return stop();
    try {
      const audio = new AudioContext();
      context.current = audio;
      // Soft filtered rain, generated locally after an explicit click.
      const buffer = audio.createBuffer(1, audio.sampleRate * 5, audio.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let n = 0; n < samples.length; n++) samples[n] = Math.random() * 2 - 1;
      const noise = audio.createBufferSource(),
        filter = audio.createBiquadFilter(),
        gain = audio.createGain();
      filter.frequency.value = 1200;
      gain.gain.value = 0.055;
      noise.buffer = buffer;
      noise.loop = true;
      noise.connect(filter).connect(gain).connect(audio.destination);
      noise.start();
      await audio.resume();
      if (context.current === audio) setSound(true);
    } catch {
      stop();
      setFailed(true);
    }
  }
  return (
    <button disabled={failed || !options.audio} aria-pressed={sound} onClick={() => void toggle()}>
      {sound ? <AudioLines size={16} /> : <VolumeX size={16} />}
      {failed ? 'Không có âm thanh' : sound ? 'Tắt tiếng mưa' : 'Bật tiếng mưa'}
    </button>
  );
}

export function CinematicHero({
  dishes,
  day,
  preview,
}: {
  dishes: Dish[];
  day: boolean;
  preview: number;
}) {
  const { background, lite } = useMotion();
  const reduced = useMotionPreference() || !background;
  const [paused, pause] = useState(false);
  const [photo, setPhoto] = useState(lite);
  const [choices, toggleChoices] = useState(false);
  useEffect(() => {
    if (preview) setPhoto(false);
  }, [preview]);
  const [failed, fail] = useState(false);
  const fallback = useCallback(() => fail(true), []);
  const options = dishes.filter((d) => d.broth && dishImages(d).length).slice(0, 5);
  const [id, choose] = useState('');
  const selected =
    options.find((d) => d.id === id) ?? options.find((d) => d.code === 'SHOYU') ?? options[0];
  const image = selected && dishImages(selected)[0];
  const still = photo || failed || lite;
  const portrait = (
    <img
      fetchPriority="high"
      key={image?.url}
      className="bowl-photo"
      src={image?.url || '/images/menu/shoyu.jpg'}
      alt={image?.alt || selected?.name || 'Shoyu Ramen'}
      onError={(e) => {
        if (!e.currentTarget.src.endsWith('/images/menu/shoyu.jpg'))
          e.currentTarget.src = '/images/menu/shoyu.jpg';
      }}
    />
  );
  return (
    <section
      id="bowl-hero"
      tabIndex={-1}
      className="bowl-hero"
      data-light={day ? 'day' : 'night'}
      data-paused={paused || reduced}
      aria-label="Khám phá NhatLee"
    >
      {!day && background && !paused && (
        <div className="street-fall" aria-hidden="true">
          <div className="rain" />
        </div>
      )}
      <div className="bowl-copy">
        <p lang="ja">
          <span>麺</span> ラーメン ハウス
        </p>
        <h1>NHATLEE</h1>
        <p lang="en">
          A Bowl. A Story.
          <br />A Piece of Japan.
        </p>
        <p>Một tô mì, một câu chuyện, một góc Nhật Bản.</p>
        <div className="actions">
          <Link className="button" to="/thuc-don">
            Khám phá thực đơn
          </Link>
          <Link className="button outline" to="/dat-ban">
            Đặt bàn ngay
          </Link>
        </div>
        <a href="#virtual-restaurant">Tham quan quán 3D ↓</a>
      </div>
      <div className="bowl-stage">
        <div className="bowl-lights" aria-hidden="true">
          <i />
          <i />
        </div>
        {still ? (
          selected ? (
            <DishGallery dish={selected}>{portrait}</DishGallery>
          ) : (
            portrait
          )
        ) : (
          <SceneBoundary>
            <Suspense fallback={<p className="bowl-loading">Đang chuẩn bị tô mì…</p>}>
              <Bowl
                broth={selected?.code}
                day={day}
                paused={paused || reduced}
                onFallback={fallback}
              />
            </Suspense>
          </SceneBoundary>
        )}
        <div className="bowl-mist" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((n) => (
            <i key={n}>
              <svg viewBox="0 0 80 200" width="100%" height="100%" preserveAspectRatio="none">
                <path
                  fill="none"
                  stroke="#fff3da"
                  strokeWidth={n % 2 ? 10 : 6}
                  d="M42 202 C-28 138 108 122 36 62 Q8 32 51 -4"
                />
              </svg>
            </i>
          ))}
        </div>
        {still && (
          <div className="photo-choices">
            {failed && <small>WebGL không khả dụng</small>}
            {choices &&
              options.map((d) => (
                <button
                  key={d.id}
                  aria-pressed={selected?.id === d.id}
                  onClick={() => choose(d.id)}
                >
                  {d.name}
                </button>
              ))}
          </div>
        )}
      </div>
      <div className="bowl-controls">
        <button
          aria-expanded={still && choices}
          onClick={() => {
            setPhoto(true);
            toggleChoices(!still || !choices);
          }}
        >
          <Camera size={16} />
          Ảnh món
        </button>
        {!failed && !lite && still && (
          <button onClick={() => setPhoto(false)}>
            <Box size={16} />
            Xem tô 3D
          </button>
        )}
        {!reduced && (
          <button aria-pressed={paused} onClick={() => pause(!paused)}>
            {paused ? <Play size={16} /> : <Pause size={16} />}
            {paused ? 'Bật chuyển động' : 'Tạm dừng'}
          </button>
        )}
        <SoundButton />
        {!still && (
          <small className="bowl-tip">
            Kéo đũa lên để nâng mì · Kéo ngang để xoay · Shift + cuộn để thu phóng
          </small>
        )}
      </div>
    </section>
  );
}
