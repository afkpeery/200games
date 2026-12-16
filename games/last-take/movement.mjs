// Distances in metres, time in seconds. The same motor drives stunts in both modes.
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const approach = (v, target, delta) => v + clamp(target - v, -delta, delta);
export class Motion {
  x = 0;
  vx = 0;
  vs = 0;
  jump = 0;
  vertical = 0;
  sliding = 0;
  sprint = 0;
  gait = 0;
  yaw = 0;
  queue = '';
  remaining = 0;
  duck = false;

  request(action) {
    // Taps during the last part of a jump survive until the first grounded tick.
    // A downward swipe can also cut short a jump and slide on contact.
    this.queue = action;
    this.remaining = 0.17;
    if (action === 'slide' && this.jump > 0) {
      this.vertical = Math.min(-9, this.vertical);
      this.remaining = 0.27;
    }
  }

  advance(dt, duck, sprint) {
    this.sprint = approach(this.sprint, sprint && !duck ? 1 : 0, dt * 4.5);
    this.sliding = Math.max(0, this.sliding - dt);
    if (this.jump || this.vertical) {
      this.jump = Math.max(0, this.jump + dt * (this.vertical - 9.4 * dt));
      this.vertical -= 18.8 * dt;
      if (!this.jump) this.vertical = 0;
    }
    let launched = '';
    if (this.remaining > 0 && !this.jump && !this.vertical) {
      launched = this.queue;
      if (launched === 'jump') {
        this.sliding = 0;
        this.vertical = 7.2;
      } else this.sliding = 0.79;
      this.remaining = 0;
    }
    this.remaining = Math.max(0, this.remaining - dt);
    this.duck = duck && !this.jump && !this.vertical;
    if (this.duck) this.sliding = Math.max(this.sliding, 0.07);
    return launched;
  }

  shift(dt, target) {
    // Cap the lateral speed on a rapid double tap, then ease into the chosen lane.
    const error = target - this.x;
    this.x += clamp(error * (1 - Math.exp(-dt * 20)), -21 * dt, 21 * dt);
    if (Math.abs(error) < 0.002) this.x = target;
  }

  walk(dt, dx, ds, s, blocks, end) {
    const scale = (this.sliding ? 2.35 : 4.5 + this.sprint * 3.6) / Math.max(1, Math.hypot(dx, ds));
    this.vx = approach(this.vx, dx * scale, dt * (dx ? 38 : 50));
    this.vs = approach(this.vs, ds * scale, dt * (ds ? 38 : 50));
    const oldX = this.x,
      oldS = s;
    this.x += this.vx * dt;
    s += this.vs * dt;
    for (const prop of blocks) {
      const x = this.x - prop.x,
        z = s - prop.s,
        d = Math.hypot(x, z);
      if (d >= prop.radius) continue;
      // Project onto the edge so diagonal movement slides along a case or actor.
      this.x = prop.x + prop.radius * (d ? x / d : 1);
      s = prop.s + prop.radius * (d ? z / d : 0);
    }
    this.x = clamp(this.x, -3.13, 3.13);
    s = clamp(s, 0.55, end);
    const speed = Math.hypot(this.x - oldX, s - oldS) / Math.max(dt, 0.00001);
    this.gait = approach(this.gait, Math.min(1, speed / 8), dt * 8);
    if (speed > 0.15) {
      const turn = Math.atan2(oldX - this.x, s - oldS) - this.yaw;
      this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-17 * dt));
    }
    return s;
  }
}

// Each volume includes a small allowance at the edges for boots and elbows.
// A stunt is awarded once, after the player clears the entire volume.
const volumes = {
  dolly: [1.04, 0.69],
  wall: [1.09, 0.18],
  pyro: [0.98, 0.31],
  stand: [0.99, 0.26, 0.59],
  cable: [0.98, 0.48, 0.5],
  gap: [1.06, 0.97, 0.19],
  rigging: [1.06, 0.36, -1],
  boom: [0.99, 0.19, -1],
  scaffold: [1.06, 0.4, -1],
};
export function checkHazard(event, before, after, offset, motion, boost) {
  if (event.done) return '';
  const [width, depth, height] = volumes[event.kind];
  if (after < -depth || before > depth) return '';
  if (offset < width && boost) event.protected = true;
  if (offset < width && !event.protected) {
    if (height > 0 ? motion.jump >= height : height < 0 && motion.sliding > 0) event.stunt = true;
    else {
      event.done = true;
      return 'hit';
    }
  } else if (offset < width + 0.25) event.near = true;
  if (after < depth) return '';
  event.done = true;
  if (event.protected) return '';
  return event.stunt ? 'stunt' : event.near ? 'close' : '';
}
