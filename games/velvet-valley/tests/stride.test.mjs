import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { createMovement } from '../movement.js';

globalThis.matchMedia = () => ({ matches: false });

function course(fps = 60, obstacles = []) {
  const avatar = new Group(),
    keys = {},
    contacts = [];
  const movement = createMovement({
    canvas: { style: {}, addEventListener() {} },
    avatar,
    keys,
    obstacles,
    roads: [0],
    buildings: [],
    npcs: [],
    fleet: { blocksWalk: () => false },
    room: () => ({ inside: false }),
    locked: () => false,
    driving: () => false,
    onFootfall: (step) => contacts.push(step),
  });
  movement.reset();
  avatar.position.y = movement.ground(avatar.position);
  function tick(seconds = 1 / fps) {
    for (let i = 0; i < Math.round(seconds * fps); i++) movement.walk(1 / fps);
    return movement.pose;
  }
  return { movement, keys, contacts, avatar, tick };
}

test('a brisk walk ramps up, alternates feet and brakes without a hard stop', () => {
  const { keys, tick, contacts, avatar } = course();
  keys.w = true;
  const first = tick().speed;
  assert.ok(first > 0 && first < 0.5);
  const { speed, stride } = tick(10);
  assert.equal(speed, 3);
  assert.ok(contacts.length >= 21 && contacts.length <= 23);
  assert.ok(contacts.every((e, i) => !e.landing && (!i || e.side === -contacts[i - 1].side)));
  assert.ok(Math.abs(avatar.position.z + stride.distance) < 1e-6);
  keys.w = false;
  const braking = tick().speed;
  assert.ok(braking > 0 && braking < speed);
  assert.equal(tick(0.25).speed, 0);
  const rest = stride.cycles;
  tick(1);
  assert.equal(stride.cycles, rest);
  assert.ok(stride.effort < 1e-5);
});

test('diagonals and jumps stay consistent across frame rates', () => {
  const distances = [],
    peaks = [];
  for (const fps of [30, 60, 120]) {
    const { movement, keys, avatar, tick } = course(fps);
    keys.w = keys.d = true;
    assert.ok(Math.abs(tick(1).speed - 3) < 1e-6);
    const start = avatar.position.clone();
    movement.jump();
    let peak = 0;
    for (let i = 0; i < fps; i++) peak = Math.max(peak, tick().jump);
    peaks.push(peak);
    distances.push(avatar.position.distanceTo(start));
  }
  assert.ok(distances.every((d) => Math.abs(d - 3) < 0.001));
  assert.ok(Math.min(...peaks) > 1.5 && Math.max(...peaks) - Math.min(...peaks) < 0.005);
});

test('turning in place and reversing use bounded steps and preserve momentum', () => {
  const { keys, avatar, tick, contacts } = course();
  keys.arrowleft = true;
  const { stride } = tick(1);
  assert.ok(stride.pivot > 0.8 && stride.cycles > 0.75);
  assert.equal(stride.distance, 0);
  assert.equal(contacts.length, 0);
  keys.arrowleft = false;
  keys.w = true;
  tick(1);
  const angle = avatar.rotation.y;
  const forward = avatar.getWorldDirection(avatar.position.clone());
  const start = avatar.position.clone();
  keys.w = false;
  keys.s = true;
  let previous = angle;
  for (let i = 0; i < 60; i++) {
    tick();
    assert.ok(Math.abs(avatar.rotation.y - previous) <= 10.4 / 60 + 1e-7);
    previous = avatar.rotation.y;
    if (!i) assert.ok(avatar.position.clone().sub(start).dot(forward) > 0);
  }
  assert.ok(Math.cos(avatar.rotation.y - angle) < -0.99);
  assert.ok(avatar.position.clone().sub(start).dot(forward) < -1);
});

test('only resolved travel advances steps against walls and during a jump', () => {
  const { keys, movement, tick, contacts } = course(60, [{ x: 0, z: -6, w: 2, d: 1 }]);
  keys.w = true;
  const { stride } = tick(3);
  const blocked = stride.cycles,
    heard = contacts.length;
  assert.equal(tick(2).speed, 0);
  assert.equal(stride.cycles, blocked);
  assert.equal(contacts.length, heard);
  movement.reset();
  keys.w = false;
  keys.s = true;
  tick(1);
  const fresh = movement.pose.stride;
  assert.notEqual(stride, fresh);
  const takeoff = fresh.cycles;
  contacts.length = 0;
  movement.jump();
  assert.ok(tick(0.5).jump > 0);
  assert.equal(fresh.cycles, takeoff);
  assert.equal(contacts.length, 0);
  tick(0.25);
  assert.deepEqual(
    contacts.map((e) => e.landing),
    [true],
  );
  assert.ok(fresh.impact > 0.7);
  tick(0.7);
  assert.ok(fresh.impact < 0.001);
  assert.equal(contacts.filter((e) => e.landing).length, 1);
});

test('a long crouch, standing up and accelerating never remap previous steps', () => {
  const { tick, keys } = course();
  keys.x = keys.w = true;
  const { stride } = tick(18);
  assert.ok(stride.crouch > 0.999);
  keys.x = false;
  for (let i = 0; i < 150; i++) {
    keys.shift = i >= 60;
    const before = stride.cycles;
    tick();
    const delta = stride.cycles - before;
    assert.ok(delta > 0 && delta < 0.045);
  }
  assert.ok(stride.run > 0.99 && stride.speed > 10);
});
