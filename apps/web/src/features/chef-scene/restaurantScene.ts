import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// A miniature ramen bar: all geometry is authored here, with shared materials.
export function createRestaurantScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#17221f');
  scene.fog = new THREE.Fog('#17221f', 13, 27);
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const material = (color: string, roughness = 0.8, metalness = 0) => {
    const value = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    materials.push(value);
    return value;
  };
  const oak = material('#ad7044'),
    edge = material('#e2a36a'),
    walnut = material('#422d25');
  const floorWood = material('#79583e'),
    floorVariation = material('#876345');
  const wall = material('#38483d'),
    cream = material('#f3e4c6'),
    red = material('#aa4937');
  const ink = material('#222d2b'),
    skin = material('#e9b389'),
    hair = material('#302a27');
  const gold = material('#e8b357', 0.35, 0.25),
    noodle = material('#f8d792');
  const green = material('#6e8954'),
    ceramic = material('#293d3a', 0.3),
    soup = material('#bc6b29', 0.25);
  const eggWhite = material('#fff0ce'),
    yolk = material('#eea232');
  const lanternMaterial = new THREE.MeshStandardMaterial({
    color: '#f5ba75',
    emissive: '#ed8d38',
    emissiveIntensity: 0.65,
    roughness: 0.9,
  });
  materials.push(lanternMaterial);
  const sphere = new THREE.SphereGeometry(1, 20, 14);
  const cube = new RoundedBoxGeometry(1, 1, 1, 2, 0.035);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 20);
  const capsule = new THREE.CapsuleGeometry(1, 1, 5, 12);
  function mesh(
    geometry: THREE.BufferGeometry,
    mat: THREE.Material,
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = sx,
    sz = sx,
  ) {
    const object = new THREE.Mesh(geometry, mat);
    object.position.set(x, y, z);
    object.scale.set(sx, sy, sz);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }
  const box = (
    parent: THREE.Object3D,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
  ) => mesh(cube, mat, parent, x, y, z, sx, sy, sz);
  const ball = (
    parent: THREE.Object3D,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy = sx,
    sz = sx,
  ) => mesh(sphere, mat, parent, x, y, z, sx, sy, sz);
  const rod = (
    parent: THREE.Object3D,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
  ) => mesh(cylinder, mat, parent, x, y, z, r, h, r);
  scene.add(new THREE.HemisphereLight('#ffedd3', '#354d4b', 1.7));
  const key = new THREE.DirectionalLight('#ffe2b5', 2.5);
  key.position.set(-3, 7, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -6;
  key.shadow.camera.right = 6;
  key.shadow.camera.top = 6;
  key.shadow.camera.bottom = -4;
  key.shadow.normalBias = 0.035;
  scene.add(key);
  const fill = new THREE.DirectionalLight('#9dc5c0', 1.1);
  fill.position.set(5, 3, -3);
  scene.add(fill);

  const blush = material('#d9977d');
  const print = (
    text: string,
    background: string,
    foreground: string,
    width = 512,
    height = 256,
  ) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = foreground;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 12, width - 24, height - 24);
    ctx.globalAlpha = 1;
    ctx.fillStyle = foreground;
    ctx.font = `600 ${height * 0.42}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height * 0.52);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    textures.push(texture);
    const mat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 });
    materials.push(mat);
    return mat;
  };
  // Raised timber floor, shoji screens, shelves, noren and paper lanterns.
  box(scene, walnut, 0, -0.18, 0, 9, 0.35, 6.8);
  for (let n = 0; n < 24; n++)
    box(
      scene,
      n % 3 === 0 ? floorVariation : floorWood,
      -4.3 + n * 0.375,
      0.015,
      0,
      0.36,
      0.05,
      6.7,
    );
  box(scene, wall, 0, 1.9, -3.1, 9, 4, 0.18);
  for (const x of [-4.35, 4.35]) box(scene, walnut, x, 1.9, -1.1, 0.18, 4, 4);
  const paper = material('#c9b99a');
  for (const x of [-2.9, 2.9]) {
    box(scene, paper, x, 2, -2.97, 2.25, 2.7, 0.08);
    for (let n = 0; n < 6; n++) box(scene, walnut, x - 1.12 + n * 0.45, 2, -2.89, 0.045, 2.8, 0.06);
    for (let n = 0; n < 5; n++) box(scene, walnut, x, 0.65 + n * 0.67, -2.88, 2.3, 0.045, 0.07);
  }
  box(scene, walnut, 0, 3.58, -2.9, 9, 0.2, 0.25);
  for (let n = 0; n < 5; n++) {
    box(scene, red, -0.92 + n * 0.46, 3.15, -2.62, 0.43, 0.76, 0.06);
    mesh(
      new THREE.PlaneGeometry(0.38, 0.55),
      print(['日', '本', 'の', '拉', '麺'][n]!, '#aa4937', '#f3e4c6', 128, 192),
      scene,
      -0.92 + n * 0.46,
      3.15,
      -2.58,
    );
  }
  for (const y of [0.8, 1.55]) {
    box(scene, oak, 0, y, -2.6, 2.6, 0.1, 0.5);
    for (let i = 0; i < 6; i++) {
      rod(scene, i % 2 ? ceramic : cream, -1.05 + i * 0.42, y + 0.19, -2.6, 0.12, 0.28);
    }
  }
  // Framed shop mark, hanging menu slips and sake bottles make the bar feel inhabited.
  box(scene, walnut, 0, 3.97, -2.85, 3.3, 0.55, 0.12);
  mesh(
    new THREE.PlaneGeometry(3.12, 0.43),
    print('NHATLEE · 麺', '#242e27', '#e9c796', 1024, 160),
    scene,
    0,
    3.97,
    -2.775,
  );
  for (const x of [-1.5, 1.5]) {
    box(scene, gold, x, 2.25, -2.86, 0.36, 0.85, 0.04);
    mesh(
      new THREE.PlaneGeometry(0.3, 0.77),
      print(x < 0 ? '麺' : '茶', '#e5d3af', '#433628', 128, 256),
      scene,
      x,
      2.25,
      -2.83,
    );
  }
  for (let i = 0; i < 4; i++) {
    const x = -0.84 + i * 0.55;
    rod(scene, i % 2 ? ceramic : green, x, 1.84, -2.52, 0.09, 0.42);
    rod(scene, walnut, x, 2.11, -2.52, 0.037, 0.13);
    box(scene, cream, x, 1.85, -2.425, 0.11, 0.14, 0.012);
  }
  box(scene, walnut, 0, 4.24, -1.65, 9.3, 0.18, 3.2);
  for (let i = 0; i < 14; i++) box(scene, oak, -4.3 + i * 0.66, 4.34, -1.65, 0.07, 0.08, 3.2);
  const lanterns: THREE.Group[] = [];
  for (const [x, y] of [
    [-3.35, 3.25],
    [0, 3.9],
    [3.35, 3.25],
  ]) {
    const g = new THREE.Group();
    g.position.set(x!, y!, -0.3);
    scene.add(g);
    lanterns.push(g);
    const glow = new THREE.PointLight('#ffb65c', 5, 5, 2);
    glow.position.set(0, -0.1, 0);
    g.add(glow);
    rod(g, ink, 0, 0.46, 0, 0.015, 0.6);
    ball(g, lanternMaterial, 0, 0, 0, 0.31, 0.43, 0.31);
    for (let k = 0; k < 9; k++) {
      const yy = -0.34 + k * 0.085;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(
          0.31 * Math.sqrt(Math.max(0.05, 1 - (yy / 0.44) ** 2)),
          0.009,
          4,
          28,
        ),
        oak,
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = yy;
      g.add(ring);
    }
    rod(g, walnut, 0, -0.42, 0, 0.17, 0.055);
    rod(g, walnut, 0, 0.42, 0, 0.17, 0.055);
  }
  for (const x of [-4, 4]) {
    rod(scene, ceramic, x, 0.28, -1.9, 0.26, 0.55);
    for (let n = 0; n < 9; n++) {
      const leaf = ball(
        scene,
        green,
        x + Math.sin(n * 2) * 0.18,
        0.7 + n * 0.07,
        -1.9 + Math.cos(n * 2) * 0.15,
        0.08,
        0.36,
        0.06,
      );
      leaf.rotation.z = Math.sin(n) * 0.65;
    }
  }
  // Main bar with slatted facade and brass foot rail.
  box(scene, walnut, 0, 0.65, 0.1, 3.4, 1.3, 0.8);
  for (let n = 0; n < 21; n++) box(scene, oak, -1.6 + n * 0.16, 0.65, 0.52, 0.075, 1.2, 0.04);
  box(scene, edge, 0, 1.35, 0.12, 3.75, 0.16, 1.4);
  const rail = rod(scene, gold, 0, 0.25, 0.9, 0.025, 3.35);
  rail.rotation.z = Math.PI / 2;
  for (const x of [-1.45, 1.45]) box(scene, gold, x, 0.25, 0.72, 0.035, 0.035, 0.36);
  // Bowls include rims, broth, curled noodles, eggs and greens.
  function bowl(parent: THREE.Object3D, x: number, y: number, z: number, scale = 1) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(scale);
    parent.add(g);
    mesh(new THREE.CylinderGeometry(0.3, 0.15, 0.2, 28), ceramic, g, 0, 0.1, 0);
    rod(g, soup, 0, 0.202, 0, 0.275, 0.012);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.018, 6, 32), cream);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.205;
    g.add(rim);
    for (let n = 0; n < 5; n++) {
      const curl = new THREE.Mesh(new THREE.TorusGeometry(0.09 + n * 0.022, 0.008, 4, 24), noodle);
      curl.rotation.x = Math.PI / 2;
      curl.position.set(-0.025, 0.215 + n * 0.003, 0);
      g.add(curl);
    }
    ball(g, eggWhite, 0.12, 0.235, 0.04, 0.085, 0.025, 0.11);
    ball(g, yolk, 0.12, 0.259, 0.04, 0.045, 0.012, 0.055);
    for (let n = 0; n < 5; n++) box(g, green, -0.15 + n * 0.025, 0.23, -0.08, 0.025, 0.025, 0.12);
    return g;
  }
  bowl(scene, 0.55, 1.44, 0.4, 1.1);
  const pot = rod(scene, ink, -0.9, 1.6, 0.15, 0.32, 0.3);
  pot.material = material('#747875', 0.3, 0.65);
  rod(scene, soup, -0.9, 1.755, 0.15, 0.28, 0.01);
  for (const x of [-1.25, -0.55]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.025, 6, 12), ink);
    handle.position.set(x, 1.63, 0.15);
    scene.add(handle);
  }
  for (const x of [-1.5, 1.45]) {
    rod(scene, ceramic, x, 1.57, -0.15, 0.08, 0.26);
  }

  const up = new THREE.Vector3(0, 1, 0),
    direction = new THREE.Vector3(),
    unit = new THREE.Vector3();
  function segment(object: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, r: number) {
    direction.subVectors(b, a);
    object.position.copy(a).add(b).multiplyScalar(0.5);
    object.quaternion.setFromUnitVectors(up, unit.copy(direction).normalize());
    object.scale.set(r, direction.length(), r);
  }
  function person(x: number, z: number, shirt: THREE.Material, isChef: boolean, phase: number) {
    const root = new THREE.Group();
    root.position.set(x, isChef ? 0.08 : 0.3, z);
    scene.add(root);
    const body = new THREE.Group();
    root.add(body);
    mesh(capsule, shirt, body, 0, 1.35, 0, 0.32, 0.3, 0.23);
    if (isChef) {
      box(body, red, 0, 1.24, 0.24, 0.48, 0.68, 0.045);
      for (const x of [-0.18, 0.18]) box(body, red, x, 1.65, 0.22, 0.055, 0.35, 0.035);
      box(body, cream, 0, 1.2, 0.27, 0.22, 0.15, 0.015);
      for (const y of [1.43, 1.53, 1.63]) ball(body, gold, 0.08, y, 0.245, 0.017);
      for (const x of [-0.14, 0.14]) ball(body, cream, x, 1.72, 0.17, 0.12, 0.045, 0.13);
    }
    rod(body, skin, 0, 1.8, 0, 0.105, 0.25);
    const head = new THREE.Group();
    head.position.set(0, 2.05, 0);
    body.add(head);
    ball(head, skin, 0, 0, 0, 0.29, 0.33, 0.27);
    for (const x of [-0.29, 0.29]) ball(head, skin, x, -0.01, 0, 0.06, 0.085, 0.055);
    ball(head, skin, 0, -0.045, 0.265, 0.045, 0.06, 0.04);
    const eyes: THREE.Mesh[] = [];
    for (const x of [-0.1, 0.1]) {
      const eye = ball(head, ink, x, 0.025, 0.248, 0.023, 0.028, 0.014);
      eyes.push(eye);
      ball(head, cream, x - 0.006, 0.035, 0.262, 0.007, 0.008, 0.004);
      const brow = ball(head, hair, x, 0.095, 0.24, 0.048, 0.012, 0.013);
      brow.rotation.z = x < 0 ? 0.12 : -0.12;
      ball(head, blush, x * 1.65, -0.075, 0.22, 0.05, 0.025, 0.013);
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 5, 16, Math.PI), hair);
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.09, 0.253);
    head.add(smile);
    if (isChef) {
      rod(head, cream, 0, 0.28, 0, 0.29, 0.12);
      for (const x of [-0.18, 0, 0.18]) ball(head, cream, x, 0.43, 0, 0.2, 0.18, 0.22);
      box(head, red, 0, 0.265, 0.286, 0.24, 0.045, 0.015);
    } else {
      ball(head, hair, 0, 0.15, -0.045, 0.3, 0.22, 0.265);
      ball(head, hair, -0.19, 0.05, 0.11, 0.11, 0.23, 0.1);
      for (let i = 0; i < 4; i++) {
        const lock = ball(head, hair, -0.17 + i * 0.1, 0.19, 0.16, 0.095, 0.12, 0.105);
        lock.rotation.z = -0.4;
      }
      if (phase > 3) {
        ball(head, hair, 0.1, 0.06, -0.25, 0.19, 0.2, 0.13);
        ball(head, gold, 0.28, -0.08, 0.02, 0.024, 0.03, 0.025);
      }
      const collar = box(body, cream, 0, 1.73, 0.15, 0.2, 0.035, 0.12);
      collar.rotation.x = 0.25;
    }
    const arms = [-1, 1].map((sign) => {
      const upper = mesh(cylinder, shirt, body, 0, 0, 0),
        lower = mesh(cylinder, skin, body, 0, 0, 0),
        hand = ball(body, skin, 0, 0, 0, 0.085);
      const shoulder = new THREE.Vector3(sign * 0.32, 1.65, 0),
        elbow = new THREE.Vector3(),
        target = new THREE.Vector3();
      const axis = new THREE.Vector3(),
        bend = new THREE.Vector3(),
        mid = new THREE.Vector3();
      const joint = ball(body, skin, 0, 0, 0, 0.069);
      return { upper, lower, hand, joint, shoulder, elbow, target, axis, bend, mid, sign };
    });
    const legs = [-1, 1].map((sign) => {
      const thigh = mesh(cylinder, ink, root, 0, 0, 0),
        shin = mesh(cylinder, ink, root, 0, 0, 0),
        foot = ball(root, hair, sign * 0.18, 0.1, 0.1, 0.13, 0.09, 0.23);
      return {
        thigh,
        shin,
        foot,
        sign,
        hip: new THREE.Vector3(),
        knee: new THREE.Vector3(),
        ankle: new THREE.Vector3(),
      };
    });
    const sticks = new THREE.Group();
    body.add(sticks);
    for (const offset of [-0.035, 0.035]) {
      const chopstick = rod(sticks, edge, offset, 0, 0.13, 0.012, 0.5);
      chopstick.rotation.x = Math.PI / 2 - 0.22;
    }
    const strandGeometry = new THREE.BufferGeometry();
    strandGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(8 * 25 * 3), 3),
    );
    const strandMaterial = new THREE.LineBasicMaterial({
      color: '#f9da94',
      transparent: true,
      opacity: 0.9,
    });
    materials.push(strandMaterial);
    const strands = new THREE.LineSegments(strandGeometry, strandMaterial);
    body.add(strands);
    strands.frustumCulled = false;
    const a = new THREE.Vector3(),
      b = new THREE.Vector3();
    function update(time: number) {
      const t = time + phase,
        lift = (1 - Math.cos(t * (isChef ? 0.72 : 0.9))) / 2;
      body.rotation.y = Math.sin(t * 0.5) * 0.055;
      body.rotation.z = Math.sin(t * 0.72) * 0.025;
      const blink = Math.exp(-((((t % 5.2) - 4.7) / 0.085) ** 2));
      eyes.forEach((eye) => {
        eye.scale.y = 0.028 * (1 - 0.92 * blink);
      });
      head.rotation.x = 0.12 + Math.sin(t * 0.72) * 0.09;
      head.rotation.z = Math.sin(t * 0.5) * 0.045;
      for (const arm of arms) {
        if (isChef)
          arm.target.set(
            arm.sign * (0.25 + lift * 0.48),
            1.53 + lift * 0.53,
            0.58 + Math.sin(t * 0.72) * 0.06,
          );
        else
          arm.target.set(
            arm.sign < 0 ? -0.28 : 0.15,
            arm.sign < 0 ? 1.18 : 1.25 + lift * 0.57,
            arm.sign < 0 ? 0.55 : 0.64 - lift * 0.32,
          );
        // Two-bone IK: fixed-length upper/lower arms, continuous elbow pole.
        arm.axis.subVectors(arm.target, arm.shoulder);
        const length = Math.min(arm.axis.length(), 0.73);
        arm.axis.normalize();
        arm.target.copy(arm.shoulder).addScaledVector(arm.axis, length);
        arm.mid.copy(arm.shoulder).addScaledVector(arm.axis, length * 0.5);
        arm.bend.set(arm.sign * 0.6, -1, -0.2);
        arm.bend.addScaledVector(arm.axis, -arm.bend.dot(arm.axis)).normalize();
        arm.elbow
          .copy(arm.mid)
          .addScaledVector(arm.bend, Math.sqrt(Math.max(0, 0.375 ** 2 - (length * 0.5) ** 2)));
        segment(arm.upper, arm.shoulder, arm.elbow, 0.095);
        segment(arm.lower, arm.elbow, arm.target, 0.065);
        arm.hand.position.copy(arm.target);
        arm.joint.position.copy(arm.elbow);
      }
      sticks.position.copy(arms[1]!.target);
      sticks.rotation.z = Math.sin(t * 0.72) * 0.07;
      for (const leg of legs) {
        const sway = isChef ? Math.sin(t * 0.72) * 0.025 : Math.sin(t * 0.7 + leg.sign) * 0.02;
        leg.hip.set(leg.sign * 0.17, 0.99, 0);
        leg.knee.set(leg.sign * 0.18, 0.55, isChef ? sway : 0.33);
        leg.ankle.set(leg.sign * 0.18, 0.15, isChef ? 0.02 : 0.32);
        segment(leg.thigh, leg.hip, leg.knee, 0.115);
        segment(leg.shin, leg.knee, leg.ankle, 0.095);
        leg.foot.position.z = leg.ankle.z + 0.08;
      }
      const positions = strandGeometry.getAttribute('position') as THREE.BufferAttribute;
      if (isChef) {
        a.copy(arms[0]!.target);
        b.copy(arms[1]!.target);
      } else {
        a.copy(arms[1]!.target);
        a.z += 0.18;
        b.set(0.1, 1.18, 0.72);
      }
      let index = 0;
      for (let n = 0; n < 8; n++)
        for (let k = 0; k < 12; k++)
          for (let endpoint = 0; endpoint < 2; endpoint++) {
            const u = (k + endpoint) / 12;
            positions.setXYZ(
              index++,
              THREE.MathUtils.lerp(a.x, b.x, u) + (!isChef ? Math.sin(u * 7 + t) * 0.015 : 0),
              THREE.MathUtils.lerp(a.y, b.y, u) -
                Math.sin(u * Math.PI) * (isChef ? 0.22 + lift * 0.15 : 0.045),
              THREE.MathUtils.lerp(a.z, b.z, u) + n * 0.009,
            );
          }
      strandGeometry.setDrawRange(0, index);
      positions.needsUpdate = true;
    }
    return { update, root };
  }
  const chef = person(0, -0.4, cream, true, 0);
  const guests = [
    person(-2.65, 0.5, material('#81998d'), false, 1.5),
    person(2.65, 0.5, material('#cf835e'), false, 4.2),
  ];
  for (const x of [-2.65, 2.65]) {
    rod(scene, walnut, x, 0.45, 0.45, 0.055, 0.85);
    rod(scene, red, x, 0.85, 0.45, 0.3, 0.13);
    for (const dx of [-0.2, 0.2])
      for (const dz of [-0.2, 0.2]) box(scene, walnut, x + dx, 0.43, 0.45 + dz, 0.05, 0.8, 0.05);
    rod(scene, walnut, x, 0.62, 1.35, 0.07, 1.24);
    rod(scene, oak, x, 1.25, 1.35, 0.68, 0.12);
    bowl(scene, x + 0.1, 1.32, 1.22, 0.85);
    rod(scene, cream, x - 0.4, 1.45, 1.4, 0.075, 0.23);
  }
  const puffs = Array.from({ length: 18 }, (_, i) => {
    const mat = new THREE.MeshBasicMaterial({
      color: '#fff3db',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    materials.push(mat);
    const puff = ball(scene, mat, 0, 0, 0, 0.08);
    puff.castShadow = false;
    return { puff, mat, index: i };
  });
  function update(time: number) {
    chef.update(time);
    guests.forEach((g) => g.update(time));
    lanterns.forEach((lantern, i) => {
      lantern.rotation.z = Math.sin(time * 0.45 + i) * 0.025;
    });
    puffs.forEach(({ puff, mat, index }) => {
      const source = index % 3,
        life = (time * 0.2 + Math.floor(index / 3) / 6) % 1;
      const x = source === 0 ? -0.9 : source === 1 ? -2.55 : 2.75,
        z = source === 0 ? 0.15 : 1.22;
      puff.position.set(
        x + Math.sin(time * 0.6 + index) * life * 0.12,
        (source === 0 ? 1.78 : 1.55) + life * 0.85,
        z,
      );
      puff.scale.set(0.07 + life * 0.12, 0.09 + life * 0.2, 0.07 + life * 0.12);
      mat.opacity = Math.sin(life * Math.PI) * 0.13;
    });
  }
  update(1.8);
  // Batch static furniture by material: keep moving rigs/lanterns/steam independent.
  const dynamicRoots = new Set<THREE.Object3D>([
    chef.root,
    ...guests.map((g) => g.root),
    ...lanterns,
    ...puffs.map((p) => p.puff),
  ]);
  const originalGeometries = new Set<THREE.BufferGeometry>();
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const staticMeshes: THREE.Mesh[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Line)) return;
    originalGeometries.add(object.geometry);
    if (!(object instanceof THREE.Mesh) || Array.isArray(object.material)) return;
    let parent: THREE.Object3D | null = object;
    while (parent && parent !== scene) {
      if (dynamicRoots.has(parent)) return;
      parent = parent.parent;
    }
    const geometry = object.geometry.index
      ? object.geometry.toNonIndexed()
      : object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    const batch = batches.get(object.material) ?? [];
    batch.push(geometry);
    batches.set(object.material, batch);
    staticMeshes.push(object);
  });
  batches.forEach((geometries, mat) => {
    const merged = mergeGeometries(geometries);
    if (merged) {
      const object = new THREE.Mesh(merged, mat);
      object.castShadow = true;
      object.receiveShadow = true;
      scene.add(object);
    }
    geometries.forEach((geometry) => geometry.dispose());
  });
  staticMeshes.forEach((object) => object.removeFromParent());
  function dispose() {
    const geometries = new Set<THREE.BufferGeometry>(originalGeometries);
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Line)
        geometries.add(object.geometry);
    });
    geometries.forEach((g) => g.dispose());
    new Set(materials).forEach((m) => m.dispose());
    textures.forEach((texture) => texture.dispose());
  }
  return { scene, update, dispose };
}
