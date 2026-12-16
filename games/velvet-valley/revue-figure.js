import * as T from 'three';
const { smoothstep, lerp } = T.MathUtils;

// Proportions are in units of the pelvis height, so the same rules fit all
// three skeletons. Preserve the original bind coordinates for the costume cut.
const measurements = {
  ruby: { hip: 0.151, thigh: 0.188, bust: 0.083, taper: 0.117 },
  pearl: { hip: 0.161, thigh: 0.176, bust: 0.079, taper: 0.089 },
  kit: { hip: 0.136, thigh: 0.197, bust: 0.075, taper: 0.103 },
};
const bell = (v, center, width) => Math.exp(-(((v - center) / width) ** 2));

export function fitFigure(geometry, waist, id) {
  const { hip, thigh, bust, taper } = measurements[id];
  const p = geometry.attributes.position;
  const pattern = p.clone();
  geometry.setAttribute('patternPoint', pattern);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / waist,
      y = p.getY(i) / waist,
      z = p.getZ(i) / waist;
    const ax = Math.abs(x),
      side = Math.sign(x);
    const torso = 1 - smoothstep(ax, 0.18, 0.218);
    const center = side * lerp(0.198, 0.146, smoothstep(y, 0.11, 0.53));
    const ankle = (1 - smoothstep(y, 0.08, 0.34)) * 0.31;
    const hipLine = bell(y, 0.918, 0.143) * smoothstep(y, 0.64, 0.85);
    const upperLeg = bell(y, 0.77, 0.173) * smoothstep(y, 0.48, 0.67) * (1 - smoothstep(y, 0.845, 0.98));
    const middle = bell(y, 1.163, 0.119) * torso;
    const front = smoothstep(z, 0.008, 0.131);
    const chest = bell(y, 1.382, 0.109) * torso;
    const round = bell(ax, 0.092, 0.102);
    const rib = bell(y, 1.32, 0.13) * torso;
    const outerLeg = (ax - 0.103) * smoothstep(ax, 0.003, 0.064);
    const hipX = x * (1 + hip * hipLine) + side * thigh * upperLeg * outerLeg;
    const lateral = side * chest * smoothstep(ax, 0.048, 0.16) * 0.023;
    let width = hipX - (x - center) * ankle - taper * middle * x + lateral;
    const seat = hipLine * (z - 0.026) * (z < 0.026 ? 0.267 : 0.128);
    const leg = (z - 0.036) * thigh * upperLeg;
    const curve = chest * front * (0.009 + (bust - 0.009) * round);
    const abdomen = middle * (z - 0.036) * 0.228;
    let depth = z + seat + leg + curve - abdomen - (z - 0.028) * ankle + 0.007 * rib;
    // Shape the front panels over a soft elliptical profile, taking the
    // point off the tailored shirt darts while retaining the side seams.
    const frontPanel =
      smoothstep(z, 0.106, 0.169) * torso * smoothstep(y, 1.256, 1.351) * (1 - smoothstep(y, 1.435, 1.523));
    if (frontPanel > 0) {
      const radius = ((ax - 0.093) / 0.105) ** 2 + ((y - 1.378) / 0.121) ** 2;
      const rise = Math.sqrt(Math.max(0.028, 1 - radius));
      const envelope = 0.15 + (0.029 + bust) * rise;
      depth = lerp(depth, envelope, frontPanel * 0.84);
    }
    // Conform the overlap of the two separate meshes to a single curve.
    const overlap = smoothstep(y, 0.972, 1.035) * (1 - smoothstep(y, 1.085, 1.17));
    if (overlap > 0 && ax < 0.245) {
      const angle = Math.atan2(x / 0.199, (z - 0.034) / 0.133);
      const belly = smoothstep(y, 0.908, 1.201);
      const shift = 0.026 + 0.041 * belly;
      width = lerp(width, Math.sin(angle) * (0.245 - 0.111 * belly), overlap);
      depth = lerp(depth, shift + Math.cos(angle) * (0.159 - 0.079 * belly), overlap);
    }
    p.setXYZ(i, width * waist, y * waist, depth * waist);
  }
  // Smooth duplicate normals along stitched UV seams without changing the
  // texture islands, skeleton weights or breathing morph targets.
  geometry.computeVertexNormals();
  const { normal } = geometry.attributes;
  const vertices = new Map(),
    sum = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 10000)).join('/');
    const twin = vertices.get(key);
    if (twin === undefined) {
      vertices.set(key, i);
      continue;
    }
    sum.fromBufferAttribute(normal, twin);
    sum.set(sum.x + normal.getX(i), sum.y + normal.getY(i), sum.z + normal.getZ(i));
    if (sum.lengthSq() < 0.05) continue;
    sum.normalize();
    normal.setXYZ(twin, sum.x, sum.y, sum.z);
    normal.setXYZ(i, sum.x, sum.y, sum.z);
  }
  geometry.computeBoundingSphere();
}
