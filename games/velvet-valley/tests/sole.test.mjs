import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { Vector3 } from 'three';
import { createMovement } from '../movement.js';
import { advanceStride, createStride } from '../actors/stride.js';

// Use the game's rig decoder, skin weights and animation. Only texture loading
// and the shadow canvas need stand-ins in Node. Nothing is written to disk.
const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('../characters.js', import.meta.url))],
  bundle: true,
  write: false,
  format: 'esm',
  loader: { '.rig': 'dataurl', '.webp': 'empty' },
  footer: { js: '//# sourceURL=player-test.mjs' },
});
const { person, gait } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);
const canvasStub = {
  createElementNS: () => ({ addEventListener() {} }),
  createElement: () => ({
    getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
  }),
};

function makePlayer() {
  const document = globalThis.document;
  globalThis.document = canvasStub;
  try {
    return person({ model: 'amir' });
  } finally {
    if (document === undefined) delete globalThis.document;
    else globalThis.document = document;
  }
}

const flat = () => 0;
for (const [mode, speed, crouch] of [
  ['walk', 3, 0],
  ['crouch', 1.66, 1],
  ['sprint', 10.65, 0],
]) {
  test(mode + ' keeps skinned soles supported without skating on flat ground', () => {
    const player = makePlayer();
    const stride = createStride(player.userData.height);
    const shoe = player.userData.rig.meshes[1];
    const positions = shoe.geometry.attributes.position;
    const past = Array.from({ length: positions.count }, () => new Vector3());
    const point = new Vector3(),
      slip = [];
    const dt = 1 / 60;
    let highest = 0,
      lowest = Infinity;
    for (let frame = 0; frame < 180; frame++) {
      player.position.z += speed * dt;
      advanceStride(stride, dt, speed * dt, speed, 0, crouch, 0);
      gait(player, (frame + 1) * dt, true, { stride, speed, crouch, ground: flat });
      if (frame < 59) continue;
      player.updateMatrixWorld(true);
      // Select the lowest point midway between frames. Measure the same
      // vertex on both frames so heel-to-toe rolling does not count as slip.
      let height = Infinity,
        midpoint = Infinity,
        travel = 0;
      for (let i = 0; i < positions.count; i++) {
        shoe.getVertexPosition(i, point).applyMatrix4(shoe.matrixWorld);
        height = Math.min(height, point.y);
        const y = (point.y + past[i].y) / 2;
        if (y < midpoint) {
          midpoint = y;
          travel = Math.hypot(point.x - past[i].x, point.z - past[i].z);
        }
        past[i].copy(point);
      }
      lowest = Math.min(lowest, height);
      highest = Math.max(highest, height);
      if (frame >= 60 && midpoint < 0.02) slip.push(travel / dt);
    }
    slip.sort((a, b) => a - b);
    const median = slip[Math.floor(slip.length / 2)];
    // Allow skin deformation within .02 game units and normal sprint flight.
    assert.ok(lowest > -0.02, 'shoe penetrated the floor by ' + -lowest);
    assert.ok(highest < (mode === 'sprint' ? 0.35 : 0.02), 'both feet lifted by ' + highest);
    if (mode === 'sprint') assert.ok(highest > 0.04, 'missing flight between strides');
    assert.ok(slip.length >= 40, 'too few grounded frames');
    assert.ok(median < speed * 0.06, 'median sole slip speed ' + median);
  });
}

// Two opposite crossings cover both curb heights. At an edge the toe and
// heel can be on different surfaces, so check the ground under each vertex.
test('shoes lift ahead of curbs and settle on the lower surface without snapping', () => {
  globalThis.matchMedia = () => ({ matches: false });
  const player = makePlayer();
  const { limbs, meshes } = player.userData.rig;
  const shoe = meshes[1];
  const point = new Vector3();
  const movement = createMovement({
    avatar: player,
    canvas: { style: {}, addEventListener() {} },
    roads: [0],
    obstacles: [],
    buildings: [],
    npcs: [],
    keys: { w: true },
    room: () => ({ inside: false }),
    fleet: { blocksWalk: () => false },
  });
  const dt = 1 / 60;
  for (const start of [16, -8]) {
    movement.reset();
    player.position.set(20, 0, start);
    player.position.y = movement.ground(player.position);
    const last = [];
    let penetration = 0,
      rise = 0;
    for (let i = 0; i < 160; i++) {
      movement.walk(dt);
      gait(player, (i + 1) * dt, true, movement.pose);
      player.updateMatrixWorld(true);
      for (const [index, limb] of limbs.entries()) {
        const y = limb.foot.getWorldPosition(point).y;
        if (i) rise = Math.max(rise, Math.abs(y - last[index]));
        last[index] = y;
      }
      for (let j = 0; j < shoe.geometry.attributes.position.count; j++) {
        shoe.getVertexPosition(j, point).applyMatrix4(shoe.matrixWorld);
        penetration = Math.max(penetration, movement.ground(point) - point.y);
      }
    }
    assert.ok(rise < 0.18, 'peak vertical change per frame ' + rise);
    assert.ok(penetration < 0.02, 'penetration at curb ' + penetration);
  }
});
