import test from 'node:test';
import assert from 'node:assert/strict';
import { castIds } from '../career.js';
import { createSession, conversations } from '../solo-session.js';

test('each visitor has an independent conversation and remembers follow-up questions', () => {
  const visit = createSession('  Jo Lane  ');
  assert.equal(visit.meet('booker'), false);
  assert.equal(visit.current, null);
  const replies = new Set();
  for (const id of castIds) {
    assert.ok(visit.meet(id));
    assert.match(visit.current.line, /\bJo\b/);
    assert.equal(visit.current.artist, id);
    assert.ok(visit.ask(0));
    replies.add(visit.current.line);
  }
  for (const id of castIds) {
    visit.meet(id);
    assert.equal(visit.current.topic, 0);
    assert.ok(visit.ask(0));
    replies.add(visit.current.line);
    assert.equal(visit.current.topic, -1);
    assert.ok(visit.ask(1));
    replies.add(visit.current.line);
    assert.ok(visit.ask(1));
    replies.add(visit.current.line);
  }
  assert.equal(replies.size, 12);
});

for (const [artist, bpm] of [
  ['ruby', 102],
  ['pearl', 78],
  ['kit', 122],
]) {
  test(artist + ' dances for 16 beats and acknowledges cheers without changing the other visits', () => {
    const visit = createSession('Eli');
    assert.ok(visit.meet(artist));
    assert.equal(visit.dance('unknown', bpm), false);
    assert.ok(visit.dance('signature', bpm));
    assert.equal(visit.meet('kit'), false);
    assert.equal(visit.ask(0), false);
    assert.equal(visit.dance('encore', bpm), false);
    assert.ok(visit.cheer());
    assert.equal(visit.cheer(), false);
    visit.current.paused = true;
    assert.equal(visit.tick(100), false);
    assert.equal(visit.current.elapsed, 0);
    visit.current.paused = false;
    const duration = (16 * 60) / bpm;
    assert.equal(visit.tick(duration - 0.001), false);
    assert.equal(visit.tick(0.002), true);
    assert.equal(visit.current.mode, 'talk');
    assert.equal(visit.current.line, conversations[artist].cheered);
    assert.equal(visit.current.completed, 1);
    assert.ok(visit.dance('encore', bpm));
    assert.equal(visit.current.applause, null);
    assert.equal(visit.tick(duration), true);
    assert.equal(visit.current.line, conversations[artist].encore);
    assert.equal(visit.current.completed, 2);
    for (const other of castIds.filter((id) => id !== artist)) {
      visit.meet(other);
      assert.equal(visit.current.completed, 0);
    }
  });
}

test('an interrupted dance returns to the same conversation and can be requested again', () => {
  const visit = createSession('Eli');
  visit.meet('kit');
  visit.ask(1);
  const earlier = { ...visit.current };
  visit.dance('signature', 122);
  visit.tick(1);
  visit.cheer();
  assert.ok(visit.finish());
  assert.equal(visit.current.completed, 0);
  assert.equal(visit.current.topic, earlier.topic);
  assert.equal(visit.current.line, earlier.line);
  assert.ok(visit.dance('signature', 122));
  assert.ok(visit.tick(10));
  assert.equal(visit.current.line, conversations.kit.thanks);
});
