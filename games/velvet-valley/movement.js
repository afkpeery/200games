import * as T from 'three';
import { createStride, advanceStride } from './actors/stride.js';

const { sin, cos, hypot, abs, exp, max, min, atan2 } = Math;
const { clamp, damp } = T.MathUtils;
const shortest = (angle) => atan2(sin(angle), cos(angle));

export function createMovement({
  canvas,
  camera,
  avatar,
  player,
  roads,
  buildings,
  obstacles,
  npcs,
  fleet,
  keys,
  room,
  locked,
  driving,
  onFootfall,
}) {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let vx = 0,
    vz = 0,
    lift = 0,
    vy = 0,
    crouch = 0,
    yaw = 0,
    orbit = 0,
    pitch = 0,
    zoom = 1;
  let jumpRequested = 0,
    recenterDelay = 0,
    drag = null,
    snap = true;
  let stride = createStride(avatar.userData.height);
  const test = new T.Vector3(),
    eye = new T.Vector3(),
    target = new T.Vector3();
  function blocked(p, r, car = false) {
    if (p.y > 90) return abs(p.x) > 11.5 || abs(p.z) > 11.5 || room().blocked?.(p, r);
    if (abs(p.x) + r > 309 || abs(p.z) + r > 309) return true;
    if (buildings.some((b) => abs(p.x - b.x) < b.w + r - 2 && abs(p.z - b.z) < b.d + r - 3)) return true;
    if (obstacles.some((o) => abs(p.x - o.x) < o.w + r && abs(p.z - o.z) < o.d + r)) return true;
    if (npcs.some(({ model }) => hypot(p.x - model.position.x, p.z - model.position.z) < r + 0.48))
      return true;
    return !car && fleet.blocksWalk(p, r);
  }
  function ground(p, approach = 0) {
    if (room().inside) return 100;
    let distance = Infinity;
    for (const r of roads) distance = min(distance, abs(p.x - r), abs(p.z - r));
    const surface = distance <= 10 ? 0.043 : distance <= 12 ? 0.297 : -0.093;
    // Only a swinging shoe looks ahead. Collision, standing feet and the
    // actor's center always use the sharp boundary of the actual curb.
    if (!approach || surface === 0.297) return surface;
    const gap = distance <= 10 ? 10 - distance : distance - 12;
    return T.MathUtils.lerp(0.297, surface, T.MathUtils.smoothstep(gap, 0, approach));
  }
  function reset(heading = 0) {
    yaw = heading;
    stride = createStride(avatar.userData.height);
    orbit = pitch = vx = vz = vy = crouch = lift = jumpRequested = recenterDelay = 0;
    drag = null;
    snap = true;
    avatar.rotation.y = yaw + Math.PI;
  }
  function clear() {
    Object.keys(keys).forEach((k) => (keys[k] = false));
    jumpRequested = vx = vz = 0;
    drag = null;
  }
  function walk(dt) {
    const turn = Number(!!keys.arrowleft) - Number(!!keys.arrowright);
    yaw += turn * dt * 2.34;
    pitch = clamp(pitch + dt * (Number(!!keys.pageup) - Number(!!keys.pagedown)), -0.47, 0.58);
    const forward = Number(!!(keys.w || keys.arrowup)) - Number(!!(keys.s || keys.arrowdown));
    const side = Number(!!keys.d) - Number(!!keys.a);
    const inside = room().inside;
    crouch = damp(crouch, Number(!!keys.x), 16, dt);
    const p = avatar.position;
    const startX = p.x,
      startZ = p.z,
      firstYaw = avatar.rotation.y;
    const magnitude = hypot(side, forward);
    const wishX = (cos(yaw) * side - sin(yaw) * forward) / max(1, magnitude);
    const wishZ = (-sin(yaw) * side - cos(yaw) * forward) / max(1, magnitude);
    const pace = keys.x ? 1.66 : inside ? 2.92 : keys.shift ? 10.65 : 3;
    const speed = hypot(vx, vz);
    const desired = magnitude ? atan2(wishX, wishZ) : turn ? yaw + Math.PI : firstYaw;
    // A reversal plants the leading foot and turns the hips before pushing
    // off. Cap the turn rate so a quick tap never spins the body in one frame.
    const error = shortest(desired - firstYaw);
    const rate = lift > 0 ? 5.8 : 10.4 - 2.3 * crouch;
    const pivot = clamp(error * (1 - exp(-dt * 22)), -rate * dt, rate * dt);
    avatar.rotation.y += pivot;
    const alignment = cos(error - pivot);
    const target = pace * T.MathUtils.smoothstep(alignment, -0.45, 0.92);
    // Limit the whole acceleration vector, so a diagonal stride is the
    // same length as a straight stride. Carry momentum across small turns.
    const dx = wishX * target - vx,
      dz = wishZ * target - vz;
    const braking = vx * dx + vz * dz < 0;
    const accel = lift > 0 ? 6 : braking ? 19 + 2.8 * speed : keys.shift && !inside ? 20 : 16;
    const factor = min(1, (accel * dt) / max(0.00001, hypot(dx, dz)));
    const oldX = vx,
      oldZ = vz;
    vx += dx * factor;
    vz += dz * factor;
    // Trapezoidal integration makes starts and stops agree across frame
    // rates. Test each axis independently to slide cleanly along a wall.
    const x = p.x + (oldX + vx) * 0.5 * dt,
      z = p.z + (oldZ + vz) * 0.5 * dt;
    if (!blocked(test.copy(p).setX(x), 0.51)) p.x = x;
    else vx = 0;
    if (!blocked(test.copy(p).setZ(z), 0.51)) p.z = z;
    else vz = 0;
    if (jumpRequested > 0 && lift === 0 && !inside && !keys.x) {
      vy = 8.46;
      jumpRequested = 0;
    }
    jumpRequested = max(0, jumpRequested - dt);
    const feet = p.y - lift;
    lift = max(0, lift + dt * (vy - 0.5 * dt * 23));
    vy -= dt * 23;
    if (lift === 0) vy = 0;
    p.y = damp(feet, ground(p), 24, dt) + lift;
    if (!lift && abs(p.y - ground(p)) < 0.016) p.y = ground(p);
    advanceStride(
      stride,
      dt,
      hypot(p.x - startX, p.z - startZ),
      hypot(vx, vz),
      pivot,
      crouch,
      lift,
      onFootfall,
    );
  }
  function drive(dt) {
    const speed = fleet.drive(dt, keys, (p, r) => blocked(p, r, true));
    yaw = player.rotation.y;
    if (!drag && recenterDelay <= 0 && abs(speed) > 1.5) orbit = damp(shortest(orbit), 0, 3.24, dt);
    recenterDelay -= dt;
    avatar.position.copy(player.position);
    return speed;
  }
  function view(dt, speed) {
    const car = driving(),
      inside = room().inside;
    const focus = car ? player : avatar;
    const distance = (car ? 14.4 : inside ? 5.8 : 7.33) * zoom;
    const bearing = yaw + (car ? orbit : 0);
    const inclination = clamp((car ? 0.334 : 0.266) + pitch, -0.132, 1.01);
    target.copy(focus.position);
    target.y += car ? 2.23 : 2.175 - crouch * 0.91;
    if (car && !reduceMotion.matches) {
      const lead = clamp(speed * 0.092, -1.5, 3.5);
      target.x -= sin(bearing) * lead;
      target.z -= cos(bearing) * lead;
    }
    // Sweep from the avatar outwards. Keep the camera on this side of walls and shop corners.
    const dx = sin(bearing) * cos(inclination),
      dz = cos(bearing) * cos(inclination);
    let range = distance;
    for (let i = 0.46; i < distance; i += 0.37) {
      const x = target.x + i * dx,
        z = target.z + i * dz;
      if (
        inside
          ? abs(x) > 12.2 || abs(z) > 12.2
          : buildings.some((b) => abs(x - b.x) < b.w - 1.68 && abs(z - b.z) < b.d - 2.68)
      ) {
        range = max(0.36, i - 0.4);
        break;
      }
    }
    eye.set(
      target.x + dx * range,
      max(inside ? 100.37 : 0.48, target.y + sin(inclination) * range),
      target.z + dz * range,
    );
    if (inside) eye.y = min(105.5, eye.y);
    const force = snap || range < distance || reduceMotion.matches || camera.position.y > 90 !== !!inside;
    camera.position.lerp(eye, force ? 1 : 1 - exp(-dt * (car ? 9 : 16)));
    camera.lookAt(target);
    const fov = 52 + (reduceMotion.matches || !car ? 0 : clamp(abs(speed) * 0.23, 0, 10));
    if (abs(camera.fov - fov) > 0.055) {
      camera.fov = damp(camera.fov, fov, 6, dt);
      camera.updateProjectionMatrix();
    }
    snap = false;
  }
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', (event) => {
    if (locked() || drag) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (locked() || drag?.id !== event.pointerId) return;
    const dx = (event.clientX - drag.x) * 0.005;
    if (driving()) {
      orbit -= dx;
      recenterDelay = 1.6;
    } else yaw -= dx;
    pitch = clamp(pitch + (event.clientY - drag.y) * 0.003, -0.47, 0.58);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(kind, (e) => {
      if (drag?.id === e.pointerId) drag = null;
    });
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (locked()) return;
      zoom = clamp(zoom + e.deltaY * 0.0008, 0.69, 1.62);
      e.preventDefault();
    },
    { passive: false },
  );
  return {
    walk,
    drive,
    view,
    clear,
    reset,
    blocked,
    ground,
    jump() {
      if (!driving() && !locked()) jumpRequested = 0.155;
    },
    get angle() {
      return yaw;
    },
    get pose() {
      return { speed: hypot(vx, vz), jump: lift, crouch, stride, ground };
    },
  };
}
