import test from 'node:test';
import assert from 'node:assert/strict';
import { blocked, duel, obstacles } from '../duel.mjs';

const near = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, a + ' should be ' + b);
function ticks(game, n, keys = {}, options = {}) {
  for (let i = 0; i < n; i++) game.step(0.01, keys, options);
}
function local(events) {
  const g = duel(events);
  g.reset('local');
  g.start();
  return g;
}

test('turn right, move forward, then strafe left at the original normalized speed', () => {
  for (const fps of [24, 60, 120, 144]) {
    const g = duel();
    g.start();
    g.step(0, {}, { turn: Math.PI / 2 });
    for (let i = 0; i < fps / 2; i++) g.step(1 / fps, { w: true });
    near(g.p1.x, 2.5);
    near(g.p1.z, 7.5);
    g.step(0.05, { a: true });
    near(g.p1.z, 7.25);
    g.step(0.05, { a: true, w: true });
    near(Math.hypot(g.p1.x - 2.5, g.p1.z - 7.25), 0.25);
  }
});

test('all seven bunkers, player radius, shot radius and field limits are unchanged', () => {
  assert.equal(obstacles.length, 7);
  for (const [x, z, w, d] of obstacles) {
    for (const s of [-1, 1]) {
      const edge = x + (s * w) / 2;
      assert.ok(blocked(edge + s * 0.3, z));
      assert.ok(!blocked(edge + s * 0.3, z, 0.05));
      assert.ok(blocked(x, z + s * (d / 2 + 0.04), 0.05));
      assert.ok(!blocked(x, z + s * (d / 2 + 0.41)));
    }
  }
  assert.ok(!blocked(11.1, -10));
  assert.ok(blocked(-11.11, 0));
  assert.ok(blocked(0, 10.01));
  const g = local();
  ticks(g, 210, { w: true, arrowup: true });
  near(g.p1.z, 1.4, 0.051);
  near(g.p2.z, -1.4, 0.051);
});

test('turn and fire in the same frame sends the ball down the new sightline', () => {
  const g = duel();
  g.start();
  ticks(g, 49);
  g.step(0.01, {}, { turn: Math.PI / 2, fire: true });
  const b = g.bullets.find((b) => b.owner === g.p1);
  near(b.x, 1.13);
  near(b.z, 7.5);
  near(b.dx, 1);
  near(b.dz, 0);
});

test('both markers open at 500 ms, repeat after 270 ms and hit the center bunker', () => {
  const shots = [],
    blockedShots = [];
  const g = local({
    shot: (b) => shots.push([b.owner.name, Math.round(g.time * 1000)]),
    impact: (b, victim) => {
      assert.equal(victim, null);
      blockedShots.push(b.owner.name);
    },
  });
  ticks(g, 49, { ' ': true, enter: true });
  assert.equal(shots.length, 0);
  ticks(g, 1, { ' ': true, enter: true });
  const { z } = g.bullets[0];
  ticks(g, 1, { ' ': true, enter: true });
  near(z - g.bullets[0].z, 0.23);
  ticks(g, 48, { ' ': true, enter: true });
  assert.deepEqual(shots, [
    ['Viper', 500],
    ['Ghost', 500],
    ['Viper', 770],
    ['Ghost', 770],
  ]);
  assert.equal(blockedShots.length, 2);
  assert.deepEqual([g.p1.hp, g.p2.hp], [3, 3]);
});

test('local split views keep both markers locked and score a full 3–2 match', () => {
  let hits = [];
  const g = local({
    impact: (b, target) => {
      if (target) hits.push(target.hp);
    },
  });
  let score = [0, 0];
  for (const [round, winner] of [0, 1, 1, 0, 0].entries()) {
    g.start();
    assert.equal(g.round, round + 1);
    assert.deepEqual([g.p1.hp, g.p2.hp], [3, 3]);
    hits = [];
    // The players face opposite ways, so opposite strafes reach the same lane.
    ticks(g, 46, { d: true, arrowleft: true });
    near(g.p1.x, 2.3, 0.001);
    near(g.p2.x, 2.3, 0.001);
    ticks(g, 210, winner === 0 ? { ' ': true } : { enter: true });
    assert.deepEqual(hits, [2, 1, 0]);
    score[winner]++;
    assert.deepEqual([g.p1.score, g.p2.score], score);
    assert.equal(g.state, round === 4 ? 'match' : 'between');
  }
  g.start();
  assert.deepEqual([g.round, g.p1.score, g.p2.score, g.bullets.length], [1, 0, 0, 0]);
});

test('touch aim tracks the moving rival independently of mouse input', () => {
  const g = duel({}, () => 0.75);
  g.start();
  ticks(g, 30, { d: true }, { auto: true });
  const expected = Math.atan2(g.p2.x - g.p1.x, g.p2.z - g.p1.z);
  g.step(0, {}, { turn: 1.25, auto: true });
  near(g.p1.angle, expected);
});

test('pause freezes players, cooldowns and flying paint, reset clears all of them', () => {
  const g = local();
  ticks(g, 55, { ' ': true, d: true });
  const state = () => JSON.stringify([g.p1, g.p2, g.bullets, g.time]);
  assert.ok(g.bullets.length);
  const before = state();
  g.pause();
  ticks(g, 300, { w: true, enter: true });
  assert.equal(state(), before);
  g.start();
  assert.equal(state(), before);
  g.reset('ai');
  assert.deepEqual([g.mode, g.state, g.round, g.p1.x, g.bullets.length], ['ai', 'ready', 1, 0, 0]);
});

for (const [level, speed, interval] of [
  [0, 2.5, 0.85],
  [1, 3.4, 0.62],
  [2, 4.3, 0.39],
]) {
  test('computer movement and cadence at level ' + level, () => {
    const times = [];
    const g = duel(
      {
        shot: (b) => {
          if (b.owner === g.p2) times.push(g.time);
        },
      },
      () => 0.75,
    );
    g.start();
    ticks(g, 20, {}, { level });
    near(Math.hypot(g.p2.x, g.p2.z + 7.5), speed * 0.2);
    ticks(g, 145, {}, { level });
    near(times[0], 0.5);
    near(times[1] - times[0], interval, 0.011);
  });
}
