import * as T from './three.js';
import { obstacles } from './duel.mjs';

// The spray, trails and skid marks are visual. Flight and hit tests belong to duel.mjs.
const height = 1.28;
function blot() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.translate(128, 128);
  function dab(x, y, w, h, angle) {
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  dab(0, 0, 48, 47, 0);
  for (let i = 0; i < 28; i++) {
    const a = i * 2.39,
      r = 36 + Math.random() * 31;
    dab(Math.cos(a) * r * 0.54, Math.sin(a) * r * 0.54, r * 0.76, 2 + Math.random() * 11, a);
    const d = 72 + Math.random() * 42;
    dab(Math.cos(a) * d, Math.sin(a) * d, 2 + Math.random() * 6, 2 + Math.random() * 4, a);
  }
  for (let i = -1; i <= 1; i++) {
    const x = i * 25,
      y = 58 + 14 * Math.cos(i + 1);
    dab(x, y, 2, 30, 0);
    dab(x, y + 27, 3, 5, 0);
  }
  const tex = new T.CanvasTexture(c);
  return tex;
}

// Backtrack the last step to the actual concrete face. The simulation tests the
// center of the ball against an expanded footprint, including an edge tolerance.
function surface(b) {
  const { x, z, dx, dz } = b;
  const r = obstacles.find(
    ([a, c, w, d]) => Math.abs(x - a) < w / 2 + 0.05 && Math.abs(z - c) < d / 2 + 0.05,
  );
  if (r) {
    const [a, c, w, d] = r;
    const nx = -Math.sign(dx),
      nz = -Math.sign(dz);
    const tx = dx ? (x - a - nx * w * 0.5) / dx : Infinity,
      tz = dz ? (z - c - nz * d * 0.5) / dz : Infinity;
    if (tx < tz) return [a + nx * (w / 2 + 0.018), z - dz * tx, nx, 0];
    return [x - dx * tz, c + nz * (d / 2 + 0.018), 0, nz];
  }
  if (Math.abs(x) > 11.1) return [Math.sign(x) * 11.73, z, -Math.sign(x), 0];
  return [x, Math.sign(z) * 10.73, 0, -Math.sign(z)];
}
export function createPaint(scene) {
  const particle = new T.Object3D(),
    color = new T.Color();
  const blobs = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshStandardMaterial({ roughness: 0.2, metalness: 0, emissive: 0x323232 }),
    300,
  );
  const trails = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false }),
    18,
  );
  const marks = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: blot(),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    88,
  );
  const pools = [blobs, trails, marks];
  for (const m of pools) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.count = 0;
    scene.add(m);
  }
  function put(pool, tint, x, y, z, w, h, d, yaw = 0, pitch = 0) {
    if (pool.count >= pool.instanceMatrix.count) return;
    particle.position.set(x, y, z);
    particle.rotation.set(pitch, yaw, 0);
    particle.scale.set(w, h, d);
    particle.updateMatrix();
    pool.setColorAt(pool.count, color.set(tint));
    pool.setMatrixAt(pool.count++, particle.matrix);
  }
  const drops = [],
    prints = [];
  function impact(b, hit) {
    const [x, z, nx, nz] = hit ? [hit.x - b.dx * 0.49, hit.z - b.dz * 0.49, -b.dx, -b.dz] : surface(b);
    const tint = b.owner.color;
    prints.push({ x, z, hit: !!hit, tint, life: 9, yaw: Math.atan2(nx, nz) });
    for (let i = 0; i < 10; i++) {
      const side = Math.random() * 4 - 2,
        bounce = 0.3 + Math.random() * 2;
      drops.push({
        x,
        y: height,
        z,
        tint,
        r: (hit ? 0.006 : 0.014) * (0.6 + Math.random()),
        life: 0.5,
        dx: nx * bounce + nz * side,
        dy: Math.random() * 4 - 1.4,
        dz: nz * bounce - nx * side,
      });
    }
  }
  function update(bullets, dt) {
    pools.forEach((m) => (m.count = 0));
    for (const b of bullets) {
      put(blobs, b.owner.color, b.x, height, b.z, 0.055, 0.055, 0.055);
      put(
        trails,
        b.owner.color,
        b.x - b.dx * 0.22,
        height,
        b.z - b.dz * 0.22,
        0.023,
        0.023,
        0.26,
        Math.atan2(b.dx, b.dz),
      );
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const p = drops[i];
      p.life -= dt;
      if (p.life <= 0) {
        drops.splice(i, 1);
        continue;
      }
      p.dy -= dt * 10;
      p.x += p.dx * dt;
      p.y += p.dy * dt;
      p.z += p.dz * dt;
      const r = p.r * Math.min(1, p.life * 5);
      put(blobs, p.tint, p.x, p.y, p.z, r, r * 1.45, r);
    }
    for (let i = prints.length - 1; i >= 0; i--) {
      const p = prints[i];
      p.life -= dt;
      if (p.life <= 0) {
        prints.splice(i, 1);
        continue;
      }
      const r = 0.73 * Math.min(1, p.life * 3);
      if (p.hit) put(marks, p.tint, p.x, -0.052, p.z, r, r, 1, 0, -Math.PI / 2);
      else put(marks, p.tint, p.x, 1.21, p.z, r, r, 1, p.yaw);
    }
    for (const m of pools)
      if (m.count) {
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor.needsUpdate = true;
      }
  }
  return {
    update,
    impact,
    clear() {
      drops.length = prints.length = 0;
      update([], 0);
    },
  };
}

export function drawMap(ctx, game) {
  ctx.save();
  ctx.clearRect(0, 0, 360, 332);
  ctx.translate(180, 166);
  ctx.scale(14, 14);
  ctx.fillStyle = '#040e17bd';
  ctx.fillRect(-13, -12, 26, 24);
  ctx.strokeStyle = '#acc6ce8c';
  ctx.lineWidth = 0.1;
  ctx.strokeRect(-11.75, -10.75, 23.5, 21.5);
  ctx.fillStyle = '#8ca2ac';
  for (const [x, z, w, d] of obstacles) ctx.fillRect(x - w / 2, z - d / 2, w, d);
  for (const p of [game.p1, game.p2]) {
    ctx.save();
    ctx.translate(p.x, p.z);
    ctx.rotate(p.angle);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = '#12202f';
    ctx.lineWidth = 0.15;
    ctx.beginPath();
    ctx.moveTo(0, 1.32);
    ctx.lineTo(-0.72, -0.69);
    ctx.lineTo(0, -0.43);
    ctx.lineTo(0.72, -0.69);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  for (const b of game.bullets) {
    ctx.fillStyle = b.owner.color;
    ctx.fillRect(b.x - 0.18, b.z - 0.18, 0.36, 0.36);
  }
  ctx.restore();
}
