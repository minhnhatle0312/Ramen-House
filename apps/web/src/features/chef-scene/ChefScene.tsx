import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createRestaurantScene } from './restaurantScene';

export default function ChefScene({
  paused = false,
  view = 'room',
}: {
  paused?: boolean;
  view?: 'room' | 'counter';
}) {
  const host = useRef<HTMLDivElement>(null);
  const motion = useRef(!paused);
  const viewpoint = useRef(view);
  const refresh = useRef<() => void>(() => {});
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    motion.current = !paused;
    refresh.current();
  }, [paused]);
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
        powerPreference: 'low-power',
      });
    } catch {
      setFailed(true);
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const { scene, update, dispose } = createRestaurantScene();
    const camera = new THREE.PerspectiveCamera(39, 1, 0.1, 40);
    const target = new THREE.Vector3(0, 1.6, 0);
    const pointer = { x: 0, y: 0 };
    let frame = 0,
      elapsed = 1.8,
      last = 0,
      visible = true,
      lost = false,
      disposed = false;
    let pixelRatio = Math.min(window.devicePixelRatio, window.innerWidth < 650 ? 1.25 : 1.5);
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
      update(elapsed);
      const blend = motion.current ? 1 - Math.exp(-3 * dt) : 1;
      const close = viewpoint.current === 'counter';
      const narrow = camera.aspect < 1;
      camera.position.x +=
        ((close ? 2 : narrow ? 3.7 : 4.6) + pointer.x * 0.3 - camera.position.x) * blend;
      camera.position.y += ((close ? 3.5 : 4.3) - pointer.y * 0.15 - camera.position.y) * blend;
      camera.position.z +=
        ((close ? (narrow ? 10 : 7.2) : narrow ? 14 : 10.8) - camera.position.z) * blend;
      target.y += ((close ? 1.9 : 1.7) - target.y) * blend;
      camera.lookAt(target);
      renderer.render(scene, camera);
      // Decrease resolution on sustained slow devices, without dropping animation frames.
      if (motion.current && rawDelta > 0) {
        samples++;
        if (rawDelta > 0.028) slowFrames++;
        if (samples === 120) {
          if (slowFrames > 65 && pixelRatio > 1) {
            pixelRatio = 1;
            renderer.setPixelRatio(pixelRatio);
          }
          samples = 0;
          slowFrames = 0;
        }
      }
      element!.dataset.rendered = 'true';
      element!.dataset.drawCalls = String(renderer.info.render.calls);
      if (motion.current) frame = requestAnimationFrame(render);
    }
    function schedule() {
      if (!frame && !disposed && !lost && visible && !document.hidden)
        frame = requestAnimationFrame(render);
    }
    refresh.current = () => {
      last = 0;
      schedule();
    };
    const resize = new ResizeObserver(() => {
      const width = element.clientWidth,
        height = Math.max(1, element.clientHeight);
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.position.set(camera.aspect < 1 ? 3.7 : 4.6, 4.1, camera.aspect < 1 ? 14 : 10.8);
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
  }, []);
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
        aria-label="Mô hình quán ramen: đầu bếp kéo mì bên quầy gỗ, hai vị khách ăn mì dưới đèn lồng"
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
