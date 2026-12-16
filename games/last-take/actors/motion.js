import { wardrobe } from './outfit.js';
import * as T from 'three';
import { makeRig } from './rig.js';
import { walkCycle } from './walk-cycle.js';
import { files } from './assets.js';

const cast = {
  'FRANKIE BELL': 'banker',
  'JUNE VEGA': 'edie',
  'ELI MERCER': 'shark',
  'ROSA CRUZ': 'kit',
  'NICO REYES': 'sol',
  'MILES CARTER': 'rafi',
  'DANA FOX': 'nia',
};

export function makePerson(profile, defaultHeight) {
  const requested = profile.model || '';
  const model = cast[requested] || requested;
  const id = files[model + '.rig'] ? model : 'amir';
  const group = new T.Group();
  const height = profile.height || defaultHeight;
  const rig = makeRig(group, id, height);
  group.name = profile.name || id;
  group.userData = {
    rig,
    id,
    height,
    paint: wardrobe(rig, id),
    walk: walkCycle(rig, id === 'edie' ? 0.72 : 1),
    distance: 0,
    phase: 0,
    hipY: rig.top.parent.position.y,
    clock: null,
  };
  customizeAvatar(group, profile);
  return group;
}

export function customizeAvatar(group, profile) {
  group.userData.paint(profile);
}

const clamp = (value) => T.MathUtils.clamp(value, 0, 1);
// Thigh, knee and sole pitches per eighth of a stride. The sequence
// recovers the heel, reaches forward, loads the foot and pushes off.
const sprint = [
  [-0.57, 2.03, 1.52],
  [-1.11, 1.53, 0.54],
  [-0.84, 0.77, -0.22],
  [-0.5, 0.54, -0.08],
  [-0.31, 0.64, 0.01],
  [0.25, 0.28, 0.58],
  [0.49, 0.78, 1.15],
  [0.16, 1.82, 1.83],
];
function runAngles(phase, joint) {
  const t = (phase * 4) / Math.PI;
  const index = Math.floor(t),
    u = t - index;
  const a = sprint[(index - 1) & 7][joint],
    b = sprint[index & 7][joint];
  const c = sprint[(index + 1) & 7][joint],
    d = sprint[(index + 2) & 7][joint];
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * b - a - 3 * c + d)));
}
function mix(joint, angle, amount) {
  joint.rotation.x += amount * (angle - joint.rotation.x);
}

export function pose(group, time, phase, walk, run, jump, crouch, slide, driving, talking) {
  const data = group.userData;
  const { top, head, limbs, animateFace } = data.rig;
  run *= (1 - crouch) * (1 - slide);
  data.walk(data.distance, walk, crouch);
  const pelvis = top.parent;
  const lift = Math.abs(Math.sin(phase));
  const scale = data.hipY;
  pelvis.position.y = T.MathUtils.lerp(pelvis.position.y, scale * (0.915 + 0.133 * lift * lift), run);
  pelvis.position.y -= scale * (slide * 0.88 + driving * 0.44);
  top.rotation.x = 0.012 * Math.sin(time * 1.7) + 0.27 * run + 0.34 * crouch + 0.12 * jump - 0.8 * slide;
  top.rotation.y += Math.sin(phase) * 0.149 * run + (talking ? 0.08 * Math.sin(time * 1.9) : 0);
  top.rotation.z += Math.cos(phase) * 0.04 * run;
  head.rotation.x = -top.rotation.x * 0.65 + 0.04 * Math.sin(time * 2.4);
  head.rotation.y = -top.rotation.y * 0.4 + (1 - walk) * 0.05 * Math.cos(time);
  for (const { side, hip, knee, foot, arm, elbow } of limbs) {
    const swing = side * Math.sin(phase);
    if (run > 0) {
      const p = phase + (side === 1 ? 0 : Math.PI);
      const thigh = runAngles(p, 0),
        bend = runAngles(p, 1);
      mix(hip, thigh, run);
      mix(knee, bend, run);
      mix(arm, 0.7 * swing - 0.06, run);
      mix(elbow, -0.6 + 0.19 * swing, run);
      mix(foot, runAngles(p, 2) - thigh - bend, run);
    }
    mix(hip, side === 1 ? -1.12 : -0.18, jump);
    mix(knee, side === 1 ? 0.97 : 1.34, jump);
    mix(foot, 0.26, jump);
    mix(arm, 0.56 * side - 0.3, jump);
    mix(elbow, -0.46, jump);
    mix(hip, side === 1 ? -1.61 : -2.67, slide);
    mix(knee, side === 1 ? 0.12 : 1.93, slide);
    mix(foot, side === 1 ? 0.38 : 0.26, slide);
    mix(arm, side === 1 ? 1.75 : -0.17, slide);
    mix(elbow, side === 1 ? 0.62 : 0.23, slide);
    mix(hip, -1.42, driving);
    mix(knee, 0.98, driving);
    mix(foot, 0.26, driving);
    mix(arm, -0.75, driving);
    mix(elbow, -0.42, driving);
    if (talking && side === 1) {
      arm.rotation.x -= 0.32 + 0.12 * Math.sin(time * 3.3);
      elbow.rotation.x -= 0.83 + 0.34 * Math.cos(time * 3.3);
    }
  }
  if (run || slide) data.walk.support();
  animateFace(time, talking);
}

export function gait(
  group,
  time,
  moving,
  { speed = 2.1, crouch = 0, jump = 0, talking = false, driving = false } = {},
) {
  const data = group.userData;
  const elapsed = Math.max(0, Math.min(0.12, time - (data.clock ?? time)));
  data.clock = time;
  const walk = Number(moving && !driving);
  const run = walk * clamp((Math.abs(speed) / data.height - 1.72) * 1.24);
  data.distance += elapsed * speed * walk;
  data.phase += elapsed * walk * Math.sign(speed) * (9.2 + run * 3.4);
  const air = clamp(jump * 2);
  data.rig.shade.position.y = 0.017 - jump;
  data.rig.shade.material.opacity = 0.77 / (1 + jump);
  pose(group, time, data.phase, walk, run, air, clamp(crouch) * (1 - air), 0, Number(driving), talking);
}
