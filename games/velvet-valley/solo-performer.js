import * as T from 'three';
import { COMPANY } from './revue.js';
import { makeRig } from './actors/rig.js';
import { portraitLight } from './actors/portrait-light.js';
import { legMetrics } from './actors/walk-cycle.js';
import { dress } from './revue-wardrobe.js';

const { sin, cos, PI, floor, sqrt } = Math;
const { smoothstep, clamp, lerp } = T.MathUtils;
const up = new T.Vector3(0, 1, 0),
  across = new T.Vector3(1, 0, 0);

// Wrists measured from each shoulder in arm lengths. Outward, up, forward.
// Two wrists can frame the face without meeting in the middle.
const low = [0.13, -0.88, 0.2],
  waist = [0.07, -0.62, 0.32],
  heart = [-0.208, -0.27, 0.48],
  offer = [0.15, -0.29, 0.74],
  wide = [0.66, -0.08, 0.34],
  diagonal = [0.48, 0.57, 0.33],
  crown = [0.14, 0.82, 0.28],
  frame = [-0.083, 0.27, 0.46],
  snap = [0.31, 0.07, 0.47],
  point = [0.34, 0.84, 0.16],
  sweep = [-0.27, -0.47, 0.58];

// Alternating shoe marks in floor coordinates. Each describes the landing,
// outward rotation, clearance in flight and any extra forward toe flick.
const home = [0.205, 0.035, 0.11, 0.076, 0],
  out = [0.378, 0.035, 0.34, 0.092, 0],
  back = [0.193, -0.213, 0.09, 0.104, 0],
  front = [0.165, 0.265, 0.18, 0.089, 0],
  tap = [0.151, 0.102, 0.06, 0.125, 0.08],
  kick = [0.19, 0.172, 0.04, 0.213, 0.23],
  turn = [0.307, 0.156, 0.59, 0.093, 0];

// Each row of steps or wrists is one bar per group of four. Facing changes
// on the half bar. The encore starts with the opposite lead foot.
// prettier-ignore
const scores = {
  ruby: {
    // A fan-shaped arm sweep passes from one hand to the other.
    signature: {
      steps:[out,tap,front,back, home,out,tap,turn, back,home,front,tap, turn,home,home,home],
      right:[wide,diagonal,crown,frame, heart,offer,wide,waist, low,wide,diagonal,crown, frame,wide,low,low],
      left:[waist,heart,offer,wide, diagonal,crown,frame,heart, offer,frame,crown,diagonal, wide,wide,low,low],
      facing:[0,.38,.64,.06,-.67,-.28,.18,.40,0],
    },
    // Cross the forearms low, then open both arcs in unison.
    encore: {
      steps:[back,turn,tap,front, out,home,turn,tap, front,back,home,turn, tap,out,home,home],
      right:[sweep,heart,frame,crown, diagonal,wide,waist,offer, crown,diagonal,wide,heart, frame,crown,wide,low],
      left:[heart,offer,frame,crown, diagonal,wide,snap,frame, low,waist,offer,wide, diagonal,crown,wide,low],
      facing:[0,-.58,-.32,.60,.24,.74,-.57,-.19,0],
    },
  },
  pearl: {
    // The wrist lingers behind the turning shoulder on the swung eighth.
    signature: {
      steps:[front,back,tap,home, back,front,home,tap, out,back,tap,front, home,out,home,home],
      right:[waist,offer,snap,waist, low,low,heart,snap, wide,diagonal,wide,waist, offer,heart,low,low],
      left:[low,waist,heart,offer, wide,snap,waist,low, waist,heart,frame,wide, offer,waist,low,low],
      facing:[0,.52,.19,-.61,-.12,.43,.11,-.32,0],
    },
    // A soft-shoe break and two answering phrases at the imaginary keys.
    encore: {
      steps:[tap,kick,back,turn, kick,tap,out,home, tap,front,turn,back, front,tap,home,home],
      right:[heart,snap,offer,waist, offer,offer,snap,frame, heart,sweep,offer,wide, snap,offer,waist,low],
      left:[snap,offer,waist,offer, heart,waist,sweep,offer, wide,diagonal,snap,waist, heart,offer,waist,low],
      facing:[0,-.17,-.62,.32,.56,-.11,.61,.29,0],
    },
  },
  kit: {
    // Diagonal disco points with a change of lead halfway through.
    signature: {
      steps:[out,tap,turn,tap, back,front,kick,home, tap,out,tap,turn, front,back,home,home],
      right:[point,sweep,point,waist, snap,wide,offer,frame, waist,low,waist,heart, wide,point,snap,low],
      left:[waist,low,waist,snap, wide,heart,frame,waist, point,sweep,point,waist, snap,diagonal,wide,low],
      facing:[0,.29,.48,-.21,.06,-.54,-.27,.38,0],
    },
    // Two brisk kicks, arm rolls and a mirrored pair of turns.
    encore: {
      steps:[kick,back,tap,kick, turn,home,front,back, tap,turn,home,out, kick,front,home,home],
      right:[snap,heart,offer,snap, diagonal,point,heart,sweep, waist,offer,frame,snap, wide,diagonal,wide,low],
      left:[offer,snap,heart,offer, sweep,heart,diagonal,point, snap,frame,offer,waist, wide,diagonal,wide,low],
      facing:[0,.26,-.35,.72,.37,-.62,-.20,.29,0],
    },
  },
};

// Analytic two-bone solve in the parent frame. The pole determines which
// way the elbow or knee folds while the end stays on its prescribed mark.
function chain(root, middle, end) {
  const a = middle.position.length(),
    b = end.position.length();
  const upper = middle.position.clone().normalize(),
    lower = end.position.clone().normalize();
  const axis = new T.Vector3(),
    bend = new T.Vector3(),
    tip = new T.Vector3();
  const inverse = new T.Quaternion();
  function solve(target, pole) {
    const d = clamp(target.length(), Math.abs(a - b) + 0.002, a + b - 0.001);
    axis.copy(target).normalize();
    const along = (a * a + d * d - b * b) / (2 * d);
    bend
      .copy(pole)
      .projectOnPlane(axis)
      .normalize()
      .multiplyScalar(sqrt(Math.max(0, a * a - along * along)))
      .addScaledVector(axis, along);
    tip.copy(axis).multiplyScalar(d).sub(bend).normalize();
    root.quaternion.setFromUnitVectors(upper, bend.normalize());
    tip.applyQuaternion(inverse.copy(root.quaternion).invert());
    middle.quaternion.setFromUnitVectors(lower, tip);
  }
  return { solve, reach: a + b };
}

function footMark(leg, score, count, index, energy, encore) {
  const beat = floor(count);
  const parity = encore ? 1 - index : index;
  const next = beat - ((beat + parity) & 1);
  const start = score.steps[next - 2] || home;
  const finish = score.steps[next] || home;
  // Touch down before lifting the opposite sole, including on a seek.
  const progress = smoothstep(count - next, 0.055, 0.92);
  const swing = sin(PI * progress);
  const mix = (axis) => lerp(home[axis], lerp(start[axis], finish[axis], progress), energy);
  leg.swing = swing * energy;
  leg.x = leg.side * mix(0);
  leg.z = mix(1) + leg.swing * finish[4];
  leg.yaw = leg.side * mix(2);
  leg.pitch = leg.swing * (finish === kick ? -0.26 : 0.19 * cos(PI * progress));
  const n = 54 + 40 * leg.pitch,
    k = floor(n);
  // Allow a few millimetres for sole deformation as the ankle flexes.
  leg.height = lerp(leg.contact[k], leg.contact[k + 1], n - k) + 0.003;
  leg.air = leg.swing * finish[3];
}

function handPath(out, phrase, count) {
  const beat = floor(count),
    u = count - beat;
  const a = phrase[beat - 2] || low,
    b = phrase[beat - 1] || low,
    c = phrase[beat] || low,
    d = phrase[beat + 1] || low;
  // Cubic tangents carry the wrist through each mark instead of stopping
  // the forearm abruptly on every count.
  for (let i = 0; i < 3; i++) {
    const v = (c[i] - a[i]) * 0.4,
      w = (d[i] - b[i]) * 0.4;
    out.setComponent(i, lerp(b[i], c[i], u * u * (3 - 2 * u)) + u * (1 - u) * ((1 - u) * v - u * w));
  }
  // Reach out through the middle of a high-to-low point. Folding the
  // forearm all the way to the shoulder would snap the elbow around.
  out.z += 0.24 * smoothstep(Math.abs(c[1] - b[1]), 0.5, 1.55) * sin(PI * u) ** 2;
}

export function createSoloPerformer(parent, id) {
  const spec = COMPANY.find((actor) => actor.id === id);
  if (!spec) throw new Error('Unknown Satin Room performer');
  const pearl = id === 'pearl',
    kit = id === 'kit';
  const anchor = new T.Group();
  anchor.name = spec.name;
  parent.add(anchor);
  const rig = makeRig(anchor, spec.model, spec.height);
  portraitLight(rig, spec.model);
  const costume = dress(spec, rig, anchor, true);
  const { head, top, meshes } = rig,
    pelvis = top.parent,
    base = pelvis.position.clone();
  // Gloves wrap a more detailed complexion shader than the main stage cast.
  meshes[5].material.customProgramCacheKey = () => 'solo-satin-portrait';
  const scale = pelvis.parent.scale.y;
  const shape = new T.PlaneGeometry(0.362, 0.675);
  rig.shade.material.opacity = 0.38;
  const limbs = rig.limbs.map((limb) => {
    const { hip, knee, foot, arm, elbow, wrist } = limb;
    const { contact } = legMetrics(limb, meshes[1].geometry);
    const shade = new T.Mesh(shape, rig.shade.material.clone());
    anchor.add(shade);
    return {
      ...limb,
      shade,
      contact,
      ankle: new T.Vector3(),
      legs: chain(hip, knee, foot),
      arms: chain(arm, elbow, wrist),
    };
  });
  const pole = new T.Vector3(),
    target = new T.Vector3(),
    offset = new T.Vector3();
  const q = new T.Quaternion(),
    face = new T.Quaternion(),
    inverse = new T.Quaternion();
  let clock = 0;

  function update(
    dt,
    {
      mode = 'talk',
      style = 'signature',
      elapsed = 0,
      duration = (16 * 60) / spec.tempo,
      reduced = false,
      cheer = 0,
    } = {},
  ) {
    const dance = mode === 'dance';
    const encore = style === 'encore';
    const score = encore ? scores[id].encore : scores[id].signature;
    const answer = dance ? clamp(cheer, 0, 1) : 0;
    if (!reduced) clock += clamp(dt, 0, 0.2);
    const count = !dance ? 0 : reduced ? 7 : clamp((16 * elapsed) / Math.max(0.001, duration), 0, 16);
    const wave = PI * count;
    const energy = (reduced ? 0.52 : 1) * smoothstep(count, 0, 0.8) * (1 - smoothstep(count, 15.15, 16));
    const finish = sin(PI * smoothstep(count, 13.9, 15.8)) * energy;
    const beat = count / 2,
      k = Math.min(7, floor(beat));
    const yaw = lerp(score.facing[k], score.facing[k + 1], smoothstep(beat - k, 0, 1)) * energy;
    const pulse = energy * (0.5 - 0.5 * cos(2 * wave));
    const breathe = sin(clock * 1.72);
    const groove = sin(wave - (pearl ? 0.72 : 0.31)) * energy;
    const idle = (1 - energy) * (pearl ? -0.045 : 0.04) * sin(clock * 0.92 + 0.37);
    for (const [i, leg] of limbs.entries()) footMark(leg, score, count, i, energy, encore);
    const [right, left] = limbs;
    const transfer = left.swing - right.swing;
    anchor.position.set(0.5 * (left.x + right.x) + 0.136 * transfer + idle, 0, 0.42 * (left.z + right.z));
    anchor.rotation.y = yaw;
    inverse.copy(anchor.quaternion).invert();
    pelvis.position.copy(base);
    pelvis.position.y -= 0.018 + (kit ? 0.047 : pearl ? 0.023 : 0.031) * pulse + 0.062 * finish;
    pelvis.rotation.set(0, 0.144 * groove, -0.066 * transfer);

    // Solve both feet in the room frame first. Limit pelvis height to the
    // shorter remaining reach so a turn never pulls a planted heel upwards.
    for (const leg of limbs) {
      const { ankle, shade, yaw: footYaw } = leg;
      ankle.set(leg.x, 0, leg.z).sub(anchor.position).applyQuaternion(inverse);
      shade.position.set(ankle.x, 0.008, ankle.z + 0.065);
      shade.rotation.set(-PI / 2, footYaw - yaw, 0, 'YXZ');
      shade.material.opacity = 0.82 * (1 - 0.8 * leg.swing);
      ankle.multiplyScalar(1 / scale);
      ankle.y = leg.height + leg.air / scale;
      offset.copy(leg.hip.position).applyQuaternion(pelvis.quaternion);
      const dx = ankle.x - offset.x - base.x,
        dz = ankle.z - offset.z - base.z;
      const maxHeight = sqrt(Math.max(0, (leg.legs.reach - 0.002) ** 2 - dx * dx - dz * dz));
      pelvis.position.y = Math.min(pelvis.position.y, ankle.y - offset.y + maxHeight);
    }
    const shoulderTurn = -0.23 * groove + 0.093 * sin(0.5 * wave) * energy + 0.042 * breathe;
    top.rotation.set(0.022 + 0.024 * breathe + 0.37 * finish, shoulderTurn, 0.12 * transfer + 0.02 * breathe);
    const look = clamp(-yaw - pelvis.rotation.y - shoulderTurn, -0.69, 0.69);
    head.rotation.set(
      -0.035 + 0.046 * groove + 0.026 * sin(clock * 3.8) + answer * 0.076,
      look + 0.041 * sin(clock * 0.91) * (1 - answer),
      -0.075 * transfer - 0.04 * breathe + answer * 0.1,
    );
    face.copy(pelvis.quaternion).invert();

    for (const [i, limb] of limbs.entries()) {
      const { side, ankle, hip, knee, foot, wrist, legs, arms } = limb;
      target.copy(ankle).sub(pelvis.position).applyQuaternion(face).sub(hip.position);
      pole.set(side * 0.13 + sin(limb.yaw - yaw) * 0.46, 0, 1);
      legs.solve(target, pole);
      foot.quaternion
        .copy(pelvis.quaternion)
        .multiply(hip.quaternion)
        .multiply(knee.quaternion)
        .invert()
        .multiply(q.setFromAxisAngle(up, limb.yaw - yaw))
        .multiply(q.setFromAxisAngle(across, limb.pitch));

      const swing = pearl ? 0.083 * sin(2 * wave) : 0;
      handPath(target, i === 0 ? score.right : score.left, count - swing);
      const gesture = (1 - energy) * smoothstep(sin(clock * 1.87 + side * 1.45), 0.06, 0.98);
      const lead = side === (pearl ? -1 : 1);
      target.x = side * lerp(0.11 + (lead ? -0.14 : 0.035) * gesture, target.x, energy);
      target.y = lerp(-0.88 + (lead ? 0.4 : 0.105) * gesture, target.y, energy);
      target.z = lerp(0.18 + (lead ? 0.45 : 0.11) * gesture, target.z, energy);
      const waveBack = lead ? answer : 0;
      const flick = sin(clock * 10);
      target.x = lerp(target.x, side * (0.365 + 0.064 * flick), waveBack);
      target.y = lerp(target.y, 0.36, waveBack);
      target.z = lerp(target.z, 0.53, waveBack);
      target.multiplyScalar(arms.reach);
      pole.set(side * (0.7 + 0.27 * smoothstep(target.y, 0.03, 0.32)), -0.84, -0.49);
      arms.solve(target, pole);
      wrist.rotation.set(
        -0.12 + 0.2 * groove + 0.11 * gesture,
        side * (0.17 + 0.12 * gesture),
        side * (0.15 + 0.21 * energy * sin(0.82 * wave + i) + 0.1 * gesture + 0.39 * waveBack * flick),
      );
    }
    rig.animateFace(clock, !dance, reduced);
    if (dance) meshes[5].morphTargetInfluences[1] = 0.28 + 0.11 * cos(0.5 * wave) + 0.47 * answer;
    costume(clock, wave, energy, 0.3, 0, 0, true);
  }
  update(0);
  return { anchor, update };
}
