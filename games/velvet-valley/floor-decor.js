import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { surface } from './surfaces.js';

export const brass = 0xd7a464,
  walnut = 0x623a2e,
  dark = 0x321e1b,
  paper = 0xe3ceac,
  ink = 0x231f24;
const geometry = {
  box: new T.BoxGeometry(),
  soft: new RoundedBoxGeometry(1, 1, 1, 2, 0.155),
  round: new T.CylinderGeometry(0.5, 0.5, 1, 20),
  taper: new T.CylinderGeometry(0.32, 0.5, 1, 24),
  oval: new T.SphereGeometry(0.5, 12, 9),
  ring: new T.TorusGeometry(0.47, 0.03, 6, 32),
  card: new T.PlaneGeometry(),
};
const paint = new T.MeshStandardMaterial({ roughness: 0.68 });
const metal = new T.MeshStandardMaterial({ roughness: 0.34, metalness: 0.55 });
const luminous = new T.MeshBasicMaterial({ toneMapped: false });
const labels = new Map();
let shade, nap;

export function fabric() {
  if (nap) return nap;
  const c = document.createElement('canvas');
  c.width = c.height = 192;
  const ctx = c.getContext('2d');
  let seed = 731;
  for (let i = 0; i < 192; i++)
    for (let j = 0; j < 192; j++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const k = 180 + (seed % 52) + ((i + j) % 2) * 18;
      ctx.fillStyle = 'rgb(' + k + ',' + k + ',' + k + ')';
      ctx.fillRect(i, j, 1, 1);
    }
  const map = new T.CanvasTexture(c);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = T.SRGBColorSpace;
  nap = new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.013, roughness: 0.92 });
  return nap;
}

function contactMaterial() {
  if (!shade) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 14, 64, 64, 64);
    gradient.addColorStop(0, '#170a08a6');
    gradient.addColorStop(0.65, '#170a086b');
    gradient.addColorStop(1, '#170a0800');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    shade = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false });
  }
  return shade;
}

export function panel(root, w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.max(128, Math.round((1024 * h) / w));
  const ctx = canvas.getContext('2d');
  draw(ctx, canvas.width, canvas.height);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const mat = new T.MeshBasicMaterial({ map, toneMapped: false });
  const face = new T.Mesh(geometry.card, mat);
  face.scale.set(w, h, 1);
  root.add(face);
  return face;
}

// Transform the whole furnishing at its anchor, then batch by finish within a room.
export function decorators(root) {
  const batches = new Map(),
    origin = new T.Object3D(),
    item = new T.Object3D();
  function at(x = 0, z = 0, yaw = 0, y = 0) {
    origin.position.set(x, y, z);
    origin.rotation.y = yaw;
    origin.updateMatrix();
  }
  function shape(type, color, x, y, z, w, h, d, yaw = 0, rx = 0, rz = 0, mat = paint) {
    if (color.isMaterial) {
      mat = color;
      color = 0xffffff;
    }
    item.position.set(x, y, z);
    item.scale.set(w, h, d);
    item.rotation.set(rx, yaw, rz, 'YXZ');
    item.updateMatrix();
    const key = type + mat.id;
    if (!batches.has(key)) batches.set(key, { geo: geometry[type], mat, items: [] });
    batches.get(key).items.push([new T.Matrix4().multiplyMatrices(origin.matrix, item.matrix), color]);
  }
  const box = (...args) => shape('box', ...args);
  const soft = (...args) => shape('soft', ...args);
  const round = (...args) => shape('round', ...args);
  const oval = (...args) => shape('oval', ...args);
  const lit = (...args) => shape('box', ...args);
  const glow = (color, x, y, z, w, h, d, yaw = 0, rx = 0, rz = 0) =>
    lit(color, x, y, z, w, h, d, yaw, rx, rz, luminous);
  const pearl = (color, x, y, z, r) => oval(color, x, y, z, r, r, r, 0, 0, 0, luminous);
  const gold = (x, y, z, w, h, d, yaw = 0) => box(brass, x, y, z, w, h, d, yaw, 0, 0, metal);
  const pad = (color, x, y, z, w, h, d, yaw = 0, rx = 0, rz = 0) =>
    soft(color, x, y, z, w, h, d, yaw, rx, rz, fabric());
  const shadow = (x, z, w, d, y = 0.014) =>
    shape('card', contactMaterial(), x, y, z, w, d, 1, 0, -Math.PI / 2);
  function put(object, x, y, z, yaw = 0) {
    object.position.set(x, y, z);
    object.rotation.y = yaw;
    object.applyMatrix4(origin.matrix);
    root.add(object);
    return object;
  }
  function label(text, x, y, z, w, h, bg = '#381e25', fg = '#f5d29b', yaw = 0) {
    const key = [text, w, h, bg, fg].join();
    let material = labels.get(key);
    if (!material) {
      const face = panel(root, w, h, (ctx, width, height) => {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = fg;
        ctx.lineWidth = 4;
        ctx.strokeRect(10, 10, width - 20, height - 20);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(18, 18, width - 36, height - 36);
        ctx.fillStyle = fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold ' + Math.round(height * 0.49) + 'px Georgia,serif';
        ctx.fillText(text, width / 2, height * 0.52, width * 0.89);
      });
      material = face.material;
      labels.set(key, material);
      root.remove(face);
    }
    const face = new T.Mesh(geometry.card, material);
    face.scale.set(w, h, 1);
    return put(face, x, y, z, yaw);
  }
  function flush() {
    const color = new T.Color();
    for (const { geo, mat, items } of batches.values()) {
      const batch = new T.InstancedMesh(geo, mat, items.length);
      items.forEach(([matrix, tint], i) => {
        batch.setMatrixAt(i, matrix);
        batch.setColorAt(i, color.set(tint));
      });
      batch.castShadow = batch.receiveShadow = mat.isMeshStandardMaterial && geo !== geometry.card;
      root.add(batch);
    }
    batches.clear();
  }
  return { root, at, shape, box, soft, round, oval, glow, pearl, gold, pad, shadow, put, label, flush };
}

export function elevator(root, number) {
  const m = decorators(root);
  const { box, gold, label, glow, pearl } = m;
  const leaves = [];
  const frame = surface('wood', 0x693c28, 1, 1);
  m.at(-6, 12.42, Math.PI);
  box(frame, 0, 2.65, 0, 5.5, 5.3, 0.11);
  box(0x2e201b, 0, 2.12, 0.051, 3.96, 4.24, 0.027);
  box(0x614135, 0, 2.09, 0.068, 3.69, 4.19, 0.012);
  for (let i = -11; i <= 11; i++) box(0x8d6243, i * 0.155, 2.16, 0.076, 0.129, 3.97, 0.011);
  for (const side of [-1, 1]) {
    gold(side * 1.96, 2.15, 0.11, 0.21, 4.34, 0.126);
    box(ink, side * 2.18, 2.19, 0.106, 0.14, 4.4, 0.084);
    gold(side * 2.34, 2.19, 0.11, 0.046, 4.38, 0.095);
    const leaf = new T.Group();
    const panel = decorators(leaf);
    panel.box(surface('metal', 0xb6926e, 1, 2), 0, 2.08, 0, 1.81, 4.15, 0.036);
    for (const edge of [-1, 1]) {
      panel.gold(edge * 0.751, 2.14, 0.031, 0.026, 3.78, 0.02);
      panel.gold(0, 2.14 + edge * 1.88, 0.031, 1.51, 0.027, 0.02);
    }
    panel.flush();
    m.put(leaf, side * 0.918, 0, 0.113);
    leaves.push({ leaf, side });
  }
  glow(0xffd792, 0, 4.229, 0.128, 3.73, 0.087, 0.103);
  gold(0, 4.34, 0.105, 4.01, 0.134, 0.126);
  gold(0, 0.069, 0.149, 4.03, 0.11, 0.239);
  box(ink, 2.52, 2.32, 0.094, 0.294, 0.66, 0.118);
  pearl(0xffdfad, 2.52, 2.46, 0.19, 0.104);
  pearl(0x8ffee5, 2.52, 2.19, 0.19, 0.104);
  label('ELEVATOR    •    ' + number + 'F', 0, 4.831, 0.102, 4.44, 0.726, '#1d3937', '#a6f9df');
  label('◆', 0, 2.5, 0.085, 0.79, 0.79);
  // Floor inlay just inside the entrance. Visible even with the camera facing away from the lift.
  if (number === 1) {
    m.at(-2.56, 6.12, 0, 0.038);
    const inlay = label('←  ELEVATOR', 0, 0, 0, 3.8, 0.92, '#20453f', '#b1fbe1');
    inlay.rotation.x = -Math.PI / 2;
    m.at();
  }
  m.flush();
  let aperture = 0;
  return (dt, distance, reduced) => {
    const open = distance < 3.25 ? 1 : 0;
    aperture = reduced ? open : T.MathUtils.damp(aperture, open, 7, dt);
    for (const { leaf, side } of leaves) leaf.position.x = -6 - side * (0.918 + 0.662 * aperture);
  };
}

export function plant(m, x, z) {
  m.shadow(x, z, 2.8, 2.4);
  m.shape('taper', 0xae5d3d, x, 0.612, z, 1.58, 1.21, 1.58, 0, Math.PI);
  m.round(0x381f19, x, 1.225, z, 1.49, 0.04, 1.49);
  m.round(brass, x, 1.13, z, 1.59, 0.073, 1.59);
  for (let i = 0; i < 25; i++) {
    const a = i * 2.4;
    const span = 0.36 + (i % 5) * 0.161;
    const stem = 2.51 + (i % 7) * 0.19;
    m.oval(
      [0x46704a, 0x6d8845, 0x254832, 0x597343][i % 4],
      x + Math.sin(a) * span,
      stem - 0.31,
      z + Math.cos(a) * span,
      0.34,
      stem - 1,
      0.085,
      a,
      0.17 + (i % 6) * 0.137,
    );
  }
}

export function lamp(m, x, y, z, size = 1, shade = 0xd99b59) {
  m.round(brass, x, y + 0.06 * size, z, 0.627 * size, 0.117 * size, 0.627 * size);
  m.round(brass, x, y + 0.59 * size, z, 0.065 * size, 1.14 * size, 0.065 * size);
  m.shape('taper', shade, x, y + 1.19 * size, z, 0.95 * size, 0.694 * size, 0.95 * size);
  m.round(0xffd79d, x, y + 0.844 * size, z, 0.841 * size, 0.026 * size, 0.841 * size, 0, 0, 0, luminous);
}

export function notebook(m, x, y, z) {
  m.box(0x713829, x, y + 0.05, z, 1.08, 0.11, 0.817);
  for (const side of [-1, 1]) {
    m.box(paper, x + side * 0.252, y + 0.12, z, 0.474, 0.095, 0.755);
    for (let n = 0; n < 9; n++)
      m.box(
        0x806547,
        x + side * 0.252,
        y + 0.17,
        z - 0.298 + n * 0.068,
        0.36 - (n % 3) * 0.024,
        0.005,
        0.013,
      );
  }
  m.box(0x465454, x + 0.63, y + 0.027, z, 0.041, 0.054, 0.64, 0.113);
}

export function mug(m, x, y, z) {
  m.round(0x804e35, x, y + 0.014, z, 0.49, 0.023, 0.49);
  m.round(paper, x, y + 0.174, z, 0.31, 0.32, 0.31);
  m.round(0x40291a, x, y + 0.335, z, 0.27, 0.008, 0.27);
  m.shape('ring', paper, x + 0.171, y + 0.195, z, 0.174, 0.202, 0.41);
}
