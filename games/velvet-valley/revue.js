// The stage is supplied by the club, with its origin at deck height.
import * as T from 'three';
import { makeRig } from './actors/rig.js';
import { walkCycle } from './actors/walk-cycle.js';
import { choreography } from './revue-dance.js';
import { dress } from './revue-wardrobe.js';
import { spotlights } from './revue-lights.js';

export const COMPANY = [
  {
    id: 'ruby',
    name: 'Ruby Vale',
    age: 32,
    model: 'nia',
    height: 3.06,
    base: 0xa00728,
    deep: 0x42061c,
    trim: 0xffbc51,
    accent: 0xff5260,
    tempo: 102,
  },
  {
    id: 'pearl',
    name: 'Pearl West',
    age: 38,
    model: 'edie',
    height: 3.01,
    base: 0xe2c4a1,
    deep: 0x6d6572,
    trim: 0xceddeb,
    accent: 0xffddac,
    tempo: 78,
  },
  {
    id: 'kit',
    name: 'Kit Lane',
    age: 29,
    model: 'kit',
    height: 3.12,
    base: 0x074bb5,
    deep: 0x100f5d,
    trim: 0x8df8ff,
    accent: 0x6991ff,
    tempo: 122,
  },
];

const { sin, cos, PI, abs } = Math;
const { damp, smoothstep, lerp } = T.MathUtils;

function dance(actor, dt, clock, role, act, age, cue, reduced, managed, cueTime) {
  const { spec, walk, anchor } = actor;
  const lead = role === 0;
  const pearl = spec.id === 'pearl',
    kit = spec.id === 'kit';
  const main = lead && act === 'feature';
  const applause = act === 'bow' ? smoothstep(age, 0, 0.82) * (1 - smoothstep(age, 1.24, 2.3)) : 0;
  const speed = spec.tempo / 60;
  const count = clock * speed;
  const wave = count * PI;
  actor.band = damp(actor.band, cue === 'band' ? 1 : 0, 7, dt);
  const energy = (lead ? (main ? 1 : 0.76) : 0.53) * (reduced ? 0.45 : 1);
  const drum = reduced ? 0 : actor.band;
  actor.lift = damp(actor.lift, lead && cue === 'fans' ? 1 : 0, 7, dt);
  const lift = actor.lift;
  const traveling = actor.travel;
  const forward = lead
    ? act === 'intro'
      ? -3.4 + 1.7 * smoothstep(age, 0, 3)
      : main
        ? -1.7 + 1.72 * smoothstep(age, 0, 4)
        : 0.08
    : -5.72;
  const x = role * 4.75;
  const z = forward;
  const lastX = anchor.position.x,
    lastZ = anchor.position.z;
  if (traveling < 1) {
    // Use the full width of the platform before stepping down the narrow runway.
    const from = actor.origin;
    const rear = !lead && abs(from.x) > 2.5;
    const lateral = rear
      ? smoothstep(traveling, 0, 1)
      : lead
        ? smoothstep(traveling, 0, 0.75)
        : smoothstep(traveling, 0.29, 0.96);
    const downstage = lead ? smoothstep(traveling, 0.46, 1) : smoothstep(traveling, 0, 0.57);
    anchor.position.x = lerp(from.x, x, lateral);
    anchor.position.z = lerp(from.z, z, downstage);
    if (rear) anchor.position.z -= 2.09 * sin(traveling * PI);
    actor.travel = Math.min(1, traveling + dt / 3.45);
  } else {
    anchor.position.x = damp(anchor.position.x, x, 6, dt);
    const delta = damp(anchor.position.z, z, 5, dt) - anchor.position.z;
    anchor.position.z += T.MathUtils.clamp(delta, -1.9 * dt, 1.9 * dt);
  }
  const dx = anchor.position.x - lastX,
    dz = anchor.position.z - lastZ;
  const crossing = traveling < 1;
  const pivot = Math.atan2(dx, abs(dz) + 0.008) * 0.79;
  actor.pivot = damp(actor.pivot, crossing ? pivot : 0, 9, dt);
  const pearlTurn = pearl && cue === 'fans' && lead;
  const spin = reduced
    ? 0
    : pearlTurn
      ? smoothstep(cueTime, 0.21, 2.26)
      : main && !managed
        ? smoothstep((age + 0.15) % (kit ? 6 : 10), kit ? 4.2 : 7.36, kit ? 5.45 : 9.25)
        : 0;
  const direction = pearl ? -1 : 1;
  anchor.rotation.y = -role * 0.23 + actor.pivot + direction * 2 * PI * spin;
  // Use the same recorded steps as the street cast, timed to the music.
  // Compress on the downbeat, lengthen into the arm sweep.
  const step = traveling < 1 ? 0.93 : (pearl ? 0.39 : 0.57) * energy * (1 - 0.86 * applause);
  const pathLength = Math.hypot(dx, dz);
  actor.distance += pathLength > 0.001 ? pathLength * (dz < -abs(dx) ? -1 : 1) : dt * 1.21 * speed;
  const bend = (0.021 + 0.066 * (1 - cos(2 * wave))) * energy + 0.1 * applause;
  for (const { side, hip, knee, foot } of actor.rig.limbs) {
    hip.rotation.set(0, 0, -side * 0.09);
    knee.rotation.set(0, 0, 0);
    foot.rotation.set(0, 0, side * 0.09);
  }
  walk(actor.distance, step, bend);
  const open = (0.57 + 0.22 * cos(0.42 * wave) + 0.2 * lift) * (lead ? 1 : 0.78) * (traveling < 1 ? 0.45 : 1);
  const moving = lead && pathLength > 0.001;
  const releaseCue = managed && (spec.id === 'ruby' ? cue === 'spot' : main && cue);
  if (!lead) {
    actor.release = false;
    actor.drop = 0;
  } else if (releaseCue || (!managed && main && age > 4.6) || act === 'bow') actor.release = true;
  if (actor.release) actor.drop = Math.min(1, actor.drop + dt / 1.7);
  const toss = sin(PI * smoothstep(actor.drop, 0, 0.61));
  actor.choreograph({
    dt,
    clock,
    energy,
    count,
    traveling,
    applause,
    lift,
    lead,
    moving,
    drum,
    toss,
    cueTime,
  });
  actor.costume(clock, wave, energy, open, actor.drop, lift);
}

export function createRevue(parent) {
  const group = new T.Group();
  group.name = 'Satin Room · resident company';
  parent.add(group);
  const ensemble = COMPANY.map((spec, i) => {
    const anchor = new T.Group();
    anchor.name = spec.name;
    group.add(anchor);
    anchor.position.set(i === 0 ? 0 : i === 1 ? 4.5 : -4.5, 0, i === 0 ? -1.03 : -5.72);
    const rig = makeRig(anchor, spec.model, spec.height);
    const costume = dress(spec, rig, anchor);
    const walk = walkCycle(rig, spec.id === 'pearl' ? 0.65 : 0.83);
    return {
      spec,
      anchor,
      rig,
      walk,
      costume,
      choreograph: choreography(spec, rig, anchor),
      distance: 0,
      pivot: 0,
      band: 0,
      lift: 0,
      travel: 1,
      origin: new T.Vector3(),
      release: false,
      drop: 0,
    };
  });
  const lights = spotlights(group);
  let clock = 0.49,
    loop = 5.37,
    active = 0,
    previous = 'idle',
    age = 0,
    cueTime = 0,
    lastCue = null;
  function update(dt, { artist, phase = 'idle', cue = null, reduced = false } = {}) {
    dt = Math.min(0.12, Math.max(0, dt));
    clock += dt * (reduced ? 0.28 : 1);
    if (cue !== lastCue || phase !== previous) {
      lastCue = cue;
      cueTime = 0;
    }
    cueTime += dt;
    if (phase !== previous) {
      if (phase === 'intro' || phase === 'idle')
        for (const a of ensemble) {
          a.release = false;
          a.drop = 0;
        }
      if (phase === 'idle') loop = active * 19 + 0.72;
      previous = phase;
      age = 0;
    }
    age += dt;
    let act = phase,
      elapsed = age;
    let selected = COMPANY.findIndex((spec) => spec.id === artist);
    if (phase === 'idle') {
      loop = (loop + dt) % 57;
      selected = Math.floor(loop / 19);
      const cycle = loop % 19;
      act = cycle < 4 ? 'intro' : cycle < 16 ? 'feature' : 'bow';
      elapsed = cycle - (act === 'intro' ? 0 : act === 'feature' ? 4 : 16);
    }
    if (selected < 0) selected = active;
    if (selected !== active) {
      if (phase !== 'idle') age = elapsed = 0;
      active = selected;
      for (const a of ensemble) {
        a.origin.copy(a.anchor.position);
        a.travel = 0;
      }
    }
    for (const [i, a] of ensemble.entries()) {
      const role = ((i - active + 4) % 3) - 1;
      dance(a, dt, clock, role, act, elapsed, cue, reduced, phase !== 'idle', cueTime);
    }
    lights(ensemble, clock, cue, reduced);
  }
  update(0);
  function nearby(p) {
    let best = null,
      distance = 3.85;
    for (const { anchor, spec } of ensemble) {
      const d = Math.hypot(p.x - anchor.position.x, p.z - anchor.position.z);
      if (d < distance) {
        best = spec.id;
        distance = d;
      }
    }
    return best;
  }
  return { update, nearby };
}
