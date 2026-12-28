import { useMotion } from '../../experience/MotionProvider';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createRestaurantScene } from './restaurantScene';

export default function ChefScene({
  ambient = false,
  greeting = 0,
  paused = false,
  view = 'room',
  daylight = false,
}: {
  daylight?: boolean;
  ambient?: boolean;
  greeting?: number;
  paused?: boolean;
  view?: 'room' | 'counter';
}) {
  const fx = useMotion();
  paused = paused || !fx.background;
  const host = useRef<HTMLDivElement>(null);
  const greetRequest = useRef(greeting);
  useEffect(() => {
    greetRequest.current = greeting;
  }, [greeting]);
  const motion = useRef(!paused);
  const viewpoint = useRef(view);
  const light = useRef(daylight);
  const refresh = useRef<() => void>(() => {});
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    motion.current = !paused;
    refresh.current();
  }, [paused]);
  useEffect(() => {
    light.current = daylight;
    refresh.current();
  }, [daylight]);
  useEffect(() => {
    viewpoint.current = view;
    refresh.current();
  }, [view]);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: ambient ? 'default' : 'high-performance',
      });
    } catch {
      setFailed(true);
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !ambient && fx.pixelRatio > 1;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const { scene, update, dispose } = createRestaurantScene();
    const sun = new THREE.DirectionalLight('#fff6df', 0);
    sun.position.set(-4, 5, 4);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(39, 1, 0.1, 40);
    const target = new THREE.Vector3(0, 1.6, 0);
    const pointer = { x: 0, y: 0 };
    let gaze = 0;
    let previousGreeting = 0,
      greetingStart = -10;
    let frame = 0,
      elapsed = 1.8,
      last = 0,
      visible = true,
      lost = false,
      disposed = false;
    let pixelRatio = ambient
      ? 1
      : Math.min(window.devicePixelRatio, fx.pixelRatio, window.innerWidth < 650 ? 1 : 1.25);
    let slowFrames = 0,
      samples = 0;
    renderer.setPixelRatio(pixelRatio);
    renderer.domElement.setAttribute('aria-hidden', 'true');
    element.appendChild(renderer.domElement);
    function render(now: number) {
      frame = 0;
      if (disposed || lost || !visible || document.hidden) {
        last = 0;
        return;
      }
      const rawDelta = last ? (now - last) / 1000 : 0;
      const dt = Math.min(rawDelta, 0.05);
      last = now;
      if (motion.current) elapsed += dt;
      if (previousGreeting !== greetRequest.current) {
        previousGreeting = greetRequest.current;
        greetingStart = elapsed;
      }
      gaze = THREE.MathUtils.damp(gaze, pointer.x, 8, dt);
      update(elapsed, elapsed - greetingStart, gaze);
      sun.intensity = light.current ? 3 : 0;
      if (scene.background instanceof THREE.Color)
        scene.background.set(light.current ? '#cad9d5' : '#17221f');
      const blend = motion.current && dt ? 1 - Math.exp(-4 * dt) : 1;
      const close = viewpoint.current === 'counter';
      const distance = Math.max(close ? 6.5 : 9.3, (close ? 9.6 : 12.4) / camera.aspect);
      camera.position.x += ((close ? 0.55 : 2.35) + pointer.x * 0.7 - camera.position.x) * blend;
      camera.position.y += ((close ? 3.08 : 3.92) - pointer.y * 0.35 - camera.position.y) * blend;
      camera.position.z += (distance - camera.position.z) * blend;
      target.y += ((close ? 1.75 : 1.56) - target.y) * blend;
      camera.lookAt(target);
      // Decrease resolution on sustained slow devices, without dropping animation frames.
      if (motion.current && rawDelta > 0) {
        samples++;
        if (rawDelta > 0.022) slowFrames++;
        if (samples === 60) {
          if (slowFrames > 22 && pixelRatio > 0.75) {
            pixelRatio = Math.max(0.75, pixelRatio * 0.8);
            renderer.setPixelRatio(pixelRatio);
          }
          samples = 0;
          slowFrames = 0;
        }
      }
      renderer.render(scene, camera);
      if (!element!.dataset.rendered) element!.dataset.rendered = 'true';
      const calls = String(renderer.info.render.calls);
      if (element!.dataset.drawCalls !== calls) element!.dataset.drawCalls = calls;
      if (motion.current) frame = requestAnimationFrame(render);
    }
    function schedule() {
      if (!frame && !disposed && !lost && visible && !document.hidden)
        frame = requestAnimationFrame(render);
    }
    refresh.current = () => {
      schedule();
    };
    const resize = new ResizeObserver(() => {
      const width = element.clientWidth,
        height = Math.max(1, element.clientHeight);
      if (!width) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      last = 0;
      camera.updateProjectionMatrix();
      schedule();
    });
    resize.observe(element);
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry?.isIntersecting ?? false;
        if (!visible) {
          cancelAnimationFrame(frame);
          frame = 0;
          last = 0;
        } else schedule();
      },
      { threshold: 0.01 },
    );
    observer.observe(element);
    function visibility() {
      last = 0;
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else schedule();
    }
    function onPointer(event: PointerEvent) {
      if (document.documentElement.dataset.camera === 'false') return;
      if (event.pointerType !== 'mouse' || !motion.current) return;
      const rect = element!.getBoundingClientRect();
      pointer.x = (event.clientX - rect.left) / rect.width - 0.5;
      pointer.y = (event.clientY - rect.top) / rect.height - 0.5;
    }
    function resetPointer() {
      pointer.x = 0;
      pointer.y = 0;
    }
    function contextLost(event: Event) {
      event.preventDefault();
      lost = true;
      cancelAnimationFrame(frame);
      frame = 0;
      setFailed(true);
    }
    document.addEventListener('visibilitychange', visibility);
    element.addEventListener('pointermove', onPointer);
    element.addEventListener('pointerleave', resetPointer);
    renderer.domElement.addEventListener('webglcontextlost', contextLost);
    schedule();
    return () => {
      disposed = true;
      refresh.current = () => {};
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      element.removeEventListener('pointermove', onPointer);
      element.removeEventListener('pointerleave', resetPointer);
      renderer.domElement.removeEventListener('webglcontextlost', contextLost);
      dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [ambient, fx.pixelRatio]);
  return (
    <div
      className="restaurant-scene"
      data-state={failed ? 'fallback' : 'ready'}
      data-motion={paused ? 'off' : 'on'}
    >
      <div
        ref={host}
        className="restaurant-canvas"
        role="img"
        aria-label="Mô hình quán ramen: ba nhân viên cán bột, kéo mì và bưng món, hai vị khách ăn mì dưới đèn lồng"
      />
      {failed && (
        <div className="restaurant-fallback">
          <img
            src="/images/menu/shoyu.jpg"
            alt="Tô ramen minh họa khi thiết bị không hiển thị được hoạt cảnh"
          />
          <span>Một tô mì, một chút tận tâm.</span>
        </div>
      )}
    </div>
  );
}
