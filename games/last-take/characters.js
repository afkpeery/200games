import { costume } from './actors/costume.js';
import * as T from 'three';
import { makePerson, pose } from './actors/motion.js';
export { gait } from './actors/motion.js';

export function person(profile = {}) {
  return makePerson(profile, 1.92);
}

export function character(sceneOrEnforcer = false, flag = false) {
  const scene = sceneOrEnforcer?.isScene ? sceneOrEnforcer : null;
  const enforcer = scene ? flag : sceneOrEnforcer;
  const root = new T.Group();
  const body = person({
    model: enforcer ? 'amir' : 'rafi',
    height: enforcer ? 2.54 : 2.1,
    jacket: enforcer ? '#34413f' : '#8e4f30',
  });
  costume(body.userData.rig, enforcer);
  body.rotation.y = Math.PI;
  root.add(body);
  scene?.add(root);
  const { top, limbs } = body.userData.rig;
  return {
    root,
    pose: body,
    torso: top,
    legs: limbs.map(({ hip, knee }) => ({ limb: hip, joint: knee })),
    arms: limbs.map(({ arm, elbow }) => ({ limb: arm, joint: elbow })),
  };
}

export function animateRunner(actor, phase, jump, sliding, gait = 1, crouching = false) {
  const body = actor.pose;
  const data = body.userData;
  data.distance = phase * 0.245;
  const slide = Number(sliding);
  const air = Math.min(1, Math.max(0, jump) * 2.6) * (1 - slide);
  pose(
    body,
    phase / 12,
    phase,
    Math.min(1, gait * 2),
    Math.max(0, gait * 2 - 1),
    air,
    Number(crouching) * (1 - air),
    slide,
    0,
    false,
  );
  body.position.y = jump;
  const shadow = data.rig.shade;
  shadow.position.y = 0.019 - jump;
  shadow.material.opacity = 0.75 / (1 + jump);
}
