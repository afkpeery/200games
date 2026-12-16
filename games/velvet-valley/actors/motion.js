import { portraitLight } from './portrait-light.js';
import { wardrobe } from './outfit.js';
import * as T from 'three';
import { makeRig } from './rig.js';
import { createFootwork } from './footwork.js';
import { createStride, advanceStride } from './stride.js';
import { files } from './assets.js';

const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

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
  portraitLight(rig, id);
  group.name = profile.name || id;
  group.userData = {
    rig,
    id,
    height,
    paint: wardrobe(rig, id),
    footwork: createFootwork(group, rig),
    stride: createStride(height),
    hipY: rig.top.parent.position.y,
    clock: null,

    speaking: 0,
    // Give recurring actors independent breathing and blink cycles.
    offset: ([...group.name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0) % 601) * 0.081,
  };
  customizeAvatar(group, profile);
  return group;
}

export function customizeAvatar(group, profile) {
  group.userData.paint(profile);
}

const clamp = (value) => T.MathUtils.clamp(value, 0, 1);
function mix(joint, angle, amount) {
  joint.rotation.x += amount * (angle - joint.rotation.x);
}

function pose(group, time, stride, ground, jump, driving, talking) {
  const data = group.userData;
  const { top, head, limbs, animateFace } = data.rig;
  const { run, effort: walk, crouch, lean, impact } = stride;
  data.footwork(stride, jump ? null : ground);
  if (driving) top.parent.position.y -= data.hipY * 0.44;
  // Walking and limb support stay tied to distance. Breathing, gaze shifts
  // and emphasis during conversation use an independent, slower clock.
  const still = !time || reduced?.matches;
  const t = still ? 0 : time + data.offset;
  const rest = still ? 0 : (1 - walk) * (1 - driving) * (1 - jump);
  const breathing = Math.sin(t * 1.63 + 0.17 * Math.sin(t * 0.77));
  const gesture = rest * data.speaking;
  const accent = Math.max(0, Math.sin(t * 2.65 + 0.36 * Math.cos(t))) ** 2;
  top.rotation.x =
    0.012 * breathing + 0.05 * walk + 0.22 * run + 0.34 * crouch + 0.12 * jump + lean + 0.11 * impact;
  top.rotation.y += gesture * 0.065 * Math.sin(t * 1.9);
  top.rotation.z += rest * 0.013 * Math.sin(t * 0.92);
  head.rotation.x = -top.rotation.x * 0.65 + 0.025 * Math.sin(t * 2.02) + gesture * 0.061 * accent;
  head.rotation.y =
    -top.rotation.y * 0.4 +
    0.029 * stride.turn +
    rest * (0.05 * Math.cos(t * 0.81) + 0.025 * Math.sin(t * 1.63));
  head.rotation.z = rest * 0.017 * Math.sin(t * 1.23) + gesture * 0.037 * Math.sin(t * 2.16);
  for (const { side, hip, knee, foot, arm, elbow } of limbs) {
    mix(hip, side === 1 ? -1.12 : -0.18, jump);
    mix(knee, side === 1 ? 0.97 : 1.34, jump);
    mix(foot, 0.26, jump);
    mix(arm, 0.56 * side - 0.3, jump);
    mix(elbow, -0.46, jump);
    mix(hip, -1.42, driving);
    mix(knee, 0.98, driving);
    mix(foot, 0.26, driving);
    mix(arm, -0.75, driving);
    mix(elbow, -0.42, driving);
    arm.rotation.x += rest * (0.018 * breathing + side * 0.016 * Math.sin(t * 0.92));
    if (side === 1) {
      arm.rotation.x -= gesture * (0.18 + 0.23 * accent);
      elbow.rotation.x -= gesture * (0.61 + 0.48 * accent);
    }
  }
  animateFace(t, talking, still);
}

export function gait(
  group,
  time,
  moving,
  {
    speed = 2.1,
    crouch = 0,
    jump = 0,
    talking = false,
    driving = false,
    stride,
    ground,
    travel,
    rotation = 0,
  } = {},
) {
  const data = group.userData;
  const dt = Math.max(0, Math.min(0.16, time - (data.clock ?? time)));
  data.clock = time;
  data.speaking = T.MathUtils.damp(data.speaking, Number(talking), talking ? 11 : 7, dt);
  // The player already advanced on each physics tick. Sidewalk characters
  // pass their actual displacement, including partial steps at route ends.
  if (!stride) {
    if (!time && reduced?.matches && (data.stride.effort > 0 || data.stride.pivot > 0)) {
      data.stride = createStride(data.height);
    }
    stride = data.stride;
    const pace = moving && !driving ? Math.abs(speed) : 0;
    advanceStride(stride, dt, travel ?? dt * pace, pace, rotation, crouch, jump);
  }
  const air = clamp(jump * 2);
  data.rig.shade.position.y = 0.017 - jump;
  data.rig.shade.material.opacity = 0.77 / (1 + jump);
  pose(group, time, stride, ground, air, Number(driving), talking);
}
