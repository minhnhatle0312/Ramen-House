import * as T from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Row } from '../features/p2/shared';
import { recall, remember } from '../experience/TransitionManager';

export function direct(
  canvas: HTMLCanvasElement,
  camera: T.PerspectiveCamera,
  orbit: OrbitControls,
  model: Row,
  redraw: () => void,
) {
  const controller = new AbortController(),
    signal = controller.signal;
  const label = model.mode + '-' + (model.area ?? '') + '-' + model.view;
  const original = camera.position.clone(),
    focus = orbit.target.clone();
  const reach = original.distanceTo(focus);
  const mode = model.view;
  const walk = mode === 'walk';
  const key = 'camera.' + label;
  const stored = recall<number[]>(key, []);
  let auto = mode === 'tour' || mode === 'cinema',
    start = 0;
  if (mode === 'top' || mode === 'chef-eye') camera.position.set(0, reach, 0.1);
  if (mode === 'macro') camera.position.set(0.2, 1.9, 1.7);
  if (mode === 'guest') camera.position.set(0.15, 1.64, 4.2);
  if (walk) {
    camera.position.set(0, 1.6, model.mode === 'floor' ? reach * 0.4 : 4.6);
    orbit.target.set(0, 1.35, camera.position.z - 2.5);
  }
  if (!auto && stored.length === 6 && stored.every(Number.isFinite)) {
    camera.position.fromArray(stored);
    orbit.target.fromArray(stored, 3);
  }
  if (model.focus && model.mode === 'floor') {
    const rows: Row[] = model.tables;
    const table = rows.find((t) => t.id === model.focus);
    if (table) {
      const x = table.x / 60 - Math.max(0, ...rows.map((t) => t.x)) / 120,
        z = table.y / 60 - Math.max(0, ...rows.map((t) => t.y)) / 120;
      orbit.target.set(x, 0.6, z);
      camera.position.set(x, 2.8, z + 3);
    }
  }
  const memory = 'camera.recent.' + model.mode + '-' + (model.area ?? '');
  const current = mode + '-' + (model.focus || '');
  const recent = recall<{ key: string; pos: number[]; look: number[] } | null>(memory, null);
  const targetPos = camera.position.clone(),
    targetLook = orbit.target.clone();
  const fromPos = recent ? new T.Vector3().fromArray(recent.pos) : targetPos;
  const fromLook = recent ? new T.Vector3().fromArray(recent.look) : targetLook;
  let blending = !!(recent && recent.key !== current && mode && !model.paused && model.camera);
  if (blending) {
    camera.position.copy(fromPos);
    orbit.target.copy(fromLook);
  }
  const down = new Set<string>();
  const stop = () => {
    blending = false;
    auto = false;
    down.clear();
  };
  canvas.tabIndex = 0;
  canvas.addEventListener('wheel', stop, { signal, passive: true });
  canvas.addEventListener(
    'pointerdown',
    () => {
      canvas.focus({ preventScroll: true });
      stop();
    },
    { signal },
  );
  canvas.addEventListener('blur', () => down.clear(), { signal });
  function move(k: string, amount: number) {
    const dir = new T.Vector3();
    camera.getWorldDirection(dir);
    dir.y = 0;
    dir.normalize();
    if (k === 'a' || k === 'd') dir.cross(camera.up);
    dir.multiplyScalar((k === 'w' || k === 'd' ? 1 : -1) * amount);
    const dest = camera.position.clone().add(dir);
    if (Math.abs(dest.x) > reach || Math.abs(dest.z) > reach) return;
    camera.position.add(dir);
    orbit.target.add(dir);
  }
  canvas.addEventListener(
    'keydown',
    (e) => {
      const k = e.key.toLowerCase();
      if (!walk || !['w', 'a', 's', 'd'].includes(k) || e.altKey || e.ctrlKey) return;
      e.preventDefault();
      if (model.paused) {
        move(k, 0.18);
        redraw();
      } else down.add(k);
    },
    { signal },
  );
  canvas.addEventListener('keyup', (e) => down.delete(e.key.toLowerCase()), { signal });
  const nudge = (e: Event) => {
    if (walk) {
      move((e as CustomEvent<string>).detail, 0.36);
      redraw();
    }
  };
  canvas.addEventListener('walk', nudge, { signal });
  let prev = 0;
  function tick(t: number) {
    if (!start) start = t;
    const dt = Math.min(0.08, t - prev);
    prev = t;
    if (blending) {
      const p = Math.min(1, (t - start) / 0.85);
      const f = p * p * (3 - 2 * p);
      camera.position.lerpVectors(fromPos, targetPos, f);
      orbit.target.lerpVectors(fromLook, targetLook, f);
      if (p < 1 && !down.size) return;
      blending = false;
      start = t;
    }
    if (walk) down.forEach((k) => move(k, dt * 2.2));
    if (!auto) return;
    const a = (t - start) * 0.24;
    const radius = Math.hypot(original.x, original.z);
    camera.position.set(
      Math.sin(a) * radius,
      original.y + 0.24 * Math.sin(a * 0.7),
      Math.cos(a) * radius,
    );
  }
  return {
    tick,
    blending: () => blending,
    dispose() {
      if (!auto && !model.focus && mode)
        remember(key, [...camera.position.toArray(), ...orbit.target.toArray()]);
      if (mode)
        remember(memory, {
          key: current,
          pos: camera.position.toArray(),
          look: orbit.target.toArray(),
        });
      controller.abort();
    },
  };
}
