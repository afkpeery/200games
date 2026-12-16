import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createMovement } from '../movement.js';
import { valleyFleet } from '../vehicles.js';

// The road tests simulate the controls without needing a GL context or real textures.
globalThis.matchMedia = () => ({ matches: false });
globalThis.document = {
  createElement() {
    return {
      getContext: () => ({
        createImageData: (w, h) => ({ data: new Uint8Array(4 * w * h) }),
        putImageData() {},
        createRadialGradient: () => ({ addColorStop() {} }),
        fillRect() {},
      }),
    };
  },
};
const dt = 1 / 60;
const roads = [-240, -120, 0, 120, 240];
const fleet = valleyFleet(new T.Scene(), roads, () => 0.5);
const { player, traffic } = fleet;
const avatar = new T.Group();
const camera = new T.PerspectiveCamera();
const keys = {},
  building = { x: -8, z: 20, w: 7, d: 8 };
let driving = false;
const room = { inside: false, blocked: (p) => p.z < 1 };
const movement = createMovement({
  canvas: { style: {}, addEventListener() {} },
  camera,
  avatar,
  player,
  roads,
  buildings: [building],
  obstacles: [],
  npcs: [],
  fleet,
  keys,
  room: () => room,
  locked: () => false,
  driving: () => driving,
});
function reset() {
  fleet.reset();
  movement.clear();
  movement.reset();
  avatar.position.set(-8, 0.043, 55);
  room.inside = driving = false;
}
function walk(frames) {
  for (let frame = 0; frame < frames; frame++) movement.walk(dt);
}
test('character accelerates, runs, crouches, jumps and stops at walls', () => {
  reset();
  keys.w = true;
  walk(60);
  assert.ok(movement.pose.speed > 5 && movement.pose.speed < 6);
  keys.shift = true;
  walk(60);
  assert.ok(movement.pose.speed > 10);
  keys.x = true;
  walk(45);
  assert.ok(movement.pose.speed < 3 && movement.pose.crouch > 0.95);
  keys.x = false;
  movement.jump();
  walk(20);
  assert.ok(movement.pose.jump > 1.25 && avatar.position.y > 1.25);
  walk(120);
  assert.equal(movement.pose.jump, 0);
  assert.ok(avatar.position.z >= 25.5 && avatar.position.z < 25.8);
  assert.equal(movement.pose.speed, 0);
});
test('camera and player stay inside the room, including after a teleport', () => {
  reset();
  room.inside = true;
  avatar.position.set(0, 100, 11);
  movement.view(dt, 0);
  assert.ok(camera.position.y > 100 && camera.position.z <= 12.2);
  movement.jump();
  keys.w = true;
  walk(160);
  assert.equal(avatar.position.y, 100);
  assert.ok(avatar.position.z >= 1 && avatar.position.z < 1.1);
});
test('car clears parked avatar, accelerates, slides, brakes, reverses, then resets', () => {
  reset();
  assert.ok(!fleet.blocksWalk(avatar.position, 0.51));
  assert.ok(fleet.blocksWalk(player.position, 0.51));
  driving = true;
  keys.w = true;
  let speed;
  for (let i = 0; i < 60; i++) speed = movement.drive(dt);
  assert.ok(speed > 14 && player.position.z < 48);
  keys.a = keys[' '] = true;
  for (let i = 0; i < 45; i++) speed = movement.drive(dt);
  assert.ok(player.rotation.y > 0.1 && player.position.x !== -4);
  assert.equal(Math.abs(speed), 0);
  keys.a = keys[' '] = keys.w = false;
  keys.s = true;
  for (let i = 0; i < 30; i++) speed = movement.drive(dt);
  assert.ok(speed < -4);
  reset();
  assert.equal(player.rotation.y, 0);
  assert.equal(player.position.z, 55);
});
test('bumper stops before a wall and lights respond to dusk and the driver', () => {
  reset();
  driving = true;
  keys.w = true;
  for (let i = 0; i < 140; i++) movement.drive(dt);
  assert.ok(player.position.z > 28.8 && player.position.z < 30);
  const beams = player.children.filter((light) => light.isSpotLight);
  assert.equal(beams.length, 2);
  fleet.illuminate(true, 1);
  assert.ok(beams.every((beam) => beam.intensity > 0));
  assert.equal(fleet.toggleLights(), false);
  fleet.illuminate(true, 1);
  assert.ok(beams.every((beam) => beam.intensity === 0));
});
test('traffic covers each avenue and yields to a pedestrian without trapping them', () => {
  reset();
  const walker = avatar.position;
  let passed = 0;
  for (let i = 0; i < 3600; i++) {
    fleet.advance(dt, walker, []);
    assert.ok(!fleet.blocksWalk(walker, 0.51));
    if (i === 1200) passed = traffic.filter((car) => car.speed > 0).length;
  }
  assert.ok(passed >= traffic.length - 2);
  const approaching = traffic.find((car) => car.vertical && car.lane === -7.5);
  assert.equal(approaching.speed, 0);
  walker.x = -13;
  for (let i = 0; i < 120; i++) fleet.advance(dt, walker, []);
  assert.ok(approaching.speed > 0);
});
