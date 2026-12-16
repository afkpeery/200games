import assert from 'node:assert/strict';
import test from 'node:test';
import { sidewalkWalk } from '../sidewalk.js';

const dt = 1 / 60;
const route = { x: -11, z: 52.7, dx: 0, dz: -24, speed: 1.88 };
const approx = (value, wanted, tolerance = 1e-8) =>
  assert.ok(Math.abs(value - wanted) <= tolerance, value + ' ≠ ' + wanted);

test('a route brakes to its exact ends, plants for each pivot and reports the distance actually covered', () => {
  for (const rate of [10, 30, 60, 120]) {
    const step = sidewalkWalk(route);
    let previous = step(0),
      turn = 0;
    const stops = [];
    for (let i = 0; i < rate * 40; i++) {
      const next = step(1 / rate);
      const rotation = (next.yaw - previous.yaw) * rate;
      const dz = next.z - previous.z;
      approx(next.x, route.x);
      assert.ok(next.z >= route.z + route.dz && next.z <= route.z);
      approx(next.travel, Math.abs(dz));
      approx(next.rotation, next.yaw - previous.yaw);
      approx(next.speed, Math.abs(dz) * rate);
      assert.ok(next.speed <= route.speed + 1e-6);
      assert.ok(Math.abs(next.speed - previous.speed) * rate <= 5.401);
      assert.ok(Math.abs(rotation) <= 2.871);
      assert.ok(Math.abs(turn - rotation) * rate <= 8.801);
      if (next.travel > 1e-6) approx(Math.cos(next.yaw), Math.sign(dz), 1e-4);
      if (previous.speed > 0 && next.speed === 0) stops.push(next.z);
      previous = next;
      turn = rotation;
    }
    assert.deepEqual(stops, [route.z + route.dz, route.z]);
  }
});

test('a conversation interrupts the route without snapping the heading or losing its place', () => {
  const step = sidewalkWalk(route);
  let walker = step(0);
  for (let i = 0; i < 120; i++) walker = step(dt);
  const start = walker.z;
  const guest = { x: walker.x + 1, z: start + 2.7 };
  const braking = step(dt, guest, null, true);
  assert.ok(braking.speed > 0 && braking.speed < walker.speed);
  approx(braking.yaw, walker.yaw);
  walker = braking;
  for (let i = 0; i < 180; i++) {
    const paused = step(dt, guest, null, true);
    assert.ok(Math.abs(paused.yaw - walker.yaw) <= 2.871 * dt);
    walker = paused;
  }
  approx(walker.speed, 0);
  approx(walker.z, start - route.speed ** 2 / (2 * 5.4), 0.0002);
  const bearing = Math.atan2(guest.x - walker.x, guest.z - walker.z);
  approx(Math.cos(walker.yaw - bearing), 1);
  // A player just outside interaction range should not trigger a fast about-face.
  for (let i = 0; i < 60; i++) {
    const held = step(dt, { x: walker.x, z: walker.z + 4.7 });
    approx(held.travel, 0);
  }
  const released = step(dt);
  approx(released.speed, 0);
  for (let i = 0; i < 180; i++) walker = step(dt);
  assert.ok(walker.z < released.z);
  approx(walker.speed, route.speed);
});

test('a parked car stops walkers with clearance and a close arrival cannot trap the player', () => {
  const step = sidewalkWalk({ ...route, dz: 24, speed: 2.26 });
  const car = { x: -11, z: route.z + 14 };
  let walker;
  for (let i = 0; i < 600; i++) walker = step(dt, null, car);
  assert.equal(walker.speed, 0);
  assert.ok(car.z - walker.z > 4.65 && car.z - walker.z < 5.25);
  const pause = walker.z;
  for (let i = 0; i < 80; i++) walker = step(dt, null, { x: walker.x, z: pause + 5.6 });
  approx(walker.z, pause);
  for (let i = 0; i < 60; i++) walker = step(dt);
  assert.ok(walker.z > pause);
  const player = { x: walker.x, z: walker.z + 1.23 };
  for (let i = 0; i < 80; i++) walker = step(dt, player);
  assert.ok(player.z - walker.z >= 1.1599);
  approx(walker.speed, 0);
});

test('a zero delta freezes the current pose and paired conversation partners never walk', () => {
  const step = sidewalkWalk({ ...route, offset: 1.47 });
  const start = step(0);
  approx(start.z, route.z - route.speed * 1.47);
  const moving = step(dt);
  const reduced = step(0, { x: -8, z: 52 });
  approx(reduced.z, moving.z);
  approx(reduced.yaw, moving.yaw);
  assert.equal(reduced.travel, 0);
  assert.equal(reduced.rotation, 0);
  assert.equal(reduced.speed, 0);
  for (const restYaw of [0, Math.PI]) {
    const fixed = sidewalkWalk({ ...route, dz: 0, restYaw });
    const pair = fixed(0);
    for (let i = 0; i < 300; i++) {
      const visitor = i < 120 ? { x: -9, z: 52 } : null;
      const next = fixed(dt, visitor);
      assert.equal(next.stationary, true);
      approx(next.z, pair.z);
      approx(next.x, pair.x);
      approx(next.travel, 0);
      if (i === 299) approx(next.yaw, restYaw);
    }
  }
});
