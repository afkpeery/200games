import * as T from './three.js';
import { workshop } from './marker-craft.js';
import { gloves } from './marker-gloves.js';

const { sin, cos, PI } = Math;
const { lerp, clamp, damp } = T.MathUtils;
const rightAngle = PI / 2;

function badges(tools, team) {
  const { part } = tools;
  // Small high-contrast silkscreens, printed onto the model, including
  // its actual backplate and the near side of the receiver.
  function print(w, h, draw, lit = false) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    draw(g, '#' + team.getHexString());
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return new T.MeshBasicMaterial({ map, alphaTest: 0.28, toneMapped: !lit });
  }
  const badge = print(768, 136, (g, ink) => {
    g.fillStyle = ink;
    g.transform(1, 0, -0.24, 1, 24, 0);
    for (let i = 0; i < 3; i++) g.fillRect(i * 31, 22, 20, 86);
    g.fillStyle = '#eff7ef';
    g.font = '900 111px sans-serif';
    g.fillText('CHROMA', 108, 106, 518);
    g.fillStyle = ink;
    g.font = 'bold 41px monospace';
    g.fillText('.68', 644, 59);
    g.fillRect(647, 74, 78, 28);
  });
  const display = print(
    192,
    192,
    (g, ink) => {
      g.fillStyle = '#051012';
      g.fillRect(0, 0, 192, 192);
      g.strokeStyle = '#a1b1b1';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(96, 96, 83, 0, PI * 2);
      g.stroke();
      g.strokeStyle = ink;
      g.lineWidth = 10;
      for (let i = 0; i < 21; i++) {
        g.beginPath();
        g.arc(96, 96, 72, 0.74 * PI + i * 0.235, 0.74 * PI + i * 0.235 + 0.174);
        g.stroke();
      }
      g.textAlign = 'center';
      g.fillStyle = '#e6fff3';
      g.font = '900 54px monospace';
      g.fillText('.68', 92, 111);
      g.fillStyle = ink;
      g.font = 'bold 20px monospace';
      g.fillText('READY', 96, 142);
      g.fillRect(78, 48, 36, 6);
    },
    true,
  );
  const flare = print(512, 216, (g, ink) => {
    g.fillStyle = ink;
    g.transform(1, 0, -0.23, 1, 37, 0);
    g.font = '900 147px sans-serif';
    g.fillText('C', 22, 161);
    g.fillStyle = '#f1faf9';
    g.fillText('68', 132, 161, 174);
    g.fillStyle = ink;
    for (let i = 0; i < 3; i++) g.fillRect(313 + i * 29, 55, 18, 106);
    g.fillStyle = '#ccd4ce';
    g.font = 'bold 22px monospace';
    g.fillText('CHROMA  //  FAST FEED', 37, 199, 340);
  });
  part(badge, new T.PlaneGeometry(10.1, 1.79), [-2.323, 0.32, -1.6], [0, -rightAngle, 0]);
  part(display, new T.CircleGeometry(1.52, 40), [0, 0.31, 8.754]);
  part(flare, new T.PlaneGeometry(5.95, 2.51), [8.58, 4.88, 7.98], [0, -0.081, 0]);
}

function body(t, team) {
  const { mat: m, box, cylinder, loft, oval, tube } = t;
  const ring = (mat, z, r, length) => cylinder(mat, r, length, [0, 0, z], 'z', 32);
  // Ported two-piece barrel, .68 bore and milled coupling.
  loft(
    m.armor,
    [
      [-48.3, 1.4, 1.4],
      [-48, 1.49, 1.49],
      [-45.7, 1.49, 1.49],
      [-45.3, 1.32, 1.32],
      [-35.4, 1.32, 1.32],
      [-33, 1.49, 1.49],
      [-29.1, 1.54, 1.54],
      [-22, 1.59, 1.59],
      [-19.8, 1.86, 1.86],
    ],
    1,
    32,
  );
  ring(m.black, -48.31, 1.36, 0.03);
  ring(m.steel, -47.92, 1.51, 0.14);
  ring(m.lime, -46.43, 1.52, 0.8);
  ring(m.shell, -45.61, 1.53, 0.54);
  ring(m.steel, -45.29, 1.43, 0.08);
  for (let k = 0; k < 7; k++) {
    const a = k * PI * 0.28 - 1.4;
    for (let i = 0; i < 6; i++)
      oval(
        m.black,
        [0.135, 0.075, 0.247],
        [sin(a) * 1.304, cos(a) * 1.304, -44.32 + 1.34 * i + 0.35 * (k % 2)],
        [0, 0, -a],
        8,
      );
  }
  ring(m.dark, -33.1, 1.56, 0.41);
  ring(m.lime, -32, 1.62, 1.69);
  ring(m.dark, -31.85, 1.64, 0.13);
  ring(m.steel, -30.91, 1.67, 0.33);
  ring(m.dark, -26.52, 1.71, 8.41);
  for (let i = 0; i < 13; i++) {
    const a = (i * PI * 2) / 13;
    box(i % 4 ? m.armor : m.shell, [0.46, 0.27, 6.89], [1.67 * sin(a), 1.67 * cos(a), -26.43], 0.124, [
      0.02 * sin(a),
      0.015 * cos(a),
      -a,
    ]);
  }
  ring(m.lime, -22, 1.89, 0.77);
  ring(m.dark, -21.46, 1.91, 0.34);
  ring(m.steel, -20.74, 1.96, 0.93);
  ring(m.shell, -20.23, 2.11, 0.34);
  // Layered extruded receiver, dovetail side plate and inset brake lights.
  loft(
    m.armor,
    [
      [-20.21, 1.89, 1.84],
      [-19.65, 2.08, 2.13],
      [-16, 2.15, 2.35],
      [-10.98, 2.18, 2.44],
      [-9, 2.18, 2.61, -0.15],
      [4, 2.18, 2.61, -0.15],
      [6.18, 2.15, 2.34, 0.01],
      [6.67, 1.96, 2.11, 0.18],
    ],
    0.62,
    28,
  );
  box(m.dark, [3.56, 2.24, 19], [0, -1.98, -3.25], 0.58);
  for (const side of [-1, 1]) {
    box(m.dark, [0.38, 2.25, 14.66], [side * 2.107, 0.32, -1.59], 0.14);
    box(m.shell, [0.39, 2.04, 13.91], [side * 2.122, 0.32, -1.59], 0.16);
    box(m.lime, [0.315, 0.36, 12.3], [side * 2.037, 1.48, -2.48], 0.092);
    box(m.lime, [0.261, 0.3, 5.53], [side * 2.073, 1.04, -11.22], 0.077, [0.155, 0, 0]);
    box(m.lime, [0.35, 0.23, 7.96], [side * 1.97, -1.22, 0.45], 0.055);
    for (let i = 0; i < 4; i++) {
      box(m.black, [0.22, 0.52, 2.65], [side * 2.09, -0.23, -17.41 + i * 1.29], 0.107, [0.938, 0, 0]);
    }
    for (const z of [-7.84, 4.42, -14.05]) {
      cylinder(m.steel, 0.317, 0.16, [side * 2.27, 0.27, z], 'x', 14);
      cylinder(m.black, 0.181, 0.169, [side * 2.29, 0.27, z], 'x', 6);
    }
  }
  // Low sighting rib leaves a clean line past the side-feed elbow.
  box(m.shell, [2.22, 0.55, 18.24], [0, 2.34, -4.84], 0.257);
  box(m.lime, [0.22, 0.19, 11.4], [0, 2.57, -6.67], 0.064);
  for (const side of [-1, 1]) {
    box(m.armor, [0.43, 0.69, 3.68], [0.89 * side, 2.63, 2.42], 0.164);
    box(m.light, [0.34, 0.26, 0.11], [0.89 * side, 2.76, 4.26], 0.04);
  }
  box(m.dark, [0.96, 0.4, 2], [0, 2.22, -17.85], 0.16);
  box(m.light, [0.26, 0.36, 1.45], [0, 2.48, -17.74], 0.11);
  for (const z of [-13.62, 4.98]) {
    cylinder(m.dark, 0.412, 0.22, [0, 2.415, z], 'y', 18);
    cylinder(m.steel, 0.29, 0.148, [0, 2.49, z], 'y', 16);
    cylinder(m.black, 0.148, 0.16, [0, 2.506, z], 'y', 6);
  }
  // Knurled bolt dial and illuminated rear cap.
  for (const [mat, z, r, len] of [
    [m.dark, 6.59, 2.21, 0.54],
    [m.steel, 6.97, 2.14, 0.35],
    [m.lime, 7.25, 2.15, 0.29],
    [m.rubber, 7.85, 2.18, 1.03],
    [m.steel, 8.39, 2.14, 0.17],
    [m.dark, 8.54, 2.035, 0.38],
    [m.lime, 8.674, 1.687, 0.153],
  ]) {
    cylinder(mat, r, len, [0, 0.31, z], 'z', 36);
  }
  // Rear grip, trigger, guard, angled regulator and air bottle.
  box(m.dark, [3.66, 12.67, 4.69], [0, -8.13, 2.42], 0.91, [-0.253, 0, 0]);
  box(m.rubber, [3.89, 10.4, 4.91], [0, -8.78, 2.63], 0.92, [-0.253, 0, 0]);
  tube(
    m.armor,
    [
      [0, -2.18, -9.79],
      [0, -3.56, -9.1],
      [0, -6.69, -8.6],
      [0, -8.52, -7.4],
      [0, -8.87, 1.2],
    ],
    [0.62, 0.45, 0.465, 0.43, 0.57],
    12,
    17,
  );
  tube(
    m.steel,
    [
      [0, -2.53, -4.8],
      [0, -4.34, -4.1],
      [0, -5.82, -4.33],
      [0, -7.35, -4.99],
    ],
    [0.48, 0.23, 0.25, 0.33],
    10,
    13,
  );
  box(m.dark, [4.15, 2.94, 5.5], [0, -3.49, -13.81], 0.75);
  cylinder(m.lime, 2.28, 0.86, [0, -4.38, -13.98], 'y');
  cylinder(m.rubber, 2.16, 10.1, [0, -9.8, -14.16], [-0.04, 0, 0]);
  cylinder(m.armor, 2.46, 1.69, [0, -15.04, -14.4], 'y');
  cylinder(m.lime, 2.39, 0.32, [0, -15.88, -14.4], 'y');
  box(m.armor, [4.78, 2.15, 9], [0, -14.42, 5.44], 0.63);
  cylinder(m.steel, 2.62, 4.6, [0, -14.2, 9.8]);
  loft(m.dark, [
    [11.26, 2.44, 2.44, -14.2],
    [13.64, 3.86, 3.86, -14.2],
    [17.62, 5.09, 5.09, -14.2],
    [33.6, 5.25, 5.25, -14.2],
  ]);
  badges(t, team);
}

function hopper(t, team) {
  const { mat: m, loft, tube, cylinder, box, oval, material } = t;
  tube(
    m.shell,
    [
      [1, 1.1, -4.4],
      [2.4, 2.73, -4.4],
      [5.15, 3.04, -4.4],
      [6.82, 3.34, -4.4],
    ],
    [1.46, 1.52, 1.53, 1.59],
    18,
    12,
  );
  cylinder(m.lime, 1.64, 0.94, [3.86, 3, -4.4], 'x');
  cylinder(m.steel, 1.66, 0.25, [3.07, 2.92, -4.4], 'x');
  const x = 8.67;
  const shape = [
    [-13.9, 0.14, 0.2, 4.73, x],
    [-13.58, 1.98, 1.46, 4.73, x],
    [-12.37, 3.64, 2.82, 4.69, x],
    [-9.49, 4.89, 3.48, 4.77, x],
    [-5, 5.46, 4.17, 4.84, x],
    [-0.91, 5.52, 4.26, 4.85, x],
    [3.07, 5.37, 4.1, 4.97, x],
    [5.63, 4.92, 3.75, 5.01, x],
    [6.9, 4.19, 3.22, 5.04, x],
    [7.36, 3.41, 2.66, 5.04, x],
    [7.45, 0.01, 0.01, 5.04, x],
  ];
  loft(m.shell, shape, 0.8, 32);
  // A smoked inspection window with two staggered rows of split-shell
  // paintballs. The exposed side is deliberately offset from the sightline.
  const gel = material(team.clone().multiplyScalar(0.53), 0.1, 0.29, null, 0.105);
  const darkGel = material(team.clone().multiplyScalar(0.32), 0.27, 0.24, null, 0.15);
  const glass = new T.MeshStandardMaterial({
    color: 0xa0c2c6,
    metalness: 0.67,
    roughness: 0.22,
    transparent: true,
    opacity: 0.21,
    depthWrite: false,
  });
  // The elliptical feed window bows over the balls, with a recessed black
  // back, anodized rim, twin retaining bars and a shallow smoky visor.
  loft(
    m.dark,
    [
      [-10.64, 0.1, 0.1, 5.31, 5.27],
      [-10.02, 1.49, 1.98, 5.31, 4.88],
      [-8.18, 1.44, 2.73, 5.31, 4.37],
      [-3.49, 1.27, 2.96, 5.31, 4.09],
      [2.65, 1.42, 2.88, 5.31, 4.17],
      [5.4, 1.86, 2.53, 5.31, 4.95],
      [6.56, 0.3, 0.33, 5.31, 6.03],
    ],
    0.75,
  );
  for (let row = 0; row < 2; row++) {
    for (let j = 0; j < 6; j++) {
      const z = j * 2.01 - 7.56 + row * 0.68;
      const y = 4.39 + row * 1.88 + 0.061 * sin(j * 3.7);
      const left = 2.61 + 0.021 * (z + 2.15) ** 2;
      oval(
        (j + row) % 3 ? gel : darkGel,
        [0.967, 0.967, 0.967],
        [left, y, z],
        [0.6 * cos(j * 1.5), -0.25 * j, 1.1 * sin(4 * j + row)],
        16,
      );
    }
  }
  loft(
    glass,
    [
      [-9.64, 0.33, 0.41, 5.34, 4.51],
      [-8.9, 1.72, 2.2, 5.34, 4.35],
      [-6.75, 2.27, 2.52, 5.34, 3.87],
      [-1.46, 2.34, 2.61, 5.34, 3.48],
      [2.65, 2.35, 2.52, 5.34, 3.86],
      [4.68, 1.89, 2.13, 5.34, 4.13],
      [6.03, 0.68, 0.69, 5.34, 4.79],
    ],
    0.71,
    26,
  );
  for (const row of [-1, 1]) {
    const edge = [
      [4.91, 5.33, -10.56],
      [3.22, 5.32 + row * 1.95, -9.5],
      [2.58, 5.32 + row * 2.4, -7.49],
      [2.09, 5.32 + row * 2.53, -4.66],
      [1.95, 5.32 + row * 2.57, -1.56],
      [2.15, 5.32 + row * 2.43, 2.67],
      [2.86, 5.32 + row * 2.06, 4.73],
      [4.87, 5.31, 6.49],
    ];
    tube(m.armor, edge, [0.51, 0.48, 0.49, 0.47, 0.5, 0.48, 0.62, 0.72], 12, 22);
    tube(
      m.lime,
      edge.map(([x, y, z]) => [x - 0.343, y + 0.24 * row, z]),
      [0.14, 0.17, 0.133, 0.13, 0.13, 0.17, 0.2, 0.14],
      10,
      22,
    );
  }
  for (const z of [-8.79, 4.17]) {
    const a = z < 0 ? -0.42 : 0.46;
    tube(
      m.shell,
      [
        [3.3, 2.93, z - 0.3],
        [2.19, 3.53, z],
        [1.97, 5.36, z + 0.28],
        [2.31, 7.09, z + 0.55],
        [3.59, 7.89, z + 0.74],
      ],
      [0.37, 0.31, 0.29, 0.25, 0.28],
      10,
      11,
    );
    cylinder(m.steel, 0.23, 0.19, [2.59, 7.69, z + a], 'x', 12);
  }
  // Buttress between the window and the rounded rear latch.
  loft(
    m.armor,
    [
      [3.83, 1.37, 2.02, 5.11, 4.46],
      [4.82, 1.69, 2.26, 5.12, 4.38],
      [5.71, 1.37, 1.83, 5.12, 4.94],
      [6.44, 1.16, 1.08, 5.12, 5.7],
    ],
    0.82,
    18,
  );
  for (let j = 0; j < 3; j++) {
    box(m.dark, [0.49, 0.21, 1.64], [3.19, 4.41 + j * 0.62, 5.23], 0.088, [-0.23, 0.59, 0.12]);
  }
  loft(
    m.armor,
    [
      [4.5, 4.71, 3.79, 5.06, x],
      [5.46, 4.99, 3.91, 5.06, x],
      [6.88, 4.37, 3.34, 5.01, x],
      [7.15, 4.02, 3.16, 5.03, x],
    ],
    0.8,
    32,
  );
  box(m.dark, [7.43, 4.91, 1.56], [8.75, 5.03, 6.87], 0.74, [0, -0.081, 0]);
  box(m.shell, [6.56, 3.68, 0.39], [8.62, 5.02, 7.74], 0.155, [0, -0.081, 0]);
  for (const side of [-1, 1]) {
    for (const v of [-1, 1]) {
      cylinder(m.steel, 0.17, 0.18, [8.62 + side * 3.36, 5.02 + v * 1.78, 7.65 + side * 0.28], 'z', 12);
      cylinder(m.dark, 0.098, 0.2, [8.62 + side * 3.36, 5.02 + v * 1.78, 7.66 + side * 0.28], 'z', 6);
    }
    box(m.lime, [0.56, 2.71, 0.61], [8.62 + side * 3.51, 5, 7.38 + side * 0.285], 0.17, [0, -0.081, 0]);
  }
  box(m.armor, [3.31, 0.82, 1.84], [8.74, 8.11, 4.84], 0.29);
  box(m.lime, [2.93, 0.41, 1.63], [8.74, 8.54, 4.84], 0.155);
  return [gel, darkGel];
}

export function createMarker(color) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(48, 1, 0.5, 180);
  const model = new T.Group(),
    team = new T.Color(color);
  model.rotation.order = 'YXZ';
  const tools = workshop(model, team);
  body(tools, team);
  const paint = hopper(tools, team);
  gloves(tools);
  tools.finish();
  const [shells, shaded] = paint.map((m) => model.children.find((mesh) => mesh.material === m));
  scene.add(model, new T.HemisphereLight(0xd7eeff, 0x8c8179, 1.36));
  function light(color, power, x, y, z) {
    const key = new T.DirectionalLight(color, power);
    key.position.set(x, y, z);
    scene.add(key);
  }
  light(0xfff1d9, 2.12, -5, 7, 2);
  light(0xb7ddff, 2.22, 5, 2, -3);
  light(0x7cdcc1, 0.61, -5, -1, -2);
  light(0xc2d6f3, 0.92, -0.1, 1, 5);
  let recoil = 0,
    velocity = 0,
    step = 0,
    running = 0,
    lean = 0,
    swing = 0;
  function reset() {
    recoil = velocity = step = running = lean = swing = 0;
  }
  function kick() {
    velocity = clamp(velocity + 62, 0, 77);
  }
  function render(
    renderer,
    { aspect, dt, time, speed = 0, strafe = 0, turn = 0, aim = 0, reduced = false, sightOffset = 0 },
  ) {
    if (camera.aspect !== aspect || camera.projectionMatrix.elements[9] !== sightOffset) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      // Match the field's projected sightline during vertical glances.
      // Shift the entire image plane to keep sight, barrel and hands aligned.
      camera.projectionMatrix.elements[9] = sightOffset;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    const a = clamp(aim, 0, 1),
      motion = reduced ? 0 : 1 - 0.73 * a;
    const interval = clamp(dt, 0, 0.05);
    // Exact critically damped spring step keeps the kick stable at varying frame rates.
    const k = velocity + 23 * recoil,
      decay = Math.exp(-23 * interval);
    recoil = (recoil + k * interval) * decay;
    velocity = (velocity - 23 * k * interval) * decay;
    const r = Math.min(1.3, recoil) * (reduced ? 0.18 : 1 - 0.48 * a);
    step = (step + interval * (5.8 + 4.45 * speed)) % (2 * PI);
    running = damp(running, speed, 12, interval);
    lean = damp(lean, strafe, 11, interval);
    swing = damp(swing, turn, 14, interval);
    const x = motion * (0.58 * running * sin(step) + 0.14 * sin(time * 1.58) - 0.84 * lean - 0.93 * swing);
    const y = motion * (0.39 * running * sin(2 * step) + 0.19 * sin(time * 2.18));
    const fit = clamp(aspect / 1.69, 0.49, 1.22);
    const narrow = 1 - T.MathUtils.smoothstep(aspect, 0.63, 1.38);
    model.position.set(
      lerp(12.74 * fit, 1.28, a) + x,
      -lerp(11.38, 7.38, a) + y - 0.18 * r - narrow * 1.15,
      -48 + 3.95 * r - narrow * 6.37,
    );
    // Preserve a clear circle around the reticle, even on consecutive
    // shots during the up stroke of a running step.
    const pitch = lerp(0.139, 0.055, a) + r * 0.031 + y * 0.004;
    model.rotation.set(
      Math.min(pitch, (-model.position.y - 3.37) / 48.3),
      lerp(0.184 * fit, 0.016, a) + x * 0.009,
      lerp(-0.094, -0.239, a) +
        motion * (0.033 * lean + 0.015 * swing + 0.012 * running * cos(step)) -
        0.016 * r,
    );
    // The loose paint momentarily lags behind the loader's motion.
    shells.position.z = -r * 0.19;
    shaded.position.z = -r * 0.13;
    shells.position.y = -r * 0.08;
    shaded.position.y = -r * 0.055;
    renderer.render(scene, camera);
  }
  return { render, reset, kick };
}
