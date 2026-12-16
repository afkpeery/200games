import * as T from 'three';
import { surface } from './surfaces.js';
import { seeded, canvasTexture } from './actors/texture.js';

// For road, curb and crossing instances the source boxes have very different
// dimensions. Use world metres on the horizontal faces, independent of scale.
function paved(kind, tint) {
  const m = surface(kind, tint, 1, 1, true);
  const water = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    water(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `
    #include <uv_vertex>
    #ifdef USE_INSTANCING
      vec2 ground=(modelMatrix*instanceMatrix*vec4(position,1.)).xz*vec2(.22,-.22);
      vMapUv=ground;
      vNormalMapUv=ground;
      #ifdef USE_AOMAP
        vAoMapUv=ground;
      #endif
      #ifdef USE_ROUGHNESSMAP
        vRoughnessMapUv=ground;
      #endif
      #ifdef USE_DISPLACEMENTMAP
        vDisplacementMapUv=ground;
      #endif
    #endif`,
    );
  };
  m.customProgramCacheKey = () => 'paving-' + kind;
  return m;
}

function windows() {
  const map = canvasTexture(512, 512, (ctx, w, h) => {
    const gl = ctx.createLinearGradient(0, 0, 60, h);
    gl.addColorStop(0, '#263d4a');
    gl.addColorStop(0.55, '#667780');
    gl.addColorStop(0.57, '#383039');
    gl.addColorStop(1, '#ca9164');
    ctx.fillStyle = gl;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d4aa7f';
    ctx.fillRect(46, 66, 285, 19);
    ctx.fillStyle = '#34212199';
    ctx.fillRect(50, 95, 121, 278);
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 3 === 2 ? '#efdac867' : '#fff2cd41';
      ctx.fillRect(0, 42 + i * 14, 512, 8);
    }
    ctx.fillStyle = '#302f31';
    ctx.fillRect(0, 0, 24, 512);
    ctx.fillRect(488, 0, 24, 512);
    ctx.fillRect(0, 0, 512, 24);
    ctx.fillRect(0, 478, 512, 34);
    ctx.fillRect(0, 339, 512, 16);
    ctx.fillRect(159, 0, 14, 512);
  });
  return new T.MeshStandardMaterial({
    map,
    metalness: 0.45,
    roughness: 0.24,
    emissiveMap: map,
    emissive: 0xffb97a,
    emissiveIntensity: 0.18,
  });
}

function shop() {
  const titles = ['MIRAGE', 'HOLLYWOOD', 'TOPAZ', 'CASABLANCA', 'PARADISE', 'MONTROSE', 'SILVERLAKE', 'DELUXE'];
  const signs = [
    'vacancy • suites',
    'color lab',
    'records & tapes',
    'cocktail lounge',
    'palm café',
    'barber shop',
    'dry cleaners',
    'film supply',
  ];
  const colors = ['#b23935', '#246964', '#a6622b', '#b44560', '#366c78', '#5a433d', '#376159', '#764852'];
  const atlas = canvasTexture(2048, 2048, (p) => {
    const rnd = seeded(1977);
    for (let j = 0; j < 8; j++) {
      const y = Math.floor(j / 2) * 512,
        x = (j % 2) * 1024;
      p.save();
      p.translate(x, y);
      p.fillStyle = '#232831';
      p.fillRect(0, 0, 1024, 512);
      p.fillStyle = colors[j];
      p.fillRect(6, 5, 1012, 106);
      p.fillStyle = '#ffe6b0';
      p.fillRect(10, 14, 1004, 3);
      p.fillRect(10, 98, 1004, 3);
      p.font = 'italic bold 72px Georgia';
      p.fillText(titles[j], 27, 82, 559);
      p.font = 'bold 33px sans-serif';
      p.textAlign = 'right';
      p.fillText(signs[j].toUpperCase(), 987, 70, 379);
      const grad = p.createLinearGradient(60, 109, 29, 477);
      grad.addColorStop(0, '#1c2022');
      grad.addColorStop(0.29, '#786355');
      grad.addColorStop(1, '#231513');
      p.fillStyle = grad;
      p.fillRect(14, 115, 994, 360);
      for (let i = 0; i < 9; i++) {
        p.fillStyle = '#ffd48a';
        p.fillRect(42 + i * 112, 146, 53, 8);
        for (let k = 0; k < 3; k++) {
          p.fillStyle = '#281d1b';
          p.fillRect(21 + i * 112, 281 + k * 51, 118, 9);
          for (let o = 0; o < 8; o++) {
            p.fillStyle = ['#b49468', colors[j], '#393f36', '#684b37', '#271f2c'][Math.floor(rnd() * 5)];
            const h = 15 + rnd() * 28;
            p.fillRect(21 + i * 112 + o * 14, 281 + k * 51 - h, 11, h);
          }
        }
      }
      p.fillStyle = '#779a9a40';
      p.fillRect(10, 115, 1004, 340);
      p.fillStyle = '#11212688';
      p.fillRect(428, 124, 166, 385);
      for (const i of [11, 152, 290, 422, 590, 734, 870, 1002]) {
        p.fillStyle = '#201b1b';
        p.fillRect(i, 112, 10, 391);
        p.fillStyle = '#ffcf8e';
        p.fillRect(i, 112, 2, 391);
      }
      p.fillStyle = '#221f1c';
      p.fillRect(12, 203, 1002, 9);
      p.fillRect(504, 207, 10, 303);
      p.fillStyle = '#ffe2ad';
      p.fillRect(491, 339, 4, 64);
      p.fillRect(520, 339, 4, 64);
      p.fillStyle = '#f0d3ab';
      p.fillRect(6, 479, 420, 26);
      p.fillRect(597, 479, 421, 26);
      p.fillStyle = '#faf2cd';
      p.font = 'italic 40px Georgia';
      p.textAlign = 'center';
      p.fillText('Open', 800, 273);
      p.fillStyle = '#fff7de19';
      p.beginPath();
      p.moveTo(16, 118);
      p.lineTo(991, 118);
      p.lineTo(24, 408);
      p.fill();
      p.restore();
    }
  });
  atlas.anisotropy = 4;
  return new T.MeshStandardMaterial({
    map: atlas,
    emissiveMap: atlas,
    emissive: 0xffce9e,
    roughness: 0.29,
    metalness: 0.18,
  });
}

function palmCrown() {
  const positions = [],
    colors = [],
    fronds = seeded(27);
  for (let i = 0; i < 22; i++) {
    const angle = i * 2.4,
      reach = 4.6 - i * 0.104 + fronds() * 0.7;
    const tilt = (i - 4) * 0.225,
      sag = 3.55 - i * 0.057;
    const leaf = new T.Color(0x5b8739).multiplyScalar(0.47 + fronds() * 0.53 + i * 0.021);
    const xy = (t, w, drop) => [
      reach * t * Math.cos(angle) - w * Math.sin(angle),
      tilt * t + 1.1 * Math.sin(t * Math.PI) - t * t * sag - drop,
      reach * t * Math.sin(angle) + w * Math.cos(angle),
    ];
    for (let n = 0; n < 17; n++) {
      const t = n / 17,
        width = 0.075 + Math.sin(t * 3.14) * 0.43;
      for (const side of [-1, 1]) {
        const a = xy(t, 0, 0),
          b = xy(t + 1 / 17, 0, 0);
        const c = xy(t + 0.13, width * side, width * (0.72 + fronds() * 0.36)),
          d = xy(t + 0.176, width * side, width * 0.87);
        positions.push(...a, ...b, ...c, ...b, ...d, ...c);
        for (let k = 0; k < 6; k++) colors.push(leaf.r, leaf.g, leaf.b);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export function boulevard({ scene, camera, scenery, roads, obstruction, buildings }) {
  const random = seeded(67878);
  const panes = windows(),
    storefront = shop();
  const roadway = paved('asphalt', 0xfdebd9),
    kerb = paved('pavement', 0xfff0d9);
  const street = surface('floor', 0xc4b394, 217, 217);
  const facadeTint = new T.Color(0xffefd5);
  for (const mesh of scenery) {
    const m = mesh.material,
      color = m.color.getHex();
    if (color === 0x505054) {
      mesh.material = roadway;
      mesh.castShadow = false;
    } else if (color === 0xb5aa91) {
      mesh.material = kerb;
      mesh.castShadow = false;
    } else if (color === 0x9d9771) {
      mesh.material = street;
      mesh.castShadow = false;
      mesh.userData.omitInReflection = true;
    } else if (color === 0x7b7764 || color === 0x4d6060) {
      mesh.material = panes;
      mesh.castShadow = false;
    } else if (m.userData.buildingWall) {
      const brick = color === 0xb57e64 || color === 0x928d80;
      mesh.material = surface(
        brick ? 'brick' : 'plaster',
        m.color.clone().lerp(facadeTint, 0.24).getHex(),
        5.5,
        3.5,
      );
    }
  }
  const groups = new Map(),
    transform = new T.Object3D();
  const cube = new T.BoxGeometry(),
    post = new T.CylinderGeometry(1, 1, 1, 9);
  const material = (color, roughness = 0.8) => new T.MeshStandardMaterial({ color, roughness });
  const satin = material(0x524243, 0.35),
    trim = material(0xe3bb8e),
    tar = material(0x393838),
    paint = material(0xf7e2ba);
  const lamp = material(0xffe4a5, 0.24);
  lamp.emissive.setHex(0xffcc84);
  const frond = palmCrown(),
    frondMat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.53 });
  const bark = surface('wood', 0xae8a62, 1, 9),
    cane = new T.CylinderGeometry(0.19, 0.44, 1, 9);
  function add(geo, m, x, y, z, w, h, d, rotation = 0, lean = 0) {
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.rotation.set(0, rotation, lean);
    transform.updateMatrix();
    const key = [geo.id, m.id, Math.floor((x + 90) / 180), Math.floor((z + 90) / 180)].join(':');
    if (!groups.has(key)) groups.set(key, { geo, m, matrices: [] });
    groups.get(key).matrices.push(transform.matrix.clone());
  }
  function palm(x, z, h) {
    add(cane, bark, x, h * 0.5, z, 1, h, 1, 0, 0.028);
    add(frond, frondMat, x - h * 0.028, h, z, 1, 0.94, 1, random() * 6);
    obstruction(x, z, 0.8, 0.8);
  }
  const storePos = [],
    storeUV = [];
  function front(x, z, w, face) {
    // Keep adjacent businesses distinct along either axis.
    const j = (((Math.round(x / 30) * 5 + Math.round(z / 30) * 3 + 17) % 8) + 8) % 8,
      u = (j % 2) * 0.5,
      v = 0.75 - Math.floor(j / 2) * 0.25;
    const point = (s, y) => [x + s * w * 0.5 * Math.cos(face), y, z - s * w * 0.5 * Math.sin(face)];
    const a = point(-1, -0.1),
      b = point(1, -0.1),
      c = point(1, 5.16),
      d = point(-1, 5.16);
    storePos.push(...a, ...b, ...c, ...a, ...c, ...d);
    const l = u + 0.001,
      r = u + 0.499,
      o = v + 0.002,
      t = v + 0.248;
    storeUV.push(l, o, r, o, r, t, l, o, r, t, l, t);
    add(cube, satin, x, 5.24, z, w + 0.4, 0.24, 1.36, face);
    add(cube, trim, x, 5.4, z, w + 0.57, 0.12, 1.4, face);
    add(cube, lamp, x, 5.08, z, w - 0.11, 0.063, 0.85, face);
  }
  const nearRoad = (n) => roads.some((r) => Math.abs(n - r) === 30);
  for (const b of buildings) {
    const { x, z, h = 11 } = b,
      w = b.w - 2,
      d = b.d - 3;
    if (nearRoad(x)) {
      const side = roads.includes(x - 30) ? -1 : 1;
      const face = side * Math.PI * 0.5;
      front(x + side * (w + 0.16), z, d * 1.9, face);
      for (let y = 7; y < h - 0.65; y += 3.6) {
        for (let j = -2; j <= 2; j++) {
          add(cube, panes, x + side * (w + 0.076), y, z + 3.43 * j, 2.18, 1.92, 0.12, face);
          add(cube, trim, x + side * (w + 0.12), y - 0.99, z + 3.43 * j, 2.38, 0.095, 0.35, face);
        }
      }
      for (const t of [-1, 1]) add(cube, trim, x + side * w, h / 2, z + t * (d - 0.23), 0.38, h, 0.44);
    }
    if (nearRoad(z)) {
      const side = roads.includes(z - 30) ? -1 : 1;
      const special = [
        [-30, -150],
        [150, 90],
        [-150, 210],
        [30, 30],
        [210, -30],
      ].some(([a, b]) => a === x && b === z);
      if (!special) front(x, z + side * (d + 0.238), w * 1.92, side > 0 ? 0 : Math.PI);
    }
  }
  const storefrontGeometry = new T.BufferGeometry();
  storefrontGeometry.setAttribute('position', new T.Float32BufferAttribute(storePos, 3));
  storefrontGeometry.setAttribute('uv', new T.Float32BufferAttribute(storeUV, 2));
  storefrontGeometry.computeVertexNormals();
  const stores = new T.Mesh(storefrontGeometry, storefront);
  stores.receiveShadow = true;
  scene.add(stores);
  const poles = [];
  for (const r of roads) {
    for (const s of [-1, 1]) {
      for (let j = -9; j <= 9; j++) {
        const z = 30 * j + (j % 2 ? 3.7 : 6.4);
        if (roads.some((c) => Math.abs(z - c) < 15)) continue;
        palm(r + s * 14.6, z, 12 + random() * 9);
        if (r === 0 || r === -120) palm(z, r + s * 14.1, 13 + random() * 7);
        if ((j + s) % 2 !== 0) continue;
        const x = r + s * 12.55;
        add(post, satin, x, 4.15, z - 8, 0.113, 8.5, 0.113);
        add(post, satin, x, 0.34, z - 8, 0.19, 0.78, 0.19);
        add(cube, satin, x - s * 1.63, 8.26, z - 8, 3.31, 0.17, 0.17, 0, s * 0.08);
        add(cube, tar, x - s * 3.43, 8.13, z - 8, 1.46, 0.31, 0.51);
        add(cube, lamp, x - s * 3.43, 7.94, z - 8, 1.22, 0.095, 0.4);
        obstruction(x, z - 8, 0.4, 0.4);
        poles.push(new T.Vector3(x - s * 3.43, 7.84, z - 8));
        // Metal expansion joints, drainage grilles and paper near the gutter.
        for (let n = 0; n < 9; n++) add(cube, tar, r + s * 9.51, 0.05, z - 7 + n * 0.125, 0.46, 0.03, 0.061);
        for (let n = 0; n < 6; n++) {
          add(
            cube,
            paint,
            r + s * (8.99 + random() * 0.8),
            0.06,
            z - 9 + random() * 6,
            0.08 + random() * 0.16,
            0.006,
            0.145,
            random() * 6,
          );
        }
      }
    }
    for (const c of roads) {
      for (const side of [-1, 1]) {
        for (let j = -4; j <= 4; j++) {
          add(cube, paint, r + side * 11.5, 0.045, c + j * 1.95, 2.36, 0.012, 0.83);
          add(cube, paint, r + j * 1.95, 0.045, c + side * 11.5, 0.83, 0.012, 2.36);
        }
      }
    }
  }
  for (const { geo, m, matrices } of groups.values()) {
    const mesh = new T.InstancedMesh(geo, m, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = m === satin || m === bark;
    mesh.receiveShadow = m !== lamp;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    scene.add(mesh);
    scenery.push(mesh);
  }
  const lamps = [0, 1, 2].map(() => new T.PointLight(0xffb962, 36, 19, 2));
  lamps.forEach((o) => scene.add(o));
  // Layered ridges on the north skyline. Offset peaks avoid repeating cones.
  for (let layer = 0; layer < 2; layer++) {
    const coords = [],
      idx = [];
    for (let i = 0; i <= 190; i++) {
      const h = 63 + layer * 38 + 32 * Math.sin(i * 0.146 + layer * 3) + 12 * Math.sin(i * 0.36) + random() * 5;
      const x = -950 + i * 10,
        z = -413 - 125 * layer;
      coords.push(x, -8, z, x, h, z - 57);
      if (i) idx.push(i * 2 - 2, i * 2, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2 - 1);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    scene.add(new T.Mesh(geo, material(layer ? 0x9c8090 : 0x614d52)));
  }
  const projected = new T.Vector3();
  return ({ level, darkness, inside, high }) => {
    const far = level === 3 ? 128 : level > 0 ? 204 : high ? 395 : 280;
    for (const mesh of scenery) {
      mesh.boundingBox.clampPoint(camera.position, projected);
      mesh.visible = !inside && projected.distanceToSquared(camera.position) < far * far;
    }
    stores.visible = !inside;
    lamp.emissiveIntensity = 0.75 + darkness * 4;
    storefront.emissiveIntensity = 0.26 + darkness * 1.45;
    panes.emissiveIntensity = 0.14 + darkness * 1.24;
    poles.sort((a, b) => a.distanceToSquared(camera.position) - b.distanceToSquared(camera.position));
    lamps.forEach((l, i) => {
      l.position.copy(poles[i]);
      l.intensity = inside || level > 1 ? 0 : 7 + darkness * 138;
    });
  };
}
