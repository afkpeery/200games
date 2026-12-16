import * as T from 'three';
function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
function glowTexture() {
  return canvasTexture(64, 64, (ctx) => {
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(0.46, 'rgba(255,255,255,.35)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
  });
}

// Local +Z points towards the grille. Dimensions are in metres.
const tau = Math.PI * 2;
const { sin, cos, min, max, abs, sqrt } = Math;
const { smoothstep, lerp, clamp } = T.MathUtils;
const rubber = 0x101116,
  black = 0x161b20,
  chrome = 0xb8c3c6;
const v = (x, y, z) => new T.Vector3(x, y, z);

// Batch small fittings by finish. Positions and normals are baked just once.
function batch() {
  const positions = [],
    normals = [],
    colours = [];
  function append(geometry, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    geometry.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    const { position: p, normal: n } = geometry.attributes;
    const c = new T.Color(hex);
    for (let i = 0; i < (geometry.index?.count ?? p.count); i++) {
      const k = geometry.index ? geometry.index.getX(i) : i;
      positions.push(p.getX(k), p.getY(k), p.getZ(k));
      normals.push(n.getX(k), n.getY(k), n.getZ(k));
      colours.push(c.r, c.g, c.b);
    }
    geometry.dispose();
  }
  function box(hex, x, y, z, w, h, d, rx, ry, rz) {
    append(new T.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz);
  }
  function oval(hex, x, y, z, w, h, d, rx, ry, rz) {
    append(new T.SphereGeometry(1, 12, 8).scale(w, h, d), hex, x, y, z, rx, ry, rz);
  }
  function bar(hex, a, b, r) {
    const segment = new T.Line3(a, b);
    const mid = segment.getCenter(v());
    const g = new T.CylinderGeometry(r, r, segment.distance(), 8);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 1, 0), segment.delta(v()).normalize()));
    append(g, hex, mid.x, mid.y, mid.z);
  }
  function skin(hex, columns, rows, point) {
    const coords = [],
      indices = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= columns; i++) {
        coords.push(...point(i / columns, j / rows));
        if (j && i) {
          const k = j * (columns + 1) + i,
            m = k - columns - 1;
          indices.push(m - 1, m, k, m - 1, k, k - 1);
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    append(g, hex);
  }
  function finish(material) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
    return new T.Mesh(g, material);
  }
  return { append, box, oval, bar, skin, finish };
}

function wheelSet(material, hero = false) {
  const wheels = batch();
  for (const side of [-1, 1]) {
    const disk = (colour, x, width, radius) =>
      wheels.append(new T.CylinderGeometry(radius, radius, width, 28), colour, x * side, 0, 0, 0, 0, Math.PI / 2);
    disk(rubber, 0.715, 0.185, 0.317);
    disk(0x25282a, 0.809, 0.012, 0.232);
    disk(0x50565b, 0.818, 0.012, 0.181);
    wheels.append(new T.TorusGeometry(0.201, 0.018, 5, 24), chrome, 0.823 * side, 0, 0, 0, Math.PI / 2);
    const spokes = hero ? 5 : 9;
    if (hero) {
      disk(0x25282a, 0.82, 0.006, 0.167);
      wheels.append(new T.TorusGeometry(0.241, 0.006, 5, 32), 0xe8dab8, 0.814 * side, 0, 0, 0, Math.PI / 2);
    }
    for (let i = 0; i < spokes; i++) {
      const a = (tau * i) / spokes;
      wheels.box(chrome, 0.832 * side, 0.111 * cos(a), 0.111 * sin(a), 0.017, 0.17, hero ? 0.055 : 0.028, a);
      if (hero) {
        wheels.box(0x454852, 0.842 * side, 0.13 * cos(a), 0.13 * sin(a), 0.008, 0.108, 0.018, a);
        wheels.oval(chrome, 0.855 * side, 0.043 * cos(a), 0.043 * sin(a), 0.007, 0.009, 0.009);
      }
    }
    disk(0x91959a, 0.836, 0.02, 0.062);
    disk(0x343940, 0.85, 0.014, 0.037);
  }
  const mesh = wheels.finish(material);
  mesh.castShadow = true;
  return mesh;
}

function coachwork(wagon, hero, materials) {
  const shell = batch(),
    trim = batch(),
    glass = batch(),
    lamps = batch(),
    tail = batch();
  const white = 0xffffff;
  const height = wagon ? 1.525 : 1.425;
  const rear = wagon ? -1.48 : hero ? -0.724 : -0.85;
  const bonnet = hero ? 0.834 : 1.11,
    brow = hero ? 0.314 : 0.423;
  const deck = hero ? -1.41 : -1.645;
  const mirror = hero ? 0.675 : 0.87;
  const badge = wagon ? 0xb09364 : chrome;
  const car = new T.Group();
  function width(z) {
    return 0.835 - 0.108 * smoothstep(abs(z), 1.52, 1.88);
  }
  function belt(z) {
    return 0.888 - 0.116 * smoothstep(z, 0.6, 1.88) + 0.022 * smoothstep(-z, 0.9, 1.82);
  }
  const section = (z, t) => width(z) + 0.022 * sin(Math.PI * t) - 0.049 * t ** 7;
  for (const s of [-1, 1]) {
    shell.skin(white, 96, 6, (u, t) => {
      const z = (u - 0.5) * 3.76 * s;
      const dz = abs(z) - 1.151;
      const arch = abs(dz) < 0.355 ? 0.319 + sqrt(0.355 ** 2 - dz ** 2) : 0.21;
      return [s * section(z, t), lerp(arch, belt(z), t), z];
    });
    for (const wheel of [1.151, -1.151]) {
      trim.skin(black, 20, 1, (a, t) => {
        const angle = Math.PI * a;
        return [s * (0.634 + t * 0.192), 0.318 + 0.358 * sin(angle), wheel + 0.358 * cos(angle)];
      });
    }
    trim.box(black, 0.83 * s, 0.224, 0, 0.042, 0.058, 1.58);
    trim.box(chrome, 0.849 * s, 0.26, 0, 0.012, 0.014, 1.52);
    trim.box(black, 0.855 * s, 0.566, hero ? -0.457 : -0.07, 0.007, 0.624, 0.011);
    trim.box(black, 0.851 * s, 0.523, 0.706, 0.009, 0.533, 0.009, 0.054);
    trim.box(chrome, 0.841 * s, 0.731, -0.026, 0.017, 0.012, 2.842);
    trim.box(black, 0.856 * s, 0.548, -0.008, 0.014, 0.031, 1.575);
    for (const sign of [-1, 1]) {
      trim.bar(black, v(0.849 * s, 0.548, 1.51 * sign), v(0.821 * s, 0.548, 1.65 * sign), 0.014);
    }
    if (hero) {
      // One long door and a pair of chrome-finished side mouldings.
      trim.box(chrome, 0.847 * s, 0.783, -0.336, 0.036, 0.031, 0.176);
      trim.oval(chrome, 0.851 * s, 0.698, -0.393, 0.007, 0.018, 0.018);
      trim.box(0xdab670, 0.854 * s, 0.688, 0, 0.009, 0.008, 3.03);
      trim.box(0xdab670, 0.854 * s, 0.671, 0, 0.009, 0.004, 3.03);
      for (const wheel of [1.151, -1.151]) {
        trim.skin(chrome, 26, 1, (u, t) => {
          const a = Math.PI * u;
          return [
            s * (0.842 + 0.019 * sin(a)),
            0.318 + (0.351 + 0.014 * t) * sin(a),
            wheel + (0.351 + 0.014 * t) * cos(a),
          ];
        });
      }
      trim.box(0xe08319, 0.847 * s, 0.604, 1.556, 0.017, 0.039, 0.122);
      trim.box(0x912e19, 0.847 * s, 0.604, -1.556, 0.017, 0.039, 0.122);
    } else {
      trim.box(chrome, 0.847 * s, 0.783, 0.101, 0.036, 0.035, 0.176);
      trim.box(chrome, 0.847 * s, 0.794, -0.825, 0.036, 0.035, 0.176);
    }

    // Tapered glazing, A/B/C pillars and door reveals.
    const lower = (z) => v(s * section(z, 1), belt(z), z);
    const upper = (z) => v(s * 0.604, height - 0.053, z);
    const back = lower(deck),
      front = lower(bonnet);
    const roofBack = upper(rear),
      roofFront = upper(brow);
    glass.skin(0x8fb7c8, 3, 4, (u, t) =>
      back.clone().lerp(front, u).lerp(roofBack.clone().lerp(roofFront, u), t).toArray(),
    );
    if (hero) {
      const forward = lower(-0.915);
      const roofEdge = upper(-0.535);
      trim.skin(0x231e1c, 5, 5, (u, t) => {
        const p = back.clone().lerp(forward, u).lerp(roofBack.clone().lerp(roofEdge, u), t);
        p.x += s * 0.022;
        return p.toArray();
      });
      trim.bar(chrome, forward, roofEdge, 0.017);
      trim.bar(chrome, lower(-0.457), upper(-0.401), 0.015);
      trim.bar(chrome, lower(0.48), upper(0.3), 0.011);
      trim.bar(0x241e1d, roofBack, roofFront, 0.024);
      trim.bar(0x241e1d, back, roofBack, 0.024);
      // Fold the vinyl quarter panel onto the rear glass. The narrow chrome
      // strip follows the inboard edge of the panel.
      trim.skin(0x241e1d, 3, 5, (u, t) => {
        const p = back.clone().lerp(roofBack, t);
        return [p.x - s * 0.071 * u, p.y + 0.009, p.z - 0.018];
      });
      const drip = v(0.023 * s, -0.009, 0);
      trim.bar(chrome, roofBack.clone().add(drip), roofFront.clone().add(drip), 0.009);
      trim.bar(chrome, front.clone().add(drip), roofFront.clone().add(drip), 0.012);
      const surround = v(-0.071 * s, 0.01, -0.018);
      trim.bar(chrome, back.clone().add(surround), roofBack.clone().add(surround), 0.009);
    } else trim.bar(black, lower(-0.083), upper(-0.196), 0.05);
    shell.bar(white, back, front, 0.029);
    trim.bar(chrome, back.clone().add(v(0.015 * s, 0.021, 0)), front.clone().add(v(0.015 * s, 0.021, 0)), 0.012);
    if (!hero) shell.bar(white, back, roofBack, 0.069);
    shell.bar(white, front, roofFront, hero ? 0.023 : 0.041);
    if (wagon) {
      trim.bar(black, lower(-1.081), upper(-1.033), 0.03);
      trim.bar(chrome, v(0.437 * s, height + 0.021, -1.312), v(0.437 * s, height + 0.021, 0.28), 0.025);
      for (const z of [-1.269, 0.237]) trim.box(black, 0.437 * s, height, z, 0.061, 0.052, 0.122);
    }
    if (!hero) shell.bar(white, roofBack, roofFront, 0.039);
    trim.bar(black, lower(mirror), v(0.896 * s, 0.957, mirror + 0.003), 0.026);
    shell.oval(white, s * 0.916, 0.973, mirror, 0.101, 0.057, 0.072);
    trim.oval(chrome, s * 0.916, 0.971, mirror - 0.05, 0.081, 0.039, 0.019);
    // Dashboard seating, seat seams, headrests and a rear bench.
    for (const z of [0, hero ? -0.686 : -0.817]) {
      trim.oval(0x453937, s * 0.375, 0.585, z + 0.086, 0.28, 0.085, 0.282);
      trim.oval(0x493d39, s * 0.375, 0.799, z - 0.082, 0.247, 0.31, 0.099, -0.16);
      trim.oval(0x423937, s * 0.375, 1.116, z - 0.139, 0.148, 0.117, 0.083, -0.13);
    }

    trim.box(0x212225, 0.69 * s, 0.708, -0.24, 0.085, 0.326, 2.2);
    // Twin sealed-beam headlights and amber corners.
    trim.box(black, 0.541 * s, 0.671, 1.865, 0.411, 0.148, 0.064);
    trim.box(black, 0.563 * s, 0.328, 1.934, 0.224, 0.069, 0.033);
    lamps.box(0xffefb3, 0.563 * s, 0.335, 1.955, 0.113, 0.034, 0.011);
    trim.oval(black, s * 0.48, 0.228, -1.891, 0.079, 0.05, 0.056);
    for (const offset of [0.468, 0.618]) {
      trim.oval(chrome, offset * s, 0.667, 1.904, 0.066, 0.061, 0.022);
      lamps.oval(0xfff3d5, offset * s, 0.668, 1.919, 0.046, 0.04, 0.011);
    }
    trim.box(chrome, 0.55 * s, 0.731, 1.906, 0.392, 0.014, 0.018);
    lamps.box(0xef8e33, 0.735 * s, 0.68, 1.905, 0.019, 0.109, 0.015);
    trim.box(black, 0.541 * s, 0.737, -1.882, 0.4, 0.127, 0.032);
    tail.box(0xf52f1d, 0.541 * s, 0.745, -1.902, 0.355, 0.051, 0.016);
    tail.box(0xff6243, 0.711 * s, 0.733, -1.905, 0.032, 0.107, 0.023);
    trim.box(badge, 0.546 * s, 0.334, -1.899, 0.191, 0.055, 0.05);
    if (hero) {
      trim.box(chrome, 0.541 * s, 0.739, -1.9, 0.402, 0.142, 0.017);
      trim.box(black, 0.541 * s, 0.739, -1.912, 0.382, 0.122, 0.014);
      for (const offset of [0.423, 0.543, 0.663]) {
        tail.box(0xf3361d, offset * s, 0.738, -1.923, 0.105, 0.099, 0.016);
        trim.box(0x791711, offset * s, 0.738, -1.933, 0.105, 0.007, 0.007);
      }
      trim.box(0xe1cfac, s * 0.252, 0.738, -1.894, 0.114, 0.064, 0.018);
      trim.box(chrome, s * 0.524, 0.339, -1.937, 0.055, 0.24, 0.074);
      trim.box(black, s * 0.524, 0.339, -1.98, 0.035, 0.22, 0.014);
    }
  }
  // Crown the hood and roof. Keep the windows fully open into the cabin.
  trim.box(black, 0, 0.418, 0, 1.452, 0.349, 3.11);
  trim.box(black, 0, 0.826, -1.387, 1.419, 0.085, 0.471);
  shell.skin(white, 12, 12, (u, t) => {
    const z = lerp(1.88, bonnet - 0.04, t),
      x = u * 2 - 1;
    return [x * section(z, 1), belt(z) + 0.036 * (1 - x * x) * sin(t * Math.PI), z];
  });
  (hero ? trim : shell).skin(hero ? 0x241e1d : white, 12, 4, (u, t) => [
    (2 * u - 1) * 0.607,
    height - 0.042 + 0.034 * sin(u * Math.PI) + 0.02 * sin(t * Math.PI),
    lerp(brow + 0.01, rear, t),
  ]);
  shell.skin(white, 8, 6, (u, t) => {
    const z = lerp(deck + 0.035, -1.88, t);
    return [(2 * u - 1) * section(z, 1), belt(z), z];
  });
  for (const s of [-1, 1]) {
    const top = s < 0 ? rear : brow,
      bottom = s < 0 ? deck : bonnet;
    glass.skin(0x92b4be, 10, 5, (u, t) => [
      (u * 2 - 1) * lerp(section(bottom, 1), 0.603, t),
      lerp(belt(bottom), height - 0.041, t),
      lerp(bottom, top, t) + s * 0.047 * sin(Math.PI * u) * sin(Math.PI * t),
    ]);
    shell.skin(white, 12, 6, (u, t) => [
      (u * 2 - 1) * section(s * 1.88, t),
      lerp(0.21, belt(s * 1.88), t),
      s * (1.88 + 0.018 * sin(Math.PI * t) * sin(Math.PI * u)),
    ]);
    shell.bar(white, v(-0.61, height - 0.043, top), v(0.61, height - 0.043, top), 0.027);
    trim.bar(black, v(-0.756, belt(bottom), bottom), v(0.756, belt(bottom), bottom), 0.019);
    trim.box(black, 0, 0.242, s * 1.878, 1.45, 0.087, 0.068);
    trim.box(chrome, 0, 0.335, s * 1.892, 1.432, 0.153, 0.052);
    trim.box(black, 0, 0.347, s * 1.926, 1.412, 0.056, 0.022);
    if (hero) {
      trim.box(chrome, 0, 0.446, s * 1.941, 0.384, 0.136, 0.021);
      trim.box(0x163665, 0, 0.446, s * 1.955, 0.36, 0.117, 0.012);
      trim.box(0xe9c75f, 0, 0.492, s * 1.964, 0.132, 0.006, 0.005);
    } else trim.box(0xe0d9bb, 0, 0.426, s * 1.947, 0.364, 0.093, 0.021);
    // Embossed fleet plates. Mirror each end so the figures read from the pavement.
    const serial = hero ? '770314' : wagon ? '026518' : '603157';
    const digits = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
    for (let k = 0; k < serial.length; k++) {
      const left = (k - 2.5) * 0.044 + (k < 3 ? -0.012 : 0.012);
      for (const segment of digits[serial[k]]) {
        const i = 'abcdefg'.indexOf(segment);
        const dx = [0, 1, 1, 0, -1, -1, 0][i],
          dy = [2, 1, -1, -2, -1, 1, 0][i];
        trim.box(
          hero ? 0xfac95d : 0x10232b,
          s * (left + dx * 0.012),
          0.437 + dy * 0.013,
          (hero ? 1.964 : 1.96) * s,
          dx ? 0.006 : 0.029,
          dx ? 0.026 : 0.006,
          0.006,
        );
      }
    }
  }
  trim.box(0x15191b, 0, 0.632, 1.892, 0.66, 0.193, 0.038);
  for (let i = 0; i < 5; i++) trim.box(0x7a8585, 0, 0.56 + 0.037 * i, 1.919, 0.637, 0.009, 0.011);
  trim.box(badge, 0, 0.642, 1.926, 0.081, 0.064, 0.014);
  trim.box(black, 0, 0.749, 0.772, 1.439, 0.198, 0.416);
  trim.box(0x674937, 0, 0.806, 0.537, 1.37, 0.093, 0.073);
  trim.box(0x917958, 0, 0.813, 0.482, 0.259, 0.103, 0.043);
  trim.box(0x392a21, 0, 0.815, 0.457, 0.176, 0.036, 0.009);
  for (const side of [-1, 1]) trim.oval(chrome, 0.105 * side, 0.812, 0.445, 0.013, 0.013, 0.012);
  trim.box(black, 0, 1.21, hero ? 0.435 : 0.593, 0.173, 0.057, 0.033);
  trim.box(chrome, 0, 1.21, hero ? 0.415 : 0.573, 0.152, 0.041, 0.011);
  trim.append(new T.TorusGeometry(0.148, 0.014, 5, 24), 0x372319, 0.386, 0.877, 0.485, -0.36);
  trim.box(chrome, 0.386, 0.877, 0.485, 0.286, 0.018, 0.023);
  trim.bar(chrome, v(0.386, 0.877, 0.485), v(0.386, 0.743, 0.578), 0.025);
  trim.box(black, 0, 0.718, 0.113, 0.264, 0.125, 0.614);
  trim.bar(black, v(0.16, 0.9, bonnet - 0.08), v(-0.62, 0.956, bonnet - 0.18), 0.009);
  trim.bar(black, v(0.636, 0.906, bonnet - 0.08), v(0.047, 0.96, bonnet - 0.16), 0.009);
  const rider = batch();
  if (!hero) {
    rider.oval(0x262c38, 0.39, 0.88, 0.107, 0.224, 0.22, 0.127);
    rider.oval(0x7f523b, 0.39, 1.05, 0.112, 0.063, 0.105, 0.067);
    rider.oval(0x925c47, 0.39, 1.154, 0.138, 0.098, 0.128, 0.108);
    rider.oval(0x935b44, 0.39, 1.108, 0.173, 0.081, 0.078, 0.082);
    rider.oval(0x9e6953, 0.39, 1.144, 0.246, 0.018, 0.034, 0.021);
    for (const s of [-1, 1]) {
      rider.oval(0x83543c, 0.39 + s * 0.097, 1.14, 0.141, 0.014, 0.029, 0.016);
      rider.oval(0x2d1b18, 0.39 + s * 0.045, 1.17, 0.237, 0.026, 0.006, 0.007);
      rider.oval(0x2c1a17, 0.39 + s * 0.042, 1.151, 0.241, 0.012, 0.006, 0.006);
    }
    rider.oval(0x60392d, 0.39, 1.094, 0.25, 0.036, 0.007, 0.003);
    rider.oval(0x211910, 0.39, 1.226, 0.113, 0.113, 0.085, 0.134);
    for (const s of [-1, 1])
      rider.bar(0x30333b, v(0.39 + s * 0.173, 0.969, 0.151), v(0.39 + s * 0.132, 0.94, 0.466), 0.047);
  }
  const body = shell.finish(materials.paint);
  const seats = trim.finish(materials.trim);
  body.castShadow = seats.castShadow = true;
  body.receiveShadow = seats.receiveShadow = true;
  car.add(body, seats, glass.finish(materials.glass), lamps.finish(materials.lamps), tail.finish(materials.tail));
  if (!hero) car.add(rider.finish(materials.trim));
  return car;
}

function makeBeam() {
  return canvasTexture(96, 192, (ctx, w, h) => {
    const pixels = ctx.createImageData(w, h);
    for (let row = 0; row < h; row++)
      for (let col = 0; col < w; col++) {
        const t = 1 - row / h;
        const spread = 0.066 + t * 0.582;
        const lateral = (col / w - 0.5) / spread;
        const intensity = Math.exp(-lateral * lateral * 2.6) * (1 - t) ** 2 * smoothstep(t, 0, 0.13);
        pixels.data.set([255, 255, 255, 255 * intensity], (row * w + col) * 4);
      }
    ctx.putImageData(pixels, 0, 0);
  });
}

function createFleet(scene) {
  const materials = {
    paint: new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.205, metalness: 0.492 }),
    trim: new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.491,
      metalness: 0.19,
    }),
    glass: new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.522,
      depthWrite: false,
      roughness: 0.094,
      metalness: 0.29,
    }),
    lamps: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    tail: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  const models = new Map();
  const axle = wheelSet(materials.trim);
  const sportAxle = wheelSet(materials.trim, true);
  const softTyres = batch();
  for (const side of [-1, 1]) {
    softTyres.append(
      new T.CylinderGeometry(0.317, 0.317, 0.184, 12),
      rubber,
      0.715 * side,
      0,
      0,
      0,
      0,
      Math.PI / 2,
    );
    softTyres.append(
      new T.CylinderGeometry(0.213, 0.213, 0.015, 10),
      0x777f89,
      0.811 * side,
      0,
      0,
      0,
      0,
      Math.PI / 2,
    );
  }
  const distantAxle = softTyres.finish(materials.trim);
  const patch = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const soft = glowTexture();
  const contact = new T.MeshBasicMaterial({
    map: soft,
    color: 0x030408,
    transparent: true,
    opacity: 0.97,
    depthWrite: false,
  });
  const beam = new T.MeshBasicMaterial({
    map: makeBeam(),
    color: 0xffe5b7,
    transparent: true,
    opacity: 0.42,
    blending: T.AdditiveBlending,
    toneMapped: false,
    depthWrite: false,
  });
  const glare = new T.SpriteMaterial({
    map: soft,
    color: 0xffe8bb,
    opacity: 0.49,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });
  return function build(colour, wagon, hero = false) {
    const key = Number(wagon) + Number(hero) * 2;
    if (!models.has(key)) models.set(key, coachwork(wagon, hero, materials));
    const chassis = models.get(key).clone();
    const [paint, , , lamps, tail] = chassis.children;
    lamps.material = materials.lamps.clone();
    paint.material = materials.paint.clone();
    paint.material.color.set(colour);
    tail.material = materials.tail.clone();
    tail.material.color.setScalar(0.114);
    const root = new T.Group();
    root.name = hero ? 'Palomino coupe' : 'Commuter';
    const axles = [-1, 1].map((s) => {
      const wheels = (hero ? sportAxle : axle).clone();
      wheels.position.set(0, 0.317, s * 1.151);
      return wheels;
    });
    const shade = new T.Mesh(patch, contact);
    shade.scale.set(5.8, 1, 10.8);
    shade.position.y = 0.031;
    root.add(chassis, ...axles, shade);
    const pools = [];
    for (const s of [-1, 1]) {
      const reflection = new T.Mesh(patch, beam);
      reflection.position.set(s * 0.632, 0.032, 5.221);
      reflection.scale.set(3.18, 1, 6.624);

      const glow = new T.Sprite(glare);
      glow.scale.set(1.4, 1.19, 1);
      glow.position.set(s * 0.563, 0.66, 2.0);
      root.add(glow, reflection);
      pools.push(glow, reflection);
    }
    const c = new T.Group();
    root.rotation.y = Math.PI;
    root.scale.set(1.79, 1.7, 1.937);
    c.add(root);
    c.position.y = 0.041;
    scene.add(c);
    function setLights(on, braking) {
      lamps.material.color.setScalar(on ? 1 : 0.12);
      tail.material.color.setScalar(braking ? 1 : on ? 0.54 : 0.156);
      for (const item of pools) item.visible = on;
    }
    // Keep a matching silhouette while simplifying tyre geometry beyond a street block.
    function detail(distanceSq) {
      c.visible = distanceSq < 157 ** 2;
      for (const wheels of axles) {
        wheels.geometry = distanceSq < 44 ** 2 ? axle.geometry : distantAxle.geometry;
        wheels.castShadow = distanceSq < 48 ** 2;
      }
      for (const mesh of chassis.children)
        if (mesh.material.isMeshStandardMaterial && !mesh.material.transparent) {
          mesh.castShadow = distanceSq < 48 ** 2;
        }
    }
    return {
      c,
      chassis,
      detail,
      setLights,
      roll(distance) {
        for (const wheel of axles) wheel.rotation.x += distance / 0.54;
      },
    };
  };
}

// All car collision tests use the same chassis dimensions, even when an axle is simplified.
const halfWidth = 1.57,
  halfLength = 3.8;
function contains(car, point, padding) {
  const dx = point.x - car.position.x,
    dz = point.z - car.position.z;
  const s = sin(car.rotation.y),
    c = cos(car.rotation.y);
  return abs(dx * c - dz * s) < halfWidth + padding && abs(dz * c + dx * s) < halfLength + padding;
}
function overlaps(a, b) {
  const dx = a.position.x - b.position.x,
    dz = a.position.z - b.position.z;
  if (abs(dx) > 8.4 || abs(dz) > 8.4) return false;
  const d = a.rotation.y - b.rotation.y;
  const width = halfWidth * (1 + abs(cos(d))) + halfLength * abs(sin(d));
  const depth = halfLength * (1 + abs(cos(d))) + halfWidth * abs(sin(d));
  for (const shape of [a, b]) {
    const s = sin(shape.rotation.y),
      c = cos(shape.rotation.y);
    if (abs(dx * c - dz * s) > width || abs(dz * c + dx * s) > depth) return false;
  }
  return true;
}
export function valleyFleet(scene, roads, random) {
  const build = createFleet(scene);
  const coupe = build(0x265056, false, true);
  const player = coupe.c;
  player.name = 'Palomino';
  const traffic = [];
  const paint = [0x635847, 0xacc8a9, 0x915336, 0xbb9c68, 0x842c2a, 0xc8b897, 0x253947];
  for (let i = 0; i < 20; i++) {
    const vertical = i % 2 === 0,
      direction = i % 4 < 2 ? 1 : -1;
    const lane = roads[i % roads.length] + (vertical ? -1 : 1) * direction * 7.5;
    const car = build(paint[i % paint.length], i % 3 === 1);
    const along = ((i * 131 + 57) % 590) - 295;
    car.c.position.set(vertical ? lane : along, 0.041, vertical ? along : lane);
    car.c.rotation.y = vertical ? (direction === 1 ? Math.PI : 0) : (-direction * Math.PI) / 2;
    car.c.name = 'Valley traffic';
    traffic.push({ ...car, vertical, direction, lane, cruise: 10 + random() * 6, speed: 0, initial: along });
  }
  const headlamps = [-1, 1].map((side) => {
    const light = new T.SpotLight(0xffe1ac, 0, 26, 0.405, 0.74, 1.52);
    light.position.set(side * 0.958, 1.13, -3.86);
    light.target.position.set(side * 1.84, 0.08, -16.81);
    player.add(light, light.target);
    return light;
  });
  let manual = null,
    ambient = 0,
    lateral = 0,
    steering = 0,
    speed = 0;
  const scratch = v();
  function reset() {
    player.position.set(-4, 0.041, 55);
    player.rotation.y = steering = lateral = speed = 0;
    manual = null;
    coupe.chassis.rotation.set(0, 0, 0);
    for (const car of traffic) {
      car.c.position[car.vertical ? 'z' : 'x'] = car.initial;
      car.speed = 0;
    }
  }
  reset();
  function illuminate(inCar, darkness = 0, braking = false) {
    ambient = darkness;
    const on = inCar && (manual ?? darkness > 0.27);
    coupe.setLights(on, braking);
    for (const light of headlamps) light.intensity = on ? 208 : 0;
  }
  function toggleLights() {
    manual = !(manual ?? ambient > 0.27);
    return manual;
  }
  function blocksWalk(point, r) {
    return contains(player, point, r) || traffic.some((car) => contains(car.c, point, r));
  }
  function obstructed(blocked) {
    // Swept capsule samples include the front bumper, not just the vehicle origin.
    const s = sin(player.rotation.y),
      c = cos(player.rotation.y);
    for (const d of [-2.35, 0, 2.35]) {
      scratch.set(player.position.x + s * d, 0, player.position.z + c * d);
      if (blocked(scratch, 1.645)) return true;
    }
    return traffic.some((car) => overlaps(player, car.c));
  }
  function drive(dt, keys, blocked) {
    const gas = Number(Boolean(keys.w || keys.arrowup)) - Number(Boolean(keys.s || keys.arrowdown));
    const turn = Number(Boolean(keys.a || keys.arrowleft)) - Number(Boolean(keys.d || keys.arrowright));
    const brake = keys[' '],
      previous = speed;
    steering = T.MathUtils.damp(steering, turn, turn ? 7.7 : 9.8, dt);
    if (brake || gas * speed < 0) {
      const decel = brake ? 29 : 24;
      speed = Math.sign(speed) * max(0, abs(speed) - decel * dt);
    } else if (gas) speed += gas * (gas > 0 ? 17.75 : 10.8) * dt;
    else speed = Math.sign(speed) * max(0, abs(speed) - 2.55 * dt);
    speed = clamp(speed / (1 + dt * (0.069 + 0.0071 * abs(speed))), -13, 44);
    const oldYaw = player.rotation.y;
    const yawRate = (steering * speed * (brake ? 0.127 : 0.085)) / (1 + 0.045 * abs(speed));
    const yaw = oldYaw + yawRate * dt;
    player.rotation.y = yaw;
    // Tyres recover lateral grip gradually after a handbrake turn.
    lateral = T.MathUtils.damp(lateral, speed * yawRate * (brake ? 0.32 : 0.057), brake ? 4.3 : 9.2, dt);
    const x = player.position.x,
      z = player.position.z;
    const dx = (cos(yaw) * lateral - sin(yaw) * speed) * dt;
    const dz = (-sin(yaw) * lateral - cos(yaw) * speed) * dt;
    player.position.x += dx;
    player.position.z += dz;
    if (obstructed(blocked)) {
      player.position.set(x, 0.041, z);
      player.rotation.y = oldYaw;
      speed *= -0.085;
      lateral = 0;
    } else coupe.roll(dt * speed);
    const acceleration = clamp((speed - previous) / dt, -26, 18);
    coupe.chassis.rotation.x = T.MathUtils.damp(coupe.chassis.rotation.x, -acceleration * 0.0016, 7, dt);
    coupe.chassis.rotation.z = T.MathUtils.damp(coupe.chassis.rotation.z, -yawRate * speed * 0.0018, 6, dt);
    return speed;
  }
  function halt() {
    steering = lateral = speed = 0;
    coupe.chassis.rotation.set(0, 0, 0);
  }
  function advance(dt, walker, people) {
    const cosine = abs(cos(player.rotation.y)),
      sine = abs(sin(player.rotation.y));
    const spanX = cosine * halfWidth + sine * halfLength;
    const spanZ = cosine * halfLength + sine * halfWidth;
    for (const car of traffic) {
      const { c, vertical, direction, cruise } = car;
      const axis = vertical ? 'z' : 'x',
        cross = vertical ? 'x' : 'z';
      let clearance = 32;
      function yieldTo(point, r, w) {
        const remaining = (point[axis] - c.position[axis]) * direction;
        if (remaining > -3.85 && abs(point[cross] - car.lane) < w)
          clearance = min(clearance, max(0, remaining - r));
      }
      yieldTo(
        player.position,
        halfLength + (vertical ? spanZ : spanX) + 1.9,
        halfWidth + (vertical ? spanX : spanZ) + 0.24,
      );
      if (walker) yieldTo(walker, 6.6, 2.75);
      for (const npc of people) yieldTo(npc.model.position, 6.3, 2.27);
      for (const other of traffic) {
        if (other === car) continue;
        if (vertical === other.vertical) yieldTo(other.c.position, 9.1, 3.7);
        else {
          const approach = (other.lane - c.position[axis]) * direction;
          const crossing = (car.lane - other.c.position[cross]) * other.direction;
          if (approach > 5.7 && crossing > -6.2 && crossing < 22 && (crossing < 5.7 || !vertical))
            clearance = min(clearance, max(0, approach - 7.3));
        }
      }
      const desired = min(cruise, sqrt(2 * 6.7 * clearance)),
        slowing = desired < car.speed;
      car.speed = desired === 0 ? 0 : car.speed + clamp(desired - car.speed, -dt * 14, dt * 4.15);
      const old = c.position[axis];
      c.position[axis] += car.speed * dt * direction;
      if (abs(c.position[axis]) > 321) c.position[axis] = -320 * direction;
      if (
        overlaps(c, player) ||
        traffic.some((other) => other !== car && overlaps(other.c, c)) ||
        (walker && contains(c, walker, 0.56))
      ) {
        c.position[axis] = old;
        car.speed = 0;
      }
      car.roll(car.speed * dt);
      car.setLights(ambient > 0.27, slowing || car.speed < 0.2);
    }
  }
  function render(focus, indoors) {
    player.visible = !indoors && player.position.distanceToSquared(focus) < 195 ** 2;
    for (const car of traffic) car.detail(indoors ? Infinity : car.c.position.distanceToSquared(focus));
  }
  return { player, traffic, drive, reset, halt, advance, blocksWalk, toggleLights, illuminate, render };
}
