import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const base = new URL('../', import.meta.url);
const read = (name) => readFileSync(new URL(name, base));
const webp = (name) => {
  const bytes = read(name);
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', name);
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', name);
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, name);
  if (bytes.toString('ascii', 12, 16) === 'VP8 ') return bytes.readUInt16LE(26) & 16383;
  if (bytes.toString('ascii', 12, 16) === 'VP8X') return bytes.readUIntLE(24, 3) + 1;
  return 1 + (bytes.readUInt16LE(21) & 16383);
};

test('High requests 4K asphalt and 2K detail. Every surface has a local 1K option', () => {
  const imports = read('surfaces.js').toString();
  const fine = readdirSync(new URL('maps/detail/', base));
  assert.ok(fine.length > 4);
  for (const file of fine) {
    assert.ok(imports.includes('./maps/detail/' + file));
    assert.equal(webp('maps/pbr/' + file), 1024, file);
    assert.equal(webp('maps/detail/' + file), file === 'asphalt_02_Diffuse.webp' ? 4096 : 2048, file);
  }
  assert.match(read('maps/street.hdr').subarray(0, 50).toString(), /^#\?(RADIANCE|RGBE)/);
});

test('The local cast includes facial expressions, valid bones, fitted clothes and complete triangles', () => {
  const imports = read('actors/assets.js').toString();
  const files = readdirSync(new URL('actors/', base));
  assert.ok(files.filter((f) => f.endsWith('.rig')).length >= 5);
  for (const f of files) {
    if (f.endsWith('.webp')) {
      webp('actors/' + f);
      continue;
    }
    if (!f.endsWith('.rig')) continue;
    assert.ok(imports.includes('./' + f));
    const bytes = read('actors/' + f),
      eol = bytes.indexOf(10);
    const { parts, joints, expressions } = JSON.parse(bytes.subarray(0, eol));
    assert.equal(joints.length, 15);
    assert.ok(Object.keys(expressions).length > 0);
    assert.ok(parts.length >= 6);
    let pos = eol + 1;
    for (const [id, n, count] of parts) {
      assert.equal(count % 3, 0, id);
      pos += n * 10;
      for (let k = 0; k < n * 4; k++) assert.ok(bytes[pos + k] < joints.length, id);
      pos += n * 8;
      for (let k = 0; k < count; k++) assert.ok(bytes.readUInt16LE(pos + k * 2) < n, id);
      pos += count * 2;
    }
    assert.equal(pos, bytes.length, f);
  }
});
