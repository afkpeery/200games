import * as T from 'three';
const { sin, cos } = Math;
const { smoothstep } = T.MathUtils;

// Each ribbon has a sewn root on the waist, with the lighter tips lagging
// behind a turn. All panels, beads and binding share one dynamic mesh.
export function flyingFringe(spec, rig, anchor) {
  const ruby = spec.id === 'ruby',
    pearl = spec.id === 'pearl';
  const strips = [],
    indices = [],
    colors = [];
  const silk = new T.Color(spec.base),
    velvet = new T.Color(spec.deep),
    gold = new T.Color(spec.trim);
  const mirror = new T.Color(0xe3f7ff),
    black = new T.Color(0x181020);
  const steps = 8;
  function strip(side, center, arc, root, length, flare, style, material, index) {
    const start = colors.length / 3;
    strips.push({ side, center, arc, root, length, flare, style, index });
    for (let k = 0; k <= steps; k++) {
      const end = k === steps;
      const color = end ? gold : style === 'pearls' ? (k % 2 ? mirror : gold) : material;
      for (const edge of [0, 1]) {
        const shade = style === 'mirror' && edge ? mirror : color;
        colors.push(shade.r, shade.g, shade.b);
      }
      if (k > 0) {
        const b = start + k * 2;
        indices.push(b - 2, b - 1, b, b, b - 1, b + 1);
      }
    }
  }
  for (const side of [-1, 1]) {
    if (ruby) {
      // Open-front velvet bustle, scalloped in two tiers with gold-edged tails.
      for (let i = 0; i < 22; i++) {
        const angle = 0.66 + i * 0.118;
        const cut = 0.196 + 0.158 * smoothstep(angle, 0.76, 2.54) + 0.024 * sin(i * 0.72);
        strip(side, angle, 0.068, 0.059, cut, 0.102, 'silk', i % 3 ? silk : velvet, i);
        strip(side, angle, 0.067, 0.052, cut * 0.71, 0.119, 'silk', i % 4 ? velvet : silk, i);
        if (i % 2 === 0) strip(side, angle, 0.013, 0.048, cut + 0.025, 0.134, 'braid', gold, i);
      }
    } else if (pearl) {
      // Three offset lengths of silver seed beads on a dropped ivory sash.
      for (let i = 0; i < 39; i++) {
        const angle = 0.03 + i * 0.08;
        const cut = 0.132 + 0.048 * sin(2 * angle - 0.54) + 0.089 * sin(angle);
        strip(side, angle, 0.029, 0.046, cut + 0.014 * cos(i * 2.9), 0.075, 'pearls', gold, i);
        strip(side, angle + 0.034, 0.022, 0.074, cut * 0.76, 0.092, 'pearls', mirror, i);
        if (i % 2 === 0) strip(side, angle, 0.018, 0.039, cut + 0.049, 0.088, 'braid', gold, i);
      }
    } else {
      // Mirrored tabs cut on the bias, with a longer row over one hip.
      for (let i = 0; i < 20; i++) {
        const angle = 0.69 + i * 0.127;
        const cut = (side === 1 ? 0.151 : 0.225) + 0.044 * sin(4 * angle) + 0.043 * (i % 2);
        strip(side, angle, 0.062, 0.06, cut, 0.107, 'mirror', i % 3 ? silk : velvet, i);
        strip(side, angle - 0.056, 0.009, 0.054, cut + 0.027, 0.12, 'braid', i % 2 ? gold : black, i);
      }
    }
  }
  const position = new T.BufferAttribute(new Float32Array(colors.length), 3).setUsage(T.DynamicDrawUsage);
  const g = new T.BufferGeometry();
  g.setAttribute('position', position);
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    metalness: pearl ? 0.53 : ruby ? 0.21 : 0.46,
    roughness: pearl ? 0.29 : ruby ? 0.44 : 0.26,
  });
  const skirt = new T.Mesh(g, material);
  skirt.name = ruby ? 'Crimson split bustle' : pearl ? 'Silver bead fringe' : 'Mirror sash';
  skirt.frustumCulled = false;
  skirt.scale.setScalar(rig.joints[0][1]);
  rig.top.parent.add(skirt);
  const turn = anchor.rotation;
  let previous = turn.y,
    trail = 0,
    last = null;
  return (time, beat, energy, solo = false) => {
    skirt.visible = !solo;
    if (solo) {
      previous = turn.y;
      last = time;
      trail = 0;
      return;
    }
    const dt = Math.max(0, Math.min(0.12, time - (last ?? time)));
    const delta = turn.y - previous;
    const speed = Math.atan2(sin(delta), cos(delta)) / Math.max(dt, 0.016);
    const pull = T.MathUtils.clamp(speed * 0.088, -0.52, 0.52);
    trail = T.MathUtils.damp(trail, pull, 8, dt);
    previous = turn.y;
    last = time;
    let i = 0;
    for (const { side, center, arc, root, length, flare, style, index } of strips) {
      const hip = rig.limbs[side > 0 ? 0 : 1].hip;
      const sweep = sin(0.5 * beat + 0.38 * index) * energy;
      const kick = Math.max(0, -sin(hip.rotation.x) * cos(center));
      const front = Math.max(0, cos(center));
      const sway = 0.081 * sweep + 0.041 * sin(0.91 * beat + index * 0.45);
      const distance = flare * 0.69 + Math.abs(trail) * 0.158 + 0.043 * sweep + 0.2 * kick;
      const ya = root + 0.022 * sin(center) - 0.023;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const theta = side * center + (sway - trail) * t * t;
        const width =
          arc * (style === 'pearls' ? (k % 2 ? 0.45 : 1) : style === 'mirror' && k === steps ? 0.27 : 1);
        const ripple = 0.012 * sin(index * 2.42 + beat * 0.44 + t * 2);
        const radius = (distance + ripple) * t;
        const y =
          ya - length * 0.61 * t + 0.022 * sweep * t * t + (0.045 * kick + 0.041 * Math.abs(trail)) * t;
        for (let sign = -1; sign <= 1; sign += 2) {
          const a = theta + sign * width;
          position.setXYZ(
            i++,
            (0.202 + radius) * sin(a),
            y,
            (0.148 + radius * 0.86) * cos(a) + front * 0.042 * t,
          );
        }
      }
    }
    position.needsUpdate = true;
    g.computeVertexNormals();
  };
}
