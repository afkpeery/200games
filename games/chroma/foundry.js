import * as T from './three.js';
import { foundrySurfaces, randomSource, texture, lime, orange } from './foundry-textures.js';
import { flareMaterial, floorMaterial, hazeMaterial, skyLighting } from './foundry-light.js';

const PI = Math.PI,
  HALF = PI * 0.5;
const ink = 0x152229,
  iron = 0x344752,
  dark = 0x25343c,
  pale = 0x859396,
  rust = 0x9e4c30,
  brass = 0xe3993d;
const warm = 0xffae58,
  ice = 0x83e9ff;
const up = new T.Vector3(0, 1, 0);

// A local frame lets both teams see legible, right-reading artwork. Batch
// repeated props into one instanced draw per shape and finish.
function construction(scene, assets) {
  const sets = new Map();
  const cube = new T.BoxGeometry(),
    card = new T.PlaneGeometry(),
    rod = new T.CylinderGeometry(0.5, 0.5, 1, 12);
  const vapor = new T.CylinderGeometry(0.191, 1, 1, 18, 1, true);
  const fastener = new T.CylinderGeometry(0.5, 0.5, 1, 6);
  const solid = new T.MeshLambertMaterial();
  const steel = new T.MeshPhongMaterial({ shininess: 23, specular: 0x50646a });
  const lit = new T.MeshBasicMaterial({ toneMapped: false });
  const glass = new T.MeshBasicMaterial({ map: assets.glass, toneMapped: false });
  const steam = new T.MeshBasicMaterial({
    map: assets.steam,
    transparent: true,
    depthWrite: false,
    opacity: 0.41,
    fog: false,
    toneMapped: false,
    side: T.DoubleSide,
    forceSinglePass: true,
  });
  const glow = flareMaterial(),
    haze = hazeMaterial();
  const stone = new T.MeshPhongMaterial({ map: assets.concrete, specular: 0x1c2e33, shininess: 7 });
  const paints = assets.panels.map(
    (map) => new T.MeshPhongMaterial({ map, specular: 0x2a3536, shininess: 11 }),
  );
  const boards = Object.fromEntries(
    Object.entries(assets.signs).map(([id, map]) => [
      id,
      new T.MeshBasicMaterial({ map, toneMapped: false }),
    ]),
  );
  const origin = new T.Object3D(),
    piece = new T.Object3D(),
    end = new T.Vector3();
  function at(x = 0, y = 0, z = 0, yaw = 0) {
    origin.position.set(x, y, z);
    origin.rotation.y = yaw;
    origin.updateMatrix();
  }
  function submit(geo, mat, color, cast = false, detail = false) {
    const id = [geo.id, mat.id, cast, detail].join(':');
    if (!sets.has(id)) sets.set(id, { geo, mat, cast, detail, list: [] });
    piece.updateMatrix();
    sets.get(id).list.push([new T.Matrix4().multiplyMatrices(origin.matrix, piece.matrix), color]);
  }
  function block(color, x, y, z, w, h, d, mat = solid, tilt = 0, cast = false) {
    piece.position.set(x, y, z);
    piece.scale.set(w, h, d);
    piece.rotation.set(0, 0, tilt);
    submit(cube, mat, color, cast);
  }
  function poster(mat, x, y, z, w, h, color = 0xffffff, yaw = 0, rx = 0) {
    piece.position.set(x, y, z);
    piece.scale.set(w, h, 1);
    piece.rotation.set(rx, yaw, 0, 'YXZ');
    submit(card, mat, color);
  }
  function tube(color, x, y, z, d, h, rx = 0, rz = 0, mat = steel) {
    piece.position.set(x, y, z);
    piece.scale.set(d, h, d);
    piece.rotation.set(rx, 0, rz);
    // Fine bolts and pipe collars have inexpensive hexagonal cross sections.
    const fine = d < 0.08 || (h < 0.145 && d < 0.7);
    submit(fine ? fastener : rod, mat, color, false, fine);
  }
  function line(color, x, y, z, a, b, c, width, shape = 'girder', detail = false) {
    piece.position.set((x + a) / 2, (y + b) / 2, (z + c) / 2);
    end.set(a - x, b - y, c - z);
    piece.scale.set(width, end.length(), width);
    piece.quaternion.setFromUnitVectors(up, end.normalize());
    if (shape === 'beam') submit(vapor, haze, color, false, true);
    else if (shape === 'pipe') submit(rod, steel, color, false, detail);
    else submit(cube, solid, color, false, detail);
  }
  function flare(color, x, y, z, w, h = w) {
    poster(glow, x, y, z, w, h, color);
  }
  function finish() {
    const secondary = [],
      tint = new T.Color();
    for (const { geo, mat, cast, detail, list } of sets.values()) {
      const block = new T.InstancedMesh(geo, mat, list.length);
      block.name = 'Foundry • ' + geo.type;
      block.castShadow = cast;
      block.receiveShadow = cast || mat === stone || paints.includes(mat);
      list.forEach(([matrix, color], i) => {
        block.setMatrixAt(i, matrix);
        block.setColorAt(i, tint.set(color));
      });
      scene.add(block);
      if (detail) secondary.push(block);
    }
    sets.clear();
    return secondary;
  }
  return { at, block, poster, tube, line, flare, finish, lit, stone, steel, paints, boards, glass, steam };
}

function barricades(m, obstacles) {
  const { block, poster, paints, steel, lit } = m;
  for (const [index, [x, z, w, d]] of obstacles.entries()) {
    m.at(x, 0, z);
    block(0x939997, 0, 0.7, 0, w, 1.4, d, m.stone, 0, true);
    // Recessed skids bear the weight of the cast blocks in the gap
    // between the bottom of the original body and the court at y = -.1.
    for (const k of [-1, 1]) block(ink, k * (w * 0.5 - 0.229), -0.05, 0, 0.267, 0.1, d - 0.067, steel);
    // Retain the exact original 20 mm metal lip around the concrete block.
    block(iron, 0, 1.42, 0, w + 0.04, 0.09, d + 0.04, steel, 0, true);
    for (const sign of [-1, 1]) {
      const front = !x ? Number(sign < 0) : w === 4 ? 2 + index : 7;
      const end = w === 4 ? 6 : !x ? 9 : x < 0 ? 8 : 10;
      poster(paints[front], 0, 0.687, sign * (d * 0.5 + 0.002), w, 1.374, 0xffffff, sign === 1 ? 0 : PI);
      poster(paints[end], sign * (w * 0.5 + 0.002), 0.687, 0, d, 1.374, 0xffffff, sign * HALF);
      for (const dx of [-1, 1]) {
        block(0xb4c1bc, dx * (w * 0.5 - 0.176), 1.414, sign * (d * 0.5 + 0.022), 0.267, 0.067, 0.005, steel);
        block(0xc7e4df, dx * (w * 0.5 - 0.176), 1.426, sign * (d * 0.5 + 0.025), 0.182, 0.022, 0.005, lit);
        for (const y of [0.112, 0.986, 1.316]) {
          const bx = w * 0.5 - 0.088;
          m.tube(iron, dx * bx, y, sign * (d * 0.5 + 0.006), 0.053, 0.01, HALF);
          m.tube(pale, dx * bx, y, sign * (d * 0.5 + 0.012), 0.034, 0.004, HALF);
        }
      }
    }
  }
  m.at();
}

function fence() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = '#53727e';
  ctx.lineWidth = 3;
  for (let i = -256; i <= 512; i += 32)
    for (const dx of [-256, 256]) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + dx, 256);
      ctx.stroke();
    }
  const map = texture(c, true);
  map.repeat.set(10, 1.3);
  return new T.MeshBasicMaterial({ map, transparent: true, opacity: 0.278, depthWrite: false });
}

function walls(m) {
  const { block, poster, lit, stone, steel } = m;
  const net = fence();
  for (const side of [-1, 1]) {
    m.at(0, 0, side * 11, side < 0 ? 0 : PI);
    for (let i = -2; i <= 2; i++) {
      block(0x69777a, i * 4.8, 0.8, 0, 4.8, 2, 0.5, stone, 0, true);
      block(iron, i * 4.8, 1.77, 0.21, 4.8, 0.06, 0.08, steel);
      block(side > 0 ? 0x9fb850 : 0xb45131, i * 4.8, 1.39, 0.252, 4.795, 0.244, 0.004);
      block(ink, i * 4.8, 0.025, 0.254, 4.795, 0.235, 0.006);
    }
    for (let x = -11; x <= 11; x += 2) {
      block(iron, x, 3, 0, 0.05, 3, 0.05, steel);
      block(iron, x, 1.1, 0.26, 0.071, 1.402, 0.047, steel);
    }
    block(iron, 0, 4.5, 0, 24, 0.06, 0.08, steel);
    poster(net, 0, 3.13, 0.026, 24, 2.68);
    for (const x of [-9.5, -5.6, 5.6, 9.5]) {
      block(ink, x, 0.72, 0.266, 1.165, 0.41, 0.044);
      for (let i = 0; i < 3; i++) {
        const px = x + (i - 1) * 0.28;
        for (const s of [-1, 1])
          block(
            side > 0 ? lime : orange,
            px,
            0.72 + s * 0.058,
            0.291,
            0.183,
            0.064,
            0.011,
            lit,
            Math.sign(x) * s * 0.73,
          );
      }
    }
    m.at(side * 12, 0, 0, -side * HALF);
    for (let i = -2; i <= 2; i++) {
      block(0xb0bdbf, i * 4.8, 1.3, 0, 4.8, 3, 0.5, stone, 0, true);
      block(iron, i * 4.8, 2.746, 0.22, 4.799, 0.108, 0.082, steel);
    }
    block(ink, 0, 0.036, 0.256, 23.8, 0.27, 0.012, steel);
    block(0x263336, 0, 1.71, 0.254, 23.8, 0.315, 0.009);
    for (let x = -10; x <= 10; x += 4) {
      block(iron, x, 2.5, 0, 0.2, 5, 0.2, steel);
      block(ink, x, 1.371, 0.267, 0.19, 2.704, 0.077, steel);
      block(pale, x - 0.064, 1.37, 0.31, 0.033, 2.69, 0.036, steel);
      for (const y of [0.372, 1.431, 2.474]) block(iron, x, y, 0.321, 0.221, 0.106, 0.07, steel);
      const tint = x > 0 ? warm : ice;
      block(ink, x, 4, 0.158, 1.19, 0.198, 0.352, steel);
      block(tint, x, 3.99, 0.342, 1.026, 0.113, 0.063, lit);
      m.flare(tint, x, 3.95, 0.395, 2.61, 0.717);
      m.line(tint, x, 0, 2.5, x, 3.95, 0.39, 1.755, 'beam');
    }
    for (const s of [-1, 1]) {
      poster(m.boards[side * s > 0 ? '01' : '02'], s * 4, 1.351, 0.263, 2.25, 1.958);
      for (const x of [s * 8, 0]) {
        for (let i = -2; i <= 2; i++)
          block(brass, x + i * 0.31, 1.71, 0.265, 0.149, 0.321, 0.01, m.steel, 0.44);
      }
    }
  }
  m.at();
}

function truss(m, x0, x1, y, z, height, bays, depth = 0.17) {
  const dx = (x1 - x0) / bays;
  for (const s of [-1, 1])
    m.block(iron, (x0 + x1) / 2, y + height * 0.5 * s, z, x1 - x0, 0.145, depth, m.steel);
  for (let i = 0; i <= bays; i++) {
    const x = x0 + i * dx,
      dy = (i % 2 ? -0.5 : 0.5) * height;
    m.block(dark, x, y, z, 0.094, height, 0.115);
    if (i !== bays) m.line(iron, x, y + dy, z, x + dx, y - dy, z, 0.091);
  }
}

function pipeRun(m, x0, x1, y, z, d, color) {
  const { tube } = m;
  tube(color, (x0 + x1) / 2, y, z, d, x1 - x0, 0, HALF);
  for (let i = x0 + 0.501; i < x1; i += 2.57) {
    tube(iron, i, y, z, d + 0.089, 0.097, 0, HALF);
    tube(pale, i + 0.061, y, z, d + 0.091, 0.024, 0, HALF);
  }
}

function glazing(m, x, y, z, n, rows, seed) {
  const rand = randomSource(seed);
  m.block(ink, x, y, z, n * 0.401 + 0.101, rows * 0.708 + 0.071, 0.104);
  for (let row = 0; row < rows; row++)
    for (let i = 0; i < n; i++) {
      const t = rand();
      const tint =
        t < 0.19 ? 0x15252c : t < 0.34 ? 0x233d4b : t < 0.64 ? 0x3f7083 : seed % 3 ? 0x8ed0d8 : 0xffbd7a;
      m.poster(
        m.glass,
        x + (i - (n - 1) * 0.5) * 0.401,
        y + (row - (rows - 1) * 0.5) * 0.708,
        z + 0.058,
        0.341,
        0.628,
        tint,
      );
    }
}

function stack(m, x, z, height, r) {
  const { tube, block, lit, flare } = m;
  tube(iron, x, height * 0.5, z, r, height);
  for (const fraction of [0.61, 0.759, 0.914, 0.991]) {
    const y = height * fraction;
    tube(ink, x, y, z, r + 0.16, 0.103);
    tube(rust, x, y - 0.286, z, r + 0.046, 0.462);
    tube(0xa29b83, x, y - 0.57, z, r + 0.047, 0.135);
  }
  block(0xff4526, x, height + 0.21, z + r * 0.53, 0.116, 0.191, 0.144, lit);
  flare(0xff4124, x, height + 0.21, z + r * 0.57, 1.82, 1.147);
}

function lampBank(m, x, y, z, hot) {
  const { block, line, flare, lit, steel } = m;
  const glow = hot ? warm : ice;
  const core = hot ? 0xffefd0 : 0xe1fbff;
  block(ink, x, y, z, 2.352, 1.119, 0.382, steel);
  for (let i = -1; i <= 1; i++)
    for (const row of [-1, 1]) {
      const xx = x + i * 0.747,
        yy = y + row * 0.263;
      block(pale, xx, yy, z + 0.209, 0.693, 0.494, 0.103, steel);
      block(glow, xx, yy, z + 0.272, 0.648, 0.446, 0.041, lit);
      block(core, xx, yy, z + 0.299, 0.574, 0.381, 0.025, lit);
      for (const j of [-1, 1]) block(glow, xx, yy + j * 0.103, z + 0.316, 0.593, 0.018, 0.022, lit);
    }
  flare(glow, x, y, z + 0.406, 7.4, 4.16);
  flare(glow, x, y, z + 0.415, 10.72, 0.775);
  line(glow, x * 0.747, -0.15, z + 6.72, x, y, z + 0.408, 2.89, 'beam');
  line(glow, x * 0.425, -0.15, z + 3.43, x - 0.52 * Math.sign(x), y, z + 0.31, 2.17, 'beam');
}

function tower(m, x, hot) {
  const { block, line } = m;
  for (const dz of [-1.18, 0.12]) {
    for (const sign of [-1, 1]) block(iron, x + sign * 0.511, 4.5, dz, 0.126, 9, 0.129, m.steel);
    for (let i = 0; i < 7; i++) {
      const dx = i % 2 ? 0.51 : -0.51;
      line(iron, x + dx, i * 1.225, dz, x - dx, (i + 1) * 1.225, dz, 0.084);
      block(pale, x, i * 1.225, dz, 1.198, 0.072, 0.147);
    }
  }
  block(iron, x, 8, 0.05, 2.49, 0.143, 1.412);
  lampBank(m, x, 8.689, 0.322, hot);
}

// The shut roller doors, mezzanine and furnace machinery sit outside the
// playable wall. Their upper sections still read over first-person cover.
function endHall(m, side) {
  m.at(0, 0, side * 11.56, side === -1 ? 0 : PI);
  const { block, poster, line, lit, stone, steel, boards } = m;
  block(0x526775, 0, 3.75, -3.26, 27.5, 7.88, 2.99, stone);
  block(iron, 0, 7.78, -2.109, 26.9, 0.243, 1.17, steel);
  block(ink, 0, 7.588, -1.43, 27, 0.236, 0.45);
  for (let i = -11; i <= 11; i++) {
    block(iron, 1.116 * i, 5.41, -1.663, 0.072, 4.268, 0.121, steel);
  }
  // Ribbed loading door and gate lamps.
  block(ink, 0, 2.15, -1.55, 6.9, 4.31, 0.414);
  for (let i = 0; i < 17; i++) {
    block(i % 3 === 0 ? 0x364d54 : 0x2d424a, 0, 0.13 + i * 0.244, -1.288, 6.28, 0.215, 0.109, steel);
  }
  for (const s of [-1, 1]) {
    block(iron, s * 3.313, 2.139, -1.147, 0.234, 4.278, 0.494, steel);
    block(side < 0 ? orange : lime, s * 3.311, 2.748, -0.891, 0.135, 2.296, 0.033, lit);
    m.flare(side < 0 ? orange : lime, s * 3.31, 2.85, -0.854, 0.768, 3.021);
    for (const z of [-1.302, -0.193]) {
      block(iron, s * 4.313, 4, z, 0.225, 8, 0.318, steel);
      block(pale, s * 4.313, 4, z + 0.168, 0.098, 8, 0.042, steel);
    }
    for (let i = 0; i < 6; i++) block(iron, s * 4.31, i * 1.33 + 0.469, -0.732, 0.227, 0.184, 1.148, steel);
    for (const a of [5.8, 10.61]) glazing(m, s * a, 3.126, -1.638, 5, 2, Math.round(a * 10 + s));
    tower(m, s * 6.32, s < 0);
    // Valves and vertical return pipes behind the upper windows.
    for (let j = 0; j < 3; j++) {
      const dx = s * (5.01 + j * 0.347);
      m.tube(j ? dark : rust, dx, 4.43, -1.17, 0.229, 8.3);
      for (const y of [3.75, 5.324, 6.78, 8.4]) {
        m.tube(pale, dx, y, -1.17, 0.279, 0.064);
        m.tube(ink, dx, y - 0.058, -1.17, 0.286, 0.05);
      }
    }
  }
  // Large weathered sector panels, visible from either spawn.
  for (const s of [-1, 1]) {
    const offset = 9.61 * s;
    const sector = s * side === 1 ? '07' : side < 0 ? '02' : '01';
    block(ink, offset, 5.93, -1.43, 3.789, 2.954, 0.39);
    poster(boards[sector], offset, 5.97, -1.223, 3.59, 2.714);
  }
  block(ink, 0, 5.987, -1.11, 8.27, 1.851, 0.51, steel);
  poster(boards.FOUNDRY, 0, 6.007, -0.844, 8.032, 1.603);
  for (const sign of [-1, 1]) {
    block(brass, 0, 6.007 + sign * 0.822, -0.802, 8.17, 0.049, 0.096, steel);
    block(0xffb970, sign * 1.86, 6.913, -0.73, 2.83, 0.053, 0.127, lit);
    m.flare(0xffae63, sign * 1.86, 6.943, -0.601, 4.313, 0.489);
  }
  block(ink, 0, 4.217, -0.92, 25, 0.319, 1.587, steel);
  for (const x of [-3.07, -1.03, 1.03, 3.07]) {
    block(iron, x, 4.86, -0.846, 0.08, 0.76, 0.09, steel);
    block(iron, x, 5.008, -0.741, 0.129, 0.277, 0.157, steel);
    block(0xffc770, x, 5.08, -0.66, 0.086, 0.067, 0.034, lit);
    m.flare(0xff933e, x, 5.244, -0.641, 1.782, 0.636);
  }
  block(brass, 0, 4.286, -0.102, 24.96, 0.083, 0.108, steel);
  for (let x = -12; x <= 12; x += 1.28) {
    block(iron, x, 4.662, -0.096, 0.064, 0.766, 0.067, steel);
    line(iron, x, 4.049, -0.164, x, 3.441, -1.315, 0.117);
  }
  for (const y of [4.662, 5.049]) block(0xb87a34, 0, y, -0.105, 25, 0.057, 0.064, steel);
  for (const x of [-10.33, -5.28, 5.28, 10.33]) {
    block(x < 0 ? warm : ice, x, 4.03, -0.077, 1.33, 0.094, 0.104, lit);
    m.flare(x < 0 ? warm : ice, x, 4.027, 0.017, 2.7, 0.563);
  }
  pipeRun(m, -11.34, 11.34, 7.42, -0.798, 0.207, 0x83523b);
  // Stacks, duct risers and distant maintenance decks.
  stack(m, -5.89, -8.88, 14.16, 1.5);
  poster(m.steam, -4.59, 16.83, -8.76, 5.49, 5.33);
  stack(m, -3.76, -8.46, 11.82, 1.33);
  stack(m, 11.36, -9.17, 15.9, 1.823);
  poster(m.steam, 13.02, 19.37, -9.1, 6.92, 6.93);
  block(ink, 5.87, 4.82, -9.4, 8.63, 9.64, 7.6);
  glazing(m, 5.83, 8.499, -5.533, 16, 1, 62);
  block(iron, 5.73, 9.714, -5.72, 9.06, 0.179, 1.331, steel);
  // A transfer gallery crosses behind the chimneys.
  truss(m, -12.9, 12.9, 12.851, -11.23, 1.104, 17);
  for (const sign of [-1, 1]) {
    block(iron, sign * 12.24, 6.361, -11.23, 0.43, 12.722, 0.43);
    line(iron, sign * 12.24, 9.331, -11.23, sign * 9.084, 12.452, -11.23, 0.255);
    block(iron, sign * 6.331, 6.39, -11.23, 0.32, 12.78, 0.32);
  }
  pipeRun(m, -12.793, 12.793, 13.623, -11.22, 0.263, 0x7b4936);
  for (let x = -11.2; x < 12; x += 3.2) {
    block(ink, x, 12.215, -11.23, 1.098, 0.174, 0.396, steel);
    block(x > 0 ? warm : ice, x, 12.154, -11.005, 0.989, 0.082, 0.063, lit);
    m.flare(x > 0 ? warm : ice, x, 12.131, -10.932, 1.993, 0.434);
  }
  for (let x = -11; x < 11; x += 3.1) {
    block(iron, x, 7.941, -4.984, 0.131, 1.764, 0.198, steel);
  }
  for (const x of [1.34, 1.03, 0.664]) {
    const drift = x * 1.726;
    let prev;
    for (let i = 0; i <= 23; i++) {
      const a = i / 23;
      const point = [a * 12.64 - 6.32, 8.43 - 0.043 * drift - a * (1 - a) * drift, -0.27 - x * 0.411];
      if (prev) line(ink, ...prev, ...point, 0.029, 'girder', true);
      prev = point;
    }
  }
}

function sideHall(m, side) {
  const { block, line, tube, lit, steel, stone } = m;
  m.at(12 * side, 0, 0, -side * HALF);
  block(0x465860, 0, 3.36, -3.86, 27.39, 7.104, 4.88, stone);
  block(ink, 0, 6.93, -1.513, 27.67, 0.34, 1.743, steel);
  block(iron, 0, 6.71, -0.731, 27.23, 0.113, 0.253);
  pipeRun(m, -12.18, 12.18, 3.378, -0.881, 0.496, 0xaa5936);
  pipeRun(m, -12.18, 12.18, 3.91, -0.967, 0.231, 0x65727a);
  for (let i = -3; i <= 3; i++) {
    const x = i * 4;
    block(iron, x, 4.5, -1.118, 0.225, 5.132, 0.593, steel);
    glazing(m, x + 1.97, 5.316, -1.147, 8, 2, 13 + i);
    block(ink, x + 2, 4.44, -1.019, 3.966, 0.18, 0.531);
    block(i % 3 ? 0x619bad : 0xffb45c, x + 1.986, 6.404, -1, 2.543, 0.069, 0.14, lit);
    m.flare(i % 3 ? 0x4f8391 : 0xa34c20, x + 2, 6.391, -0.851, 3.481, 0.541);
  }
  truss(m, -13.89, 13.89, 7.266, -1.11, 0.684, 20);
  // Roof repairs, access ladders and intake louvres.
  for (const s of [-1, 1]) {
    for (const x of [s * 7.7, s * 8.29]) {
      block(iron, x, 5.553, -0.498, 0.065, 5.12, 0.09, steel);
    }
    for (let i = 0; i < 15; i++) block(pale, s * 7.995, 3.12 + i * 0.342, -0.461, 0.69, 0.042, 0.049, steel);
    block(ink, s * 4, 7.848, -2.42, 3.163, 1.934, 2.356, steel);
    for (let i = 0; i < 2; i++) {
      const x = s * (3.31 + i * 1.389);
      block(0x455559, x, 8.008, -1.236, 1.186, 1.232, 0.059);
      for (let j = 0; j < 7; j++) block(ink, x, 7.51 + j * 0.163, -1.161, 1.02, 0.098, 0.158, steel);
    }
    block(pale, s * 4, 8.857, -2.42, 3.199, 0.078, 2.411, steel);
    block(iron, s * 10.55, 7.211, -0.858, 0.223, 5.62, 0.236, steel);
    for (const x of [9.07, 9.47, 9.832]) block(iron, s * 10.55, x, -0.831, 0.243, 0.118, 0.884, steel);
  }
  // Sagging supply lines follow the upper edge of each long wall.
  for (let k = 0; k < 3; k++) {
    let prev;
    for (let i = 0; i <= 20; i++) {
      const a = i / 20;
      const point = [
        (a - 0.5) * 21.1,
        9.053 + k * 0.376 - a * (1 - a) * (4.64 - k * 0.76),
        -0.56 - k * 0.335,
      ];
      if (prev) line(ink, ...prev, ...point, 0.028, 'girder', true);
      prev = point;
    }
  }
  for (const s of [-1, 1]) {
    const x = s * 6.8;
    tube(iron, x, 5.401, -6.78, 4.047, 10.811);
    for (const y of [8.15, 9.366, 10.77]) tube(0x806652, x, y, -6.78, 4.18, 0.143);
    tube(ink, x, 10.964, -6.78, 4.318, 0.24);
    for (let i = 0; i < 16; i++) {
      const angle = (i * PI) / 8;
      block(iron, x + Math.sin(angle) * 2.041, 11.476, -6.78 + Math.cos(angle) * 2.041, 0.068, 0.846, 0.068);
      line(
        iron,
        x + Math.sin(angle) * 2.041,
        11.91,
        -6.78 + Math.cos(angle) * 2.041,
        x + Math.sin(angle + PI / 8) * 2.041,
        11.91,
        -6.78 + Math.cos(angle + PI / 8) * 2.041,
        0.061,
      );
    }
  }
}

export function buildFoundry(scene, obstacles) {
  const assets = foundrySurfaces(obstacles);
  const { accents, key } = skyLighting(scene, assets.gritMap);
  const { material, gloss } = floorMaterial(assets);
  const floor = new T.Mesh(new T.BoxGeometry(24, 0.3, 22), material);
  floor.name = 'Foundry • wet concrete';
  floor.position.y = -0.25;
  floor.receiveShadow = true;
  scene.add(floor);
  const m = construction(scene, assets);
  barricades(m, obstacles);
  walls(m);
  for (const side of [-1, 1]) {
    endHall(m, side);
    sideHall(m, side);
  }
  const details = m.finish();
  return {
    simplify() {
      for (const item of [...accents, ...details]) item.visible = false;
      key.castShadow = false;
      gloss.value = 0;
    },
  };
}
