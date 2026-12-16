import test from 'node:test';
import assert from 'node:assert/strict';
import { savedStory, savedProfile } from '../legacy.js';
test('Old saves retain progress, money and optional appearance fields', () => {
  assert.deepEqual(savedStory('{"stage":8,"cash":1240}', 8), { stage: 8, cash: 1240 });
  const profile = savedProfile('{"name":"Rey","pants":"#4780a2"}');
  assert.equal(profile.name, 'Rey');
  assert.equal(profile.pants, '#4780a2');
  assert.ok(profile.skin);
});
test('Fresh or damaged slots cannot index a missing mission or break the wardrobe', () => {
  for (const raw of [null, 'oops', '{"stage":11,"cash":0}', '{"stage":-1,"cash":100}', '{"name":45}']) {
    assert.equal(savedStory(raw, 8), null);
    assert.equal(savedProfile(raw).name, 'Eli Mercer');
  }
});
