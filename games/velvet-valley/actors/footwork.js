import { Vector3, Quaternion, MathUtils } from 'three';
import { sample, legMetrics } from './walk-cycle.js';

const { sin, cos, abs, min, max, PI, floor, hypot } = Math;
const { lerp, smoothstep, clamp } = MathUtils;
const up = new Vector3(0, 1, 0),
  across = new Vector3(1, 0, 0);

// Rolling without slipping requires the ankle to move by the integral of
// its height above the sole with respect to pitch. Build the rocker from
// the actual shoe mesh, so a heel strike and toe-off use different radii.
function shoeRoll(contact) {
  const arc = new Float32Array(contact.length);
  for (let i = 55; i < contact.length; i++) arc[i] = arc[i - 1] + (contact[i] + contact[i - 1]) / 80;
  for (let i = 53; i >= 0; i--) arc[i] = arc[i + 1] - (contact[i] + contact[i + 1]) / 80;
  return arc;
}
function lookup(curve, angle) {
  const t = clamp(54 + 40 * angle, 0, 139.999),
    i = floor(t);
  return lerp(curve[i], curve[i + 1], t - i);
}

// In a sprint both feet can leave the ground. During recovery, clear the
// rear heel first, drive the knee forward and extend for the next contact.
function runningReach(u) {
  if (u < 0.23) return lerp(-0.48, -0.62, sin((u / 0.23) * PI * 0.5));
  if (u < 0.78) return lerp(-0.62, 0.4, smoothstep(u, 0.23, 0.9));
  // Sweep the shoe back to match ground speed at the end of the swing.
  const t = (u - 0.78) / 0.22;
  return lerp(0.314, 0.35, t * t * (3 - 2 * t)) + 0.22 * t * (1 - t) * (1.344 * (1 - t) + 2.558 * t);
}

export function createFootwork(group, rig) {
  const { limbs, top } = rig;
  const pelvis = top.parent,
    scale = pelvis.parent.scale.y;
  const base = pelvis.position.clone();
  const legs = limbs.map((limb) => {
    const metrics = legMetrics(limb, rig.meshes[1].geometry);
    const thigh = limb.knee.position,
      calf = limb.foot.position;
    return {
      ...metrics,
      ...limb,
      arc: shoeRoll(metrics.contact),
      a: thigh.length(),
      b: calf.length(),
      thighAxis: thigh.clone().normalize(),
      calfAxis: calf.clone().normalize(),
      target: new Vector3(),
      anchor: new Vector3(),
      floor: null,
      stance: -1,
      anchorYaw: 0,
    };
  });
  const direction = new Vector3(),
    bend = new Vector3(),
    shin = new Vector3(),
    point = new Vector3();
  const q = new Quaternion();
  let previous = null,
    previousAge = 0;
  function solve(leg) {
    // Solve in the pelvis frame. Project the knee pole onto the plane
    // perpendicular to the hip-to-ankle vector, then undo the parent
    // orientations so the foot can stay planted while the torso rotates.
    const { hip, knee, foot, a, b, thighAxis, calfAxis, target } = leg;
    direction.copy(target).sub(pelvis.position).sub(hip.position);
    const distance = max(0.001, direction.length());
    direction.multiplyScalar(1 / distance);
    const along = clamp((distance * distance + a * a - b * b) / (2 * distance), -a, a);
    bend.set(leg.side * 0.09 + sin(leg.yaw) * 0.4, 0, 1);
    bend.addScaledVector(direction, -bend.dot(direction)).normalize();
    bend.multiplyScalar(Math.sqrt(max(0, a * a - along * along))).addScaledVector(direction, along);
    shin.copy(direction).multiplyScalar(distance).sub(bend).normalize();
    hip.quaternion.setFromUnitVectors(thighAxis, bend.normalize());
    shin.applyQuaternion(q.copy(hip.quaternion).invert());
    knee.quaternion.setFromUnitVectors(calfAxis, shin);
    foot.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert();
    foot.quaternion.multiply(q.setFromAxisAngle(up, leg.yaw)).multiply(q.setFromAxisAngle(across, leg.pitch));
  }

  // A toe can cross a curb while the ankle is still over the road.
  // Probe the four corners of the pitched shoe as well as its center.
  function support(leg, ground, yaw, approach, dt) {
    const { x, y, z } = point;
    const s = sin(yaw + leg.yaw),
      c = cos(yaw + leg.yaw);
    let highest = ground(point, approach);
    for (const length of [-0.1, 0.238]) {
      const reach = scale * (length * cos(leg.pitch) - 0.092 * sin(leg.pitch));
      for (const side of [-1, 1]) {
        point.x = x + s * reach + side * 0.067 * c * scale;
        point.z = z + c * reach - side * 0.067 * s * scale;
        highest = max(highest, ground(point, approach));
      }
    }
    // Ease down off a ledge, keeping the lower limit at the actual floor.
    // The previous probe belongs to this shoe only and expires on a warp.
    if (leg.floor !== null && dt > 0) highest = max(highest, leg.floor - dt * scale * 3.2);
    leg.floor = highest;
    return clamp((highest - y) / scale, -0.26, 0.26);
  }

  function plant(leg, state, ground, phase, contact, travel) {
    const { side, target } = leg;
    const { x, y, z } = group.position,
      yaw = group.rotation.y;
    const c = cos(yaw),
      s = sin(yaw);
    const u = phase - floor(phase);
    const { run, crouch, pivot, effort } = state;
    const swing = clamp((u - contact) / (1 - contact), 0, 1);
    sample(u, leg.pose);
    const [zWalk, rollWalk, liftWalk, shoulder, elbow] = leg.pose;
    const span = state.stride / scale;
    const reach = zWalk * (span / 1.248);
    const reachRun = u < contact ? lerp(0.35, -0.48, u / contact) : runningReach(swing);
    const draw = lerp(reach, reachRun, run) * effort;
    const step = sin(PI * swing);
    const pitchRun =
      u < contact
        ? lerp(-0.12, 0.48, u / contact)
        : lerp(0.48, -0.12, swing) + 0.98 * step * (1.12 - 0.98 * swing);
    leg.pitch = lerp(rollWalk, pitchRun, run) * effort;
    const forward = base.z + leg.hip.position.z + leg.restingZ * (1 - effort) + draw;
    const lateral = side * lerp(0.115, 0.088, effort) + side * 0.035 * crouch;
    const heading = yaw + side * 0.045;
    // Store the point on the floor at heel strike. Release smoothly after
    // toe-off or a large change in heading. Never reuse pins after a warp.
    if (leg.stance !== floor(phase) || previous !== state || state.air || travel < 0.01) {
      leg.anchor.set(x + scale * (c * lateral + s * forward), y, z + scale * (c * forward - s * lateral));
      leg.anchorYaw = heading;
      leg.stance = floor(phase);
    }
    const dx = (leg.anchor.x - x) / scale,
      dz = (leg.anchor.z - z) / scale;
    const px = c * dx - s * dz,
      pz = s * dx + c * dz;
    const twist = Math.atan2(sin(leg.anchorYaw - heading), cos(leg.anchorYaw - heading));
    const weight =
      travel *
      (1 - smoothstep(swing, 0, 0.43)) *
      (1 - smoothstep(abs(twist), 0.94, 1.51)) *
      (1 - smoothstep(hypot(px - lateral, pz - forward), 0.25, 0.58));
    leg.yaw = side * 0.045 + twist * weight;
    const roll = lookup(leg.arc, leg.pitch);
    target.x = lerp(lateral, px, weight) + roll * sin(leg.yaw);
    target.z = lerp(forward, pz, weight) + roll * cos(leg.yaw);
    point.set(x + scale * (c * target.x + s * target.z), y, z + scale * (c * target.z - s * target.x));
    const approach = scale * (0.62 + 0.18 * run) * step * travel;
    const dt = previous === state ? state.age - previousAge : 0;
    if (!ground) leg.floor = null;
    const level = ground ? support(leg, ground, yaw, approach, dt) : 0;
    const clearance =
      lerp(
        liftWalk * 0.6 + step * step * 0.065 * (1 - 0.32 * crouch),
        step * step * (0.54 - 0.35 * swing) + 0.21 * step * swing ** 5,
        run,
      ) *
        effort +
      pivot * step * step * 0.055;
    target.y = lookup(leg.contact, leg.pitch) + clearance + level;
    // Opposite hand and foot advance together. The elbow folds for a run.
    const armCycle = cos(2 * PI * (u + 0.08));
    leg.arm.rotation.x = lerp(shoulder - 0.13, 0.58 * armCycle - 0.09, run) * effort - 0.18 * crouch;
    leg.elbow.rotation.x =
      0.49 + lerp(0.61 * (elbow + 0.22), -1.05 + 0.14 * armCycle, run) * effort - 0.26 * crouch;
  }

  return (state, ground) => {
    const { cycles, effort, run, crouch, impact, pivot } = state;
    const travel = max(effort, pivot);
    const contact = lerp(0.56, 0.245, run);
    const wave = 2 * PI * cycles;
    pelvis.position.copy(base);
    pelvis.position.x += sin(wave) * travel * lerp(0.029, 0.013, run);
    let height = base.y - (crouch * 0.275 + impact * 0.094) * base.y;
    for (const [i, leg] of legs.entries()) {
      plant(leg, state, ground, cycles + 0.5 * i, contact, travel);
      const dx = leg.target.x - pelvis.position.x - leg.hip.position.x;
      const dz = leg.target.z - pelvis.position.z - leg.hip.position.z;
      const reach = leg.a + leg.b - 0.002;
      height = min(
        height,
        leg.target.y - leg.hip.position.y + Math.sqrt(max(0.001, reach * reach - dx * dx - dz * dz)),
      );
    }
    const pose = legs[0].pose;
    const lift = lerp(pose[7] - 0.011, -0.078 - 0.064 * cos(2 * (wave - 0.72)), run);
    pelvis.position.y = min(height, base.y + effort * lift - 0.26 * crouch - 0.1 * impact);
    for (const leg of legs) solve(leg);
    top.rotation.y = lerp(pose[5], 0.155 * cos(wave), run) * effort + 0.023 * state.turn;
    top.rotation.z = pose[6] * effort - 0.018 * state.turn;
    previous = state;
    previousAge = state.age;
  };
}
