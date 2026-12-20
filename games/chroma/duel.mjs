// CHROMA's original horizontal playfield. The renderer and the overview map
// share this list so that the cover you see is the cover that stops the paint.
export const obstacles = [
  [-5, -5, 4, 1.4],
  [5, -5, 4, 1.4],
  [-5, 5, 4, 1.4],
  [5, 5, 4, 1.4],
  [0, 0, 3, 2],
  [-8, 0, 1.5, 3],
  [8, 0, 1.5, 3],
];

export function blocked(x, z, r = 0.4) {
  if (Math.abs(x) > 11.1 || Math.abs(z) > 10) return true;
  return obstacles.some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + r && Math.abs(z - b) < d / 2 + r);
}

function move(p, dx, dz, dt) {
  const length = Math.hypot(dx, dz);
  if (!length) return;
  const step = (5 * dt) / length;
  const x = p.x + dx * step,
    z = p.z + dz * step;
  if (!blocked(x, p.z)) p.x = x;
  if (!blocked(p.x, z)) p.z = z;
}

// In the old overhead view 'up' meant north. In the mask it means forward.
// The same axis-by-axis collision still lets you slide around a bunker.
function walk(p, side, forward, dt) {
  const s = Math.sin(p.angle),
    c = Math.cos(p.angle);
  move(p, forward * s - side * c, forward * c + side * s, dt);
}

export function duel(events = {}, random = Math.random) {
  const p1 = { name: 'Viper', color: '#d5ff62' };
  const p2 = { name: 'Ghost', color: '#ff814f' };
  const bullets = [];
  let state = 'ready',
    mode = 'ai',
    time = 0,
    round = 1,
    aiTimer = 0,
    aiDir = 1;
  function resetRound() {
    bullets.length = 0;
    Object.assign(p1, { x: 0, z: 7.5, angle: Math.PI, cd: 0.5, hp: 3 });
    Object.assign(p2, { x: 0, z: -7.5, angle: 0, cd: 0.5, hp: 3 });
  }
  function reset(nextMode = mode) {
    mode = nextMode;
    state = 'ready';
    round = 1;
    p1.score = p2.score = 0;
    resetRound();
  }
  function start() {
    if (state === 'playing') return;
    if (state === 'match') reset();
    if (state !== 'paused') resetRound();
    state = 'playing';
  }
  function pause() {
    if (state === 'playing') state = 'paused';
  }
  function shoot(p) {
    if (p.cd > 0) return;
    p.cd = 0.27;
    const dx = Math.sin(p.angle),
      dz = Math.cos(p.angle);
    const ball = { x: p.x + dx * 0.9, z: p.z + dz * 0.9, dx, dz, owner: p, life: 1.5 };
    bullets.push(ball);
    events.shot?.(ball);
  }
  function computer(dt, level) {
    aiTimer -= dt;
    if (aiTimer <= 0) {
      aiTimer = 0.6 + random();
      aiDir = random() > 0.5 ? 1 : -1;
    }
    const dx = p1.x - p2.x,
      dz = p1.z - p2.z;
    move(
      p2,
      aiDir * 0.8 + (Math.abs(dx) > 5 ? Math.sign(dx) * 0.7 : 0),
      Math.abs(dz) > 7 ? Math.sign(dz) * 0.7 : -Math.sign(dz) * 0.15,
      dt * (0.5 + level * 0.18),
    );
    p2.angle = Math.atan2(dx, dz) + Math.sin(time * 2.6) * (0.28 - level * 0.09);
    if (p2.cd <= 0) {
      shoot(p2);
      p2.cd = 0.85 - level * 0.23;
    }
  }
  function step(dt, keys, { fire = false, turn = 0, auto = false, level = 1 } = {}) {
    if (state !== 'playing') return;
    dt = Math.min(0.05, Math.max(0, dt));
    time += dt;
    p1.cd -= dt;
    p2.cd -= dt;
    const local = mode === 'local';
    const axis = (a, b) => (keys[a] ? 1 : 0) - (keys[b] ? 1 : 0);
    if (!local && !auto) p1.angle -= turn;
    walk(p1, axis('d', 'a'), axis('w', 's'), dt);
    if (local || auto) p1.angle = Math.atan2(p2.x - p1.x, p2.z - p1.z);
    if (fire || keys[' ']) shoot(p1);
    if (local) {
      walk(p2, axis('arrowright', 'arrowleft'), axis('arrowup', 'arrowdown'), dt);
      p2.angle = Math.atan2(p1.x - p2.x, p1.z - p2.z);
      if (keys.enter) shoot(p2);
    } else computer(dt, level);
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.dx * dt * 23;
      b.z += b.dz * dt * 23;
      b.life -= dt;
      const enemy = b.owner === p1 ? p2 : p1;
      const hit = Math.hypot(b.x - enemy.x, b.z - enemy.z) < 0.47;
      const wall = blocked(b.x, b.z, 0.05);
      if (!hit && !wall && b.life >= 0) continue;
      bullets.splice(i, 1);
      if (hit) enemy.hp--;
      if (hit || wall) events.impact?.(b, hit ? enemy : null);
      if (hit && enemy.hp <= 0) {
        b.owner.score++;
        state = b.owner.score === 3 ? 'match' : 'between';
        events.win?.(b.owner);
        round++;
        break;
      }
    }
  }
  reset();
  return {
    p1,
    p2,
    bullets,
    step,
    reset,
    start,
    pause,
    get mode() {
      return mode;
    },
    get round() {
      return round;
    },
    get state() {
      return state;
    },
    get time() {
      return time;
    },
  };
}
