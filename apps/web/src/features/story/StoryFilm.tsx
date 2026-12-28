import { useEffect, useRef, useState } from 'react';
import { useMotion } from '../../experience/MotionProvider';
import { duration, reels, shot } from './reels';
import './film.css';

const clock = (t: number) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
type Engine = ReturnType<typeof import('./cinema').cinema>;
export function StoryFilm() {
  const fx = useMotion(),
    host = useRef<HTMLDivElement>(null),
    player = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null),
    at = useRef(0);
  const [time, set] = useState(0),
    [open, show] = useState(false),
    [running, play] = useState(false),
    [rate, speed] = useState(1),
    [failed, fail] = useState(false);
  const [voice, speak] = useState(false),
    [ready, loaded] = useState(false);
  const [voices, available] = useState<SpeechSynthesisVoice[]>([]);
  const scene = shot(time);
  const still = !fx.active || !fx.camera;
  const usePhotos = failed || fx.lite;
  function seek(n: number) {
    at.current = Math.min(duration, Math.max(0, n));
    set(at.current);
    engine.current?.render(at.current, still);
    if (n >= duration) play(false);
  }
  function start() {
    if (at.current >= duration) seek(0);
    show(true);
    play(!running);
  }
  useEffect(() => {
    if (!open || usePhotos) return;
    let active = true;
    const node = host.current!;
    function lost(e: Event) {
      e.preventDefault();
      fail(true);
    }
    node.addEventListener('webglcontextlost', lost, true);
    import('./cinema')
      .then(({ cinema }) => {
        if (!active) return;
        engine.current = cinema(node, fx.pixelRatio);
        engine.current.render(at.current, still);
        loaded(true);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
      engine.current?.dispose();
      engine.current = null;
      node.removeEventListener('webglcontextlost', lost, true);
      loaded(false);
    };
  }, [open, usePhotos, fx.pixelRatio, still]);
  useEffect(() => {
    if (!running || (!ready && !usePhotos)) return;
    let frame = 0,
      last = 0,
      prev = -1;
    function tick(ms: number) {
      if (last) at.current = Math.min(duration, at.current + ((ms - last) * rate) / 1000);
      last = ms;
      const now = at.current;
      if (!still || Math.floor(now / 10) !== Math.floor(prev / 10))
        engine.current?.render(now, still);
      if (Math.floor(now * 2) !== Math.floor(prev * 2)) set(now);
      prev = now;
      if (now >= duration) {
        play(false);
        return;
      }
      frame = requestAnimationFrame(tick);
    }
    const hide = () => {
      if (document.hidden) play(false);
    };
    document.addEventListener('visibilitychange', hide);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [running, ready, usePhotos, rate, still]);
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const update = () =>
      available(speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('vi')));
    update();
    speechSynthesis.addEventListener('voiceschanged', update);
    return () => speechSynthesis.removeEventListener('voiceschanged', update);
  }, []);
  useEffect(() => {
    if (!voice || !voices[0] || !running || !fx.options.audio || (!ready && !usePhotos)) return;
    const message = new SpeechSynthesisUtterance(scene.line);
    message.lang = 'vi-VN';
    message.voice = voices[0];
    message.rate = rate;
    speechSynthesis.speak(message);
    return () => speechSynthesis.cancel();
  }, [voice, voices, scene.i, running, rate, ready, usePhotos, fx.options.audio]);
  const poster = [
    'lanterns',
    'counter',
    'broth',
    'lanterns',
    'broth',
    'noodles',
    'counter',
    'menu/shoyu',
    'menu/miso',
    'menu/shoyu-detail',
  ][scene.chapter];
  return (
    <section className="film-block">
      <div ref={player} className="nl-film">
        <div
          className="film-screen"
          style={{
            backgroundImage: ready && !usePhotos ? 'none' : 'url(/images/' + poster + '.jpg)',
          }}
          ref={host}
        />
        <div className="film-scrim" />
        {open && scene.i < 6 && !still && (
          <div
            className="film-rain"
            style={{ animationPlayState: running ? 'running' : 'paused' }}
          />
        )}
        <div className="film-heading">一杯の物語　/　NHATLEE　·　05:00</div>
        {!open ? (
          <div className="film-title">
            <h1>
              Đến khi
              <br />
              cạn tô.
            </h1>
            <button type="button" onClick={start}>
              ▶　Xem phim
            </button>
          </div>
        ) : (
          <div className="film-dialogue" key={scene.i}>
            <small>
              {String(scene.chapter + 1).padStart(2, '0')}　/　{scene.title}
            </small>
            <p>{!ready && !usePhotos ? 'Đang dựng căn bếp…' : scene.line}</p>
          </div>
        )}
        {open && (
          <div className="film-controls">
            <input
              type="range"
              aria-label="Tua phim"
              min={0}
              max={duration}
              step={0.1}
              value={time}
              onChange={(e) => seek(+e.target.value)}
            />
            <div>
              <button onClick={start}>
                {running ? 'Ⅱ Dừng' : time >= duration ? '↻ Xem lại' : '▶ Phát'}
              </button>
              <button onClick={() => seek(at.current - 10)}>−10s</button>
              <button onClick={() => seek(at.current + 10)}>+10s</button>
              <span>{clock(time)} / 5:00</span>
              <select aria-label="Tốc độ" value={rate} onChange={(e) => speed(+e.target.value)}>
                {[0.75, 1, 1.25, 1.5, 2].map((n) => (
                  <option key={n} value={n}>
                    {n}×
                  </option>
                ))}
              </select>
              {voices.length > 0 && fx.options.audio && (
                <button aria-pressed={voice} onClick={() => speak(!voice)}>
                  {voice ? 'Tắt giọng đọc' : 'Đọc lời kể'}
                </button>
              )}
              {document.fullscreenEnabled && (
                <button
                  onClick={() =>
                    void (
                      document.fullscreenElement
                        ? document.exitFullscreen()
                        : player.current?.requestFullscreen()
                    )?.catch(() => {})
                  }
                >
                  ⛶
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      <p className="film-note">
        Phim ngắn hư cấu về hành trình làm ramen.{' '}
        {usePhotos
          ? 'Đang dùng ảnh và phụ đề ở chế độ nhẹ.'
          : still
            ? 'Máy đang giảm chuyển động, phim hiển thị từng khung cảnh.'
            : 'Hoạt cảnh 3D được dựng trực tiếp trên thiết bị.'}
      </p>
      <div className="film-chapters" aria-label="Các chương phim">
        {reels.map(([title], i) => (
          <button
            key={title}
            aria-pressed={i === scene.chapter}
            onClick={() => {
              show(true);
              seek(i * 30);
              play(true);
            }}
          >
            <small>{clock(i * 30)}</small>
            {title}
          </button>
        ))}
      </div>
      <details>
        <summary>Đọc toàn bộ lời kể</summary>
        {reels.map(([title, ...cuts]) => (
          <article key={title}>
            <h3>{title}</h3>
            {cuts.map(([, line]) => (
              <p key={line}>{line}</p>
            ))}
          </article>
        ))}
      </details>
    </section>
  );
}
