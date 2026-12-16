import * as T from 'three';
import { curtain } from './floor-shell.js';
import { brass, walnut, dark, paper, ink, lamp, panel } from './floor-decor.js';
import { surface } from './surfaces.js';

function marquee(m) {
  const face = panel(m.root, 10.95, 2.05, (ctx, w, h) => {
    ctx.fillStyle = '#2a1022';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e9aa57';
    for (const d of [4, 11]) {
      ctx.lineWidth = d === 4 ? 3 : 1;
      ctx.strokeRect(d, d, w - 2 * d, h - 2 * d);
    }
    for (const x of [108, w - 108]) {
      ctx.fillStyle = '#ebb871';
      for (let i = 0; i < 16; i++) {
        ctx.save();
        ctx.translate(x, h / 2);
        ctx.rotate((i * Math.PI) / 8);
        ctx.beginPath();
        ctx.moveTo(-2, 15);
        ctx.lineTo(0, i % 2 ? 43 : 67);
        ctx.lineTo(2, 15);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#fff3ca';
      ctx.beginPath();
      ctx.arc(x, h / 2, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowColor = '#ff8539';
    ctx.shadowBlur = 12;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd494';
    ctx.font = 'bold 19px Georgia,serif';
    ctx.fillText('S T A R L I G H T    •    1 9 7 7', w / 2, 49);
    ctx.font = 'italic 94px Georgia,serif';
    ctx.fillStyle = '#fff0c7';
    ctx.fillText('The Satin Room', w / 2, 145, 659);
  });
  m.put(face, 0, 5.761, -10.67);
}

function proscenium(m) {
  const { box, round, gold, pearl, glow } = m;
  const lacquer = surface('wood', 0x84352c, 5, 2);
  const lens = new T.MeshBasicMaterial({ color: 0xffc08c, toneMapped: false });
  curtain(m, 0, 4.25, -11.4, 24.7, 8.3, 0x6c142d);
  curtain(m, 0, 7.872, -9.6, 20.2, 1.03, 0xa72a42, true);
  marquee(m);
  for (const side of [-1, 1]) {
    curtain(m, side * 10.38, 4.22, -5.32, 3.68, 8.24, 0xa92441);
    box(lacquer, side * 8.63, 3.92, -4.91, 1.15, 7.83, 1.16);
    for (let i = 0; i < 5; i++) {
      round(brass, side * (8.16 + i * 0.236), 4.03, -4.335, 0.187, 7.99, 0.187);
      box(dark, side * 8.62, 0.26 + i * 0.183, -4.91, 1.74 - i * 0.1, 0.178, 1.61 - i * 0.064);
    }
    for (let i = 0; i < 12; i++) pearl(0xffdf9f, side * 8.64, 1.2 + i * 0.496, -4.213, 0.136);
    for (let i = 0; i < 4; i++) {
      const x = side * (7.94 - i * 0.256),
        y = 6.8 + i * 0.229;
      box(walnut, x, y, -4.26, 2.09, 0.212, 0.325);
      gold(x, y - 0.11, -4.082, 2.106, 0.055, 0.06);
    }
    for (let n = 0; n < 7; n++) {
      const k = 2.65 + n * 0.84;
      pearl(0xffdfa3, side * k, 0.63, -4.362, 0.157);
      round(ink, side * k, 1.03, -4.69, 0.176, 0.139, 0.176);
      pearl(0xffdfa3, side * k, 1.136, -4.68, 0.135);
    }
    gold(side * 2.206, 0.85, -1.01, 0.063, 0.132, 6.73);
    gold(side * 2.206, 0.25, -1.01, 0.063, 0.055, 6.73);
    for (let n = 0; n < 11; n++) pearl(0xffb771, side * 2.243, 0.578, -4.04 + n * 0.61, 0.131);
    gold(side * 2.04, 0.958, -1.134, 0.058, 0.014, 6.99);
    const x = side * 5.17;
    // Raked Fresnels on floor yokes, behind the two dancers.
    box(ink, x, 1.039, -9.68, 1.02, 0.16, 0.87);
    for (const edge of [-1, 1]) {
      box(ink, x + edge * 0.391, 1.36, -9.68, 0.104, 0.67, 0.153);
      round(brass, x + edge * 0.449, 1.56, -9.68, 0.17, 0.024, 0.17, 0, 0, Math.PI / 2);
    }
    round(ink, x, 1.56, -9.68, 0.706, 0.854, 0.706, 0, 0.99);
    round(brass, x, 1.791, -9.328, 0.758, 0.088, 0.758, 0, 0.99);
    round(ink, x, 1.823, -9.28, 0.711, 0.055, 0.711, 0, 0.99);
    round(lens, x, 1.844, -9.248, 0.563, 0.039, 0.563, 0, 0.99);
    for (const edge of [-1, 1])
      box(ink, x + edge * 0.421, 1.908, -9.15, 0.06, 0.593, 0.457, edge * 0.39, -0.575);
  }
  box(lacquer, 0, 0.477, -7.46, 16.6, 0.946, 6.12);
  box(lacquer, 0, 0.477, -1.01, 4.4, 0.946, 6.78);
  box(0x562131, 0, 0.955, -1.086, 3.97, 0.008, 7.05);
  gold(0, 0.85, -4.394, 16.87, 0.132, 0.055);
  gold(0, 0.25, -4.394, 16.87, 0.055, 0.055);
  round(0x632536, 0, 0.478, 2.37, 4.4, 0.958, 2.06);
  round(brass, 0, 0.85, 2.37, 4.46, 0.132, 2.13);
  round(brass, 0, 0.25, 2.37, 4.46, 0.055, 2.13);
  for (let n = 0; n <= 10; n++) {
    const a = (n * Math.PI) / 10;
    pearl(0xffcc8d, 2.21 * Math.cos(a), 0.578, 2.37 + 1.033 * Math.sin(a), 0.139);
  }

  for (const z of [-4.66, -0.2]) {
    box(ink, 0, 8.2, z, 24.74, 0.218, 0.37);
    gold(0, 8.07, z + 0.18, 22.81, 0.048, 0.044);
  }
  for (const x of [-4.1, 0, 4.1]) {
    round(ink, x, 7.961, -0.2, 0.108, 0.5, 0.108);
    round(ink, x, 7.7, -0.2, 0.61, 0.829, 0.61, 0, x === 0 ? 0.24 : 0.68);
    round(brass, x, 7.46, -0.2 - (x ? 0.19 : 0.09), 0.662, 0.094, 0.662, 0, x === 0 ? 0.24 : 0.68);
    pearl(x === 0 ? 0xffdead : 0xffa679, x, 7.327, -0.2 - (x ? 0.24 : 0.112), 0.401);
  }
  for (const side of [-1, 1]) glow(0xf4934b, side * 7.1, 7.99, -4.46, 2.8, 0.063, 0.073);
}

function consoleDesk(m) {
  const { box, gold, round, glow, label } = m;
  box(dark, 0, 0.75, 0, 2.51, 1.45, 1.02);
  box(ink, 0, 1.53, 0, 2.76, 0.23, 1.14);
  for (const side of [-1, 1]) {
    box(walnut, side * 1.36, 1.59, 0, 0.113, 0.34, 1.175);
    gold(side * 1.36, 1.778, 0, 0.092, 0.023, 1.154);
  }
  for (let i = 0; i < 11; i++) {
    const x = (i - 5) * 0.221;
    box(0x756956, x, 1.659, 0.176, 0.024, 0.014, 0.48);
    box(paper, x, 1.702, 0.035 + (i % 4) * 0.095, 0.127, 0.068, 0.093);
    round(i % 2 ? 0xc57e4b : 0x596a64, x, 1.712, -0.22, 0.127, 0.139, 0.127);
    glow([0xff6164, 0x93f2ce, 0xffca71][i % 3], x, 1.669, -0.425, 0.097, 0.023, 0.061);
  }
  gold(0, 0.255, 0.525, 2.45, 0.08, 0.042);
  label('LIGHTS   /   SOUND', 0, 1.051, 0.526, 2.17, 0.352, '#151c24', '#f4c380');
}

function bar(m) {
  m.box(dark, 0, 0.823, 0, 8.13, 1.613, 1.183);
  for (let i = -22; i <= 22; i++)
    m.round(i % 2 ? walnut : 0x7e513e, i * 0.178, 0.846, -0.598, 0.143, 1.54, 0.115);
  m.gold(0, 0.313, -0.739, 8.08, 0.113, 0.091);
  m.gold(0, 1.58, -0.63, 8.24, 0.109, 0.09);
  m.soft(0xc39e7b, 0, 1.73, 0, 8.36, 0.19, 1.39);
  m.box(ink, 0, 1.85, 0, 3.83, 0.058, 0.537);
  for (let n = 0; n < 5; n++) drink(m, -1.32 + 0.544 * n, 1.89, -0.101);
  for (const x of [-3.4, 3.4]) lamp(m, x, 1.83, 0, 0.71, 0xcb8545);
}

function drink(m, x, y, z) {
  m.round(0xdca96b, x, y + 0.019, z, 0.224, 0.036, 0.224);
  m.round(brass, x, y + 0.13, z, 0.034, 0.246, 0.034);
  m.shape('taper', 0xb9613e, x, y + 0.306, z, 0.237, 0.212, 0.237, 0, Math.PI);
  m.round(paper, x, y + 0.42, z, 0.23, 0.021, 0.23);
}

function backBar(m) {
  m.box(0x41232c, 0, 2.39, 0, 8.48, 4.78, 0.312);
  for (let i = 0; i < 4; i++) {
    const y = 1.14 + i * 1.07;
    m.box(walnut, 0, y, 0.264, 8.37, 0.132, 0.589);
    m.glow(0xffc680, 0, y + 0.063, 0.542, 8.12, 0.032, 0.047);
    for (let j = 0; j < 13; j++) {
      const x = -3.65 + j * 0.61,
        k = i * 13 + j,
        height = 0.474 + ((k * 17) % 5) * 0.048;
      const tint = [0x355045, 0x6a3520, 0x904924, 0x46585b, 0x7d303b][k % 5];
      m.round(tint, x, y + 0.089 + height / 2, 0.304, 0.261, height, 0.261);
      m.round(tint, x, y + 0.128 + height, 0.304, 0.111, 0.231, 0.111);
      m.round(brass, x, y + 0.256 + height, 0.304, 0.132, 0.066, 0.132);
      m.round(k % 2 ? paper : 0xb88c59, x, y + 0.309, 0.304, 0.269, 0.207, 0.269);
    }
  }
  m.label('STARLIGHT   •   BAR', 0, 5.36, 0.194, 6, 0.862);
}

export function clubPiece(m, piece) {
  const { kind } = piece;
  switch (kind) {
    case 'stage':
      m.at();
      proscenium(m);
      break;
    case 'runway':
    case 'apron':
      break;
    case 'console':
      consoleDesk(m);
      break;
    case 'bar':
      bar(m);
      break;
    case 'shelves':
      backBar(m);
      break;
    case 'cabaret':
      m.round(ink, 0, 0.078, 0, 1.38, 0.149, 1.38);
      m.round(brass, 0, 0.647, 0, 0.182, 1.26, 0.182);
      m.round(brass, 0, 1.216, 0, 1.995, 0.164, 1.995);
      m.round(walnut, 0, 1.317, 0, 1.946, 0.061, 1.946);
      lamp(m, 0, 1.35, 0, 0.68);
      drink(m, 0.475, 1.357, 0.328);
      drink(m, -0.58, 1.357, -0.309);
      break;
    default:
      return false;
  }
  return true;
}
