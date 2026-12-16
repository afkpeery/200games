import test from 'node:test';
import assert from 'node:assert/strict';
import { Motion, checkHazard } from '../movement.mjs';

const tick = 1 / 120;
function frames(motion, n, duck = false, sprint = false) {
  const actions = [];
  for (let i = 0; i < n; i++) {
    const action = motion.advance(tick, duck, sprint);
    if (action) actions.push(action);
  }
  return actions;
}

test('arc has consistent apex, descent and landing across render rates', () => {
  for (const hz of [20, 30, 60, 120, 144]) {
    const m = new Motion();
    const dt = 1 / hz / Math.ceil(120 / hz);
    m.request('jump');
    m.advance(dt, false, false);
    let apex = 0,
      t = 0;
    while (t < 0.9 && (m.jump || m.vertical)) {
      m.advance(dt, false, false);
      apex = Math.max(apex, m.jump);
      t += dt;
    }
    assert.ok(Math.abs(apex - 1.379) < 0.004);
    assert.ok(t > 0.76 && t < 0.78);
    assert.equal(m.vertical, 0);
  }
});

test('early jump taps expire, but a late tap relaunches exactly once', () => {
  const m = new Motion();
  m.request('jump');
  frames(m, 8);
  m.request('jump');
  assert.deepEqual(frames(m, 69), []);
  m.request('jump');
  assert.deepEqual(frames(m, 25), ['jump']);
  assert.ok(m.vertical > 0);
});

test('a downward swipe accelerates landing, and jumping cancels a slide', () => {
  const m = new Motion();
  m.request('jump');
  frames(m, 42);
  m.request('slide');
  assert.deepEqual(frames(m, 23), ['slide']);
  assert.ok(m.sliding > 0.71 && !m.jump);
  m.request('jump');
  assert.equal(m.advance(tick, false, false), 'jump');
  assert.equal(m.sliding, 0);
});

test('crouch can be held, sprint releases smoothly', () => {
  const m = new Motion();
  frames(m, 65, false, true);
  assert.equal(m.sprint, 1);
  frames(m, 3);
  assert.ok(m.sprint > 0.8 && m.sprint < 1);
  frames(m, 200, true, true);
  assert.ok(m.sliding > 0 && !m.sprint);
  frames(m, 12);
  assert.equal(m.sliding, 0);
});

test('lane changes cover the obstacle width quickly without skipping a lane', () => {
  const m = new Motion();
  for (let i = 0; i < 8; i++) m.shift(tick, 2.35);
  assert.ok(m.x >= 1.09 && m.x < 2.35);
  for (let i = 0; i < 90; i++) m.shift(tick, 2.35);
  assert.equal(m.x, 2.35);
  m.shift(tick, -2.35);
  assert.ok(m.x > 2);
  for (let i = 0; i < 106; i++) m.shift(tick, -2.35);
  assert.equal(m.x, -2.35);
});

test('all nine hazards catch centreline hits even when the whole depth is crossed', () => {
  for (const kind of ['dolly', 'wall', 'boom', 'pyro', 'cable', 'rigging', 'stand', 'scaffold', 'gap']) {
    const ev = { kind };
    assert.equal(checkHazard(ev, -1.2, 1.2, 0, new Motion(), false), 'hit');
    assert.equal(checkHazard(ev, 1.2, 1.4, 0, new Motion(), false), '');
    assert.equal(checkHazard({ kind }, -1.2, 1.2, 2.35, new Motion(), false), '');
    assert.equal(checkHazard({ kind }, -1.2, 1.2, 0, new Motion(), true), '');
  }
});

test('the full obstacle volume must clear before stunt credit', () => {
  for (const [kind, pose] of [
    ['cable', { jump: 0.81 }],
    ['gap', { jump: 1 }],
    ['scaffold', { sliding: 0.1 }],
  ]) {
    const ev = { kind };
    assert.equal(checkHazard(ev, -1, 0, 0, pose, false), '');
    assert.equal(checkHazard(ev, 0, 1, 0, new Motion(), false), 'hit');
    const clear = { kind };
    assert.equal(checkHazard(clear, -1, 0, 0, pose, false), '');
    assert.equal(checkHazard(clear, 0, 1, 0, pose, false), 'stunt');
    assert.equal(checkHazard(clear, 1, 2, 0, pose, false), '');
  }
});

test('walk and sprint clamp diagonals and respect crew, edges and end wall', () => {
  const m = new Motion();
  let s = 2;
  const crew = [{ x: 0, s: 5, radius: 0.93 }];
  for (let i = 0; i < 250; i++) s = m.walk(tick, 0, 1, s, crew, 10);
  assert.ok(Math.abs(s - 4.07) < 0.01);
  frames(m, 80, false, true);
  for (let i = 0; i < 250; i++) {
    const from = [m.x, s];
    s = m.walk(tick, 1, 1, s, crew, 10);
    assert.ok(Math.hypot(m.x - from[0], s - from[1]) <= 8.11 * tick);
  }
  assert.equal(m.x, 3.13);
  assert.equal(s, 10);
  for (let i = 0; i < 250; i++) s = m.walk(tick, 0, -1, s, crew, 10);
  assert.equal(s, 0.55);
});

test('the last instant of a boost protects the full obstacle crossing', () => {
  const threat = { kind: 'gap' };
  const m = new Motion();
  assert.equal(checkHazard(threat, -1, 0, 0, m, true), '');
  assert.equal(checkHazard(threat, 0, 1, 0, m, false), '');
  assert.equal(threat.done, true);
});
