import * as T from 'three';
import { createRestaurantScene } from '../chef-scene/restaurantScene';
import { shot } from './reels';

type Shot = [number, number, number, number, number, number];
// Camera x/y/z followed by point of attention.
const frames: Record<string, Shot> = {
  wide: [2, 3.25, 7.6, 0, 1.65, 0.2],
  empty: [-1, 2.4, 4.2, -2.55, 1.48, 1.15],
  pot: [-1.75, 2.52, 1.58, -0.88, 1.71, 0.12],
  soup: [-0.5, 3.45, 0.78, -0.9, 1.75, 0.15],
  stir: [-1.92, 2.65, 2.35, -0.55, 1.95, 0],
  hands: [0.43, 2.27, 1.95, 0, 1.92, 0.16],
  pull: [-1.36, 2.72, 2.43, 0, 1.95, 0.08],
  face: [0.9, 2.39, 1.51, 0, 2.14, -0.29],
  tired: [1.33, 2.03, 2, 0, 1.98, -0.15],
  lamp: [-2.1, 3.25, 1.85, -1.48, 3.6, -0.3],
  bowl: [1.26, 2.25, 1.5, 0.55, 1.62, 0.4],
  left: [-1.48, 2.56, 2.92, -2.61, 1.99, 0.7],
  right: [1.7, 2.26, 2.89, 2.63, 1.96, 0.65],
  listen: [-2.9, 2.05, 2.15, -0.12, 2.04, -0.2],
  bow: [0, 2.22, 3.3, 0, 1.91, 0.1],
};
export function cinema(el: HTMLDivElement, quality: number) {
  const renderer = new T.WebGLRenderer({
    antialias: quality > 1,
    powerPreference: 'high-performance',
  });
  const world = createRestaurantScene();
  const camera = new T.PerspectiveCamera(40, 1, 0.09, 32);
  renderer.setPixelRatio(Math.min(quality, devicePixelRatio, 1.15));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const light = new T.DirectionalLight('#afc9ff', 1);
  light.position.set(-3, 4, 2);
  world.scene.add(light);
  const embers = new T.BufferGeometry(),
    positions = new Float32Array(100 * 3);
  embers.setAttribute('position', new T.BufferAttribute(positions, 3));
  const dust = new T.Points(
    embers,
    new T.PointsMaterial({
      color: '#ffce83',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      size: 0.018,
    }),
  );
  dust.frustumCulled = false;
  world.scene.add(dust);
  const oldEye = new T.Vector3(),
    oldTarget = new T.Vector3(),
    origin = new T.Vector3(),
    direction = new T.Vector3();
  let current = 0,
    fixed = false;
  function render(t: number, still: boolean) {
    current = t;
    fixed = still;
    const { key, i } = shot(t);
    const u = still ? 0.5 : (t - i * 10) / 10;
    const [x, y, z, tx, ty, tz] = frames[key]!;
    const arc = (i % 2 ? 1 : -1) * (u - 0.5) * (key === 'wide' ? 0.46 : 0.32);
    origin.set(tx, ty, tz);
    direction.set(x - tx, y - ty, z - tz).applyAxisAngle(axis, arc);
    const zoom = key === 'bow' ? 1 + u * 1.35 : 1.09 - u * 0.18;
    camera.position
      .copy(origin)
      .addScaledVector(
        direction,
        zoom * Math.max(1, (key === 'wide' ? 1.55 : 1.1) / camera.aspect),
      );
    if (!still && i > 0 && u < 0.16) {
      const previous = shot(i * 10 - 0.01).key;
      const [a, b, c, d, e, f] = frames[previous]!;
      oldTarget.set(d, e, f);
      oldEye
        .set(a - d, b - e, c - f)
        .applyAxisAngle(axis, (i % 2 ? -1 : 1) * (previous === 'wide' ? 0.23 : 0.16))
        .multiplyScalar(0.91 * Math.max(1, (previous === 'wide' ? 1.55 : 1.1) / camera.aspect))
        .add(oldTarget);
      const weight = 1 - T.MathUtils.smootherstep(u, 0, 0.16);
      camera.position.lerp(oldEye, weight);
      origin.lerp(oldTarget, weight);
    }
    camera.lookAt(origin);
    const warm = T.MathUtils.smoothstep(t, 60, 245);
    renderer.toneMappingExposure = 0.74 + warm * 0.44;
    light.color.setRGB(0.48 + warm * 0.52, 0.62 + warm * 0.18, 1 - warm * 0.52);
    light.intensity = 1.65 - warm * 0.7;
    const action = ['stir', 'pot', 'soup'].includes(key)
      ? 'stir'
      : key === 'tired'
        ? 'tired'
        : key === 'listen'
          ? 'listen'
          : 'pull';
    const time = still ? i * 10 + 5 : t;
    const greeting = i === 29 ? time - 291 : i === 19 ? time - 190 : i === 24 ? time - 240 : 15;
    world.update(
      time,
      greeting,
      key === 'listen' ? -0.95 : key === 'right' ? 0.86 : 0,
      action,
      i < 19 ? 0 : i < 24 ? 1 : 2,
      i >= 26,
    );
    for (let j = 0; j < 100; j++) {
      positions[j * 3] = Math.sin(j * 27) * 3.6 + Math.sin(time * 0.39 + j) * 0.2;
      positions[j * 3 + 1] = ((j * 0.61 + time * 0.075) % 3.7) + 0.6;
      positions[j * 3 + 2] = 0.15 + (j % 9) * 0.38;
    }
    embers.attributes.position!.needsUpdate = true;
    renderer.render(world.scene, camera);
  }
  const axis = new T.Vector3(0, 1, 0);
  let width = 0,
    height = 0;
  const observer = new ResizeObserver(() => {
    if (width === el.clientWidth && height === el.clientHeight) return;
    width = el.clientWidth;
    height = el.clientHeight;
    if (!el.clientWidth || !el.clientHeight) return;
    renderer.setSize(el.clientWidth, el.clientHeight, false);
    camera.aspect = el.clientWidth / el.clientHeight;
    camera.updateProjectionMatrix();
    render(current, fixed);
  });
  el.append(renderer.domElement);
  observer.observe(el);
  return {
    render,
    dispose() {
      observer.disconnect();
      world.dispose();
      embers.dispose();
      dust.material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
