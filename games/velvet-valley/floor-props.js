import * as T from 'three';
import { decorators, brass, walnut, dark, paper, ink, notebook, mug, lamp } from './floor-decor.js';
import { surface } from './surfaces.js';

const clothes = [0x813c39, 0xbd9148, 0x5e7277, 0x66545d, 0x347270, 0xd47851, 0x994e69, 0xdfbc89];

function desk(m, w, d) {
  const wood = surface('wood', 0x926240, 2, 1);
  m.box(walnut, 0, 0.767, 0, w - 0.26, 1.438, d - 0.251);
  m.box(dark, 0, 0.196, 0, w - 0.071, 0.247, d - 0.084);
  m.box(wood, 0, 1.485, 0, w, 0.148, d);
  m.box(wood, 0, 0.889, d / 2 - 0.09, w - 0.377, 1, 0.09);
  m.gold(0, 1.399, d / 2 - 0.054, w - 0.19, 0.069, 0.072);
  for (const side of [-1, 1]) {
    m.gold(side * (w * 0.5 - 0.304), 0.856, d / 2 - 0.037, 0.045, 1.06, 0.046);
    m.box(walnut, side * (w * 0.5 - 0.125), 0.748, 0, 0.176, 1.449, d - 0.12);
  }
}

function vanity(m, w) {
  desk(m, w, 1.8);
  const mirror = new T.MeshStandardMaterial({
    color: 0x8ba2a0,
    roughness: 0.18,
    metalness: 0.89,
    emissive: 0x212c30,
  });
  m.box(dark, 0, 3.21, -0.82, w - 0.34, 3.63, 0.263);
  m.box(mirror, 0, 3.19, -0.662, w - 1.38, 2.83, 0.056);
  for (const s of [-1, 1]) {
    m.gold(s * (w / 2 - 0.67), 3.2, -0.58, 0.086, 2.99, 0.065);
    m.gold(0, 3.2 + s * 1.44, -0.58, w - 1.27, 0.082, 0.065);
    for (let i = 0; i < 6; i++) m.pearl(0xffdb94, s * (w * 0.5 - 0.401), 1.928 + i * 0.506, -0.577, 0.226);
    for (let i = 0; i < 10; i++) m.pearl(0xffdc97, ((i + 0.5) / 10 - 0.5) * (w - 1.29), 4.851, -0.552, 0.211);
    for (let i = 0; i < 7; i++) {
      const x = s * (w * 0.5 - 1.88 + 0.198 * i),
        h = 0.19 + ((i + 2) % 5) * 0.063;
      m.round(clothes[(i + 2) % 8], x, 1.56 + h / 2, -0.157, 0.156, h, 0.156);
      m.round(i % 2 ? ink : brass, x, 1.612 + h, -0.157, 0.094, 0.089, 0.094);
    }
    m.round(paper, s * 0.923, 1.619, 0.31, 0.519, 0.124, 0.519);
    m.round(brass, s * 0.923, 1.698, 0.31, 0.571, 0.048, 0.571);
  }
  m.box(0x913e46, 0.01, 1.63, 0.178, 0.65, 0.092, 0.616, -0.21);
  m.box(0xe5d0bd, 0.014, 1.692, 0.187, 0.551, 0.064, 0.518, -0.21);
}

function lockers(m, w) {
  m.box(0x24373c, 0, 2.42, 0, w, 4.8, 2.19);
  for (let i = 0; i < 5; i++) {
    const x = ((i - 2) * w) / 5;
    m.box(0x4c6966, x, 2.42, 1.146, w / 5 - 0.053, 4.6, 0.096);
    for (const n of [0, 1, 2, 3]) {
      m.box(ink, x, 4.36 - n * 0.118, 1.205, 0.848, 0.066, 0.038);
      m.box(ink, x, 0.846 - n * 0.118, 1.205, 0.848, 0.066, 0.038);
    }
    m.box(brass, x, 3.524, 1.216, 0.666, 0.362, 0.045);
    m.label('0' + (i + 5), x, 3.524, 1.253, 0.562, 0.294, '#f2cf96', '#383332');
    m.round(ink, x - 0.426, 2.16, 1.298, 0.175, 0.702, 0.175);
    m.round(brass, x - 0.426, 2.352, 1.413, 0.131, 0.115, 0.131, 0, Math.PI / 2);
  }
}

function clothesRail(m, w) {
  m.box(walnut, 0, 0.152, 0, w, 0.279, 1.28);
  m.round(brass, 0, 3.914, 0, 0.11, w - 0.13, 0.11, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    m.round(brass, s * (w * 0.5 - 0.207), 2.071, 0, 0.108, 3.826, 0.108);
    m.oval(brass, s * (w * 0.5 - 0.207), 4.02, 0, 0.24, 0.24, 0.24);
  }
  const count = Math.ceil((w - 1.31) / 0.44);
  for (let n = 0; n < count; n++) {
    const x = (n / (count - 1) - 0.5) * (w - 1.34);
    const color = clothes[(n * 3) % 8];
    const angle = 1.17 + Math.sin(n * 2.61) * 0.207;
    const length = 1.61 + (n % 3) * 0.29;
    m.shape('ring', brass, x, 3.84, 0, 0.281, 0.295, 0.39, Math.PI / 2);
    m.round(brass, x, 3.586, 0, 0.03, 0.34, 0.03);
    m.pad(color, x, 3.147 - length / 2, 0, 1.072, length, 0.267, angle);
    m.oval(color, x, 3.123, 0, 1.215, 0.65, 0.318, angle);
    m.pad(color, x - 0.163, 2.535, 0.517, 0.32, 1.424, 0.276, angle, 0, -0.091);
    m.pad(color, x + 0.17, 2.535, -0.517, 0.31, 1.424, 0.276, angle, 0, 0.091);
    m.box(0xffe5be, x - 0.205, 2.9, 0.65, 0.207, 0.283, 0.048, 0.184);
  }
}

function dressForm(m, color) {
  m.round(walnut, 0, 0.121, 0, 1.54, 0.244, 1.54);
  m.round(brass, 0, 1.544, 0, 0.092, 2.945, 0.092);
  m.shape('taper', color, 0, 1.138, 0, 1.341, 1.244, 1.186);
  m.oval(color, 0, 1.71, 0, 1.022, 0.699, 0.703);
  m.shape('taper', color, 0, 2.16, 0, 1.16, 0.946, 0.72, 0, Math.PI);
  m.oval(color, 0, 2.564, 0, 1.337, 0.501, 0.629);
  m.round(brass, 0, 1.844, 0, 0.871, 0.121, 0.642);
  m.round(paper, 0, 2.848, 0, 0.375, 0.427, 0.375);
  m.oval(brass, 0, 3.117, 0, 0.296, 0.208, 0.296);
  for (const s of [-1, 1]) m.pad(paper, s * 0.158, 2.472, 0.321, 0.182, 0.511, 0.064, 0, 0, -s * 0.46);
}

function sewingMachine(m) {
  m.soft(ink, 0, 1.612, 0, 1.87, 0.104, 0.868);
  m.soft(ink, 0.541, 2.158, 0, 0.51, 1.02, 0.588);
  m.soft(ink, 0.062, 2.55, 0, 1.49, 0.36, 0.58);
  m.soft(ink, -0.62, 2.38, 0, 0.32, 0.632, 0.48);
  m.oval(brass, 0.039, 2.568, 0.309, 0.266, 0.165, 0.051);
  m.round(brass, -0.652, 1.889, 0, 0.053, 0.478, 0.053);
  m.shape('ring', brass, 0.928, 2.311, 0, 0.804, 0.804, 1.18, Math.PI / 2);
  m.round(0xaa584e, 0.19, 2.839, 0, 0.207, 0.311, 0.207);
  for (let i = 0; i < 4; i++)
    m.soft(clothes[i], -2.264, 1.639 + 0.132 * i, 0, 1.481, 0.162, 1.28, 0.047 * (i % 2));
  m.box(0xf0c287, 0, 1.574, 0.913, 6.646, 0.035, 0.126);
  for (let i = -20; i <= 20; i++) m.box(ink, 0.159 * i, 1.597, 0.927, 0.016, 0.011, i % 5 ? 0.053 : 0.097);
}

function storage(m, w, d, kind) {
  const filing = kind === 'files';
  m.box(filing ? 0x4a524f : dark, 0, 2.42, -d * 0.41, w, 4.831, d * 0.17);
  for (const s of [-1, 1]) m.box(walnut, s * (w * 0.5 - 0.074), 2.42, 0, 0.14, 4.83, d);
  for (let j = 0; j <= 4; j++) {
    const y = 0.14 + j * 1.148;
    m.box(filing ? ink : walnut, 0, y, 0, w - 0.052, 0.144, d);
    if (j === 4) continue;
    if (filing) {
      for (let i = -2; i <= 2; i++) {
        const x = (i * (w - 0.328)) / 5;
        m.box(0x596562, x, y + 0.583, 0.157, (w - 0.498) / 5, 0.995, d - 0.35);
        m.box(brass, x, y + 0.772, d / 2, 0.713, 0.275, 0.089);
        m.box(paper, x, y + 0.774, d / 2 + 0.054, 0.606, 0.191, 0.03);
        m.box(ink, x, y + 0.793, d / 2 + 0.077, 0.402, 0.025, 0.013);
        m.gold(x, y + 0.411, d / 2 + 0.065, 0.698, 0.081, 0.184);
      }
    } else if (kind === 'archive') {
      for (let i = -3; i <= 3; i++) {
        const x = i * 1.209;
        for (let n = 0; n < ((i + 4 + j) % 3) + 2; n++) {
          m.round((n + j) % 2 ? 0x77695c : 0x8b8882, x, y + 0.192 + n * 0.242, 0.084, 1.057, 0.223, 1.057);
          m.box((i + j) % 2 ? paper : 0x9c502f, x, y + 0.194 + n * 0.242, 0.606, 0.526, 0.128, 0.036);
        }
      }
    } else {
      for (let i = -7; i <= 7; i++) {
        const x = i * 0.572;
        m.round(clothes[(i + 8 + j * 3) % 8], x, y + 0.385, 0, 0.542, d * 0.94, 0.536, 0, Math.PI / 2);
        m.round(0x62392b, x, y + 0.385, d * 0.473, 0.159, 0.03, 0.159, 0, Math.PI / 2);
      }
    }
  }
}

function reel(m, x, y, z, animations) {
  const spindle = new T.Group();
  m.put(spindle, x, y, z);
  const r = decorators(spindle);
  r.round(0x272227, 0, 0, -0.087, 1.01, 0.158, 1.01, 0, Math.PI / 2);
  r.round(0xc3b3a1, 0, 0, 0, 1.15, 0.071, 1.15, 0, Math.PI / 2);
  for (let i = 0; i < 5; i++)
    r.round(
      ink,
      0.341 * Math.sin(i * 1.257),
      0.341 * Math.cos(i * 1.257),
      0.037,
      0.287,
      0.051,
      0.287,
      0,
      Math.PI / 2,
    );
  r.round(brass, 0, 0, 0.069, 0.193, 0.105, 0.193, 0, Math.PI / 2);
  r.flush();
  animations.push((time) => {
    spindle.rotation.z = -time * 1.324;
  });
}

function moviola(m, animations) {
  m.soft(0x2e474c, 0, 2.43, -0.282, 2.572, 1.726, 1.257);
  m.soft(ink, 0, 2.43, 0.353, 1.871, 1.18, 0.149);
  m.soft(0x9fb39e, 0, 2.43, 0.425, 1.657, 1.054, 0.106);
  for (let i = -3; i <= 3; i++) m.box(0x788978, 0, 2.43 + i * 0.131, 0.486, 1.514, 0.014, 0.012);
  for (const s of [-1, 1]) {
    reel(m, s * 0.72, 3.779, -0.15, animations);
    m.round(brass, s * 1.103, 2.283, 0.379, 0.171, 0.149, 0.171, 0, Math.PI / 2);
    m.round(0x69645d, s * 1.907, 1.687, -0.186, 0.934, 0.241, 0.934);
  }
  for (let i = -4; i <= 4; i++) m.box(i % 2 ? paper : 0x853928, i * 0.207, 1.653, 0.899, 0.146, 0.161, 0.279);
}

// A pair of hand-cranked rewinds and a hinged tape splicer. The work print
// passes between the two hubs and over the illuminated registration gate.
function spliceBench(m) {
  m.soft(0x294240, 0, 1.685, 0, 3.41, 0.248, 1.531);
  m.soft(0x5e7371, 0, 1.848, 0, 3.303, 0.113, 1.468);
  for (const side of [-1, 1]) {
    const x = side * 1.081;
    m.round(ink, x, 1.969, -0.061, 1.026, 0.156, 1.026);
    m.round(0xd9c6a7, x, 2.076, -0.061, 1.098, 0.072, 1.098);
    for (let i = 0; i < 5; i++)
      m.round(
        0x393330,
        x + 0.346 * Math.sin(1.257 * i),
        2.117,
        -0.061 + 0.346 * Math.cos(1.257 * i),
        0.251,
        0.025,
        0.251,
      );
    m.round(brass, x, 2.172, -0.061, 0.152, 0.169, 0.152);
    m.box(ink, x + side * 0.152, 2.277, -0.061, 0.445, 0.061, 0.072);
    m.round(0xb85c36, x + side * 0.343, 2.36, -0.061, 0.098, 0.143, 0.098);
    m.round(brass, side * 0.48, 2.015, 0.356, 0.133, 0.227, 0.133);
    m.box(0xa5aea3, side * 0.851, 1.7, 0.805, 0.835, 0.123, 0.109);
  }
  m.glow(0xffe7c0, 0, 1.972, 0.361, 0.833, 0.081, 0.424);
  m.box(0x3f2027, 0, 2.042, 0.376, 2.043, 0.139, 0.017);
  for (let i = -6; i <= 6; i++) m.box(0x976455, i * 0.138, 2.04, 0.39, 0.123, 0.091, 0.009);
  m.box(ink, 0, 2.043, -0.14, 0.088, 0.089, 0.688);
  m.soft(0x852a21, 0, 2.248, 0.002, 0.102, 0.111, 0.91, 0, -0.667);
  m.soft(0xbb694c, 0, 2.556, 0.392, 0.159, 0.179, 0.318, 0, -0.667);
}

export function tableDetails(m, plan) {
  if (plan.key === 'club3') {
    // Pearl keeps the cast's paperwork in the ribboned hatbox.
    m.round(0x733042, -1.12, 1.329, -0.09, 1.526, 0.813, 1.526);
    m.round(0xb65c6e, -1.12, 1.791, -0.09, 1.609, 0.192, 1.609);
    m.round(brass, -1.12, 1.711, -0.09, 1.624, 0.044, 1.624);
    m.round(0xdeb573, -1.12, 1.159, -0.09, 1.543, 0.133, 1.543);
    m.box(paper, -1.12, 1.443, 0.672, 0.579, 0.222, 0.039);
    m.label('PEARL', -1.12, 1.443, 0.697, 0.559, 0.202, '#edd3ae', '#562b28');
    notebook(m, 0.828, 0.922, -0.208);
    mug(m, 1.804, 0.922, 0.359);
  } else if (plan.key === 'motel2') {
    // Lou's open portable tape deck and its two VU meters.
    m.soft(dark, -0.742, 1.19, -0.031, 2.457, 0.538, 1.613);
    m.box(0xb6af9e, -0.742, 1.465, -0.031, 2.343, 0.095, 1.492);
    for (const x of [-1.26, -0.224]) {
      m.round(ink, x, 1.613, -0.219, 0.854, 0.176, 0.854);
      m.round(brass, x, 1.712, -0.219, 0.872, 0.039, 0.872);
      for (let i = 0; i < 3; i++)
        m.round(
          ink,
          x + 0.23 * Math.sin(i * 2.095),
          1.744,
          -0.219 + 0.23 * Math.cos(i * 2.095),
          0.252,
          0.035,
          0.252,
        );
      m.round(paper, x, 1.764, -0.219, 0.162, 0.093, 0.162);
      m.box(ink, x, 1.574, 0.437, 0.49, 0.11, 0.321);
      m.glow(0xffcb79, x, 1.638, 0.437, 0.413, 0.021, 0.266);
      m.box(ink, x, 1.654, 0.437, 0.017, 0.01, 0.185, -0.377);
    }
    m.box(0x514537, -0.742, 1.241, 0.775, 2.143, 0.258, 0.062);
    for (let i = -3; i <= 3; i++)
      m.box(i === 3 ? 0xad3939 : paper, -0.74 + i * 0.193, 1.243, 0.837, 0.151, 0.154, 0.114);
    notebook(m, 1.317, 0.922, -0.117);
  } else {
    notebook(m, -0.74, 0.922, -0.07);
    mug(m, 0.786, 0.922, 0.329);
  }
}

function typewriter(m) {
  m.soft(ink, 0, 1.739, -0.219, 1.937, 0.419, 1.223);
  m.soft(ink, 0, 1.913, 0.196, 1.734, 0.32, 0.646);
  m.round(0x131519, 0, 2.132, -0.099, 0.215, 2.038, 0.215, 0, 0, Math.PI / 2);
  m.box(paper, 0, 2.577, -0.188, 1.226, 0.977, 0.051, 0, -0.14);
  for (let i = 0; i < 8; i++)
    m.box(0x4b3a2f, 0, 2.83 - i * 0.059, -0.097 + i * 0.008, 0.847 - (i % 2) * 0.136, 0.018, 0.01);
  for (let j = 0; j < 3; j++)
    for (let i = -5; i <= 5; i++) m.round(0xddc49e, i * 0.138, 2.087, 0.069 + j * 0.145, 0.117, 0.073, 0.117);
  m.box(paper, 0, 2.031, 0.557, 0.951, 0.083, 0.098);
}

function telephone(m) {
  m.soft(0xb97748, 0, 1.797, 0.007, 1.398, 0.465, 1.239);
  m.round(0xb29d76, 0, 2.04, 0.171, 0.698, 0.04, 0.698);
  for (let i = 0; i < 10; i++)
    m.round(
      0x2e231e,
      0.277 * Math.sin(0.628 * i),
      2.073,
      0.171 + 0.277 * Math.cos(0.628 * i),
      0.104,
      0.027,
      0.104,
    );
  m.soft(0x333333, 0, 2.216, -0.352, 1.514, 0.207, 0.283);
  for (const side of [-1, 1]) m.oval(ink, 0.665 * side, 2.163, -0.357, 0.404, 0.371, 0.384);
  for (let k = 0; k < 16; k++)
    m.shape('ring', ink, -0.925, 2.054 - k * 0.03, -0.38 + k * 0.056, 0.155, 0.145, 0.43, 0, 0.56);
}

function bed(m, w, d) {
  m.box(walnut, 0, 0.428, 0, w, 0.827, d);
  m.pad(0x9a573e, 0, 1.771, -d / 2, w, 3.536, 0.371);
  for (let i = -4; i <= 4; i++)
    for (let j = 0; j < 2; j++)
      m.oval(brass, i * 0.742, 2.104 + j * 0.776, -d / 2 + 0.181, 0.128, 0.137, 0.053);
  m.pad(paper, 0, 1.066, 0, w, 0.572, d - 0.35);
  for (const side of [-1, 1])
    m.pad(0xf0dec6, side * 1.719, 1.577, -2.735, 2.933, 0.591, 1.504, side * 0.045, 0.175);
  m.pad(0x618182, 0, 1.327, 0.971, w + 0.08, 0.307, d - 1.96);
  m.pad(0xbcc9b8, 0, 1.502, -1.576, w + 0.074, 0.218, 0.897);
  for (let i = -6; i <= 6; i++) m.box(0xacb694, i * 0.537, 1.485, 0.781, 0.022, 0.016, 4.799);
  m.pad(0xb05e37, 0, 1.538, 2.874, w + 0.119, 0.174, 1.258);
}

export function dressProp(m, p, animations) {
  const w = p.width,
    d = p.depth;
  switch (p.kind) {
    case 'vanity':
      vanity(m, w);
      break;
    case 'lockers':
      lockers(m, w);
      break;
    case 'rack':
      clothesRail(m, w);
      break;
    case 'mannequin':
      dressForm(m, p.x < 5 ? 0xd2a568 : 0x983e58);
      break;
    case 'files':
    case 'bolts':
    case 'archive':
      storage(m, w, d, p.kind);
      break;
    case 'bed':
      bed(m, w, d);
      break;
    case 'nightstand':
      desk(m, w, d);
      lamp(m, 0, 1.56, 0, 1.15);
      break;
    case 'luggage':
      for (let i = 0; i < 2; i++) {
        const x = (i - 0.5) * 1.79;
        const y = i ? 0.797 : 1.037;
        m.soft(i ? 0x934b37 : 0x75422f, x, y / 2, 0, 1.621, y, 1.829);
        for (const s of [-1, 1]) {
          m.box(brass, x + s * 0.476, y + 0.012, 0, 0.093, 0.026, 1.762);
          m.box(brass, x + s * 0.476, y / 2, 0.923, 0.093, y - 0.091, 0.026);
        }
        m.shape('ring', ink, x, y + 0.062, 0.132, 0.434, 0.164, 0.688);
      }
      break;
    case 'tv':
      desk(m, w, d);
      m.soft(walnut, 0, 2.647, 0, 3.762, 2.161, 1.593);
      m.soft(ink, -0.276, 2.63, 0.716, 2.95, 1.897, 0.293);
      m.soft(0x659195, -0.276, 2.63, 0.843, 2.708, 1.664, 0.203);
      for (const y of [2.3, 2.929]) m.round(brass, 1.515, y, 0.832, 0.426, 0.218, 0.426, 0, Math.PI / 2);
      for (const s of [-1, 1]) m.round(ink, s * 0.588, 4.529, 0.022, 0.046, 2.163, 0.046, 0, 0, -s * 0.581);
      break;
    case 'sewing':
      desk(m, w, d);
      sewingMachine(m);
      lamp(m, 2.672, 1.56, -0.136);
      break;
    case 'viewer':
      desk(m, w, d);
      moviola(m, animations);
      break;
    case 'phone':
      desk(m, w, d);
      telephone(m);
      lamp(m, -2.009, 1.56, -0.142);
      notebook(m, 1.68, 1.56, 0.093);
      break;
    case 'editor':
    case 'ledger':
    case 'accounts':
      desk(m, w, d);
      lamp(m, -2.682, 1.56, 0, 0.957, 0x307257);
      if (p.kind === 'ledger') {
        notebook(m, 0, 1.56, 0.146);
        for (let n = 0; n < 6; n++)
          m.box(
            n % 2 ? paper : 0x764531,
            -1.488,
            1.618 + n * 0.127,
            -0.124,
            1.262,
            0.122,
            0.91,
            (n % 3) * 0.058,
          );
      } else if (p.kind === 'editor') {
        spliceBench(m);
        for (let i = 0; i < 3; i++)
          m.round(i === 1 ? 0x646a6c : 0x967d66, 2.362, 1.685 + i * 0.231, -0.183, 1.217, 0.221, 1.217);
        break;
      } else typewriter(m);
      notebook(m, 1.72, 1.56, 0.077);
      mug(m, 2.716, 1.56, 0.314);
      break;
  }
}
