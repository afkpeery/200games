import * as T from 'three';
import { decorators, fabric, brass, dark } from './floor-decor.js';
import { canvasTexture } from './actors/texture.js';
import { surface } from './surfaces.js';

const { sin, cos, PI, exp } = Math;
const tau = 2 * PI;
const accents = { ruby: 0xff8c68, pearl: 0xffdfa4, kit: 0xc5acff };

// Sculpt and shade the surfaces once. The tint also bakes in the occlusion
// between the folds where the overhead key cannot reach.
function sculpt(geometry, point) {
  const { position, uv } = geometry.attributes;
  const tint = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
  for (let i = 0; i < position.count; i++) {
    const [x, y, z, r, g = r, b = g] = point(uv.getX(i), uv.getY(i));
    position.setXYZ(i, x, y, z);
    tint.setXYZ(i, r, g, b);
  }
  geometry.setAttribute('color', tint);
  geometry.computeVertexNormals();
  return geometry;
}

function velour(tint) {
  const velvet = fabric().clone();
  velvet.color.setHex(tint);
  velvet.vertexColors = true;
  return velvet;
}

function drapery(m) {
  const { root, box, gold } = m;
  const velvet = velour(0x892040);
  box(0x1c0b12, 0, 4.3, -6.63, 45, 9, 0.15);
  // Keep the darker section behind the speaker and let the warm sconces
  // rake the sides. Overlapping sine waves give each pleat a round lip.
  const pleats = sculpt(new T.PlaneGeometry(1, 1, 372, 13), (u, v) => {
    const x = (u - 0.5) * 22.8;
    const a = tau * 39 * u + 1.86 * sin(12 * u + v) + 0.36 * cos(8 * u - 2 * v);
    const y = v * 7.3;
    const depth = 0.184 * cos(a) - 0.048 * cos(a * 2);
    const wash = exp(-0.42 * (Math.abs(x) - 3.54) ** 2 - 0.24 * (y - 3.55) ** 2);
    const k = (0.56 + 0.66 * wash) * (0.56 + 0.32 * cos(a) + 0.18 * sin(a)) * (0.77 + 0.28 * v);
    return [x, y, -6.28 + depth, k * 1.19, k * 0.78, k];
  });
  root.add(new T.Mesh(pleats, velvet));

  // A shallow gathered pelmet with a braid following its cut edge.
  const swag = (u, v) => {
    const x = 20 * (u - 0.5);
    const sag = 0.763 * sin((PI * x) / 8.58) ** 2;
    const a = 12 * v + 4 * sag;
    const y = 5.39 + 2.1 * v - sag * (1 - 0.38 * v);
    return [x, y, -5.87 + 0.103 * cos(a) + 0.046 * cos(79 * u), 0.61 + 0.29 * sin(a)];
  };
  root.add(new T.Mesh(sculpt(new T.PlaneGeometry(1, 1, 142, 15), swag), velvet));
  const edge = new T.CatmullRomCurve3(
    Array.from({ length: 100 }, (_, i) => {
      const [x, y, z] = swag(i / 99, 0);
      return new T.Vector3(x, y, z + 0.013);
    }),
  );
  const braid = new T.MeshStandardMaterial({
    color: brass,
    roughness: 0.39,
    metalness: 0.46,
    emissive: 0x3b1b07,
  });
  root.add(new T.Mesh(new T.TubeGeometry(edge, 152, 0.029, 6, false), braid));

  for (const side of [-1, 1]) {
    // A wide landscape view can see beyond both edges of the curtain.
    m.at(side * 9.86, 0, (-side * PI) / 2);
    box(dark, 0, 4.27, 0, 14, 8.8, 0.19);
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 1.7;
      box(0x4d1527, x, 3.67, 0.12, 1.62, 4.18, 0.08);
      gold(x - 0.85, 3.68, 0.14, 0.033, 4.29, 0.084);
    }
    for (const y of [0.18, 1.48, 5.84]) gold(0, y, 0.16, 14, 0.061, 0.11);
    // Fluted lacquered wings framing a brass fan of amber glass.
    m.at(side * 6.28, -5.72, -side * 0.19);
    box(dark, 0, 3.4, 0, 1.91, 6.8, 0.224);
    for (let i = -5; i <= 5; i++) {
      box(0x60352a, i * 0.155, 3.4, 0.146, 0.126, 6.79, 0.154);
      gold(i * 0.155 - 0.062, 3.4, 0.22, 0.014, 6.78, 0.015);
    }
    for (const dx of [-0.89, 0.89]) {
      gold(dx, 3.4, 0.147, 0.069, 6.8, 0.18);
      m.glow(0xfbb368, dx + 0.04, 3.4, 0.22, 0.019, 6.8, 0.053);
    }
    for (let i = -6; i <= 6; i++) {
      const a = i * 0.181,
        l = 1.27 - 0.032 * Math.abs(i);
      m.box(brass, 0.5 * l * sin(a), 2.68 + 0.5 * l * cos(a), 0.343, 0.115, l, 0.07, 0, 0, -a);
      m.glow(
        i % 2 === 0 ? 0xeeb071 : 0xcf783c,
        0.64 * l * sin(a),
        2.68 + 0.64 * l * cos(a),
        0.384,
        0.077,
        0.67 * l,
        0.023,
        0,
        0,
        -a,
      );
    }
    m.oval(0x713621, 0, 2.73, 0.43, 0.698, 0.698, 0.216);
    m.oval(brass, 0, 2.73, 0.497, 0.52, 0.52, 0.16);
    m.pearl(0xffcf7f, 0, 2.73, 0.589, 0.23);
  }
  m.at();
}

function banquette(m) {
  // Revolve the whole booth around a point near the camera. The plinth,
  // piping and cushion edges follow the same arc as the upholstered back.
  const arc = (u, y, r, k = 1) => {
    const a = (u - 0.5) * 1.38;
    return [r * sin(a), y, 5.12 - r * cos(a), k];
  };
  function strip(points, material) {
    const geo = sculpt(new T.PlaneGeometry(1, 1, 94, points.length - 1), (u, v) => {
      const [y, r, k] = points[Math.round(v * (points.length - 1))];
      return arc(u, y, r, k);
    });
    m.root.add(new T.Mesh(geo, material));
  }
  const trim = new T.MeshStandardMaterial({
    color: brass,
    metalness: 0.56,
    roughness: 0.29,
    emissive: 0x361909,
  });
  strip(
    [
      [0, 8.93],
      [0.57, 8.93],
      [0.61, 9.12],
    ],
    new T.MeshStandardMaterial({ color: 0x33181a }),
  );
  for (const y of [0.13, 0.538])
    strip(
      [
        [y, 8.92],
        [y + 0.047, 8.92],
      ],
      trim,
    );
  const upholstery = velour(0x952438);
  strip(
    [
      [0.54, 9.16, 0.36],
      [0.55, 8.93, 0.53],
      [0.58, 8.824, 0.73],
      [0.65, 8.76, 0.71],
      [0.81, 8.761, 0.92],
      [0.89, 8.817, 1],
      [0.92, 8.954, 1],
      [0.916, 9.761, 0.82],
      [0.88, 10.33, 0.33],
    ],
    upholstery,
  );
  strip(
    [
      [0.744, 8.75],
      [0.769, 8.75],
    ],
    trim,
  );

  const cushion = (u, v) => {
    const s = sin(PI * (13 * u + 1.5 * v)) ** 2;
    const t = sin(PI * (13 * u - 1.5 * v)) ** 2;
    const crease = exp(-s * 12) + exp(-t * 12);
    const fullness = Math.pow(s * t, 0.28);
    const r = 10 + 0.183 * v - 0.175 * fullness + 0.064 * crease;
    const wash = exp(-((Math.abs((u - 0.5) * 13.8) - 3.7) ** 2) * 0.54);
    const k =
      (0.635 + 0.368 * fullness - 0.254 * crease) * (0.57 + 0.46 * Math.sqrt(v)) * (0.87 + 0.46 * wash);
    return arc(u, 0.865 + 1.327 * v, r, k);
  };
  const back = sculpt(new T.PlaneGeometry(1, 1, 260, 30), cushion);
  m.root.add(new T.Mesh(back, upholstery));
  for (let row = 1; row <= 2; row++) {
    for (let i = 0; i < 13; i++) {
      const [x, y, z] = cushion((i + (row % 2) * 0.5) / 13, row / 3);
      m.oval(0x4c101f, x, y, z + 0.109, 0.115, 0.104, 0.124);
    }
  }
  strip(
    [
      [2.133, 9.97],
      [2.195, 9.969],
      [2.221, 10.05],
      [2.246, 10.29],
    ],
    trim,
  );
  for (const side of [-1, 1]) {
    const [x, , z] = arc(side === 1 ? 1 : 0, 0, 9.49);
    m.at(x, z, -side * 0.69);
    m.pad(0x641a31, 0, 0.729, 0, 0.438, 1.412, 1.684);
    m.pad(0x842136, 0, 1.396, 0, 0.628, 0.431, 1.665);
    m.gold(0, 0.539, 0.834, 0.434, 0.062, 0.025);
    m.pad(0x71313c, -side * 0.742, 1.35, -0.205, 1.15, 1.054, 0.45, 0, -0.28, -side * 0.318);
    m.oval(brass, -side * 0.742, 1.35, 0.021, 0.094, 0.094, 0.046);
  }
  m.at();
  m.shadow(0, -4.2, 14.8, 4.3);
}

function shadeGeometry() {
  const shade = new T.CylinderGeometry(1, 1, 1, 80, 6, true);
  return sculpt(shade, (u, v) => {
    const x = tau * u;
    const k = cos(x * 40);
    const radius = 0.449 - 0.194 * v + 0.011 * k;
    const light = 0.94 - 0.16 * k - 0.277 * v + 0.092 * sin(v * PI);
    return [
      sin(x) * radius,
      (v - 0.5) * 0.578,
      cos(x) * radius,
      light,
      light * (0.53 - 0.19 * v),
      light * (0.167 - 0.095 * v),
    ];
  });
}

function tables(m, halo) {
  const { round, oval, root } = m;
  const geo = shadeGeometry();
  const silk = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false });
  const glow = new T.SpriteMaterial({
    map: halo,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    color: 0xffae56,
    opacity: 0.39,
    toneMapped: false,
  });
  const marble = surface('metal', 0xc78258, 1, 1);
  const rims = new T.MeshStandardMaterial({
    color: brass,
    metalness: 0.47,
    roughness: 0.23,
    emissive: 0x341401,
  });
  for (const side of [-1, 1]) {
    const X = side * 3.11,
      Z = -2.33;
    m.at(X, Z);
    m.shadow(0, 0, 2.48, 1.94);
    m.shadow(0, 0, 1.47, 1.42, 0.019);
    round(dark, 0, 0.054, 0, 1.04, 0.105, 1.04);
    round(rims, 0, 0.116, 0, 0.996, 0.059, 0.996);
    round(rims, 0, 0.608, 0, 0.165, 0.985, 0.165);
    round(0x562320, 0, 0.623, 0, 0.176, 0.664, 0.176);
    for (const y of [0.179, 1.071]) round(brass, 0, y, 0, 0.332, 0.093, 0.332);
    round(dark, 0, 1.155, 0, 1.554, 0.134, 1.554);
    round(rims, 0, 1.22, 0, 1.609, 0.072, 1.609);
    round(marble, 0, 1.261, 0, 1.568, 0.034, 1.568);
    const x = side * 0.202,
      z = -0.095;
    round(rims, x, 1.306, z, 0.47, 0.065, 0.47);
    round(dark, x, 1.344, z, 0.376, 0.025, 0.376);
    round(rims, x, 1.655, z, 0.062, 0.603, 0.062);
    oval(brass, x, 1.435, z, 0.198, 0.24, 0.198);
    round(brass, x, 1.952, z, 0.149, 0.128, 0.149);
    m.put(new T.Mesh(geo, silk), x, 2.171, z);
    for (const sign of [-1, 1]) {
      const d = sign === 1 ? 0.558 : 0.94;
      round(rims, x, 2.17 + sign * 0.289, z, d, 0.038, d);
    }
    m.pearl(0xffda95, x, 1.942, z, 0.317);
    for (let i = 0; i < 21; i++) {
      const a = (PI * i) / 20;
      const px = x + 0.451 * cos(a),
        pz = z + 0.451 * sin(a);
      const length = 0.067 + 0.069 * (i % 2);
      m.round(brass, px, 1.872 - length * 0.5, pz, 0.024, length, 0.024);
      if (i % 2) m.pearl(0xffba65, px, 1.869 - length, pz, 0.043);
    }
    oval(brass, x, 2.51, z, 0.101, 0.147, 0.101);
    const a = new T.Sprite(glow);
    a.scale.set(2.47, 2.47, 1);
    m.put(a, x, 2.126, z + 0.439);
    // Coupe and folded linen on the near side of the table.
    const cup = -side * 0.427;
    m.box(0xc9ac88, cup, 1.287, 0.284, 0.403, 0.019, 0.376, side * 0.363);
    round(0xbb895f, cup, 1.31, 0.278, 0.245, 0.028, 0.245);
    round(brass, cup, 1.458, 0.278, 0.026, 0.297, 0.026);
    m.shape('taper', 0x9e4534, cup, 1.636, 0.278, 0.308, 0.126, 0.308, 0, PI);
    round(0xf2c79d, cup, 1.705, 0.278, 0.308, 0.018, 0.308);
    oval(0xa92a21, cup - 0.065, 1.727, 0.262, 0.069, 0.067, 0.067);
    if (side < 0) {
      // A room key and a little lacquered fob.
      m.box(brass, 0.037, 1.302, 0.526, 0.246, 0.037, 0.056, -0.41);
      m.box(brass, 0.106, 1.302, 0.538, 0.044, 0.036, 0.084, -0.41);
      oval(0x751b2b, -0.131, 1.321, 0.463, 0.21, 0.054, 0.151);
      oval(brass, -0.131, 1.347, 0.463, 0.138, 0.014, 0.071);
    } else {
      m.box(0x612539, 0.102, 1.304, 0.44, 0.442, 0.044, 0.25, -0.182);
      m.box(0xd8b377, 0.112, 1.333, 0.44, 0.39, 0.019, 0.22, -0.182);
      m.box(0x612539, 0.102, 1.356, 0.44, 0.442, 0.033, 0.25, -0.182);
      m.box(brass, 0.078, 1.379, 0.437, 0.055, 0.009, 0.25, -0.182);
    }
    const fan = new T.Sprite(glow);
    fan.scale.set(3.67, 3.67, 1);
    fan.position.set(side * 6.19, 3.53, -4.87);
    root.add(fan);
  }
  m.at();
  return glow;
}

function danceFloor(m, halo) {
  m.box(surface('wood', 0x834332, 5, 3), 0, -0.137, -0.46, 23, 0.264, 14);
  const map = canvasTexture(1024, 1024, (ctx) => {
    ctx.translate(512, 512);
    const wash = ctx.createRadialGradient(0, 0, 0, 0, 0, 510);
    wash.addColorStop(0, '#963445');
    wash.addColorStop(0.66, '#711d36');
    wash.addColorStop(1, '#2d0f1a');
    ctx.fillStyle = wash;
    ctx.fillRect(-512, -512, 1024, 1024);
    ctx.strokeStyle = '#d0935a';
    for (const radius of [431, 439, 491, 499]) {
      ctx.beginPath();
      ctx.lineWidth = radius === 491 ? 5 : 2.7;
      ctx.arc(0, 0, radius, 0, tau);
      ctx.stroke();
    }
    for (let i = 0; i < 64; i++) {
      ctx.rotate(tau / 64);
      ctx.beginPath();
      ctx.moveTo(0, 445);
      ctx.lineTo(15, 465);
      ctx.lineTo(0, 485);
      ctx.lineTo(-15, 465);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#cf8650';
      ctx.fillRect(-3, 462, 6, 6);
    }
    const fibres = ctx.getImageData(0, 0, 1024, 1024);
    let seed = 1977;
    for (let i = 0; i < fibres.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const k = (seed >>> 28) - 7;
      for (let c = 0; c < 3; c++) fibres.data[i + c] += k;
    }
    ctx.putImageData(fibres, 0, 0);
  });
  const rug = new T.Mesh(
    new T.CircleGeometry(2.608, 108),
    new T.MeshStandardMaterial({ map, roughness: 0.96, bumpMap: fabric().map, bumpScale: 0.011 }),
  );
  rug.rotation.x = -PI / 2;
  m.root.add(rug);
  const pool = new T.Mesh(
    new T.PlaneGeometry(5.28, 4.6),
    new T.MeshBasicMaterial({
      map: halo,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  );
  pool.rotation.x = -PI / 2;
  pool.position.set(0, 0.004, -0.04);
  pool.renderOrder = -2;
  m.root.add(pool);
  m.shadow(-0.089, -0.18, 1.82, 1.04, 0.009);
  return pool.material;
}

export function createSoloRoom(parent) {
  const room = new T.Group();
  room.name = 'Starlight Lounge • Private booth';
  parent.add(room);
  const m = decorators(room);
  const halo = canvasTexture(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [stop, value] of [
      [0, '#fff'],
      [0.22, '#ffffffa1'],
      [0.54, '#ffffff42'],
      [1, '#ffffff00'],
    ])
      gradient.addColorStop(stop, value);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
  drapery(m);
  banquette(m);
  const glow = tables(m, halo);
  // A coloured wash on the drape keeps the silhouette legible in the close-up.
  const wash = new T.Mesh(
    new T.PlaneGeometry(7.35, 4.95),
    new T.MeshBasicMaterial({
      map: halo,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  );
  wash.position.set(0, 3.21, -5.845);
  room.add(wash);
  const pool = danceFloor(m, halo);
  m.flush();
  room.traverse((item) => {
    item.castShadow = item.receiveShadow = false;
  });
  function update(time, artistId, reduced) {
    const pulse = reduced ? 0 : sin(time * 0.885);
    pool.color.setHex(accents[artistId] ?? accents.ruby);
    pool.opacity = 0.335 + 0.032 * pulse;
    wash.material.color.copy(pool.color);
    wash.material.opacity = 0.117 + 0.01 * pulse;
    glow.opacity = 0.394 + 0.029 * pulse;
  }
  update(0, 'ruby', false);
  return update;
}
