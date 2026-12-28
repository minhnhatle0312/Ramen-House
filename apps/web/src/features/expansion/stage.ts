import { enableTabletop } from '../../three/tabletop';
import { direct } from '../../three/director';
import { localLight, seasonalSky } from '../../experience/WeatherManager';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createRestaurantScene } from '../chef-scene/restaurantScene';
import type { Row } from '../p2/shared';
export function mount(el: HTMLElement, model: Row, select: (s: string) => void) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: 'low-power',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(model.dpr ?? 1.5, devicePixelRatio));
  el.append(renderer.domElement);
  const house = model.mode === 'chef' ? createRestaurantScene() : null,
    scene = house?.scene ?? new T.Scene(),
    camera = new T.PerspectiveCamera(39, 1, 0.05, 200);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.maxPolarAngle = Math.PI * 0.49;
  orbit.minDistance = 2;
  orbit.maxDistance = 60;
  orbit.enablePan = model.mode === 'floor';
  const cursor = new T.Vector2();
  const moving: ((t: number) => void)[] = [];
  const picks: T.Object3D[] = [],
    pulse: T.MeshStandardMaterial[] = [];
  const mat = (color: string) => new T.MeshStandardMaterial({ color, roughness: 0.46 });
  function mesh(
    p: T.Object3D,
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    name = '',
  ) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    p.add(o);
    if (name) {
      o.name = name;
      picks.push(o);
    }
    return o;
  }
  function box(
    p: T.Object3D,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    name = '',
  ) {
    return mesh(p, new T.BoxGeometry(w, h, d), mat(c), x, y, z, name);
  }
  function disc(
    p: T.Object3D,
    c: string,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    name = '',
  ) {
    return mesh(p, new T.CylinderGeometry(r, r, h, 48), mat(c), x, y, z, name);
  }
  function label(p: T.Object3D, text: string, y: number) {
    const cvs = document.createElement('canvas');
    cvs.width = 512;
    cvs.height = 128;
    const ctx = cvs.getContext('2d')!;
    ctx.fillStyle = '#142826';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#fff4de';
    ctx.font = 'bold 76px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, 256, 91, 495);
    const map = new T.CanvasTexture(cvs);
    map.colorSpace = T.SRGBColorSpace;
    const o = new T.Sprite(new T.SpriteMaterial({ map }));
    o.position.y = y;
    o.scale.set(1.45, 0.37, 1);
    p.add(o);
    return o;
  }
  if (!house) {
    scene.background = new T.Color('#192e2c');
    scene.add(new T.HemisphereLight(0xfff4de, 0x966047, 1.9));
    const sun = new T.DirectionalLight('#ffe6bb', 2.6);
    sun.position.set(model.angle ?? 3, 8, 4);
    scene.add(sun);
    const rim = new T.DirectionalLight('#bfdedd', 1.6);
    rim.position.set(-3, 3, -4);
    scene.add(rim);
  }
  if (model.mode === 'floor') {
    const rows: Row[] = model.tables,
      w = Math.max(0, ...rows.map((r) => r.x)) / 60,
      h = Math.max(0, ...rows.map((r) => r.y)) / 60;
    const span = Math.max(w + 4, h + 4);
    camera.position.set(0, span * 1.15, span);
    orbit.maxDistance = span * 5;
    camera.far = span * 7;
    box(scene, '#965733', 0, -0.16, 0, w + 3, 0.25, h + 3);
    for (let z = -h / 2 - 1; z < h / 2 + 1.45; z += 0.55)
      box(scene, '#563628', 0, -0.03, z, w + 3, 0.014, 0.018);
    box(scene, '#513b31', 0, 0.6, -h / 2 - 1.5, w + 3, 1.3, 0.12);
    for (const r of rows) {
      const g = new T.Group();
      scene.add(g);
      g.position.set(r.x / 60 - w / 2, 0, r.y / 60 - h / 2);
      g.rotation.y = (-r.rotation * Math.PI) / 180;
      const top =
        r.shape === 'round'
          ? disc(g, r.color, 0, 0.68, 0, 0.58, 0.13, r.id)
          : box(g, r.color, 0, 0.68, 0, r.shape === 'rectangle' ? 1.55 : 1.24, 0.13, 0.94, r.id);
      if (r.state === 'empty' || r.id === model.focus) {
        const halo = mesh(
          g,
          new T.TorusGeometry(0.86, 0.022, 6, 48),
          mat(r.id === model.focus ? '#fff2b2' : '#8fe8c1'),
          0,
          0.07,
          0,
          r.id,
        );
        halo.rotation.x = Math.PI / 2;
      }
      if (r.state === 'help' || r.state === 'payment')
        label(g, r.state === 'help' ? 'Hỗ trợ' : 'Tính tiền', 1.6);
      if (r.state === 'help') pulse.push(top.material as T.MeshStandardMaterial);
      disc(g, '#302520', 0, 0.33, 0, 0.13, 0.66);
      disc(g, '#302520', 0, 0.03, 0, 0.41, 0.06);
      for (let i = 0; i < Math.min(8, r.capacity); i++) {
        const a = (i * Math.PI * 2) / Math.min(8, r.capacity);
        disc(g, '#512b21', Math.sin(a) * 0.78, 0.24, Math.cos(a) * 0.69, 0.15, 0.5, r.id);
      }
      const sign = label(g, r.code, 1.12);
      sign.name = r.id;
      picks.push(sign);
    }
  } else if (house) {
    camera.position.set(2, 3.6, 10);
    orbit.target.set(0, 1.55, 0);
    orbit.maxDistance = 15;
    const light = localLight();
    const month = new Date().getMonth();
    const weather = model.weather === 'auto' ? seasonalSky(month) : model.weather;
    const lamp = new T.PointLight('#ffb65c', model.lamp ? 46 : 8, 9);
    lamp.position.set(-1, 3, 2);
    scene.add(lamp);
    const pick = (id: string, x: number, y: number, z: number, size: number) => {
      const o = mesh(
        scene,
        new T.SphereGeometry(size, 12, 8),
        new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
        x,
        y,
        z,
        id,
      );
      return o;
    };
    pick('chef', -0.9, 2.23, 0, 0.6);
    pick('soup', -0.9, 1.42, 0.4, 0.35);
    pick('lantern', -3, 3.4, 1, 0.48);
    pick('counter', 1, 1.15, 1.3, 0.65);
    if (['cloud', 'fog', 'blizzard', 'drizzle'].includes(weather))
      scene.fog = new T.FogExp2('#b1b4ad', weather === 'fog' ? 0.085 : 0.036);
    if (weather === 'rainbow')
      for (let i = 0; i < 6; i++)
        mesh(
          scene,
          new T.TorusGeometry(4.9 - i * 0.09, 0.052, 6, 60, Math.PI),
          new T.MeshBasicMaterial({
            color: [0xf78669, 0xfbbe61, 0xffdf91, 0x8de9a2, 0x7ecbfb, 0xbf96eb][i]!,
            transparent: true,
            opacity: 0.6,
          }),
          0,
          0.7,
          -3,
        );
    if (weather === 'wet' || weather === 'rain' || weather === 'glass') {
      const street = box(scene, '#273338', 0, -0.14, 5.2, 12, 0.13, 4);
      (street.material as T.MeshStandardMaterial).roughness = 0.1;
    }
    for (const [id, title, x] of [
      ['today', 'Hôm nay', -3.4],
      ['review', 'Đánh giá', 3.4],
      ['pickup', 'Mang đi', 2.1],
    ] as const) {
      const plaque = label(scene, title, 0.8);
      plaque.position.set(x, 0.75, 3.4);
      plaque.scale.set(1.2, 0.32, 1);
      plaque.name = id;
      picks.push(plaque);
    }
    for (const side of [-1, 1]) {
      const door = new T.Group();
      scene.add(door);
      door.position.set(side * 1.19, 0, 3.23);
      const glass = box(door, '#e6e5ce', 0, 1.78, 0, 2.35, 3.56, 0.055, 'door')
        .material as T.MeshStandardMaterial;
      glass.transparent = true;
      glass.opacity = 0.26;
      for (let i = 0; i <= 5; i++)
        box(door, '#66381e', -1.17 + i * 0.468, 1.78, 0.05, 0.043, 3.56, 0.06);
      for (let i = 0; i <= 6; i++) box(door, '#66381e', 0, i * 0.59, 0.05, 2.38, 0.043, 0.06);
      const target = side * (model.doors ? 3.52 : 1.19);
      door.position.x = model.paused ? target : side * (model.doors ? 1.19 : 3.52);
      moving.push(() => {
        door.position.x += (target - door.position.x) * 0.16;
      });
    }
    for (let j = 0; j < 6; j++) {
      const cloth = box(scene, '#992f1e', (j - 2.5) * 0.76, 3.61, 3.28, 0.74, 0.65, 0.045);
      moving.push((t) => {
        cloth.rotation.x = 0.12 * Math.sin(t * 1.8 + j * 0.57);
        cloth.position.z = 3.28 - 0.32 * Math.sin(cloth.rotation.x);
      });
    }
    if (
      model.particles !== false &&
      !['none', 'sun', 'cloud', 'fog', 'rainbow', 'wet'].includes(weather)
    ) {
      const rain = ['rain', 'wind', 'drizzle', 'glass'].includes(weather),
        material = mat(
          rain
            ? '#9bbed1'
            : weather === 'leaves'
              ? '#ec6531'
              : weather === 'fireflies'
                ? '#f7f184'
                : weather === 'petals'
                  ? '#fdadb9'
                  : '#ffffff',
        );
      const shape = rain
        ? new T.CylinderGeometry(0.004, 0.004, 0.21, 4)
        : new T.SphereGeometry(0.033, 6, 4);
      for (let i = 0; i < (weather === 'blizzard' ? 152 : weather === 'drizzle' ? 35 : 80); i++) {
        const flake = mesh(scene, shape, material, 0, 0, 3.6 + (i % 11) * 0.18);
        flake.scale.x = ['petals', 'leaves'].includes(weather) ? 1.7 : 1;
        if (weather === 'fireflies') material.emissive.set('#ffc82b');
        const tick = (t: number) => {
          flake.position.y =
            5 -
            ((i * 0.79 +
              t *
                (rain ? (weather === 'drizzle' ? 2 : 5) : weather === 'fireflies' ? -0.16 : 0.65)) %
              5);
          flake.position.x =
            Math.sin(i * 32) * 5 +
            (weather === 'wind' || weather === 'blizzard' ? 1.5 : 0.27) * Math.sin(i + t) +
            cursor.x * 0.3;
          flake.rotation.z = rain ? (weather === 'wind' ? 0.55 : 0.12) : i + t;
        };
        tick(0);
        moving.push(tick);
      }
    }
    const sign = label(scene, model.branch, 4.25);
    sign.scale.set(3.4, 0.78, 1);
    sign.name = 'menu';
    picks.push(sign);
    if (scene.background instanceof T.Color)
      scene.background.set(weather === 'sun' ? '#cfe6ed' : light.color);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = light.power + 0.3;
  } else {
    camera.position.set(0, 3.8, 4.45);
    orbit.target.y = 0.42;
    orbit.maxDistance = 9;
    const p = model.prefs,
      base = model.broth.toLowerCase();
    const shape = [
      [0.01, -0.59],
      [0.48, -0.59],
      [0.52, -0.49],
      [0.78, -0.39],
      [1.06, -0.15],
      [1.29, 0.26],
      [1.38, 0.56],
      [1.39, 0.61],
      [1.32, 0.63],
      [1.25, 0.38],
      [1, 0.03],
      [0.67, -0.32],
      [0.01, -0.4],
    ].map(
      ([x, y]) =>
        new T.Vector2(
          model.shape === 'round' && y! < 0.26
            ? x! * 1.16
            : model.shape === 'cone' && y! < 0.26
              ? x! * 0.82
              : x,
          y,
        ),
    );
    const ceramic = new T.MeshPhysicalMaterial({
      color: model.color || '#bb4025',
      roughness: 0.26,
      clearcoat: 1,
      transparent: model.view === 'xray',
      opacity: model.view === 'xray' ? 0.22 : 1,
    });
    mesh(scene, new T.LatheGeometry(shape, 80), ceramic, 0, 0, 0, 'Bát sứ');
    if (model.background) scene.background = new T.Color(model.background);

    if (model.tray) box(scene, '#864728', 0, -0.68, 0, 3.85, 0.14, 3.42);
    if (model.spoon) {
      const spoon = new T.Group();
      scene.add(spoon);
      spoon.position.set(-1.38, 0.66, -0.2);
      const head = disc(spoon, '#f9efcf', 0, 0, 0.4, 0.19, 0.095, 'Muỗng');
      head.scale.z = 1.5;
      box(spoon, '#f9efcf', 0, 0.05, -0.18, 0.1, 0.08, 0.95, 'Muỗng').rotation.x = 0.15;
    }
    if (model.sticks)
      for (const x of [1.43, 1.57]) {
        if (model.roundSticks)
          disc(scene, model.sticks, x, -0.49, 0, 0.032, 2.4, 'Đũa').rotation.x = Math.PI / 2;
        else box(scene, model.sticks, x, -0.49, 0, 0.05, 0.056, 2.4, 'Đũa');
      }
    if (model.pattern)
      for (let j = 0; j < 32; j++) {
        const a = (j * Math.PI) / 16;
        const band = box(
          scene,
          '#e5b674',
          Math.sin(a) * 1.345,
          0.435,
          Math.cos(a) * 1.345,
          0.115,
          0.087,
          0.025,
        );
        band.rotation.set(0, a, Math.PI / 4, 'YXZ');
      }
    const lip = mesh(scene, new T.TorusGeometry(1.36, 0.04, 10, 80), mat('#ffdf9b'), 0, 0.617, 0);
    lip.rotation.x = Math.PI / 2;
    const lift = model.layers ? 0.46 : 0;
    const broth = disc(
      scene,
      /tonkotsu|heo|trắng/.test(base) ? '#f0cc91' : /miso/.test(base) ? '#ce7134' : '#a9551f',
      0,
      0.44 + lift,
      0,
      1.28,
      0.05,
      model.broth,
    );
    (broth.material as T.MeshStandardMaterial).roughness = 0.16;
    for (let i = 0; i < 12 + p.heat * 6; i++) {
      const a = i * 2.39,
        r = 0.12 + (i % 11) * 0.096;
      disc(
        scene,
        i < 12 ? '#ffcf58' : '#bb3012',
        r * Math.sin(a),
        0.47 + lift,
        r * Math.cos(a),
        0.016 + (i % 4) * 0.009,
        0.009,
        'Dầu và gia vị',
      );
    }
    for (let j = 0; j < 17; j++) {
      const path = Array.from({ length: 55 }, (_, i) => {
        const a = i * 0.124 + j * 0.32,
          r =
            0.32 +
            j * 0.039 +
            0.095 * Math.sin(a * 5 + j) +
            (p.noodle === 'Mì xoăn' ? 0.05 * Math.sin(21 * a) : 0);
        return new T.Vector3(
          Math.cos(a) * r,
          0.48 + 2 * lift + Math.sin(a * 4 + j) * 0.032,
          Math.sin(a) * r,
        );
      });
      mesh(
        scene,
        new T.TubeGeometry(
          new T.CatmullRomCurve3(path),
          75,
          p.noodle === 'Sợi lớn' ? 0.036 : 0.021,
          6,
          false,
        ),
        mat(p.noodle === 'Mì nguyên cám' ? '#bf8842' : '#ffe29b'),
        0,
        0,
        0,
        p.noodle,
      );
    }
    const toppings: string[] = model.toppings;
    toppings.forEach((name, i) => {
      const a = (2 * Math.PI * i) / toppings.length,
        group = new T.Group();
      scene.add(group);
      group.userData.topping = true;
      group.userData.index = i;
      group.position.set(0.8 * Math.sin(a), 0.56 + lift * 3, 0.8 * Math.cos(a));
      if (model.layout === 'fan')
        group.position.set(
          0.86 * Math.sin(a * 0.45 - 1),
          0.56 + lift * 3,
          -0.85 * Math.cos(a * 0.45 - 1),
        );
      if (model.layout === 'row')
        group.position.set(
          ((i - (toppings.length - 1) / 2) * 1.7) / Math.max(1, toppings.length - 1),
          0.56 + lift * 3,
          0,
        );
      const saved = model.positions?.[i];
      if (saved) group.position.set(saved[0], group.position.y, saved[1]);
      group.rotation.y = a;
      group.rotation.x = -0.27;
      group.scale.setScalar(Math.min(1, 8 / toppings.length));
      if (/trứng|egg/i.test(name)) {
        const egg = disc(group, '#fff1ce', 0, 0, 0, 0.285, 0.15, name);
        egg.scale.z = 1.3;
        disc(group, '#ff9315', 0, 0.09, 0.03, 0.166, 0.06, name);
      } else if (/rong|nori/i.test(name)) {
        box(group, '#213e2e', 0, 0.25, 0, 0.5, 0.78, 0.035, name).rotation.x = 0.35;
      } else if (/thịt|heo|chashu|bò/i.test(name)) {
        disc(group, '#ab502d', 0, 0, 0, 0.39, 0.11, name);
        for (let j = 1; j <= 3; j++) {
          const m = mesh(
            group,
            new T.TorusGeometry(0.1 * j, 0.023, 6, 28),
            mat('#ffcb99'),
            0,
            0.06,
            0,
            name,
          );
          m.rotation.x = Math.PI / 2;
        }
      } else
        for (let j = 0; j < 7; j++)
          box(
            group,
            /hành|rau/i.test(name) ? '#64a33c' : '#edb760',
            Math.sin(j * 3) * 0.19,
            0.05,
            j * 0.06 - 0.18,
            0.27,
            0.08,
            0.07,
            name,
          ).rotation.y = j * 0.15;
    });
    if (p.garlic !== 'Không')
      for (let i = 0; i < 7; i++)
        box(
          scene,
          '#f7daa1',
          0.32 + Math.sin(i) * 0.08,
          0.57 + 3 * lift,
          Math.cos(i * 0.9) * 0.1,
          0.065,
          0.07,
          0.04,
          'Tỏi',
        );
    if (p.onion !== 'Không')
      for (let i = 0; i < 14; i++) {
        const ring = mesh(
          scene,
          new T.TorusGeometry(0.045, 0.013, 5, 10),
          mat('#559348'),
          0.26 * Math.sin(i * 5),
          0.575 + 3 * lift,
          0.24 * Math.cos(i),
          'Hành',
        );
        ring.rotation.x = Math.PI * 0.5;
      }
  }
  const canvas = renderer.domElement,
    ray = new T.Raycaster();
  const disableAR = model.ar ? enableTabletop(canvas, scene) : undefined;
  const director = direct(canvas, camera, orbit, model, draw);
  const dragPlane = new T.Plane(new T.Vector3(0, 1, 0), 0),
    hitPoint = new T.Vector3();
  let held: T.Object3D | null = null;
  function point(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    cursor.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2,
    );
    ray.setFromCamera(cursor, camera);
  }
  const begin = (e: PointerEvent) => {
    if (!model.arrange) return;
    point(e);
    const target = ray
      .intersectObjects(picks, false)
      .find((hit) => hit.object.parent?.userData.topping)?.object.parent;
    if (!target) return;
    held = target;
    dragPlane.constant = -held.position.y;
    orbit.enabled = false;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.addEventListener('pointerdown', begin, true);
  canvas.onpointermove = (e) => {
    point(e);
    if (!held || !ray.ray.intersectPlane(dragPlane, hitPoint)) return;
    const ratio = Math.max(1, Math.hypot(hitPoint.x, hitPoint.z) / 1.02);
    held.position.set(hitPoint.x / ratio, held.position.y, hitPoint.z / ratio);
    draw();
  };
  canvas.onlostpointercapture = () => {
    if (held)
      canvas.dispatchEvent(
        new CustomEvent('topping-position', {
          bubbles: true,
          detail: { index: held.userData.index, point: [held.position.x, held.position.z] },
        }),
      );
    held = null;
    orbit.enabled = true;
  };
  if (model.view === 'ingredient' && model.highlight)
    for (const obj of picks) {
      if (obj instanceof T.Mesh && obj.name !== model.highlight) {
        obj.material = obj.material.clone();
        obj.material.transparent = true;
        obj.material.opacity = 0.22;
      }
    }
  let start = [0, 0];
  canvas.onpointerdown = (e) => {
    start = [e.clientX, e.clientY];
  };
  canvas.onclick = (e) => {
    if (Math.hypot(e.clientX - start[0]!, e.clientY - start[1]!) > 6) return;
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - b.left) / b.width) * 2 - 1,
        1 - ((e.clientY - b.top) / b.height) * 2,
      ),
      camera,
    );
    const hit = ray.intersectObjects(picks, false)[0];
    if (hit) select(hit.object.name);
  };
  let rendering = false;
  function draw() {
    rendering = true;
    orbit.update();
    rendering = false;
    renderer.render(scene, camera);
  }
  const observer = new ResizeObserver(() => {
    if (!el.clientWidth || !el.clientHeight) return;
    camera.aspect = el.clientWidth / el.clientHeight;
    if (model.mode === 'floor' && !model.focus && model.view === 'orbit' && camera.position.z > 0)
      camera.position.z = Math.max(camera.position.z, camera.position.y / camera.aspect);
    camera.updateProjectionMatrix();
    renderer.setSize(el.clientWidth, el.clientHeight, false);
    draw();
  });
  observer.observe(el);
  orbit.addEventListener('change', () => {
    if (!rendering) renderer.render(scene, camera);
  });
  let visible = false;
  const onscreen = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    syncFrame();
  });
  onscreen.observe(el);
  let frame = 0,
    last = 0;
  function syncFrame() {
    const should =
      visible &&
      !document.hidden &&
      !model.paused &&
      (director.blending() ||
        house ||
        pulse.length ||
        ['tour', 'walk', 'cinema'].includes(model.view));
    if (should && !frame) frame = requestAnimationFrame(animate);
    if (!should && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }
  let sceneTime = 0,
    gaze = 0;
  function animate(ms: number) {
    frame = 0;
    syncFrame();
    if (!visible || document.hidden || !el.getClientRects().length) return;
    const dt = Math.min((ms - last) / 1000, 0.05);
    last = ms;
    sceneTime += dt;
    gaze = T.MathUtils.damp(gaze, cursor.x, 6, dt);
    director.tick(sceneTime);
    house?.update(sceneTime, 10, gaze);
    moving.forEach((fn) => fn(sceneTime));
    for (const m of pulse) {
      m.emissive.set('#ff482a');
      m.emissiveIntensity = 0.4 + 0.28 * Math.sin(ms * 0.004);
    }
    draw();
  }
  document.addEventListener('visibilitychange', syncFrame);
  draw();
  return () => {
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', syncFrame);
    onscreen.disconnect();
    observer.disconnect();
    disableAR?.();
    director.dispose();
    canvas.removeEventListener('pointerdown', begin, true);
    orbit.dispose();
    house?.dispose();
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Sprite || o instanceof T.Points) {
        o.geometry?.dispose();
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          m.map?.dispose();
          m.dispose();
        }
      }
    });
    renderer.dispose();
    canvas.remove();
  };
}
