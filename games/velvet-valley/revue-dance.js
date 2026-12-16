import * as T from 'three';
const { cos, sin, PI, abs } = Math;
const { damp, lerp, smoothstep } = T.MathUtils;

// Wrist targets in shoulder space, in arm lengths. Each column of three
// values is outward, upward, forward. Phrases last eight counts and loop.
const phrases = {
  ruby: [
    [
      [0.48, 0.64, 0.36],
      [0.24, 0.83, 0.28],
      [0.52, 0.58, 0.48],
      [0.81, 0.03, 0.32],
      [0.56, -0.39, 0.31],
      [-0.18, -0.53, 0.46],
      [-0.22, -0.22, 0.67],
      [0.21, 0.16, 0.71],
    ],
    [
      [-0.06, -0.59, 0.46],
      [0.35, -0.34, 0.52],
      [0.73, -0.17, 0.48],
      [0.57, 0.29, 0.52],
      [0.13, 0.75, 0.37],
      [0.43, 0.71, 0.24],
      [0.73, 0.31, 0.46],
      [0.53, -0.19, 0.42],
    ],
  ],
  pearl: [
    [
      [0.27, 0.59, 0.43],
      [0.52, 0.21, 0.33],
      [0.44, -0.29, 0.49],
      [0.07, -0.64, 0.26],
      [0.06, -0.62, 0.2],
      [0.23, -0.31, 0.58],
      [0.79, 0.11, 0.33],
      [0.59, 0.38, 0.18],
    ],
    [
      [0.04, -0.59, 0.23],
      [0.12, -0.67, 0.16],
      [0.63, -0.23, 0.49],
      [0.49, 0.23, 0.44],
      [0.23, 0.72, 0.28],
      [-0.26, 0.42, 0.32],
      [-0.27, 0.09, 0.35],
      [0.21, -0.11, 0.56],
    ],
  ],
  kit: [
    [
      [0.33, 0.82, 0.25],
      [0.06, 0.54, 0.2],
      [-0.28, -0.48, 0.47],
      [0.06, -0.68, 0.23],
      [0.03, -0.64, 0.2],
      [0.47, -0.16, 0.41],
      [0.74, 0.36, 0.32],
      [0.21, 0.02, 0.48],
    ],
    [
      [0.03, -0.65, 0.21],
      [0.16, -0.64, 0.19],
      [0.34, 0.36, 0.27],
      [0.52, 0.77, 0.18],
      [0.38, 0.66, 0.25],
      [-0.09, 0.28, 0.35],
      [-0.39, -0.29, 0.45],
      [0.05, -0.64, 0.2],
    ],
  ],
};

function sample(phrase, beat, out) {
  const n = Math.floor(beat),
    u = beat - n;
  for (let axis = 0; axis < 3; axis++) {
    const a = phrase[(n - 1) & 7][axis],
      b = phrase[n & 7][axis],
      c = phrase[(n + 1) & 7][axis],
      d = phrase[(n + 2) & 7][axis];
    out.setComponent(
      axis,
      b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * b - a - 3 * c + d))),
    );
  }
}

// Two-link IK with a pole vector. Solving in the local space of the shoulder
// or hip keeps costumes, wrists and ankles attached through the stage turns.
function chain(parent, joint, end) {
  const l = joint.position.length(),
    m = end.position.length();
  const upper = joint.position.clone().normalize(),
    lower = end.position.clone().normalize();
  const elbow = new T.Vector3(),
    forearm = new T.Vector3(),
    axis = new T.Vector3();
  const q = new T.Quaternion(),
    r = new T.Quaternion(),
    inverse = new T.Quaternion();
  return (goal, pole, mix = 1) => {
    const d = T.MathUtils.clamp(goal.length(), abs(l - m) + 0.003, l + m - 0.004);
    axis.copy(goal).normalize();
    const along = (l * l + d * d - m * m) / (2 * d);
    const bend = Math.sqrt(Math.max(0, l * l - along * along));
    elbow.copy(pole).projectOnPlane(axis).normalize().multiplyScalar(bend).addScaledVector(axis, along);
    forearm.copy(axis).multiplyScalar(d).sub(elbow);
    q.setFromUnitVectors(upper, elbow.normalize());
    r.setFromUnitVectors(lower, forearm.normalize().applyQuaternion(inverse.copy(q).invert()));
    if (mix === 1) {
      parent.quaternion.copy(q);
      joint.quaternion.copy(r);
    } else {
      parent.quaternion.slerp(q, mix);
      joint.quaternion.slerp(r, mix);
    }
  };
}

export function choreography(spec, rig, anchor) {
  const { limbs, head, top, animateFace, joints } = rig;
  const ruby = spec.id === 'ruby',
    pearl = spec.id === 'pearl',
    kit = spec.id === 'kit';
  const { x: restX, y: restY, z: restZ } = top.parent.position;
  const pelvis = top.parent;
  const scale = restY / 0.855;
  const pole = new T.Vector3(),
    goal = new T.Vector3(),
    q = new T.Quaternion();
  const normal = new T.Vector3(0, 1, 0),
    restFoot = new T.Vector3();
  const shadowPlane = new T.PlaneGeometry(0.41, 0.74);
  const poses = limbs.map((limb, i) => {
    const shadow = new T.Mesh(shadowPlane, rig.shade.material.clone());
    shadow.rotation.x = -PI / 2;
    anchor.add(shadow);
    const { arm, elbow, wrist, hip, knee, foot } = limb;
    return {
      limb,
      shadow,
      arms: chain(arm, elbow, wrist),
      legs: chain(hip, knee, foot),
      reach: elbow.position.length() + wrist.position.length(),
      yaw: new T.Quaternion().setFromAxisAngle(normal, limb.side * 0.17),
      ankle: joints[8 + i * 6][1],
    };
  });
  let balance = 1;
  return ({ dt, clock, energy, count, traveling, applause, lift, lead, moving, drum, toss, cueTime }) => {
    const wave = count * PI;
    const weight = sin(0.5 * wave + (pearl ? 0.71 : kit ? 1.35 : 0.05));
    const groove = sin(wave + 0.44);
    const upper = energy * (1 - 0.86 * applause);
    const step = pearl ? 0.063 : kit ? 0.115 : 0.078;
    const shift = (pearl ? 0.071 : kit ? 0.1 : 0.093) * weight * upper;
    const dip = 0.017 + (0.025 + 0.041 * drum) * (1 - cos(2 * wave)) * 0.5 + 0.013 * abs(weight);
    const waistDrop = 0.012 + dip * upper + 0.062 * applause;
    balance = damp(balance, traveling < 1 ? 0 : moving ? 0.54 : 1, 12, dt);
    pelvis.position.set(
      restX + shift * scale * balance,
      lerp(pelvis.position.y, restY - waistDrop * scale, balance),
      restZ - 0.04 * scale * upper * groove * balance,
    );
    top.rotation.x = 0.052 + 0.041 * groove * upper + 0.76 * applause;
    top.rotation.z = (pearl ? 0.22 : 0.16) * weight * upper;
    top.rotation.y = (kit ? 0.43 : 0.31) * upper * sin(0.5 * wave + 0.78);
    head.rotation.set(
      -0.06 + 0.07 * groove * upper + 0.114 * applause,
      -0.66 * top.rotation.y + 0.12 * sin(0.26 * wave),
      -0.47 * top.rotation.z - 0.085 * upper * sin(0.62 * wave),
    );
    for (const [index, { limb, arms, legs, reach, ankle, yaw, shadow }] of poses.entries()) {
      const { side, arm, elbow, wrist, hip, knee, foot } = limb;
      // Keep weight on one leg; unfold the opposite foot and touch down
      // before moving the supporting leg. The deck-space ankle stays planted.
      const free = smoothstep(-side * weight, 0.05, 0.93);
      const accent = sin(wave * 0.25 + side * 0.59);
      const cross = kit ? -0.11 : 0.029;
      const ankleLift = free * (step + 0.061 * drum) * upper;
      const x = side * ((pearl ? 0.111 : 0.131) + free * upper * (cross + 0.056 * accent));
      const z = 0.034 + side * 0.049 + free * upper * (0.107 + 0.105 * accent);
      goal
        .set(x * scale, ankle + ankleLift * scale, z * scale)
        .sub(pelvis.position)
        .sub(hip.position);
      pole.set(side * 0.21, 0, 1);
      legs(goal, pole, balance);
      q.copy(hip.quaternion).multiply(knee.quaternion).invert().multiply(yaw);
      foot.quaternion.slerp(q, balance);
      restFoot
        .copy(foot.position)
        .applyQuaternion(knee.quaternion)
        .add(knee.position)
        .applyQuaternion(hip.quaternion)
        .add(hip.position)
        .add(pelvis.position);
      const s = pelvis.parent.scale.y;
      shadow.position.set(restFoot.x * s, 0.034, (restFoot.z + 0.048) * s);
      shadow.material.opacity = 0.89 * (1 - Math.min(0.91, Math.max(0, (restFoot.y - ankle) * 7.9)));
      const phrase = phrases[spec.id][index];
      sample(phrase, count * (kit ? 0.89 : pearl ? 0.73 : 0.72) + (lead ? 0 : 1.35), goal);
      const amp = 0.61 + 0.39 * energy;
      goal.x *= amp;
      goal.y = goal.y * amp - (1 - energy) * 0.31;
      goal.z += 0.03 * cos(0.41 * wave);
      if (lift) {
        // A wrist crossing above the forehead opens into an asymmetric fan arc.
        const sweep = smoothstep(cueTime, 0.51, 1.73);
        const high = ruby ? 0.77 + 0.052 * side : 0.58 - 0.18 * side;
        goal.x = lerp(goal.x, lerp(ruby ? -0.34 : 0.01, 0.79, sweep), lift);
        goal.y = lerp(goal.y, lerp(high, 0.09 + 0.31 * side, sweep), lift);
        goal.z = lerp(goal.z, 0.36 + 0.08 * side, lift);
      }
      if (toss && side === (pearl ? -1 : 1)) {
        goal.x = lerp(goal.x, 0.68, toss);
        goal.y = lerp(goal.y, -0.34, toss);
        goal.z = lerp(goal.z, 0.14, toss);
      }
      goal.y += 0.12 * drum * side * groove;
      goal.x = side * lerp(goal.x, ruby ? 0.72 : 0.41, applause);
      goal.y = lerp(goal.y, -0.46, applause);
      goal.z = lerp(goal.z, 0.34, applause);
      goal.multiplyScalar(reach);
      pole.set(side * (0.67 + 0.24 * smoothstep(goal.y, 0.035, 0.085)), -0.8, -0.54);
      arms(goal, pole);
      wrist.rotation.set(
        -0.16 + 0.21 * cos(0.53 * wave + side),
        side * 0.12,
        side * (0.06 + 0.23 * sin(0.47 * wave + index)),
      );
    }
    animateFace(clock, false);
    rig.meshes[5].morphTargetInfluences[1] = 0.39 + 0.12 * upper * cos(wave * 0.25);
  };
}
