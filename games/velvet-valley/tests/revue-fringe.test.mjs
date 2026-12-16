import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { flyingFringe } from '../revue-fringe.js';

function fringe(id) {
  const anchor = new T.Group(),
    pelvis = new T.Bone(),
    top = new T.Bone();
  anchor.add(pelvis);
  pelvis.add(top);
  const limbs = [{ hip: new T.Bone() }, { hip: new T.Bone() }];
  const spec = { id, base: 0xb82134, trim: 0xe7b172, deep: 0x230f16 };
  const update = flyingFringe(spec, { top, limbs, joints: [[0, 0.84, 0]] }, anchor);
  const mesh = pelvis.children.find((child) => child.isMesh);
  return { mesh, update, anchor, limbs };
}

test('Each waist trim stays attached and moves without changing the supporting leg pose', () => {
  const silhouettes = new Set();
  for (const id of ['ruby', 'pearl', 'kit']) {
    const { mesh, update, anchor, limbs } = fringe(id);
    const { geometry } = mesh;
    const p = geometry.attributes.position;
    update(0, 0, 0);
    const before = p.array.slice();
    silhouettes.add(geometry.index.count);
    for (let i = 1; i < 15; i++) {
      anchor.rotation.y = i * 0.5;
      const kick = Math.sin(i * 0.5);
      limbs[0].hip.rotation.x = kick;
      update(i / 12, i * 0.33, 1);
      assert.equal(limbs[0].hip.rotation.x, kick);
      assert.ok(p.array.every(Number.isFinite));
      assert.ok(geometry.attributes.normal.array.every(Number.isFinite));
      assert.deepEqual(p.array.slice(0, 6), before.slice(0, 6), 'The sewn edge moved');
    }
    assert.notDeepEqual(p.array, before);
    assert.ok(geometry.index.array.every((index) => index < p.count));
  }
  assert.equal(silhouettes.size, 3);
});

test('A turn wrapping at 2π produces the same drape as a continuous turn', () => {
  const a = fringe('pearl'),
    b = fringe('pearl');
  for (let i = 0; i < 12; i++) {
    const angle = 5 + i / 5;
    a.anchor.rotation.y = angle;
    b.anchor.rotation.y = angle % (2 * Math.PI);
    a.update(i / 30, i * 0.2, 1);
    b.update(i / 30, i * 0.2, 1);
  }
  const av = a.mesh.geometry.attributes.position.array;
  const bv = b.mesh.geometry.attributes.position.array;
  assert.ok(av.every((value, i) => Math.abs(value - bv[i]) < 1e-6));
});
