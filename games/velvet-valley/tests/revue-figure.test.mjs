import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { fitFigure } from '../revue-figure.js';
import { flyingFringe } from '../revue-fringe.js';

// Decode the garment section only. No browser, texture loader or WebGL
// context is needed to check the bind pose and its skinning attributes.
function outfit(name) {
  const raw = readFileSync(new URL('../actors/' + name + '.rig', import.meta.url));
  const split = raw.indexOf(10);
  const { joints, parts } = JSON.parse(raw.subarray(0, split).toString());
  const [, count, size] = parts[0];
  const data = Uint8Array.from(raw.subarray(split + 1)).buffer;
  const mesh = new T.BufferGeometry();
  const p = new Int16Array(data, 0, count * 3);
  mesh.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Float32Array.from(p, (n) => n / 10000),
      3,
    ),
  );
  mesh.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(data, 10 * count, count * 4), 4));
  mesh.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(data, 14 * count, count * 4), 4));
  mesh.setIndex(new T.BufferAttribute(new Uint16Array(data, 18 * count, size), 1));
  return { mesh, height: joints[0][1] };
}

for (const [id, model] of [
  ['ruby', 'nia'],
  ['pearl', 'edie'],
  ['kit', 'kit'],
]) {
  test(id + ' keeps the swimsuit cut and skin weights during fitting', () => {
    const { mesh, height } = outfit(model);
    const original = mesh.clone();
    fitFigure(mesh, height, id);
    const { position, patternPoint, normal, skinIndex, skinWeight } = mesh.attributes;
    assert.deepEqual(patternPoint.array, original.attributes.position.array);
    assert.notEqual(patternPoint.array, position.array);
    assert.deepEqual(mesh.index.array, original.index.array);
    assert.deepEqual(skinIndex.array, original.attributes.skinIndex.array);
    assert.deepEqual(skinWeight.array, original.attributes.skinWeight.array);
    assert.ok(position.array.every(Number.isFinite));
    assert.ok(normal.array.every(Number.isFinite));
    function span(attribute, level, axis) {
      let extent = 0;
      for (let i = 0; i < attribute.count; i++) {
        if (Math.abs(patternPoint.getX(i) / height) > 0.31) continue;
        if (Math.abs(attribute.getY(i) / height - level) < 0.025)
          extent = Math.max(extent, attribute.getComponent(i, axis));
      }
      return extent;
    }
    assert.ok(span(position, 1.38, 2) > span(patternPoint, 1.38, 2));
    assert.ok(span(position, 1.18, 0) < span(patternPoint, 1.18, 0));
    assert.ok(span(position, 0.921, 0) > span(patternPoint, 0.921, 0));
    assert.ok(span(position, 0.77, 0) > span(patternPoint, 0.77, 0));
  });

  test(id + ' can switch between stage fringe and the solo look', () => {
    const anchor = new T.Group(),
      pelvis = new T.Bone(),
      top = new T.Bone();
    anchor.add(pelvis);
    pelvis.add(top);
    const limbs = [{ hip: new T.Bone() }, { hip: new T.Bone() }];
    const update = flyingFringe(
      { id, base: 0xff2020, trim: 0xeec450, deep: 0x321120 },
      { top, limbs, joints: [[0, 0.844, 0]] },
      anchor,
    );
    const mesh = pelvis.children.find((c) => c.isMesh);
    update(0, 0, 0);
    assert.ok(mesh.visible);
    update(1, 0.7, 0.7, true);
    assert.equal(mesh.visible, false);
    anchor.rotation.y = 2.7;
    update(2, 0.7, 0.7);
    assert.ok(mesh.visible);
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
  });
}
