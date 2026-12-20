import * as T from './three.js';
const TAU = Math.PI * 2;
const signedPower = (n, p) => Math.sign(n) * Math.abs(n) ** p;
const point = (p) => new T.Vector3(...p);

// Repeating cut rubber and jersey weave, made once for both team colors.
const surfaces = new Map();
function swatch(kind) {
  if (surfaces.has(kind)) return surfaces.get(kind);
  const size = 128;
  const bytes = new Uint8Array(size * size * 4);
  let seed = 27533;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const a = ((x + y) * Math.PI) / 4,
        b = ((x - y) * Math.PI) / 4;
      seed = (Math.imul(1664525, seed) + 1013904223) | 0;
      const grain = seed / 2147483648;
      const v =
        kind === 'rubber'
          ? 0.57 + 0.35 * Math.min(Math.sin(a * 0.5) + 0.5, Math.cos(b * 0.5) + 0.5)
          : kind === 'weave'
            ? 0.72 + 0.12 * Math.sin(a) + 0.12 * Math.cos(b) * Math.sign(Math.sin(a * 0.5)) + grain * 0.1
            : 0.91 + 0.031 * Math.sin(y * 0.54) + 0.06 * grain;
      bytes.fill(T.MathUtils.clamp(Math.round(255 * v), 0, 255), i, i + 3);
      bytes[i + 3] = 255;
    }
  const map = new T.DataTexture(bytes, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  map.repeat.set(kind === 'machine' ? 5 : 3, kind === 'rubber' ? 1 : 2);
  surfaces.set(kind, map);
  return map;
}

// Strip lights reflected in curved anodized surfaces. Using the view-space
// reflection lets the highlights travel naturally as the marker rocks.
function polished(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
    vec3 ray=reflect(-normalize(vViewPosition),normal);
    float sky=smoothstep(-.28,.76,ray.y);
    float strip=abs(dot(ray,vec3(.317,.923,.219))-.435);
    float bank=abs(ray.x+.74*ray.z-.19);
    float rough=roughnessFactor*roughnessFactor;
    float key=1.-smoothstep(.025,.088+rough,strip);
    float edge=1.-smoothstep(.018,.062+.85*rough,bank);
    vec3 reflection=vec3(.16,.21,.29)*sky+.034;
    reflection+=vec3(.86,.94,1.)*key*(1.13-.69*rough);
    reflection+=vec3(.29,.55,.67)*edge*smoothstep(-.45,.3,ray.y);
    reflection+=vec3(.32,.15,.055)*(1.-smoothstep(-.51,-.34,ray.y));
    float fresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
    vec3 tint=mix(vec3(.046),diffuseColor.rgb,metalnessFactor);
    outgoingLight+=reflection*(tint+fresnel*.32)*(1.-rough*.9);
    #include <opaque_fragment>
  `,
  );
}

export function workshop(parent, team) {
  const groups = new Map();
  function material(color, metalness, roughness, finish, emission = 0) {
    const map = finish ? swatch(finish) : null;
    const m = new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      map,
      emissive: color,
      emissiveIntensity: emission,
      bumpMap: map,
      bumpScale: finish === 'rubber' ? 0.071 : finish === 'weave' ? 0.023 : 0.011,
    });
    if (roughness < 0.6) m.onBeforeCompile = polished;
    return m;
  }
  const mat = {
    armor: material(0x313b40, 0.64, 0.34, 'machine'),
    shell: material(0x172125, 0.51, 0.4, 'machine'),
    dark: material(0x0a0f13, 0.23, 0.57),
    steel: material(0x879299, 0.84, 0.25, 'machine'),
    black: material(0x06090c, 0.03, 0.77),
    rubber: material(0x252a2e, 0.11, 0.73, 'rubber'),
    lime: material(team, 0.23, 0.31, 'machine', 0.12),
    light: material(team, 0.05, 0.35, null, 0.65),
    glove: material(0x20262a, 0.02, 0.83, 'weave'),
    palm: material(0x0d1317, 0.04, 0.84, 'rubber'),
    pad: material(0x343b40, 0.12, 0.57, 'weave'),
    jacket: material(0x424b50, 0.08, 0.84, 'weave'),
    seam: material(0x778183, 0.2, 0.52),
    tape: material(team, 0.06, 0.58, 'weave', 0.085),
  };
  // Knit the contrast bands and their stitch rows into the sleeve itself.
  // Their edges follow its folds, even at the steep angle of a sighted view.
  mat.jacket.onBeforeCompile = (shader) => {
    shader.uniforms.stripe = { value: team };
    shader.fragmentShader =
      'uniform vec3 stripe;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
     #include <color_fragment>
     float along = vMapUv.y * .5;
     float margin = fwidth(along)*.6+.0006;
     float mark = 1.-smoothstep(.019,.019+margin,abs(along-.332));
     float binder = 1.-smoothstep(.021,.021+margin,abs(along-.414));
     float stitch = 1.-smoothstep(.0018,.0018+margin,abs(abs(along-.414)-.016));
     float dash = smoothstep(-.28,.27,sin(vMapUv.x*134.04));
     vec3 knit = diffuseColor.rgb/diffuse;
     diffuseColor.rgb = mix(diffuseColor.rgb,stripe*knit,mark);
     diffuseColor.rgb = mix(diffuseColor.rgb,knit*vec3(.005,.009,.013),binder);
     diffuseColor.rgb += vec3(.11,.12,.13)*stitch*dash;
   `,
      );
  };
  const matrix = new T.Matrix4(),
    q = new T.Quaternion(),
    euler = new T.Euler();
  // Merge static pieces by finish, including the screws, barrel ports, glove
  // panels and seams. No canvas painting or mesh rebuilding during gameplay.
  function part(mat, geometry, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1]) {
    q.setFromEuler(euler.set(...rotation));
    matrix.compose(point(position), q, point(scale));
    geometry.applyMatrix4(matrix);
    if (!groups.has(mat)) groups.set(mat, { p: [], n: [], uv: [], indices: [] });
    const dest = groups.get(mat),
      base = dest.p.length / 3;
    const { position: p, normal: n, uv } = geometry.attributes;
    for (let i = 0; i < p.count; i++) {
      dest.p.push(p.getX(i), p.getY(i), p.getZ(i));
      dest.n.push(n.getX(i), n.getY(i), n.getZ(i));
      dest.uv.push(uv.getX(i), uv.getY(i));
    }
    const index = geometry.index;
    for (let i = 0; i < (index ? index.count : p.count); i++)
      dest.indices.push(base + (index ? index.getX(i) : i));
    geometry.dispose();
  }
  function finish() {
    for (const [m, batch] of groups) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(batch.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(batch.n, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(batch.uv, 2));
      g.setIndex(batch.indices);
      parent.add(new T.Mesh(g, m));
    }
    groups.clear();
  }
  function box(m, size, pos, bevel = 0, rot) {
    const [w, h, d] = size;
    const segments = bevel ? 3 : 1;
    const g = new T.BoxGeometry(w, h, d, segments, segments, segments);
    if (bevel) {
      const { position, normal } = g.attributes;
      const r = Math.min(bevel, w * 0.48, h * 0.48, d * 0.48);
      const v = new T.Vector3(),
        center = new T.Vector3(),
        half = point(size).multiplyScalar(0.5).addScalar(-r);
      const lo = half.clone().negate();
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i);
        center.copy(v).multiplyScalar(3).clamp(lo, half);
        v.set(
          Math.abs(v.x) > w * 0.25 ? Math.sign(v.x) : 0,
          Math.abs(v.y) > h * 0.25 ? Math.sign(v.y) : 0,
          Math.abs(v.z) > d * 0.25 ? Math.sign(v.z) : 0,
        ).normalize();
        normal.setXYZ(i, v.x, v.y, v.z);
        center.addScaledVector(v, r);
        position.setXYZ(i, center.x, center.y, center.z);
      }
    }
    part(m, g, pos, rot);
  }
  function cylinder(m, r, len, pos, axis = 'z', segments = 24, r0 = r) {
    part(
      m,
      new T.CylinderGeometry(r, r0, len, segments),
      pos,
      axis === 'z'
        ? [Math.PI / 2, 0, 0]
        : axis === 'x'
          ? [0, 0, -Math.PI / 2]
          : axis === 'y'
            ? [0, 0, 0]
            : axis,
    );
  }
  function oval(m, size, pos, rot, segments = 14) {
    part(m, new T.SphereGeometry(1, segments, Math.max(5, Math.round(segments * 0.65))), pos, rot, size);
  }
  function skin(m, rows, sides, callback, us = 1, vs = 1) {
    const p = [],
      uv = [],
      faces = [],
      stride = sides + 1;
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= sides; j++) {
        const v = callback(i, (TAU * j) / sides, j / sides);
        p.push(v.x, v.y, v.z);
        uv.push((us * j) / sides, (vs * i) / rows);
        if (i && j) {
          const n = i * stride + j;
          faces.push(n - stride - 1, n - stride, n, n - stride - 1, n, n - 1);
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(faces);
    g.computeVertexNormals();
    const normal = g.attributes.normal,
      a = new T.Vector3(),
      b = new T.Vector3();
    for (let i = 0; i <= rows; i++) {
      const idx = i * stride;
      a.fromBufferAttribute(normal, idx)
        .add(b.fromBufferAttribute(normal, idx + sides))
        .normalize();
      normal.setXYZ(idx, a.x, a.y, a.z);
      normal.setXYZ(idx + sides, a.x, a.y, a.z);
    }
    part(m, g);
  }
  // Longitudinal sections [z, half width, half height, center Y, center X].
  function loft(m, sections, power = 1, sides = 24) {
    skin(m, sections.length - 1, sides, (i, a) => {
      const [z, w, h, cy = 0, cx = 0] = sections[i];
      return new T.Vector3(
        cx + w * signedPower(Math.cos(a), power),
        cy + h * signedPower(Math.sin(a), power),
        z,
      );
    });
  }
  function tube(m, path, radii, sides = 10, segments = path.length * 2, flat = 1, detail = 0) {
    const curve = new T.CatmullRomCurve3(path.map(point));
    const frames = curve.computeFrenetFrames(segments, false);
    const centers = curve.getPoints(segments);
    skin(m, segments, sides, (i, a) => {
      const u = (i / segments) * (radii.length - 1),
        k = Math.floor(u);
      const r = T.MathUtils.lerp(radii[k], radii[Math.min(k + 1, radii.length - 1)], u - k);
      const fold =
        1 +
        detail *
          (0.45 * Math.sin(4 * a + i * 0.86) +
            0.48 * Math.cos(3 * a - i * 1.5) +
            0.36 * Math.sin(6 * a + i * 0.4));
      return centers[i]
        .clone()
        .addScaledVector(frames.normals[i], r * fold * Math.cos(a))
        .addScaledVector(frames.binormals[i], r * flat * fold * Math.sin(a));
    });
  }
  return { part, finish, mat, material, loft, oval, cylinder, box, tube };
}
