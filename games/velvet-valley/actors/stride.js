// Distances are in game units. An adult stands about 3.08 units tall.
// Advance the step clock with resolved travel, including movement along a
// wall. Changing posture alters only the *next* increment, never old steps.
import { MathUtils } from 'three';
const { clamp, damp, lerp, smoothstep } = MathUtils;

export function createStride(height = 3.08) {
  return {
    height,
    cycles: 0.265,
    stride: height * 0.87,
    effort: 0,
    turn: 0,
    run: 0,
    pivot: 0,
    lean: 0,
    impact: 0,
    air: false,
    age: 0,
    distance: 0,
    speed: 0,
    crouch: 0,
  };
}

export function advanceStride(state, dt, travel, speed, rotation, crouch, jump, contact) {
  if (!(dt > 0)) return;
  const grounded = jump === 0;
  const landed = state.air && grounded;
  const turn = clamp(rotation / dt, -10, 10);
  const run = smoothstep(speed, 3.1, 7.65) * (1 - crouch);
  const pivot = smoothstep(Math.abs(turn), 0.3, 2.7) * (1 - smoothstep(speed, 0.18, 1.9));
  const walking = smoothstep(speed, 0.015, 1.5);
  const scale = state.height / 3.08;
  // About 134 steps/min at a brisk walk and 216 in a sprint. A quick
  // direction change uses smaller steps instead of sliding the planted leg.
  const length = lerp(2.68 - 1.02 * crouch, 4.06 + 0.23 * (speed - 3), run) * scale;
  const stride = length * lerp(0.58, 1, walking);
  const delta = travel / stride + Math.abs(rotation) * pivot * 0.31;
  const phase = state.cycles;
  if (grounded) state.cycles += delta;
  state.distance += travel;
  state.turn = damp(state.turn, turn, 13, dt);
  state.pivot = damp(state.pivot, pivot, 18, dt);
  state.effort = damp(state.effort, walking, walking > state.effort ? 21 : 15, dt);
  state.run = damp(state.run, run, 16, dt);
  state.lean = damp(state.lean, clamp(((speed - state.speed) / dt) * 0.006, -0.115, 0.145), 11, dt);
  state.speed = speed;
  state.crouch = crouch;
  state.stride = stride;
  state.age += dt;
  state.impact = landed ? 1 : damp(state.impact, 0, 14, dt);
  state.air = !grounded;
  const beat = Math.floor(2 * state.cycles);
  if (contact && grounded && (landed || (beat !== Math.floor(2 * phase) && speed > 0.25))) {
    contact({ speed, crouch, landing: landed, side: beat % 2 ? -1 : 1 });
  }
}
