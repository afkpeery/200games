import { surface } from './surfaces.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export function environment({ scene, renderer, SETS, CONFIG, lanes, TAU, colors, mix, clamp }) {
  // Original procedural textures, materials and geometry.
  function rng(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function texture(kind) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const random = rng(kind.length * 3109);
    const noise = ctx.createImageData(256, 256);
    for (let i = 0; i < noise.data.length; i += 4) {
      const v = 118 + random() * 94;
      noise.data.set([v, v, v, 255], i);
    }
    ctx.putImageData(noise, 0, 0);
    if (kind === 'wood') {
      for (let x = 0; x < 256; x += 32) {
        ctx.fillStyle = '#24201b';
        ctx.fillRect(x, 0, 2, 256);
        ctx.fillStyle = '#ffffff30';
        ctx.fillRect(x + 2, 0, 2, 256);
      }
      for (let i = 0; i < 195; i++) {
        ctx.fillStyle = i % 2 ? '#31241438' : '#fff0cc38';
        ctx.fillRect(random() * 256, random() * 256, 1, 5 + random() * 75);
      }
    }
    if (kind === 'stone') {
      for (let y = 0; y < 256; y += 32) {
        for (let x = -32; x < 256; x += 64) {
          const p = x + (y % 64 ? 0 : 32),
            c = 125 + random() * 85;
          ctx.fillStyle = '#383732';
          ctx.fillRect(p, y, 64, 32);
          ctx.fillStyle = 'rgba(' + c + ',' + c + ',' + c + ',.63)';
          ctx.beginPath();
          ctx.roundRect(p + 2, y + 2, 60, 28, 4);
          ctx.fill();
        }
      }
    }
    for (let i = 0; i < 240; i++) {
      const x = random() * 256,
        y = random() * 256;
      ctx.strokeStyle = i % 3 ? '#16111033' : '#fff9e466';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + random() * 18, y + random() * 3);
      ctx.stroke();
    }
    const result = new T.CanvasTexture(canvas);
    result.colorSpace = T.SRGBColorSpace;
    result.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return result;
  }
  const maps = Object.fromEntries(
    ['wood', 'stone', 'metal', 'dirt', 'leather'].map((kind) => [kind, texture(kind)]),
  );
  const palette = new Map();
  function material(color, kind = '', glow = false) {
    const id = [color, kind, glow].join('/');
    if (!glow && (kind === 'wood' || kind === 'metal' || kind === 'stone' || kind === 'dirt')) {
      const finish = SETS.findIndex((set) => set.floor === color);
      if (finish >= 0) return stageFloor(finish);
      // Preserve the brown/green/tungsten accents while leaving grain visible.
      const tone = new T.Color(color).lerp(new T.Color(0xf7ddbb), 0.17);
      return surface(kind, tone.getHex(), 1, 1, false);
    }
    if (!palette.has(id))
      palette.set(
        id,
        new T.MeshStandardMaterial({
          color,
          map: maps[kind] || null,
          bumpMap: maps[kind] || null,
          bumpScale: kind === 'stone' ? 0.06 : 0.018,
          roughness: kind === 'metal' ? 0.41 : 0.82,
          metalness: kind === 'metal' ? 0.48 : 0.02,
          emissive: glow ? color : 0,
          emissiveIntensity: glow ? 1.35 : 0,
        }),
      );
    return palette.get(id);
  }
  const cube = new T.BoxGeometry(1, 1, 1);
  const tube = new T.CylinderGeometry(1, 1, 1, 10);
  const ball = new T.SphereGeometry(1, 12, 9);
  const disc = new T.RingGeometry(0.095, 0.34, 36, 1);
  const rainbow = [];
  for (let i = 0; i < disc.attributes.position.count; i++) {
    const angle = Math.atan2(disc.attributes.position.getY(i), disc.attributes.position.getX(i));
    const col = new T.Color().setHSL(angle / TAU + 0.5, 0.76, 0.66);
    rainbow.push(col.r, col.g, col.b);
  }
  disc.setAttribute('color', new T.Float32BufferAttribute(rainbow, 3));
  const cdMaterial = new T.MeshPhysicalMaterial({
    color: 0xefedff,
    vertexColors: true,
    metalness: 0.3,
    roughness: 0.25,
    iridescence: 1,
    side: T.DoubleSide,
    emissive: 0x6b60a2,
    emissiveIntensity: 0.43,
  });
  function part(parent, geometry, mat, x, y, z, w = 1, h = 1, d = 1) {
    const mesh = new T.Mesh(geometry, mat);
    mesh.castShadow = mesh.receiveShadow = !!mat.isMeshStandardMaterial && !mat.transparent;
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  function box(parent, mat, x, y, z, w, h, d) {
    return part(parent, cube, mat, x, y, z, w, h, d);
  }
  function group(parent, x = 0, y = 0, z = 0) {
    const node = new T.Group();
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  }
  function bar(parent, mat, a, b, radius = 0.05) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b),
      delta = to.clone().sub(from);
    const mid = from.addScaledVector(delta, 0.5);
    const mesh = part(parent, tube, mat, mid.x, mid.y, mid.z, radius, delta.length(), radius);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
    return mesh;
  }
  const iron = material(colors.iron, 'metal'),
    black = material(colors.black, 'metal');
  const amber = material(colors.danger, 'metal', true),
    tape = material(0xded3b9, 'leather');
  const brass = material(0xce9a53, 'metal'),
    teal = material(colors.cyan, 'metal', true);
  const signCache = new Map();
  function sign(parent, label, x, y, z, width, height, fg = '#ffe3ae', bg = '#38251a') {
    const id = [label, fg, bg].join('/');
    if (!signCache.has(id)) {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 96);
      ctx.strokeStyle = fg;
      ctx.lineWidth = 4;
      ctx.strokeRect(7, 7, 498, 82);
      ctx.fillStyle = fg;
      ctx.font = '900 57px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 256, 50, 477);
      const map = new T.CanvasTexture(canvas);
      map.colorSpace = T.SRGBColorSpace;
      signCache.set(id, new T.MeshBasicMaterial({ map, side: T.DoubleSide, transparent: bg === 'transparent' }));
    }
    return box(parent, signCache.get(id), x, y, z, width, height, 0.022);
  }
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 64;
  const shadowContext = shadowCanvas.getContext('2d');
  const shadowGradient = shadowContext.createRadialGradient(32, 32, 3, 32, 32, 31);
  shadowGradient.addColorStop(0, '#100c0bc9');
  shadowGradient.addColorStop(1, '#100c0b00');
  shadowContext.fillStyle = shadowGradient;
  shadowContext.fillRect(0, 0, 64, 64);
  const shadowMat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadowCanvas),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const plane = new T.PlaneGeometry(1, 1);
  // Set dressing. Tiles are built in route space and then placed in the world.

  function batch(node) {
    node.updateMatrixWorld(true);
    const byMaterial = new Map();
    const inverse = node.matrixWorld.clone().invert();
    node.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const geo = mesh.geometry.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
      // Apply a constant metre scale after transforming each face. Floors
      // and walls keep their grain even where a tile splits for a stunt gap.
      if (mesh.material.userData.finish && mesh.geometry === cube) {
        const { position: p, normal: n, uv } = geo.attributes;
        const unit = mesh.material.userData.finish === 'wood' ? 1.85 : 3.333;
        for (let i = 0; i < uv.count; i++) {
          const top = Math.abs(n.getY(i)) > 0.6,
            side = Math.abs(n.getX(i)) > 0.6;
          uv.setXY(i, (side ? p.getZ(i) : p.getX(i)) / unit, (top ? -p.getZ(i) : p.getY(i)) / unit);
        }
      }
      if (!byMaterial.has(mesh.material)) byMaterial.set(mesh.material, []);
      byMaterial.get(mesh.material).push(geo);
    });
    node.clear();
    for (const [mat, geometries] of byMaterial) {
      const merged = mergeGeometries(geometries);
      for (const geo of geometries) geo.dispose();
      const mesh = new T.Mesh(merged, mat);
      mesh.userData.dispose = true;
      mesh.castShadow = !!mat.isMeshStandardMaterial && !mat.userData.reflecting;
      mesh.receiveShadow = !!mat.isMeshStandardMaterial;
      node.add(mesh);
    }
  }
  function discard(node) {
    node.traverse((child) => {
      if (child.userData.dispose) child.geometry.dispose();
    });
    node.removeFromParent();
  }
  const placards = ['WARDROBE', 'FOLEY', 'PROP DEPT.', 'CLOSED SET', 'STUDIO 05'];
  const setsDoors = ['WESTERN UNIT', 'NOIR UNIT', 'ORBIT STAGE', 'CASTLE UNIT', 'BACKLOT ROOF'];
  const rails = [material(0x544738, 'wood'), material(0x3c3d3d, 'metal'), iron, material(0x4b4239, 'wood'), iron];
  const beamMat = new T.MeshBasicMaterial({
    color: 0xffc181,
    transparent: true,
    opacity: 0.063,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  });
  const hazeMat = new T.MeshBasicMaterial({
    color: 0xaabbc4,
    map: shadowMat.map,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  });
  const beamGeometry = new T.ConeGeometry(1, 1, 16, 1, true);
  function shaft(g, x, y, z, lean) {
    part(g, beamGeometry, beamMat, x, y, z, 1.25, 4, 1.25).rotation.z = lean;
  }
  function lightStand(g, x, z, height = 2.7, color = amber) {
    bar(g, iron, [x, 0, z], [x, height, z], 0.045);
    for (let i = 0; i < 3; i++) {
      const angle = (i * TAU) / 3;
      bar(g, iron, [x, 0.45, z], [x + Math.cos(angle) * 0.45, 0.03, z + Math.sin(angle) * 0.45], 0.033);
    }
    const lamp = group(g, x, height, z);
    lamp.rotation.y = x > 0 ? -0.6 : 0.6;
    box(lamp, black, 0, 0, 0, 0.51, 0.44, 0.4);
    box(lamp, color, 0, 0, 0.213, 0.39, 0.31, 0.025);
    for (const s of [-1, 1]) box(lamp, iron, s * 0.24, 0, 0.29, 0.026, 0.45, 0.2).rotation.y = s * 0.33;
  }
  function truss(g, x1, x2, y, z) {
    for (const h of [y, y + 0.33]) bar(g, iron, [x1, h, z], [x2, h, z], 0.048);
    const count = Math.ceil((x2 - x1) / 0.64);
    const step = (x2 - x1) / count;
    for (let i = 0; i < count; i++)
      bar(
        g,
        iron,
        [x1 + i * step, y + (i % 2) * 0.33, z],
        [x1 + (i + 1) * step, y + ((i + 1) % 2) * 0.33, z],
        0.031,
      );
  }
  function gate(g, set, z, turn = 0) {
    const width = turn ? 7.4 : 8.0;
    const height = turn ? 3.65 : 4.65;
    for (const s of [-1, 1]) {
      box(g, iron, (s * width) / 2, height / 2, z, 0.39, height, 0.58);
      box(g, turn ? amber : teal, s * (width / 2 - 0.22), height / 2, z + 0.32, 0.085, height - 0.21, 0.035);
    }
    box(g, black, 0, height, z, width + 0.45, turn ? 0.85 : 0.62, 0.72);
    sign(
      g,
      turn === -1 ? '<<<  TURN LEFT' : turn === 1 ? 'TURN RIGHT  >>>' : setsDoors[set],
      0,
      height,
      z + 0.377,
      turn ? 5.2 : 4.7,
      turn ? 0.51 : 0.43,
      turn ? '#ffbe72' : '#d1fff2',
      '#20201e',
    );
    if (!turn) {
      const door = material(SETS[set].side, 'metal');
      for (const s of [-1, 1]) {
        const wing = box(g, door, s * 4.35, 2.12, z, 1.6, 4.2, 0.17);
        wing.rotation.y = s * 0.31;
        box(g, iron, s * 4.52, 1.77, z + 0.17, 1.01, 0.06, 0.09);
      }
    }
  }
  function west(g, r, base, s, index) {
    const z = -5,
      x = s * 5.65,
      h = 3.8 + r() * 2.8;
    const wood = material(r() < 0.48 ? 0x93623e : 0x765340, 'wood');
    box(g, wood, x, h / 2, z, 0.23, h, 9.9);
    box(g, base, x, 0.09, z, 3.1, 0.18, 9.9);
    box(g, wood, x * 0.89, 3.22, z, 1.65, 0.15, 9.9).rotation.z = s * 0.1;
    for (const oz of [-3.85, 0, 3.85]) {
      box(g, base, s * 4.17, 1.53, z + oz, 0.14, 3.06, 0.15);
      box(g, black, x - s * 0.135, 1.73, z + oz, 0.055, 1.17, 0.9);
      box(g, base, x - s * 0.18, 1.72, z + oz, 0.068, 0.085, 0.9);
    }
    const names =
      s < 0
        ? ['COSTUMES', 'ASSAY OFFICE', 'LIVERY', 'GENERAL STORE']
        : ['DRY GOODS', 'FEED & GRAIN', 'SALOON', 'POST OFFICE'];
    const town = sign(
      g,
      names[Math.abs(index) % names.length],
      x - s * 0.17,
      h - 0.64,
      z,
      3.98,
      0.55,
      '#e4c38e',
      '#523624',
    );
    town.rotation.y = (-s * Math.PI) / 2;
    for (const oz of [-4.3, 4.3]) {
      bar(g, base, [x, 0.25, z + oz], [x + s * 2.1, 0.14, z + oz], 0.075);
      bar(g, base, [x, 2.9, z + oz], [x + s * 2.1, 0.14, z + oz], 0.075);
    }
    bar(g, wood, [s * 4.17, 0.94, z + 1.3], [s * 4.17, 0.94, z + 3.6], 0.078);
  }
  function noir(g, r, base, s) {
    const x = s * 5.2,
      z = -5,
      h = 6.5 + r() * 3;
    box(g, base, x, h / 2, z, 0.62, h, 10);
    for (const oz of [-3, 0, 3]) {
      for (const y of [2.18, 4.27, 6.2]) {
        box(g, iron, x - s * 0.34, y, z + oz, 0.09, 1.15, 1.04);
        box(
          g,
          material(y === 2.18 ? 0xa77942 : 0x171c22, '', y === 2.18),
          x - s * 0.395,
          y,
          z + oz,
          0.025,
          0.91,
          0.83,
        );
        box(g, black, x - s * 0.42, y, z + oz, 0.04, 0.91, 0.053);
      }
    }
    const neon = sign(
      g,
      s === 1 ? 'DARKROOM' : 'EDIT SUITE',
      s * 4.82,
      3.2,
      z,
      3.4,
      0.41,
      s === 1 ? '#fda486' : '#74f9e4',
      '#182327',
    );
    neon.rotation.y = (-s * Math.PI) / 2;
    box(g, iron, s * 4.42, 4, z, 0.88, 0.15, 6.2);
    for (const oz of [-3, -1.5, 0, 1.5, 3]) bar(g, iron, [s * 4.01, 4, z + oz], [s * 4.01, 4.89, z + oz], 0.036);
    bar(g, iron, [s * 4.01, 4.89, z - 3], [s * 4.01, 4.89, z + 3], 0.041);
    for (let i = 0; i < 9; i++) box(g, iron, s * 4.37, 0.35 + i * 0.38, z + 3.38, 0.08, 0.058, 0.56);
    box(g, iron, s * 4.43, 0.24, z - 3, 0.8, 0.48, 1.25);
  }
  function ship(g, r, base, s) {
    const x = s * 4.08,
      z = -5;
    box(g, base, x, 2.33, z, 0.43, 4.66, 10);
    for (const oz of [-3.3, 0, 3.3]) {
      box(g, iron, x - s * 0.24, 1.1, z + oz, 0.124, 1.55, 3.13);
      box(g, black, x - s * 0.31, 2.75, z + oz, 0.15, 1.22, 3.02);
      box(g, teal, x - s * 0.39, 2.18, z + oz, 0.065, 0.075, 2.82);
      if (r() < 0.51) {
        box(g, material(0x34a95b, '', true), x - s * 0.4, 2.84, z + oz, 0.06, 0.94, 2.66);
        for (const u of [-0.8, 0, 0.8]) {
          box(g, black, x - s * 0.445, 2.84, z + oz + u, 0.025, 0.23, 0.033);
          box(g, black, x - s * 0.445, 2.84, z + oz + u, 0.025, 0.032, 0.23);
        }
      }
    }
    box(g, iron, s * 3.42, 4.6, z, 1.25, 0.36, 10).rotation.z = s * 0.42;
    box(g, teal, s * 2.94, 4.33, z, 0.08, 0.074, 9.6);
  }
  function castle(g, r, base, s) {
    const x = s * 5.31,
      z = -5;
    box(g, base, x, 2.49, z, 1.3, 4.98, 10);
    for (const oz of [-4, -2, 0, 2, 4]) box(g, base, x, 5.29, z + oz, 1.37, 0.63, 0.94);
    const cut = material(0x2c2a2b);
    for (const oz of [-2.7, 2.7]) box(g, cut, x - s * 0.657, 3.22, z + oz, 0.035, 1.32, 0.18);
    const post = s * 4.38;
    bar(g, rails[3], [post, 1.81, z], [post, 2.75, z], 0.079);
    part(g, ball, amber, post, 2.87, z, 0.15, 0.28, 0.14);
    part(g, ball, material(0xffd579, '', true), post - s * 0.027, 2.94, z, 0.085, 0.2, 0.07);
    shaft(g, post - s * 0.53, 1.84, z, -s * 0.39);
    box(g, iron, s * 4.22, 0.2, z - 3, 0.62, 0.4, 0.98);
  }
  function roof(g, r, base, s) {
    const z = -5,
      x = s * 4.63;
    box(g, base, x, 0.31, z, 0.31, 0.62, 10);
    for (const oz of [-4, 0, 4]) {
      bar(g, iron, [x, 0.62, z + oz], [x, 1.46, z + oz], 0.049);
      bar(g, iron, [x, 1.46, z + oz - 1.95], [x, 1.46, z + oz + 1.95], 0.048);
      box(g, base, s * 8, 0.75, z + oz, 2.35, 1.5, 2.12);
      for (let row = 0; row < 3; row++)
        box(g, iron, s * 7.37, 0.76 + row * 0.17, z + oz + 1.069, 1.0, 0.048, 0.029);
    }
    lightStand(g, s * 5.49, z - 2);
    shaft(g, s * 4.73, 1.07, z - 1, s * 0.54);
  }
  const dressing = [west, noir, ship, castle, roof];
  function stageFloor(set) {
    const name = ['dirt', 'asphalt', 'metal', 'floor', 'floor'][set];
    return surface(name, [0xffca85, 0xfff6ec, 0x8299aa, 0xe4c7a4, 0xababac][set], 1, 1, set !== 2);
  }
  function buildFloor(g, set, gapLane, length) {
    const style = SETS[set];
    const m = stageFloor(set);
    const bottom = material(0x252421, 'stone');
    const segment = (x, w, front, size) => box(g, m, x, -0.17, -front - size / 2, w, 0.34, size);
    if (gapLane === null) segment(0, 8.15, 0, length);
    else {
      for (const lane of lanes) {
        const x = lane * CONFIG.laneWidth;
        if (lane !== gapLane) segment(x, CONFIG.laneWidth, 0, length);
        else {
          segment(x, CONFIG.laneWidth, 0, 3.85);
          segment(x, CONFIG.laneWidth, 6.15, length - 6.15);
          box(g, bottom, x, -0.92, -5, CONFIG.laneWidth, 0.15, 2.3);
          for (const z of [-3.86, -6.14]) box(g, amber, x, 0.022, z, CONFIG.laneWidth, 0.05, 0.075);
        }
      }
      for (const s of [-1, 1]) segment(s * 3.8, 0.55, 0, length);
    }
    for (const s of [-1, 1]) {
      box(g, rails[set], s * 3.94, 0.027, -length / 2, 0.12, 0.065, length);
      for (let z = -1; z > -length; z -= 2.5)
        box(g, set === 2 ? teal : brass, s * 3.95, 0.072, z, 0.16, 0.048, 0.28);
    }
    if (set === 0 || set === 4) {
      for (const x of [-0.82, 0.82]) {
        box(g, iron, x, 0.016, -length / 2, 0.071, 0.036, length);
      }
    }
  }

  // Dress only the edges of the stage. Never consume gameplay random numbers.
  // These points are outside the stunt lanes, including the wide landings.
  function dress(g, set, index) {
    const k = Math.abs(index) % 6;
    const speck = rng((index + 51) * 18427);
    if (set === 0 || set === 1) {
      const debris = material(set === 0 ? 0x826046 : 0x594e47);
      for (let i = 0; i < 47; i++) {
        const side = speck() < 0.5 ? -1 : 1;
        const width = 0.009 + speck() * 0.032;
        box(
          g,
          debris,
          side * (3.68 - speck() ** 3 * 1.96),
          0.009,
          -speck() * 10,
          width * 2,
          0.008 + width * 0.21,
          width,
        ).rotation.y = speck() * 3;
      }
      for (let i = 0; i < 4; i++) {
        const side = speck() < 0.5 ? -1 : 1;
        const mark = box(
          g,
          material(0xbfa281),
          side * (3.01 + speck() * 0.68),
          0.018,
          -speck() * 10,
          0.13,
          0.006,
          0.23,
        );
        mark.rotation.set(0.052, speck() * 3, 0.04);
      }
    }
    const choose = (a, b, c) => (k % 3 === 0 ? a : k % 3 === 1 ? b : c);
    const lit = material(0xffba67, '', true),
      tar = material(0x443534, 'leather');
    const moss = material(0x567054),
      steel = material(0x878d91, 'metal');
    for (const s of [-1, 1]) {
      const wall = s * 5.46;
      if (set === 0) {
        const timber = surface('wood', 0xd6a077);
        const door = surface('wood', 0x805237);
        box(g, timber, wall, 1.22, -6.9, 0.15, 2.42, 1.31);
        box(g, door, wall - s * 0.08, 1.27, -6.9, 0.06, 2.1, 1.08);
        for (const h of [0.52, 1.38]) box(g, timber, wall - s * 0.13, h, -6.9, 0.055, 0.14, 1.05);
        part(g, ball, brass, wall - s * 0.22, 1.18, -6.53, 0.058, 0.058, 0.058);
        const wood = surface('wood', 0xfac995);
        for (const z of [-8.85, -5, -1.15]) {
          for (const off of [-0.38, -0.125, 0.125, 0.38]) {
            box(g, k % 3 === 0 ? tar : lit, wall - s * 0.025, 1.74, z + off, 0.03, 0.92, 0.22);
          }
          box(g, wood, wall - s * 0.08, 1.16, z, 0.25, 0.12, 1.11);
          box(g, wood, wall - s * 0.08, 1.7, z, 0.14, 0.07, 1.05);
        }
        // Bare practical bulbs, awning ribs and suspension wires.
        for (let j = 0; j < 10; j++) {
          const z = -0.45 - j * 0.99;
          box(g, timber, s * 4.99, 3.03, z, 1.69, 0.082, 0.06);
          if (j % 2 === 0) part(g, ball, lit, s * 4.26, 2.91, z, 0.058, 0.082, 0.058);
        }
        for (const z of [-1.44, -5.12, -8.86]) {
          bar(g, timber, [s * 4.18, 2.32, z], [s * 4.18, 3.07, z + 0.68], 0.052);
          bar(g, timber, [s * 4.18, 2.32, z], [s * 4.18, 3.07, z - 0.68], 0.052);
        }
        const z = k % 2 === 0 ? -3 : -8;
        part(g, tube, door, s * 4.62, 0.64, z, 0.345, 0.91, 0.345);
        for (const y of [0.31, 0.97]) part(g, tube, iron, s * 4.62, y, z, 0.355, 0.055, 0.355);
        for (const d of [-1, 1]) box(g, timber, s * 4.18, 0.085, z + 1, 0.78, 0.078, 0.24).rotation.y = d * 0.14;
        if (k % 3 === 1) {
          const a = s * 4.16;
          sign(g, s === 1 ? 'HOTEL' : 'SHERIFF', a, 2.38, -1.1, 1.94, 0.445, '#eed5a7', '#70311f');
          for (const dx of [-0.66, 0.66]) bar(g, iron, [a + dx, 2.57, -1.1], [a + dx, 3.19, -1.1], 0.018);
        }
        if (k % 2 === 0) {
          for (const z of [-8, -1]) bar(g, black, [s * 4.18, 3, z], [s * 4.92, 5.49, z], 0.017);
        }
      } else if (set === 1) {
        for (const z of [-8.4, -5.42, -2.1]) {
          box(g, steel, s * 4.74, 1.49, z, 0.32, 0.13, 1.55);
          bar(g, steel, [s * 4.82, 0.3, z + 0.85], [s * 4.82, 7.1, z + 0.85], 0.051);
        }
        const poster = sign(
          g,
          choose('ROOMS', 'TAXI', '24 HRS'),
          s * 4.55,
          2.74,
          -1,
          1.23,
          0.31,
          '#ffc398',
          '#452133',
        );
        poster.rotation.z = s * 0.012;
        box(g, tar, s * 4.41, 0.46, -6.54, 0.67, 0.92, 1.35);
        box(g, iron, s * 4.39, 0.95, -6.54, 0.7, 0.09, 1.42);
        for (let n = 0; n < 6; n++) {
          const z = -3.27 - 0.35 * n;
          box(g, steel, s * 4.68, 0.086, z, 0.055, 0.16, 0.25);
        }
      } else if (set === 2) {
        // Closed ceiling so simulated showers cannot fall through a soundstage.
        if (s === 1) box(g, steel, 0, 5.02, -5, 8.6, 0.17, 10);
        for (let j = 0; j < 6; j++) {
          box(g, iron, s * 1.57, 4.86, -0.75 - j * 1.67, 3.04, 0.2, 1.45);
          box(g, teal, s * 1.08, 4.74, -0.75 - j * 1.67, 0.21, 0.06, 0.94);
          for (const dz of [0, 0.13, 0.26])
            box(g, black, s * 3.65, 0.67, -0.75 - j * 1.67 + dz, 0.12, 0.63, 0.048);
        }
      } else if (set === 3) {
        const x = s * 4.53;
        for (const y of [1.04, 4.7]) box(g, steel, x, y, -5, 0.29, 0.2, 9.97);
        for (const z of [-1.3, -8.7]) {
          box(g, tar, x, 3.57, z, 0.1, 2.15, 0.86);
          box(g, brass, x - s * 0.068, 3.63, z, 0.04, 0.09, 0.87);
          box(g, brass, x - s * 0.068, 3.63, z, 0.04, 1.41, 0.12);
          for (let j = 0; j < 5; j++)
            part(g, ball, moss, x - s * 0.23, 0.11, z + j * 0.2, 0.23, 0.18 + 0.034 * j, 0.27);
        }
      } else {
        for (let j = 0; j < 4; j++) {
          const h = 6 + Math.abs(((j + 7 * k + s) * 13) % 16),
            x = s * (17 + (j % 2) * 3.4),
            z = -2 - j * 2.5;
          box(g, tar, x, h * 0.5 - 3, z, 6, h, 3.8);
          for (let n = 0; n < 3; n++)
            box(g, n % 2 ? steel : lit, x - s * 3.01, h - 4 - n * 1.37, z, 0.072, 0.49, 1.8);
        }
        bar(g, steel, [s * 4.19, 0, -7], [s * 4.19, 4.85, -7], 0.056);
        for (let d = 0; d < 5; d++)
          bar(g, steel, [s * 4.19, 4.3 + d * 0.1, -6.35], [s * 4.19, 4.3 + d * 0.1, -7.65], 0.015);
      }
    }
    if (set === 0 && k % 3 === 2) {
      for (let i = -7; i <= 7; i++) {
        const h = 5.66 + i * i * 0.019;
        if (i < 7)
          bar(g, black, [i * 0.71, h, -5], [(i + 1) * 0.71, 5.66 + (i + 1) * (i + 1) * 0.019, -5], 0.014);
        part(g, ball, lit, i * 0.71, h - 0.1, -5, 0.045, 0.093, 0.045);
      }
    }
  }

  function setPiece(g, set, r, index) {
    dress(g, set, index);
    const base =
      set === 1
        ? surface('brick', 0xc5c2c0)
        : material(SETS[set].side, ['wood', 'stone', 'metal', 'stone', 'metal'][set]);
    for (const s of [-1, 1]) dressing[set](g, r, base, s, index);
    if (index % 3 === 1) {
      if (set === 0 || set === 4) lightStand(g, 4.18, -7.9, 2.7);
      if (set === 1 || set === 3) part(g, plane, hazeMat, 3.65, 1.18, -7, 2.8, 2.6, 1);
      if (set === 2 || set === 4) truss(g, -4, 4, set === 2 ? 4.59 : 5.35, -6.4);
    }
    if (set === 4 && index % 4 === 0) {
      const x = -9,
        z = -7;
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          bar(g, iron, [x + a * 1.43, 0, z + b * 1.43], [x + a * 0.93, 6.5, z + b * 0.93], 0.081);
      part(g, tube, material(0x866149, 'metal'), x, 6.7, z, 1.49, 2.18, 1.49);
      part(g, ball, iron, x, 7.83, z, 1.6, 0.51, 1.6);
      sign(g, 'BACKLOT', x, 6.78, z + 1.45, 2.1, 0.43);
      box(g, base, 12, 2, -20, 10, 4, 5);
      sign(g, 'HOLLYWOOD', 12, 4.8, -17.8, 9.4, 1.13, '#eedfc3', 'transparent');
    }
  }

  // Obstacles and pickups use the same route coordinates as the player.
  const hazardTypes = ['dolly', 'stand', 'cable', 'wall', 'pyro', 'boom', 'scaffold', 'gap', 'rigging'];
  const hazardLabels = {
    dolly: 'Camera dolly',
    stand: 'Fallen light stand',
    cable: 'Cable bundle',
    wall: 'Breakaway wall',
    pyro: 'Pyrotechnics',
    boom: 'Swinging boom mic',
    scaffold: 'Collapsing scaffold',
    gap: 'Floor gap',
    rigging: 'Low rigging',
  };
  const hazardHelp = {
    dolly: 'SHIFT LANES',
    stand: 'JUMP',
    cable: 'JUMP',
    wall: 'SHIFT LANES',
    pyro: 'SHIFT LANES',
    boom: 'SLIDE',
    scaffold: 'SLIDE',
    gap: 'JUMP',
    rigging: 'SLIDE',
  };
  const powerLabels = { magnet: 'Tape-head magnet', boost: 'Megaphone boost', mult: 'Clapperboard ×2' };
  function hazard(kind, root, x, z) {
    const g = group(root, x, 0, z);
    const warning = box(g, amber, 0, 0.033, 1.3, 1.86, 0.066, 0.14);
    warning.rotation.z = 0.01;
    const body = group(g);
    if (kind === 'dolly') {
      box(body, iron, 0, 0.32, 0, 1.66, 0.24, 1.56);
      box(body, brass, 0, 0.49, 0, 1.61, 0.075, 1.48);
      box(body, black, 0, 1.25, -0.13, 0.65, 0.43, 0.71);
      part(body, tube, iron, 0, 1.29, 0.29, 0.173, 0.36, 0.173).rotation.x = Math.PI / 2;
      bar(body, iron, [0, 0.55, 0], [0, 1.23, 0], 0.11);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          part(body, tube, black, a * 0.72, 0.18, b * 0.55, 0.16, 0.11, 0.16).rotation.z = Math.PI / 2;
    }
    if (kind === 'stand') {
      lightStand(body, 0, 0, 1.48);
      body.rotation.z = 1.26;
      body.position.x = 0.68;
      body.position.y = 0.45;
    }
    if (kind === 'cable') {
      for (let i = 0; i < 4; i++) {
        const coil = new T.Mesh(new T.TorusGeometry(0.4 + i * 0.075, 0.065, 6, 18), i % 2 ? black : iron);
        coil.userData.dispose = true;
        coil.position.set(0.19 * i - 0.34, 0.15 + i * 0.083, 0);
        coil.rotation.x = 1.29;
        body.add(coil);
      }
    }
    if (kind === 'wall') {
      box(body, material(0x955b41, 'stone'), 0, 1.12, 0, 1.91, 2.24, 0.25);
      for (const [x, y, angle] of [
        [-0.29, 1.74, -0.34],
        [0.02, 1.2, 0.57],
        [0.29, 0.64, 0.23],
      ])
        box(body, black, x, y, 0.14, 0.029, 0.61, 0.028).rotation.z = angle;
      sign(body, 'BREAKAWAY', 0, 1.53, 0.15, 1.27, 0.22);
    }
    if (kind === 'pyro') {
      for (const s of [-1, 1]) {
        box(body, black, s * 0.58, 0.24, 0, 0.42, 0.46, 0.66);
        part(body, tube, brass, s * 0.58, 0.58, 0, 0.115, 0.34, 0.115);
        part(body, ball, amber, s * 0.58, 0.88, 0, 0.19, 0.44, 0.19);
      }
      part(body, ball, material(0xffdb88, '', true), 0, 0.91, 0, 0.43, 0.63, 0.4);
    }
    if (kind === 'boom') {
      for (const s of [-1, 1]) bar(g, iron, [s * 1.02, 0, 0], [s * 1.02, 2.93, 0], 0.075);
      bar(g, iron, [-1.02, 2.93, 0], [1.02, 2.93, 0], 0.072);
      bar(body, brass, [0, 2.94, 0], [0, 1.28, 0], 0.065);
      part(body, ball, black, 0, 1.31, 0, 0.49, 0.15, 0.22);
      box(body, amber, 0, 1.47, 0, 0.7, 0.08, 0.32);
    }
    if (kind === 'scaffold' || kind === 'rigging') {
      for (const s of [-1, 1]) {
        for (const depth of [-0.45, 0.45]) bar(g, iron, [s * 0.99, 0, depth], [s * 0.99, 2.72, depth], 0.054);
        bar(g, iron, [s * 0.99, 0.04, -0.45], [s * 0.99, 2.72, 0.45], 0.05);
      }
      truss(body, -0.95, 0.95, 1.22, 0);
      box(body, amber, 0, 1.23, 0.11, 1.91, 0.075, 0.084);
      if (kind === 'scaffold')
        box(body, material(0x80604a, 'wood'), 0, 1.8, 0, 1.93, 0.53, 0.58).rotation.z = 0.13;
    }
    return { g, body, kind, done: false };
  }
  const cone = new T.ConeGeometry(0.35, 0.66, 14, 1);
  function pickup(kind, root, x, y, z, s) {
    const g = group(root, x, y, z);
    if (kind === 'cd') part(g, disc, cdMaterial, 0, 0, 0);
    if (kind === 'vhs') {
      box(g, black, 0, 0, 0, 0.81, 0.45, 0.19);
      box(g, tape, 0, -0.1, 0.104, 0.64, 0.13, 0.018);
      for (const a of [-1, 1])
        part(g, tube, brass, a * 0.21, 0.09, 0.11, 0.083, 0.027, 0.083).rotation.x = Math.PI / 2;
    }
    if (kind === 'magnet') {
      box(g, brass, 0, -0.17, 0, 0.66, 0.23, 0.25);
      for (const a of [-1, 1]) {
        box(g, material(0xe84139, '', true), a * 0.23, 0.09, 0, 0.2, 0.48, 0.26);
        box(g, tape, a * 0.23, 0.32, 0, 0.2, 0.14, 0.26);
      }
    }
    if (kind === 'boost') {
      part(g, cone, amber, 0, 0, 0).rotation.z = Math.PI / 2;
      box(g, black, 0.12, -0.21, 0, 0.13, 0.39, 0.15).rotation.z = 0.22;
    }
    if (kind === 'mult') {
      box(g, black, 0, 0, 0, 0.69, 0.47, 0.15);
      box(g, tape, 0, 0.23, 0, 0.72, 0.12, 0.15).rotation.z = 0.15;
      for (const a of [-0.2, 0, 0.2]) box(g, black, a, 0.238, 0.084, 0.074, 0.099, 0.018).rotation.z = -0.28;
      sign(g, '×2', 0, -0.035, 0.086, 0.4, 0.17);
    }
    return { kind, g, s, y, taken: false };
  }

  return {
    rng,
    material,
    part,
    group,
    box,
    bar,
    tube,
    ball,
    plane,
    iron,
    black,
    amber,
    teal,
    brass,
    sign,
    shadowMat,
    shaft,
    batch,
    discard,
    lightStand,
    gate,
    buildFloor,
    setPiece,
    hazard,
    pickup,
    hazardTypes,
    hazardLabels,
    hazardHelp,
    powerLabels,
  };
}
