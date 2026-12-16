import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera } from 'three';
import { createMovement } from '../movement.js';
import { floorPlan, occupied, landing, lobbyLanding } from '../floor-plans.js';

// Flood the walkable area, using the avatar radius and the same two-axis
// movement rules as createMovement.walk. A quarter unit is less than one foot.
const required = {
  club2: ['booker', 'bartender', 'console'],
  club3: ['ruby', 'pearl', 'kit', 'locker'],
  studio2: ['editor', 'viewer'],
  bank2: ['accountant', 'ledger'],
  motel2: ['resident', 'phone'],
  range2: ['tailor', 'rack'],
};
function accessible(plan) {
  const start = { x: landing.x, z: landing.z };
  assert.equal(occupied(plan, start, 0.51), false, plan.name + ' arrival');
  const queue = [start],
    seen = new Set();
  for (let n = 0; n < queue.length; n++) {
    const { x, z } = queue[n];
    for (const [dx, dz] of [
      [0, 0.25],
      [0.25, 0],
      [-0.25, 0],
      [0, -0.25],
    ]) {
      const p = { x: x + dx, z: z + dz };
      if (Math.abs(p.x) > 11.5 || Math.abs(p.z) > 11.5) continue;
      const key = Math.round(p.x * 4) * 128 + Math.round(p.z * 4);
      if (seen.has(key)) continue;
      seen.add(key);
      if (!occupied(plan, p, 0.51)) queue.push(p);
    }
  }
  return queue;
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
for (const [key, ids] of Object.entries(required)) {
  const plan = floorPlan(key.slice(0, -1), Number(key.at(-1)));
  test(key + ' has an unobstructed, reversible path to each interaction', () => {
    assert.deepEqual(
      plan.targets.map((t) => t.id),
      ['lift', ...ids],
    );
    const points = accessible(plan);
    for (const t of plan.targets) {
      // A target must be the closest interaction, not just in range through
      // the wall behind a different actor.
      assert.ok(
        points.some(
          (p) =>
            distance(t, p) < (t.id === 'lift' ? 4 : 3.55) &&
            plan.targets.every((other) => other === t || distance(other, p) > distance(t, p) + 0.05),
        ),
        t.label + ' unreachable from the elevator',
      );
      if (t.cast) assert.equal(occupied(plan, t, 0.51), true, 'walk through ' + t.id);
    }
    for (const b of plan.blocks) assert.equal(occupied(plan, b, 0.51), true, b.kind);
  });
}

test('the lobby lift leaves the original entry and case positions open', () => {
  for (const type of ['club', 'studio', 'range', 'bank', 'motel']) {
    const plan = floorPlan(type, 1);
    for (const [x, z] of [
      [0, 9],
      [-6, 5],
      [7, 1],
      [7, -7],
      [lobbyLanding.x, lobbyLanding.z],
    ]) {
      assert.equal(occupied(plan, { x, z }, 0.51), false);
    }
    const lift = plan.targets[0];
    for (let step = 0; step <= 40; step++) {
      assert.equal(
        occupied(plan, { x: (lift.x * step) / 40, z: 9 + ((lift.z - 9) * step) / 40 }, 0.51),
        false,
      );
    }
    assert.equal(floorPlan(type, 0), null);
    assert.equal(floorPlan(type, type === 'club' ? 4 : 3), null);
  }
});

test('both sides of the runway are accessible without walking onto the stage', () => {
  const plan = floorPlan('club', 2);
  const points = accessible(plan);
  for (const p of [
    { x: -3.21, z: 0.82 },
    { x: 3.21, z: 0.82 },
    { x: 0, z: 4.67 },
    { x: 0, z: 8 },
  ]) {
    assert.ok(
      points.some((q) => distance(q, p) < 0.24),
      'blocked viewing area ' + JSON.stringify(p),
    );
  }
  for (const p of [
    { x: 0, z: -1.5 },
    { x: -4.2, z: -5.65 },
    { x: 4.2, z: -5.65 },
    { x: 0, z: 2.85 },
  ]) {
    assert.equal(occupied(plan, p, 0.51), true);
  }
});

test('the Satin Room arrival frames the runway and matches both opening controls', () => {
  globalThis.matchMedia = () => ({ matches: false });
  const avatar = new Group(),
    camera = new PerspectiveCamera(52, 16 / 9, 0.1, 1800);
  const plan = floorPlan('club', 2),
    keys = {};
  const movement = createMovement({
    canvas: { style: {}, addEventListener() {} },
    avatar,
    camera,
    keys,
    room: () => ({ inside: true, blocked: (p, r) => occupied(plan, p, r) }),
    driving: () => false,
    locked: () => false,
  });
  const near = () =>
    plan.targets.filter((t) => distance(avatar.position, t) < (t.id === 'lift' ? 4 : 3.55)).map((t) => t.id);
  for (const [key, frames, target] of [
    ['w', 96, 'booker'],
    ['d', 60, 'console'],
  ]) {
    movement.clear();
    movement.reset(landing.yaw);
    avatar.position.set(landing.x, 100, landing.z);
    movement.view(1 / 60, 0);
    assert.ok(camera.position.z > 11.6 && camera.position.z <= 12.2);
    assert.deepEqual(near(), ['lift']);
    keys[key] = true;
    for (let i = 0; i < frames; i++) movement.walk(1 / 60);
    assert.deepEqual(near(), [target]);
  }
});
