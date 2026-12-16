// Route distance is measured from the first endpoint, regardless of heading.
// A pedestrian can brake, talk and resume without advancing a hidden path clock.
const { abs, atan2, cos, exp, hypot, max, min, PI, sign, sin, sqrt } = Math;
const approach = (v, target, amount) => v + max(-amount, min(amount, target - v));
const difference = (a, b) => atan2(sin(a - b), cos(a - b));
const distance = (x, z, p) => (p ? hypot(p.x - x, p.z - z) : Infinity);
const brake = 5.4;
const turnAcceleration = 8.8;
const maxTurn = 2.87;

// Pick the fastest end-of-step speed that still leaves enough distance to
// come to rest. The step consumes (old + next) / 2 * dt, then the remaining
// braking distance is next² / (2 * deceleration). Also used for turning.
function arrivalSpeed(distance, oldSpeed, deceleration, dt) {
  const half = 0.5 * deceleration * dt;
  return max(0, sqrt(max(0, 2 * deceleration * distance - oldSpeed * 2 * half + half * half)) - half);
}

export function sidewalkWalk({ x, z, dx, dz, speed, offset = 0, restYaw = 0 }) {
  const length = hypot(dx, dz);
  const stationary = length === 0;
  const ux = stationary ? 0 : dx / length,
    uz = stationary ? 0 : dz / length;
  const bearing = stationary ? restYaw : atan2(dx, dz);
  let along = min(length, offset * speed);
  let direction = 1,
    pause = 0,
    velocity = 0;
  let yaw = bearing,
    turn = 0,
    glance = 0,
    attention = 0;
  let near = false,
    yielding = false,
    initial = true;

  return function advance(dt, avatar, car, dialog = false) {
    const start = along;
    const startYaw = yaw;
    const placing = initial;
    const frames = max(1, Math.ceil(dt * 90));
    const h = dt / frames;
    for (let i = 0; i < frames; i++) {
      const px = x + ux * along,
        pz = z + uz * along;
      const personDistance = distance(px, pz, avatar);
      const carDistance = distance(px, pz, car);
      // Separate entry and release distances prevent stop/start chatter at
      // the edge of a conversation or beside a slowly moving car.
      near = Boolean(avatar) && (dialog || personDistance < (near ? 5.35 : 4.55));
      yielding = carDistance < (yielding ? 5.85 : 5.25);
      const routeYaw = bearing + (direction < 0 ? PI : 0);
      const attentionYaw = near ? atan2(avatar.x - px, avatar.z - pz) : routeYaw;
      if (initial) {
        yaw = attentionYaw;
        attention = Number(near);
        initial = false;
      }
      if (!h) break;
      pause = max(0, pause - h);
      const remaining = direction === 1 ? length - along : along;
      const aligned = abs(difference(routeYaw, yaw)) < 1e-6 && abs(turn) < 1e-6;
      const waiting = near || yielding || pause > 0 || !aligned;
      const previous = velocity;
      const target = waiting ? 0 : min(speed, arrivalSpeed(remaining, velocity, brake, h));
      velocity = approach(velocity, target, h * (target > velocity ? 3.5 : brake));

      if (!stationary && velocity + previous > 0) {
        // A fast arrival or a taxi drop can put someone inside the usual
        // stopping distance. Never walk into the player or the car's bumper.
        const available = max(0, min(personDistance - 1.16, carDistance - 4.65));
        const move = min(remaining, (previous + velocity) * 0.5 * h, available);
        along += direction * move;
        if (move >= remaining - 1e-9) {
          along = direction === 1 ? length : 0;
          direction *= -1;
          velocity = 0;
          pause = 0.31;
        } else if (move >= available) velocity = 0;
      }

      // Lead with the head. Plant both feet before changing direction and
      // finish the pivot before the next stride, even after a conversation.
      const look = !near && yielding ? atan2(car.x - px, car.z - pz) : attentionYaw;
      const headTarget = max(-0.36, min(0.36, difference(look, yaw)));
      glance += (headTarget - glance) * (1 - exp(-9 * h));
      attention += (Number(near) - attention) * (1 - exp(-8 * h));
      if (velocity > 0 || (pause > 0 && !near)) continue;
      const angle = difference(attentionYaw, yaw);
      const desired =
        sign(angle) * min(maxTurn, arrivalSpeed(abs(angle), sign(angle) * turn, turnAcceleration, h));
      const previousTurn = turn;
      turn = approach(turn, desired, h * turnAcceleration);
      const rotation = (previousTurn + turn) * 0.5 * h;
      if (abs(rotation) >= abs(angle) && rotation * angle >= 0) {
        yaw += angle;
        turn = 0;
      } else yaw += rotation;
    }
    const travel = abs(along - start);
    return {
      x: x + ux * along,
      z: z + uz * along,
      yaw,
      rotation: placing ? 0 : yaw - startYaw,
      near,
      stationary,
      attention,
      glance,
      travel,
      speed: dt > 0 ? travel / dt : 0,
    };
  };
}
