import { useEffect, useRef } from 'react';
import { useMotion } from '../../experience/MotionProvider';
import * as T from 'three';

// A tabletop still life, independent of the wider restaurant camera.
export default function BowlPortrait({
  paused,
  day,
  onFallback,
  progress,
  broth = 'SHOYU',
}: {
  progress?: number;
  broth?: string;
  paused: boolean;
  day: boolean;
  onFallback: () => void;
}) {
  const { pixelRatio, camera: cameraMotion, quality } = useMotion();
  const percent = useRef(progress);
  useEffect(() => {
    percent.current = progress;
    redraw.current();
  }, [progress]);
  const host = useRef<HTMLDivElement>(null);
  const play = useRef(!paused);
  const redraw = useRef(() => {});
  useEffect(() => {
    play.current = !paused;
    redraw.current();
  }, [paused]);
  useEffect(() => {
    const el = host.current!;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
    } catch {
      onFallback();
      return;
    }
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(Math.min(devicePixelRatio, pixelRatio, 1.25));
    el.appendChild(renderer.domElement);
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(33, 1, 0.1, 24);
    const paint = (color: string, roughness = 0.5) =>
      new T.MeshStandardMaterial({ color, roughness });
    const lacquer = new T.MeshPhysicalMaterial({
        color: '#253034',
        clearcoat: 1,
        clearcoatRoughness: 0.12,
        roughness: 0.29,
      }),
      gold = paint('#dcaf6b', 0.28),
      wheat = paint('#ffcd71', 0.27),
      cream = paint('#fff4d4'),
      scallion = paint('#72a543'),
      meat = paint('#c9784e', 0.36),
      stick = paint('#932f21', 0.32);
    const orb = new T.SphereGeometry(1, 28, 18);
    const rig = new T.Group();
    scene.add(rig);
    function group() {
      const g = new T.Group();
      rig.add(g);
      return g;
    }
    const ceramic = group(),
      soup = group(),
      strands = group(),
      eggs = group(),
      slices = group(),
      seaweed = group(),
      greens = group(),
      spice = group();
    let layer = ceramic;
    gold.metalness = 0.55;
    function add(
      geo: T.BufferGeometry,
      mat: T.Material,
      x: number,
      y: number,
      z: number,
      parent: T.Object3D = layer,
    ) {
      const part = new T.Mesh(geo, mat);
      part.position.set(x, y, z);
      parent.add(part);
      return part;
    }
    const profile = [
      [0, 0],
      [0.53, 0],
      [0.56, 0.1],
      [0.76, 0.18],
      [1.06, 0.4],
      [1.27, 0.71],
      [1.36, 0.94],
      [1.36, 0.99],
      [1.31, 1],
      [1.26, 0.9],
      [1.18, 0.71],
      [0, 0.12],
    ];
    add(
      new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(r, y)),
        96,
      ),
      lacquer,
      0,
      0,
      0,
    );
    for (const [radius, y] of [
      [1.36, 0.97],
      [1.335, 0.875],
      [0.555, 0.075],
    ] as const)
      add(new T.TorusGeometry(radius, 0.013, 8, 96), gold, 0, y, 0).rotation.x = Math.PI / 2;
    layer = soup;
    const liquid = new T.MeshPhysicalMaterial({
      color:
        broth === 'JP_TONKOTSU'
          ? '#e8bc7a'
          : broth === 'JP_SHIO'
            ? '#de942e'
            : broth === 'MISO'
              ? '#cf853e'
              : broth === 'SPICY'
                ? '#bf3c11'
                : '#a44a17',
      roughness: 0.18,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.95,
    });
    const clock = { value: 0 },
      impact = { value: 10 };
    const surface = liquid.clone();
    surface.onBeforeCompile = (shader) => {
      shader.uniforms.seconds = clock;
      shader.uniforms.impact = impact;
      shader.vertexShader =
        'uniform float seconds; uniform float impact;\n' +
        shader.vertexShader
          .replace(
            '#include <beginnormal_vertex>',
            `
 #include <beginnormal_vertex>
 float r=length(position.xy);
 float pulse=exp(-4.0*impact)*sin(r*24.-impact*16.);
 float ripple=cos(r*17.-seconds*2.)*.035+.17*pulse;
 objectNormal.xy+=position.xy*ripple+vec2(sin(position.x*9.+seconds),cos(position.y*6.-seconds))*.024;
 `,
          )
          .replace(
            '#include <begin_vertex>',
            `
 #include <begin_vertex>
 transformed.z+=.005*sin(position.x*8.+seconds)*cos(position.y*6.-seconds)+.012*pulse;
 `,
          );
    };
    const water = add(new T.RingGeometry(0.0001, 1.25, 80, 25), surface, 0, 0.881, 0);
    water.rotation.x = -Math.PI / 2;
    const lightBand = new T.MeshBasicMaterial({
      color: '#fff4bd',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    for (let i = 0; i < 7; i++) {
      const glint = add(
        new T.TorusGeometry(1.04 + i * 0.024, 0.005, 4, 24, 0.12 + (i % 3) * 0.12),
        lightBand,
        0,
        0.89,
        0,
      );
      glint.rotation.set(Math.PI / 2, 0, i * 2.4);
    }

    const pour = add(new T.CylinderGeometry(0.045, 0.07, 2.3, 12), liquid, -0.12, 2, 0);
    const waveMat = new T.MeshBasicMaterial({
      color: '#ffe19d',
      transparent: true,
      depthWrite: false,
    });
    const wave = add(new T.TorusGeometry(1, 0.009, 6, 60), waveMat, 0, 0.91, 0);
    wave.rotation.x = Math.PI / 2;
    layer = strands;
    // Uneven strands partly submerged under the broth surface.
    for (let i = 0; i < 17; i++) {
      const points = Array.from({ length: 64 }, (_, j) => {
        const angle = j * 0.135 + i * 2.4;
        const radius = 0.39 + i * 0.026 + 0.055 * Math.sin(7 * angle + i);
        return new T.Vector3(
          Math.cos(angle) * radius,
          0.885 + 0.032 * Math.sin(4 * angle + i),
          Math.sin(angle) * radius,
        );
      });
      add(new T.TubeGeometry(new T.CatmullRomCurve3(points), 84, 0.019, 6, false), wheat, 0, 0, 0);
    }
    const oil = new T.InstancedMesh(new T.SphereGeometry(1, 10, 6), paint('#e99729', 0.1), 110);
    const drop = new T.Object3D();
    for (let i = 0; i < oil.count; i++) {
      const r = 1.21 * Math.sqrt(i / oil.count),
        a = i * 2.4,
        size = 0.009 + 0.027 * Math.pow(Math.sin(i * 5), 6);
      drop.position.set(r * Math.cos(a), 0.881, r * Math.sin(a));
      drop.scale.set(size, 0.004, size);
      drop.updateMatrix();
      oil.setMatrixAt(i, drop.matrix);
    }
    spice.add(oil);
    layer = eggs;
    for (const x of [-0.8, -0.36]) {
      add(orb, cream, x, 1, 0.51).scale.set(0.245, 0.145, 0.33);
      add(orb, paint('#ff980d', 0.25), x, 1.125, 0.53).scale.set(0.147, 0.058, 0.18);
    }
    layer = slices;
    const slice = new T.CylinderGeometry(0.37, 0.36, 0.078, 40);
    for (let i = 0; i < 3; i++) {
      const pork = add(slice, meat, 0.57 + i * 0.11, 0.94 + i * 0.058, 0.47 - i * 0.32);
      pork.rotation.x = 0.21;
      add(
        new T.TorusGeometry(0.352, 0.011, 5, 48),
        paint('#8e4124'),
        0,
        0.034,
        0,
        pork,
      ).rotation.x = Math.PI / 2;
    }
    const ribbon = paint('#f4b68a', 0.55);
    for (const pork of [...slices.children]) {
      const spiral = Array.from({ length: 72 }, (_, i) => {
        const a = i * 0.23,
          r = 0.019 + 0.00425 * i + 0.009 * Math.sin(i * 0.9);
        return new T.Vector3(r * Math.cos(a), 0.042, r * Math.sin(a));
      });
      add(
        new T.TubeGeometry(new T.CatmullRomCurve3(spiral), 78, 0.012, 5, false),
        ribbon,
        0,
        0,
        0,
        pork,
      );
    }
    layer = seaweed;
    const nori = paint('#1c3828'),
      sheet = new T.BoxGeometry(0.48, 0.86, 0.025);
    for (let i = 0; i < 3; i++)
      add(sheet, nori, -0.85 + i * 0.38, 1.17, -0.56 - i * 0.13).rotation.set(
        -0.3,
        -0.18,
        0.42 - i * 0.24,
      );
    layer = greens;
    const sesame = paint('#fbd097');
    for (let i = 0; i < 32; i++)
      add(
        orb,
        sesame,
        Math.sin(i * 7) * 0.89,
        0.935 + 0.03 * Math.sin(i),
        Math.cos(i * 3) * 0.48,
      ).scale.set(0.029, 0.013, 0.014);
    const ring = new T.TorusGeometry(0.069, 0.023, 5, 12);
    for (let i = 0; i < 32; i++)
      add(
        ring,
        scallion,
        Math.sin(i * 4) * 0.33,
        0.98 + (i % 4) * 0.03,
        0.54 + Math.cos(i * 2) * 0.29,
      ).rotation.set(i, 0.4, i * 0.7);
    greens.children.slice(32).forEach((g, i) => g.scale.setScalar(0.65 + (i % 6) * 0.09));
    const lift = new T.Group();
    rig.add(lift);
    for (const side of [-1, 1]) {
      const chop = add(
        new T.CylinderGeometry(0.05, 0.025, 3.1, 14),
        stick,
        1.27,
        0.54,
        side * 0.09,
        lift,
      );
      chop.rotation.set(0, side * -0.045, -1.18);
      for (const y of [0.75, 0.82])
        add(new T.CylinderGeometry(0.046, 0.046, 0.03, 14), gold, 0, y, 0, chop);
    }
    const noodles = new T.Group();
    rig.add(noodles);
    for (let i = 0; i < 10; i++) {
      const points = Array.from({ length: 24 }, (_, j) => {
        const u = j / 23;
        return new T.Vector3(
          (i - 5) * 0.032 + Math.sin(13 * u + i) * 0.021,
          u,
          ((i % 3) - 1) * 0.032 + 0.13 * Math.sin(u * Math.PI * 2 + i) * Math.pow(1 - u, 2),
        );
      });
      add(
        new T.TubeGeometry(new T.CatmullRomCurve3(points), 32, 0.019, 6, false),
        wheat,
        0,
        0,
        0,
        noodles,
      );
    }
    scene.add(new T.HemisphereLight(day ? '#fff4de' : '#ffdda8', '#887269', day ? 2.4 : 1.55));
    const light = new T.PointLight('#ffb163', 48);
    light.position.set(-2, 4, 1);
    const rim = new T.DirectionalLight(day ? '#fff9ef' : '#9bc6ff', 2.1);
    rim.position.set(2, 3, -4);
    scene.add(light, rim);
    const droplets = new T.InstancedMesh(
      new T.SphereGeometry(1, 10, 6),
      new T.MeshPhysicalMaterial({
        color: '#f4ba5e',
        roughness: 0.08,
        transparent: true,
        opacity: 0.78,
        clearcoat: 1,
      }),
      7,
    );
    rig.add(droplets);
    const clamp = T.MathUtils.clamp;
    const phase = (p: number, min: number, max: number) => T.MathUtils.smoothstep(p, min, max);
    const layers: [T.Group, number, number][] = [
      [strands, 25, 40],
      [slices, 40, 55],
      [eggs, 55, 65],
      [seaweed, 65, 75],
      [greens, 75, 85],
    ];
    let pull = 0,
      velocity = 0,
      lastWave = -10,
      drag: 'lift' | 'turn' | null = null,
      startY = 0,
      startX = 0,
      angle = 0,
      targetAngle = 0,
      targetPull = 0,
      targetZoom = 1,
      zoom = 1;
    const cinematic = percent.current !== undefined;
    const gesture = new AbortController();
    const { signal } = gesture;
    if (!cinematic) {
      el.style.touchAction = 'pan-y';
      el.addEventListener(
        'pointerdown',
        (e) => {
          if (!play.current || e.button !== 0) return;
          const rect = el.getBoundingClientRect();
          drag = (e.clientY - rect.top) / rect.height < 0.51 ? 'lift' : 'turn';
          startX = e.clientX;
          startY = e.clientY;
          targetPull = pull;
          velocity = 0;
          lastWave = elapsed;
          el.setPointerCapture(e.pointerId);
        },
        { signal },
      );
      el.addEventListener(
        'pointermove',
        (e) => {
          if (!drag) return;
          if (drag === 'lift')
            targetPull = clamp(((startY - e.clientY) / el.clientHeight) * 4, -0.86, 1.1);
          else {
            targetAngle += (e.clientX - startX) * 0.012;
            startX = e.clientX;
          }
        },
        { signal },
      );
      el.addEventListener(
        'lostpointercapture',
        () => {
          drag = null;
        },
        { signal },
      );
      el.addEventListener(
        'wheel',
        (e) => {
          if (!e.shiftKey) return;
          e.preventDefault();
          targetZoom = clamp(targetZoom - e.deltaY * 0.001, 0.8, 1.6);
          schedule();
        },
        { signal, passive: false },
      );
    }
    let targetX = 0,
      targetY = 0,
      visible = false,
      frame = 0,
      previous = 0,
      elapsed = 1,
      x = 0,
      y = 0,
      width = 0;
    function schedule() {
      if (visible && width && !document.hidden && !frame) frame = requestAnimationFrame(render);
    }
    function render(now: number) {
      frame = 0;
      if (!visible || document.hidden) return;

      if (play.current && previous) {
        const dt = Math.min(0.06, (now - previous) / 1000);
        elapsed += dt;
        angle = T.MathUtils.damp(angle, targetAngle, 22, dt);
        zoom = T.MathUtils.damp(zoom, targetZoom, 15, dt);
        if (drag === 'lift') pull = T.MathUtils.damp(pull, targetPull, 24, dt);
        if (drag !== 'lift') {
          const before = pull;
          velocity += (-54 * pull - 9 * velocity) * dt;
          pull += velocity * dt;
          if (before > 0 && pull <= 0 && velocity < -0.3) lastWave = elapsed;
        }
        x = T.MathUtils.damp(x, targetX, 11, dt);
        y = T.MathUtils.damp(y, targetY, 11, dt);
      }
      previous = now;
      clock.value = elapsed;
      impact.value = Math.max(0, elapsed - lastWave);
      lightBand.opacity = 0.35 + 0.15 * Math.sin(elapsed * 1.7);
      const p = percent.current ?? 100;
      const intro = phase(p, 0, 10);
      rig.rotation.y =
        angle + (1 - intro) * -1.9 + (cameraMotion ? 0.07 * Math.sin(elapsed * 0.4) : 0);
      rig.position.x = (intro - 1) * 0.55;
      rig.scale.setScalar(0.77 + 0.23 * intro);
      const fill = phase(p, 10, 25);
      soup.visible = fill > 0;
      soup.position.y = -0.61 * (1 - fill);
      soup.scale.set(0.58 + 0.42 * fill, 1, 0.58 + 0.42 * fill);
      pour.visible = p > 10 && p < 25;
      pour.scale.x = pour.scale.z = Math.sin(Math.PI * fill);
      for (const [g, start, end] of layers) {
        const f = phase(p, start, end);
        g.visible = f > 0;
        g.position.y = (1 - f) ** 2 * (g === greens ? 2 : 1.35);
        g.rotation.y = (1 - f) * 0.55;
        if (g === slices || g === greens)
          g.children.forEach((part, i) => {
            const fall = clamp(f * 1.4 - (i / g.children.length) * 0.4, 0, 1);
            part.visible = fall > 0;
            part.position.y = (part.userData.home ??= part.position.y) + (1 - fall) ** 2 * 0.63;
          });
      }
      const spread = phase(p, 85, 95),
        waveAge = (elapsed - lastWave) / 0.8;
      spice.visible = spread > 0;
      spice.scale.setScalar(1);
      spice.scale.x = spice.scale.z = spread * (waveAge < 1 ? 0.92 + 0.08 * waveAge : 1);
      spice.rotation.y = elapsed * 0.032;
      wave.visible = waveAge >= 0 && waveAge < 1;
      wave.scale.setScalar(0.06 + waveAge);
      waveMat.opacity = Math.max(0, 1 - waveAge) * 0.75;
      const raised = phase(p, 95, 100);
      lift.visible = noodles.visible = raised > 0;
      const height = 0.9 + raised * (1.27 + 0.18 * Math.sin(elapsed * 1.25) + pull);
      droplets.visible = raised > 0.6;
      if (droplets.visible) {
        for (let i = 0; i < 7; i++) {
          const t = (elapsed * 0.55 + i * 0.373) % 1;
          const fall = Math.min(1, t * 2.8);
          const size = fall >= 1 ? 0 : 0.016 * Math.sin(Math.PI * fall) ** 0.45;
          drop.position.set(
            Math.sin(i * 8) * 0.17,
            0.89 + (height - 0.89) * 0.77 * (1 - fall * fall),
            Math.cos(i * 5) * 0.11,
          );
          drop.scale.set(size, size * (1.1 + fall * 2.2), size);
          drop.updateMatrix();
          droplets.setMatrixAt(i, drop.matrix);
        }
        droplets.instanceMatrix.needsUpdate = true;
      }
      lift.position.y = height;
      lift.rotation.z = x * 0.14;
      noodles.position.y = 0.88;
      noodles.scale.y = height - 0.88;
      noodles.rotation.y = 0.1 * Math.sin(elapsed * 2) + velocity * 0.04;
      light.position.x = -2 + x * 3;
      const distance = Math.max(5.75, 5.35 / camera.aspect) / zoom;
      const aim = 0.74 + 0.66 * raised;
      camera.position.set(
        x * 0.85,
        aim + distance * (0.41 - y * 0.09 + (1 - raised) * 0.18),
        distance,
      );
      camera.lookAt(0, aim, 0);
      renderer.render(scene, camera);
      if (play.current) schedule();
    }
    redraw.current = schedule;
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      previous = 0;
      schedule();
    });
    const resize = new ResizeObserver(() => {
      width = el.clientWidth;
      if (!width || !el.clientHeight) return;
      renderer.setSize(width, el.clientHeight);
      camera.aspect = width / el.clientHeight;
      camera.updateProjectionMatrix();
      schedule();
    });
    const pointer = (e: PointerEvent) => {
      if (!cameraMotion || !play.current || e.pointerType !== 'mouse') return;
      const rect = el.getBoundingClientRect();
      targetX = (e.clientX - rect.left) / rect.width - 0.5;
      targetY = (e.clientY - rect.top) / rect.height - 0.5;
    };
    observer.observe(el);
    resize.observe(el);
    document.addEventListener('visibilitychange', schedule);
    el.addEventListener('pointermove', pointer);
    renderer.domElement.addEventListener('webglcontextlost', onFallback);
    return () => {
      gesture.abort();
      redraw.current = () => {};
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      document.removeEventListener('visibilitychange', schedule);
      el.removeEventListener('pointermove', pointer);
      renderer.domElement.removeEventListener('webglcontextlost', onFallback);
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose();
          obj.material.dispose();
        }
      });
      oil.dispose();
      droplets.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [day, onFallback, pixelRatio, cameraMotion, quality, broth]);
  return (
    <div
      className="bowl-portrait"
      ref={host}
      role="img"
      aria-label="Tô ramen 3D với đũa kéo mì, trứng lòng đào và chashu"
    />
  );
}
