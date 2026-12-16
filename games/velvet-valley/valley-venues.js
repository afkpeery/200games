import * as T from 'three';
import { surface } from './surfaces.js';
import { person } from './characters.js';

// Furniture dimensions follow the game's 3-unit adults. Each room is built
// once, when first entered. Repeat geometry is instanced per material.
const cube = new T.BoxGeometry();
const round = new T.CylinderGeometry(0.5, 0.5, 1, 18);
const ball = new T.SphereGeometry(0.5, 14, 10);
const paint = new Map();
function finish(color, lit = false) {
  const key = color + '-' + lit;
  if (!paint.has(key))
    paint.set(
      key,
      new T.MeshStandardMaterial({
        color,
        roughness: 0.67,
        emissive: lit ? color : 0,
        emissiveIntensity: lit ? 1.15 : 0,
      }),
    );
  return paint.get(key);
}
function furniture(group) {
  const batches = new Map(),
    pose = new T.Object3D();
  function part(geo, material, x, y, z, w, h, d, rz = 0, rx = 0) {
    const m = material.isMaterial ? material : finish(material);
    if (!batches.has(geo)) batches.set(geo, new Map());
    const byPaint = batches.get(geo);
    if (!byPaint.has(m)) byPaint.set(m, []);
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    pose.rotation.set(rx, 0, rz);
    pose.updateMatrix();
    byPaint.get(m).push(pose.matrix.clone());
  }
  return {
    box: (...a) => part(cube, ...a),
    cylinder: (...a) => part(round, ...a),
    oval: (...a) => part(ball, ...a),
    flush() {
      for (const [geo, materials] of batches)
        for (const [mat, transforms] of materials) {
          const batch = new T.InstancedMesh(geo, mat, transforms.length);
          transforms.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
          batch.castShadow = batch.receiveShadow = true;
          group.add(batch);
        }
      batches.clear();
    },
  };
}

const palettes = {
  club: [0x8e3038, 0xffb16f, 'edie', 'LIVE • TWO SHOWS'],
  studio: [0x1c5952, 0xffe1a1, 'sol', 'SCREENING ROOM'],
  motel: [0x41666c, 0xffb177, 'amir', 'VACANCY • COLOR TV'],
  range: [0x91502b, 0xffcf84, 'kit', 'BOOT & PACK REPAIR'],
  bank: [0x29483f, 0xffecbf, 'banker', 'SAVINGS • CHECKING'],
};
export const fixtures = {
  club: ['jukebox', 'Select B7', 'Stop B7', 'The house band’s test pressing spins under the amber light.'],
  studio: [
    'projector',
    'Thread the reel',
    'Stop the reel',
    'The leader flickers. A title card comes up for the first test screening.',
  ],
  motel: [
    'vacancy sign',
    'Light the sign',
    'Switch it off',
    'The vacancy light brings a rosy glow to the night desk.',
  ],
  bank: [
    'desk lamp',
    'Switch on',
    'Switch off',
    'The desk lamp casts a pool of light over the handwritten ledger.',
  ],
  range: [
    'store display',
    'Light the window',
    'Dim the window',
    'The camping display lights up for the evening shoppers.',
  ],
};
function plaque(sign, parent, text, x, y, z, w, h, bg = '#24262a', ink = '#ffedbe') {
  const label = sign(text, w, h, ink, bg);
  label.position.set(x, y, z);
  const map = label.material.map;
  const canvas = map.image;
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.lineWidth = 4;
  ctx.strokeStyle = ink;
  ctx.strokeRect(12, 12, width - 24, height - 24);
  ctx.lineWidth = 1;
  ctx.strokeRect(20, 20, width - 40, height - 40);
  ctx.font = 'bold 132px Georgia';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = ink;
  ctx.fillText(text, width / 2, height * 0.53, width * 0.885);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;
  parent.add(label);
  return label;
}

export function storefronts(g, sites) {
  for (const site of sites) {
    const [trim, light, , caption] = palettes[site.type];
    const shell = new T.Group();
    shell.position.copy(site.door.position);
    shell.position.y = 0;
    shell.rotation.y = site.direction < 0 ? Math.PI : 0;
    shell.name = site.name + ' • vestibule';
    g.scene.add(shell);
    g.obstruction(shell.position.x, shell.position.z - 0.96 * site.direction, 13.1, 2.29);
    const { box, flush } = furniture(shell);
    const bronze = surface('metal', 0xc59861);
    const wall = surface('plaster', 0xb6a593, 2, 1);
    // Fill the setback between the original entry doors and the building.
    box(wall, 0, 2.86, -1.12, 13.1, 5.97, 1.67);
    box(trim, 0, 4.92, -0.1, 12.45, 2.02, 0.27);
    box(bronze, 0, 3.87, 0.05, 12.65, 0.08, 0.32);
    box(bronze, 0, 5.97, 0.05, 12.65, 0.08, 0.32);
    for (const side of [-1, 1]) {
      box(bronze, side * 1.41, 1.96, 0.06, 0.16, 3.96, 0.35);
      box(0x172a2d, side * 3.85, 2, -0.16, 4.18, 3.44, 0.29);
      for (let i = 0; i < 4; i++) box(bronze, side * (1.86 + i * 1.33), 2, 0.01, 0.055, 3.43, 0.12);
      box(bronze, side * 3.85, 2.85, 0.02, 4.18, 0.06, 0.1);
      box(bronze, side * 0.25, 1.73, 0.19, 0.06, 0.77, 0.13);
      box(finish(light, true), side * 5.95, 3.17, 0.12, 0.18, 0.87, 0.27);
      box(trim, side * 3.84, 0.42, 0.03, 4.28, 0.52, 0.35);
    }
    for (let i = 0; i < 19; i++) {
      const canvas = i % 2 ? trim : 0xe4c9a1;
      box(canvas, (i - 9) * 0.7, 6.14, 0.66, 0.706, 0.086, 2.4, 0, 0.13);
      box(canvas, (i - 9) * 0.7, 5.82, 1.84, 0.706, 0.36, 0.083);
    }
    plaque(g.sign, shell, site.name, 0, 4.9, 0.15, 12, 1.8, '#27393c', '#eacb91');
    site.window = plaque(g.sign, shell, caption, -3.85, 2.08, 0.06, 3.69, 0.99);
    plaque(g.sign, shell, 'OPEN', 3.85, 2.08, 0.06, 2.45, 0.97, '#2c3937', '#98ffff');
    flush();
  }
}

export function furnish(g, site, book) {
  const [trim, light, model] = palettes[site.type];
  const room = new T.Group();
  room.name = site.name;
  const { box, cylinder, oval, flush } = furniture(room);
  const wood = surface('wood', 0x936449, 2, 1);
  const dark = surface('wood', 0x563622, 2, 1);
  const brass = surface('metal', 0xd1a269);
  const linen = surface('plaster', 0xe7c994);
  const ceramic = surface('stone', 0xab987b, 2, 1);
  const bulb = finish(light, true);
  const boundaries = [];
  const block = (x, z, w, d) => boundaries.push({ x, z, w: w / 2, d: d / 2 });
  const host = person({ model, name: site.host, jacket: '#774e3c' });
  host.position.set(-6.6, 0, -5.9);
  room.add(host);
  block(-6, -8, 7.4, 2.25);
  block(-6.6, -5.9, 0.95, 0.95);
  // Counter, carved walnut panelling, terrazzo floor and recessed wall lights.
  const floor = surface('floor', site.type === 'club' ? 0x94796c : 0xc6af99, 5, 5);
  box(floor, 0, -0.042, 0, 25.6, 0.08, 25.6);
  // Let the existing hemispheric fill reach the interior. The plaster panels
  // only need their underside and never cast a shadow on the street below.
  const ceiling = new T.Mesh(new T.PlaneGeometry(25.8, 25.8), surface('plaster', 0xa08a6a, 4, 4));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 5.96;
  room.add(ceiling);
  for (const x of [-12, -6, 0, 6, 12]) {
    box(dark, x, 5.89, 0, 0.16, 0.18, 25.6);
    box(dark, 0, 5.89, x, 25.6, 0.18, 0.16);
  }
  for (const x of [-9, -3, 3, 9])
    for (const z of [-9, -3, 3, 9]) {
      cylinder(brass, x, 5.87, z, 1.14, 0.17, 1.14);
      cylinder(bulb, x, 5.764, z, 0.87, 0.073, 0.87);
    }
  for (const side of [-1, 1]) {
    box(dark, side * 1.49, 1.98, 12.73, 2.96, 4.02, 0.22);
    box(0x42504b, side * 1.49, 2.73, 12.58, 2.45, 2.05, 0.12);
    box(brass, side * 1.49, 1.22, 12.56, 2.68, 0.16, 0.18);
    box(brass, side * 0.37, 1.59, 12.46, 0.078, 1.04, 0.08);
  }
  box(surface('plaster', trim, 4, 1), 0, 3, -12.69, 25.5, 6, 0.1);
  for (const side of [-1, 1]) {
    box(surface('plaster', 0xd9c3a2, 4, 1), side * 12.68, 3, 0, 0.11, 6, 25.5);
    box(wood, side * 12.55, 0.94, 0, 0.19, 1.88, 25.55);
    box(brass, side * 12.42, 1.92, 0, 0.1, 0.13, 25.6);
    for (let z = -12; z < 13; z += 1.8) box(dark, side * 12.4, 0.9, z, 0.18, 1.81, 0.064);
    for (const z of [-8, -2, 4, 10]) {
      box(brass, side * 12.48, 3.65, z, 0.22, 1.31, 0.87);
      cylinder(bulb, side * 12.21, 3.68, z, 0.44, 0.89, 0.44);
    }
    box(wood, side * 3.1, 2, 12.57, 0.34, 4.22, 0.53);
    box(wood, side * 7.7, 1, 12.57, 9.32, 2, 0.14);
  }
  box(dark, 0, 4.52, 12.51, 6.53, 1.1, 0.42);
  plaque(g.sign, room, 'EXIT', 0, 4.52, 12.25, 3.4, 0.89, '#80392d').rotation.y = Math.PI;
  plaque(g.sign, room, site.name, 0, 4.32, -12.48, 14, 2.04);
  box(dark, -6, 0.77, -8, 7.2, 1.51, 2.1);
  box(ceramic, -6, 1.56, -8, 7.54, 0.15, 2.32);
  for (let i = 0; i < 9; i++) box(wood, -9.12 + i * 0.78, 0.77, -6.92, 0.67, 1.21, 0.082);
  box(brass, -6, 0.2, -6.82, 7.22, 0.1, 0.07);
  // Receipt book, pencils, coffee cup and a rotary telephone.
  box(0xd9cca3, -4.03, 1.69, -7.61, 0.92, 0.11, 0.63);
  box(0x98451e, -4, 1.77, -7.66, 0.71, 0.043, 0.042);
  cylinder(linen, -5.4, 1.83, -7.46, 0.31, 0.39, 0.31);
  cylinder(0x3b221b, -5.4, 2.025, -7.46, 0.26, 0.012, 0.26);
  box(0x27201e, -8.4, 1.79, -7.62, 0.86, 0.31, 0.78);
  cylinder(0xb59567, -8.4, 1.96, -7.49, 0.43, 0.05, 0.43);
  for (let i = 0; i < 10; i++)
    cylinder(
      0x211f1e,
      -8.4 + 0.159 * Math.cos(0.628 * i),
      1.996,
      -7.49 + 0.159 * Math.sin(0.628 * i),
      0.046,
      0.02,
      0.046,
    );
  box(0x211f1e, -8.4, 2.1, -7.86, 1.15, 0.16, 0.24);
  for (const side of [-1, 1]) oval(0x211f1e, -8.4 + 0.48 * side, 2.06, -7.86, 0.35, 0.27, 0.38);

  // Lounge seating and large indoor houseplants.
  function booth(x, z, width) {
    block(x, z, width, 1.97);
    box(dark, x, 0.41, z, width, 0.76, 1.94);
    for (let i = -1; i <= 1; i++) {
      const vinyl = surface('plaster', trim);
      box(vinyl, x + (i * width) / 3, 0.86, z, width / 3 - 0.065, 0.49, 1.78);
      box(vinyl, x + (i * width) / 3, 1.51, z - 0.79, width / 3 - 0.065, 1.65, 0.38, 0, -0.13);
      for (const y of [1.48, 1.96])
        oval(dark, x + (i * width) / 3, y, z - 0.585 - (y - 1.51) * 0.13, 0.104, 0.104, 0.049);
    }
    for (const side of [-1, 1]) box(wood, x + (side * width) / 2, 1.04, z, 0.24, 0.81, 1.99);
  }
  function fern(x, z) {
    cylinder(0x955033, x, 0.54, z, 1.3, 1.03, 1.3);
    cylinder(0x603821, x, 1.05, z, 1.18, 0.055, 1.18);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      oval(
        i % 2 ? 0x55683b : 0x667f50,
        x + Math.cos(a) * 0.41,
        1.73 + i * 0.047,
        z + Math.sin(a) * 0.41,
        0.32,
        1.94,
        0.36,
        -Math.cos(a) * 0.58,
        Math.sin(a) * 0.58,
      );
    }
    block(x, z, 1.35, 1.35);
  }
  fern(-11, 9.4);
  fern(11, 9.4);
  fern(10.81, -10.32);
  booth(-9.12, 1.43, 5.7);
  block(-8.3, 3.55, 2.24, 1.02);
  box(dark, -8.3, 0.69, 3.55, 2.26, 0.16, 1.02);
  for (const x of [-9.14, -7.46]) box(wood, x, 0.35, 3.55, 0.17, 0.69, 0.8);
  box(0xdccfa3, -8.02, 0.8, 3.55, 0.92, 0.06, 0.69);
  box(0x9f4531, -8.02, 0.84, 3.53, 0.67, 0.026, 0.11);

  // Every site has a different usable fixture on the east side. Leave the
  // middle aisle and the story's existing pickup locations unobstructed.
  const prop = new T.Vector3(8.87, 0, -2.98);
  block(prop.x, prop.z, 3.1, 2.3);
  const display = new T.Group();
  room.add(display);
  const glow = new T.PointLight(light, 25, 8, 1.75);
  glow.position.set(prop.x, 3, prop.z + 1.4);
  display.add(glow);
  const cue = plaque(g.sign, room, fixtures[site.type][0].toUpperCase(), prop.x, 4.15, prop.z, 4.46, 1.09);
  cue.material.color.setHex(0xf6d99c);
  const label = (text, x, y, z, w, h, bg, ink) => plaque(g.sign, room, text, x, y, z, w, h, bg, ink);
  let animate = () => {};
  switch (site.type) {
    case 'club': {
      booth(7.9, 5.2, 5);
      box(dark, 8.87, 1.6, -3, 2.76, 3.19, 1.45);
      box(trim, 8.87, 1.22, -2.23, 2.29, 1.91, 0.071);
      for (let i = 0; i < 11; i++) box(brass, 7.86 + i * 0.202, 1.17, -2.146, 0.053, 1.48, 0.078);
      for (const side of [-1, 1]) cylinder(bulb, 8.87 + 1.2 * side, 1.73, -2.17, 0.139, 2.7, 0.139);
      label('45 RPM', 8.87, 2.64, -2.16, 1.98, 0.58);
      const record = new T.Mesh(new T.CylinderGeometry(0.78, 0.78, 0.05, 32), finish(0x201d1c));
      record.position.set(8.87, 3.3, -2.95);
      display.add(record);
      const stripe = new T.Mesh(new T.BoxGeometry(0.7, 0.026, 0.09), finish(0xeab457));
      stripe.position.set(0.38, 0.032, 0);
      record.add(stripe);
      animate = (dt) => (record.rotation.y -= dt * 4.712);
      for (let i = 0; i < 12; i++) {
        const x = -9 + i * 0.56;
        cylinder(i % 2 ? 0x21483e : 0x7e4431, x, 2.17, -11.9, 0.34, 0.89, 0.34);
        cylinder(0xbc965d, x, 2.68, -11.9, 0.14, 0.23, 0.14);
      }
      box(wood, -6, 1.67, -11.83, 7, 0.16, 0.98);
      break;
    }
    case 'studio': {
      box(wood, 8.87, 0.68, -3, 2.9, 1.38, 1.85);
      box(0x424745, 8.85, 2, -3, 2.32, 1.22, 1.29);
      const reels = [];
      for (const x of [8.24, 9.51]) {
        const reel = new T.Group();
        reel.position.set(x, 2.98, -2.57);
        room.add(reel);
        const face = new T.Mesh(new T.CylinderGeometry(0.59, 0.59, 0.14, 24), brass);
        face.rotation.x = Math.PI / 2;
        reel.add(face);
        for (let i = 0; i < 5; i++) {
          const hole = new T.Mesh(round, finish(0x2a2420));
          hole.scale.set(0.246, 0.026, 0.246);
          hole.position.set(0.342 * Math.cos(i * 1.257), 0.342 * Math.sin(i * 1.257), 0.075);
          hole.rotation.x = Math.PI / 2;
          reel.add(hole);
        }
        reels.push(reel);
      }
      animate = (dt) => reels.forEach((reel) => (reel.rotation.z += dt * 2.8));
      box(0x231f1c, 8.7, 3.32, -12.37, 5.12, 3.6, 0.211);
      const card = label('REEL ONE', 8.7, 3.32, -12.22, 4.77, 3.21, '#f7d99a', '#30291f');
      display.add(card);
      for (const x of [4, 6.2, 8.4]) booth(x, 5.6, 2.14);
      break;
    }
    case 'motel': {
      block(5.87, 5.8, 5.17, 4.7);
      box(wood, 5.87, 0.47, 5.8, 5.17, 0.94, 4.7);
      box(linen, 5.87, 1, 5.8, 5.1, 0.48, 4.69);
      box(trim, 5.87, 1.26, 6.47, 5.07, 0.19, 3.24);
      for (const x of [4.9, 6.84]) oval(linen, x, 1.45, 4.43, 1.65, 0.55, 0.93);
      box(wood, 8.87, 1.21, -3, 2.76, 2.42, 1.42);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 3; j++) {
          box(dark, 7.94 + i * 0.62, 0.62 + j * 0.64, -2.24, 0.55, 0.49, 0.12);
          oval(brass, 7.94 + i * 0.62, 0.54 + j * 0.64, -2.11, 0.14, 0.28, 0.11);
        }
      const vacancy = label('VACANCY', 8.87, 2.95, -2.71, 3.38, 0.86, '#692d32', '#ffdcc0');
      display.add(vacancy);
      break;
    }
    case 'bank': {
      box(wood, 8.87, 0.71, -3, 3, 1.43, 1.87);
      cylinder(brass, 8.87, 1.95, -3, 0.107, 1.13, 0.107);
      cylinder(brass, 8.87, 1.47, -3, 0.73, 0.1, 0.73);
      oval(0x165d4f, 8.87, 2.61, -3, 1.48, 0.48, 0.77);
      box(linen, 8.87, 1.54, -2.55, 1.49, 0.17, 0.75);
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 4; j++) {
          box(brass, 6.78 + i * 0.82, 1.05 + j * 0.66, -12.45, 0.77, 0.59, 0.18);
          oval(0x2a2824, 6.78 + i * 0.82, 1.05 + j * 0.66, -12.31, 0.09, 0.09, 0.045);
        }
      booth(7.8, 5.19, 5.47);
      break;
    }
    default: {
      box(wood, 8.87, 1.27, -3, 2.96, 2.54, 1.49);
      for (let i = 0; i < 3; i++) {
        const x = 8.03 + i * 0.84;
        box(i === 1 ? 0x565943 : 0x9f5930, x, 3.06, -3, 0.716, 1.12, 0.75);
        box(dark, x, 2.88, -2.59, 0.59, 0.56, 0.14);
        box(brass, x, 3.11, -2.51, 0.15, 0.12, 0.04);
      }
      booth(7.8, 5.19, 5.47);
    }
  }
  flush();
  function sync() {
    display.visible = book.enabled(site.type);
    cue.material.color.setHex(display.visible ? 0xffffff : 0xf6d99c);
    if (site.type === 'motel') site.window.material.color.setHex(display.visible ? 0xffbb9f : 0x55403f);
  }
  sync();
  return {
    room,
    host,
    prop,
    boundaries,
    sync,
    animate: (dt) => {
      if (display.visible) animate(dt);
    },
    blocked: (p, r) => boundaries.some((b) => Math.abs(p.x - b.x) < b.w + r && Math.abs(p.z - b.z) < b.d + r),
  };
}
