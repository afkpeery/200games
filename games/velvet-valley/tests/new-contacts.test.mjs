import assert from 'node:assert/strict';
import test from 'node:test';
import { contacts, locals } from '../new-contacts.js';
import { openCareer, speak } from '../career.js';
import { satin, finale } from '../satin-story.js';
import { floorPlan, upstairs } from '../floor-plans.js';
import { requests } from '../valley-errands.js';

const quests = [satin, ...contacts];
const session = (favors = {}, saved, cash = 0) =>
  openCareer({
    quests,
    finale,
    saved,
    resources: () => ({ cash, favors, stage: 0 }),
    commit: (delta) => {
      cash += delta;
    },
  });
const serialize = (career) => JSON.parse(JSON.stringify(career.state));
const byOrigin = (target) => contacts.find((q) => q.steps[0].target === target);

test('four upstairs stories and five follow-ups lead to actual people and props', () => {
  const targets = new Map();
  for (const [type, rooms] of Object.entries(upstairs)) {
    for (let i = 0; i < rooms.length; i++) {
      for (const t of floorPlan(type, i + 2).targets) targets.set(t.id, t);
    }
  }
  for (const [id, actor] of Object.entries(locals)) {
    const t = targets.get(id);
    assert.ok(t?.cast && actor.role && actor.story, id);
    assert.equal(t.label, actor.name);
    assert.ok(byOrigin(id) && !byOrigin(id).requires);
  }
  assert.equal(Object.keys(locals).length, 4);
  assert.equal(contacts.length, 9);
  assert.equal(new Set(quests.map((q) => q.id)).size, quests.length);
  const flags = new Set();
  for (const q of contacts) {
    assert.equal(q.steps.length, 4);
    assert.equal(q.steps[0].target, q.steps.at(-1).target);
    assert.ok(new Set(q.steps.map((s) => s.target)).size >= 3);
    for (const step of q.steps) {
      const [kind, type] = step.target.split(':');
      if (type)
        assert.ok(['guest', 'host', 'prop'].includes(kind) && Object.hasOwn(requests, type), step.target);
      else assert.ok(targets.has(step.target), step.target);
      assert.ok(step.task.length && step.choices.length);
      for (const option of step.choices) {
        assert.ok(option.label);
        if (option.flag) {
          assert.ok(!flags.has(option.flag), 'Duplicate flag ' + option.flag);
          flags.add(option.flag);
        }
      }
    }
  }
});

test('only a completed matching favor unlocks each sidewalk request, whether paid or donated', () => {
  for (const id of Object.keys(requests)) {
    const q = byOrigin('guest:' + id);
    assert.equal(q.requires, id);
    const locked = session({});
    assert.equal(locked.track(q.id), false);
    assert.equal(locked.choose(q.id, 0, 0, q.steps[0].target), null);
    for (const result of ['paid', 'gift']) {
      const career = session({ [id]: result });
      assert.equal(career.track(q.id), true);
      assert.equal(career.tracked(), q.steps[0]);
      for (const other of contacts.filter((c) => c.requires && c !== q))
        assert.equal(career.goal(other), null);
    }
  }
});

test('every choice path survives a save between stops, pays once and remembers the ending', () => {
  function walk(q, career, favors, thanks) {
    const step = career.goal(q);
    const n = career.position(q);
    assert.equal(step, q.steps[n]);
    assert.ok(speak(step.line, career.context())?.length);
    assert.equal(career.choose(q.id, n, 0, 'wrong-room'), null);
    for (const [i, option] of step.choices.entries()) {
      const fork = session(favors, serialize(career), career.context().cash);
      const result = fork.choose(q.id, n, i, step.target);
      assert.ok(result?.reply?.length, q.id + ' / ' + option.label);
      const restored = session(favors, serialize(fork), fork.context().cash);
      assert.equal(restored.position(q), n + 1);
      assert.equal(restored.choose(q.id, n, i, step.target), null);
      if (option.flag) assert.equal(restored.state.flags[option.flag], true);
      if (!result.completed) {
        assert.equal(restored.context().cash, 0);
        assert.equal(restored.tracked(), q.steps[n + 1]);
        walk(q, restored, favors, thanks);
      } else {
        assert.equal(restored.goal(q), null);
        assert.equal(restored.context().cash, option.cash);
        assert.equal(restored.state.rep, 50 + option.rep);
        assert.ok(option.cash >= 35 && option.cash <= 120);
        const memory = speak(q.thanks, restored.context());
        assert.ok(memory?.length);
        thanks.add(memory);
      }
    }
  }
  for (const q of contacts) {
    const memories = new Set();
    for (const result of q.requires ? ['paid', 'gift'] : [null]) {
      const favors = q.requires ? { [q.requires]: result } : {};
      walk(q, session(favors), favors, memories);
    }
    assert.ok(memories.size >= 2, q.id + ' needs distinct endings');
  }
});

test('a choice in the cutting room changes Marisol’s follow-up while both stories are underway', () => {
  const favors = { studio: 'gift' };
  const ivy = byOrigin('editor'),
    photo = byOrigin('guest:studio');
  const c = session(favors);
  const pick = (q, i = 0) => c.choose(q.id, c.position(q), i, c.goal(q).target);
  pick(ivy);
  pick(photo);
  pick(photo);
  const before = speak(c.goal(photo).line, c.context());
  assert.equal(c.track(ivy.id), true);
  pick(ivy);
  pick(ivy);
  pick(ivy, 1);
  const loaded = session(favors, serialize(c), c.context().cash);
  assert.equal(loaded.state.flags.clockCut, true);
  assert.equal(loaded.position(photo), 2);
  assert.notEqual(speak(loaded.goal(photo).line, loaded.context()), before);
  assert.equal(loaded.track(ivy.id), false);
});
