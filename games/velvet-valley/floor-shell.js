import * as T from 'three';
import { panel, fabric, brass, walnut, dark, ink, paper } from './floor-decor.js';
import { surface } from './surfaces.js';

// Patterned silk folds and a scalloped valance share the hand-built cloth material.
export function curtain(m, x, y, z, w, h, color, swag = false) {
  const columns = Math.ceil(w * 3);
  const mesh = new T.PlaneGeometry(w, h, columns * 9, 12);
  const p = mesh.attributes.position;
  const rgb = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + 0.5,
      v = p.getY(i) / h + 0.5;
    const angle = u * columns * Math.PI * 2 + 0.18 * Math.sin(19 * u + v * 2);
    const r = (0.77 + 0.23 * Math.cos(angle)) * (0.72 + 0.28 * v);
    const dip = swag ? Math.sin(Math.PI * u * 3) ** 2 * 0.56 * (1 - v) : 0;
    p.setXYZ(
      i,
      p.getX(i),
      p.getY(i) - dip,
      Math.cos(angle) * (0.129 + 0.05 * (1 - v)) - 0.055 * Math.cos(angle * 2),
    );
    rgb.setXYZ(i, r, r, r);
  }
  mesh.setAttribute('color', rgb);
  mesh.computeVertexNormals();
  const velvet = fabric().clone();
  velvet.color.setHex(color);
  velvet.vertexColors = true;
  const sheet = new T.Mesh(mesh, velvet);
  sheet.receiveShadow = true;
  m.put(sheet, x, y, z);
}

function windowLight(m, x, y, z, width, height) {
  const face = panel(m.root, width, height, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#252744');
    sky.addColorStop(0.54, '#b16569');
    sky.addColorStop(0.72, '#d98e53');
    sky.addColorStop(1, '#2d3044');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f7c997';
    ctx.beginPath();
    ctx.arc(w * 0.76, h * 0.61, h * 0.1, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ['#815157', '#573745', '#332e42'][i];
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 5; x += 5)
        ctx.lineTo(
          x,
          h * (0.53 + 0.096 * i + 0.062 * Math.sin(0.016 * x + i * 5) + 0.066 * Math.sin(0.004 * x + i * 2)),
        );
      ctx.lineTo(w, h);
      ctx.fill();
    }
    for (let n = 0; n < 30; n++) {
      const x = (n * w) / 29,
        y = h * (0.87 - (0.27 * ((n * 33) % 17)) / 17);
      ctx.fillStyle = n % 3 ? '#242637' : '#2b2335';
      ctx.fillRect(x, y, w * 0.044, h - y);
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 16; j++)
          if ((i + n * 37 + j * 4) % 9 < 3) {
            ctx.fillStyle = (i + j + n) % 3 ? '#e2ae71' : '#df8370';
            ctx.fillRect(x + 4 + i * 12, y + 8 + j * 13, 6, 5);
          }
    }
    ctx.fillStyle = '#201d2e';
    for (const u of [0.12, 0.19, 0.82]) {
      const x = w * u,
        y = h * (0.22 + Math.sin(u * 17) * 0.085);
      ctx.fillRect(x - 2, y, 5, h - y);
      for (let n = 0; n < 8; n++) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((n * Math.PI) / 4);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(30, -22, 77, 8);
        ctx.quadraticCurveTo(29, -3, 0, 0);
        ctx.fill();
        ctx.restore();
      }
    }
  });
  m.put(face, x, y, z);
  for (const side of [-1, 1]) {
    m.box(walnut, x + (side * width) / 2, y, z + 0.06, 0.16, height + 0.3, 0.18);
    m.box(walnut, x, y + (side * height) / 2, z + 0.084, width + 0.36, 0.18, 0.238);
    m.box(ink, x + (side * width) / 6, y, z + 0.06, 0.091, height, 0.128);
  }
  for (let n = 0; n < 9; n++)
    m.box(0xaa896b, x, y + height / 2 - 0.18 - n * 0.162, z + 0.21, width, 0.046, 0.22, 0, 0.25);
  for (const dx of [-0.33, 0.33])
    m.box(0x4a352a, x + dx * width, y + height / 2 - 0.79, z + 0.31, 0.022, 1.5, 0.018);
}

function projection(m) {
  m.box(0x171921, 0, 3.76, -12.39, 13.2, 5.24, 0.39);
  const frame = panel(m.root, 12.58, 4.69, (ctx, w, h) => {
    const wash = ctx.createLinearGradient(0, 0, 0, h);
    wash.addColorStop(0, '#251f36');
    wash.addColorStop(0.4, '#8b4141');
    wash.addColorStop(1, '#fbb36e');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffc282';
    ctx.beginPath();
    ctx.arc(w * 0.76, h * 0.63, h * 0.316, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#110e15';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * (0.64 + i * 0.094));
      for (let x = 0; x <= w; x += 4)
        ctx.lineTo(
          x,
          h * (0.7 + i * 0.099 + 0.04 * Math.sin(x * 0.028 + i) + 0.065 * Math.cos(x * 0.012 - i)),
        );
      ctx.lineTo(w, h);
      ctx.fill();
    }
    ctx.fillStyle = '#fbd8a1';
    ctx.font = 'italic 78px Georgia,serif';
    ctx.fillText('Night Shift', 98, h * 0.52);
    ctx.font = 'bold 18px Georgia,serif';
    ctx.fillText('B E L L    P I C T U R E S', 106, h * 0.26);
    ctx.font = '20px monospace';
    ctx.fillText('WORK PRINT     02 / 77', 664, h * 0.935);
    for (let i = 0; i < 11; i++) {
      ctx.fillStyle = '#f3bb784d';
      ctx.fillRect(21 + i * 92, 0, i % 2 ? 0.4 : 1.1, h);
    }
  });
  m.put(frame, 0, 3.76, -12.18);
}

const palettes = {
  club2: [0x532034, 0x31141e, 0xffbc75],
  club3: [0xa95752, 0x755550, 0xffbf89],
  studio2: [0x34595a, 0x423a3c, 0xffb571],
  bank2: [0x526459, 0xbea785, 0xffd69b],
  motel2: [0x47686b, 0x955543, 0xffb970],
  range2: [0x936047, 0x975435, 0xffc878],
};

function drawRug(m, width, depth, tint) {
  // Keep the entire weave below the actors' contact shadows at .017.
  m.box(tint, 0, 0.001, 0.6, width, 0.009, depth, 0, 0, 0, fabric());
  for (const side of [-1, 1]) {
    for (const t of [0.12, 0.29]) {
      m.box(0xc5905a, side * (width * 0.5 - t), 0.008, 0.6, 0.043, 0.004, depth - 2 * t);
      m.box(0xc5905a, 0, 0.008, 0.6 + side * (depth * 0.5 - t), width - 2 * t, 0.004, 0.043);
    }
  }
}

export function shell(m, plan) {
  const theatre = plan.key === 'club2';
  const ceiling = theatre ? 8.4 : 6.87;
  const { box, gold, glow, round, root, at, label } = m;
  const [walls, carpet, light] = palettes[plan.key];
  const plaster = surface('plaster', walls, 4, 1);
  const wood = surface('wood', theatre ? 0x52282b : 0x865139, 4, 1);
  const floor = surface(theatre ? 'wood' : 'floor', theatre ? 0x5c3430 : 0xbeaa87, 5, 5);
  box(floor, 0, -0.168, 0, 25.6, 0.33, 25.6);
  const roof = new T.Mesh(
    new T.PlaneGeometry(25.95, 25.95),
    surface('plaster', theatre ? 0x331a29 : 0x977b62, 4, 4),
  );
  roof.rotation.x = Math.PI / 2;
  roof.position.y = ceiling;
  root.add(roof);
  drawRug(m, theatre ? 22.74 : 16.65, theatre ? 20.96 : 13.95, carpet);
  for (let i = 0; i < 4; i++) {
    at(0, 0, (i * Math.PI) / 2);
    box(plaster, 0, ceiling / 2, -12.84, 25.81, ceiling, 0.28);
    box(wood, 0, 0.954, -12.61, 25.3, 1.91, 0.13);
    box(walnut, 0, 0.17, -12.5, 25.28, 0.34, 0.14);
    gold(0, 1.97, -12.49, 25.4, 0.082, 0.091);
    for (let n = -7; n <= 7; n++) box(dark, n * 1.68, 0.975, -12.498, 0.065, 1.89, 0.078);
    box(dark, 0, ceiling - 0.34, -12.3, 25.05, 0.32, 0.73);
    gold(0, ceiling - 0.51, -12.04, 25.02, 0.075, 0.08);
    glow(light, 0, ceiling - 0.208, -11.96, 24.02, 0.063, 0.04);
    if (i === 1 || i === 3) {
      for (const x of [-10.55, -4.2, 4.2, 10.55]) {
        box(dark, x, 3.71, -12.52, 0.615, 1.75, 0.212);
        m.shape('taper', 0xcb864d, x, 3.8, -12.22, 0.839, 1.06, 0.839, 0, Math.PI);
        glow(light, x, 4.246, -12.16, 0.68, 0.16, 0.55);
        gold(x, 3.479, -12.085, 0.11, 1.367, 0.099);
      }
      if (!theatre && plan.type !== 'studio') windowLight(m, 0, 3.77, -12.36, 6.47, 3.23);
    }
  }
  at();
  // Distinct wall treatment and sightlines for each venue.
  if (plan.key === 'studio2') projection(m);
  else if (plan.key === 'motel2') {
    windowLight(m, -5.3, 3.52, -12.31, 10.52, 4.15);
    for (const x of [-10.5, 0.01]) curtain(m, x, 3.02, -11.94, 1.96, 5.92, 0xb47148);
  } else if (!theatre) {
    label(plan.name.toUpperCase(), 0, 5.64, -12.44, 8.7, 1.287, '#38282a', '#f8d099');
    for (const sign of [-1, 1]) {
      gold(sign * 7.89, 5.64, -12.4, 6.08, 0.08, 0.076);
      m.oval(brass, sign * 4.665, 5.64, -12.4, 0.263, 0.263, 0.14);
    }
  }
  if (!theatre) {
    const shade = surface('wood', 0xbd7c52);
    for (const x of [-6, 6])
      for (const z of [-5.1, 4.8]) {
        round(dark, x, ceiling - 0.45, z, 0.07, 0.9, 0.07);
        round(shade, x, ceiling - 0.99, z, 1.9, 0.59, 1.9);
        round(brass, x, ceiling - 1.29, z, 1.91, 0.065, 1.91);
        m.pearl(light, x, ceiling - 1.35, z, 0.43);
      }
  }
  const wash = new T.PointLight(light, theatre ? 56 : 146, 23, 1.5);
  wash.position.set(theatre ? 3.9 : 0, 5.45, theatre ? 5.3 : 1.32);
  root.add(wash);
  const fill = new T.PointLight(theatre ? 0xf14e60 : 0xffd5b6, theatre ? 46 : 65, 20, 1.61);
  fill.position.set(-5.42, 4.12, theatre ? -1.47 : -6.4);
  root.add(fill);
}
