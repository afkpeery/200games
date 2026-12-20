import * as T from './three.js';
import { makeKit } from './opponent-kit.js';

const { PI, sin, cos, abs, sqrt, max, min } = Math;
const { clamp, damp } = T.MathUtils;
const up = new T.Vector3(0, 1, 0);
const floor = -0.08;
let fade;

function contactShadows(root) {
  if (!fade) {
    const n = 48,
      data = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const a = ((2 * x + 1) / n - 1) ** 2 + ((2 * y + 1) / n - 1) ** 2;
        data[(y * n + x) * 4 + 3] = Math.round(255 * max(0, 1 - a) ** 2.7);
      }
    fade = new T.DataTexture(data, n, n);
    fade.magFilter = T.LinearFilter;
    fade.needsUpdate = true;
  }
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: fade,
      transparent: true,
      depthWrite: false,
      opacity: 0.84,
    }),
    3,
  );
  const plane = new T.Object3D();
  const opacity = new T.InstancedBufferAttribute(new Float32Array(3), 1);
  mesh.geometry.setAttribute('contact', opacity);
  mesh.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float contact; varying float footprint;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfootprint=contact;');
    shader.fragmentShader =
      'varying float footprint;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.a*=footprint;',
      );
  };
  function place(i, x, z, w, d, angle, alpha) {
    plane.position.set(x, floor + 0.009, z);
    plane.rotation.set(-PI / 2, angle, 0, 'YXZ');
    plane.scale.set(w, d, 1);
    plane.updateMatrix();
    mesh.setMatrixAt(i, plane.matrix);
    opacity.setX(i, alpha);
    opacity.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = true;
  }
  place(0, 0, -0.03, 1.55, 1.19, 0, 0.68);
  mesh.boundingSphere = new T.Sphere(new T.Vector3(), 1.2);
  root.add(mesh);
  return place;
}

export function createOpponent(color) {
  const root = new T.Group();
  const { torso, head, gun, pair, mesh } = makeKit(color);
  root.add(mesh);
  const shade = contactShadows(root);
  const hip = new T.Vector3(),
    ankle = new T.Vector3(),
    knee = new T.Vector3();
  const shoulder = new T.Vector3(),
    wrist = new T.Vector3(),
    elbow = new T.Vector3();
  const dir = new T.Vector3(),
    bend = new T.Vector3();
  let phase = 0,
    drive = 0,
    lateral = 0,
    kickAge = 1,
    hitAge = 1;

  // Solve each joint between the shoulder and fixed grips, or between a
  // moving hip and a foot planted on the field. The pole picks the bend.
  function joint(point, start, end, a, b, x, y, z) {
    dir.subVectors(end, start);
    const length = max(0.001, dir.length());
    dir.multiplyScalar(1 / length);
    const along = (a * a + length * length - b * b) / (2 * length);
    bend.set(x, y, z).projectOnPlane(dir).normalize();
    point
      .copy(start)
      .addScaledVector(dir, along)
      .addScaledVector(bend, sqrt(max(0, a * a - along * along)));
  }
  function link(bone, from, to, length) {
    bone.position.copy(from);
    dir.subVectors(to, from);
    bone.scale.y = dir.length() / length;
    bone.quaternion.setFromUnitVectors(up, dir.normalize());
  }

  function update({ dt = 0, time = 0, forward = 0, strafe = 0, reduced = false } = {}) {
    kickAge += dt;
    hitAge += dt;
    const recoil = !reduced && kickAge < 0.19 ? sin(PI * (kickAge / 0.19) ** 0.56) ** 2 : 0;
    const impact = !reduced && hitAge < 0.41 ? sin(PI * (hitAge / 0.41) ** 0.55) ** 2 : 0;
    drive = reduced ? 0 : damp(drive, forward, 17, dt);
    lateral = reduced ? 0 : damp(lateral, -strafe, 17, dt);
    const speed = min(1, Math.hypot(drive, lateral));
    const rate = 1.16 + speed * 1.14 + abs(lateral) * 0.43;
    phase = (phase + dt * rate * min(1, 4 * speed)) % 1;
    const cycle = 2 * PI * phase;
    const pulse = cos(cycle * 2) * speed;
    const weight = sin(cycle) * speed;
    const breath = reduced ? 0 : sin(time * 2.64);
    const roll = -0.12 * lateral + 0.023 * weight + 0.1 * impact;
    const baseY = floor + 0.925 - 0.049 * speed + 0.022 * pulse - 0.052 * impact;
    torso.position.set(0.017 * weight, baseY, -0.026 * drive);
    torso.rotation.set(0.124 + 0.122 * drive + 0.033 * speed - 0.23 * impact, -0.247 + 0.089 * weight, roll);
    // A constant-speed return under the body during stance matches the
    // arena's 5 units/second. Swing forward in the air on a smooth arc.
    const contact = 0.49 - speed * 0.15 - 0.022 * abs(lateral);
    const reach = (5 * contact) / (2 * rate);
    for (const limb of pair) {
      const { side, foot } = limb;
      const at = (phase + (side > 0 ? 0.5 : 0)) % 1;
      const swing = clamp((at - contact) / (1 - contact), 0, 1);
      const lift = sin(PI * swing) ** 2 * speed;
      const step = reach * (at < contact ? 1 - (2 * at) / contact : -cos(PI * swing));
      const yaw = side * 0.14 + 0.15 * lateral;
      const pitch = lift * (0.16 + 0.42 * drive * cos(PI * swing));
      const x = side * (0.186 + 0.047 * abs(lateral)) + step * lateral;
      const z = side * (0.098 + 0.044 * abs(lateral) - 0.076 * abs(drive)) + 0.009 + step * drive;
      const height = 0.15 * lift;
      foot.position.set(x, floor + height, z);
      foot.rotation.set(pitch, yaw, 0, 'YXZ');
      shade(side < 0 ? 1 : 2, x, z + 0.04, 0.37 + 0.17 * lift, 0.63 + 0.21 * lift, yaw, 1 - 0.82 * lift);
      // Let the hips yield to the longer stride instead of hyperextending
      // the planted knee. Keep a slight bend even at full reach.
      ankle.set(0, 0.112, 0).applyQuaternion(foot.quaternion).add(foot.position);
      hip.set(side * 0.105, 0.012, 0).applyQuaternion(torso.quaternion);
      const dx = ankle.x - hip.x - torso.position.x,
        dz = ankle.z - hip.z - torso.position.z;
      const limit = ankle.y - hip.y + sqrt(max(0, 0.879 ** 2 - dx * dx - dz * dz));
      torso.position.y = min(torso.position.y, limit);
    }
    head.position.set(-0.031, 0.804, 0.036).applyQuaternion(torso.quaternion).add(torso.position);
    head.position.y += 0.005 * breath;
    head.rotation.set(0.034 + 0.012 * breath - 0.14 * impact, -0.056 + 0.024 * weight, 0.062 + 0.46 * roll);
    gun.position.set(-0.146, 0.478, 0.049).applyQuaternion(torso.quaternion).add(torso.position);
    gun.position.y += 0.005 * breath - 0.009 * weight;
    gun.position.z -= 0.045 * recoil;
    gun.rotation.set(
      0.024 + 0.007 * breath - 0.062 * recoil - 0.106 * impact,
      0.038 + 0.025 * weight,
      0.45 * roll - 0.022 * recoil,
    );

    for (const { side, foot, shin, thigh, arm, sleeve } of pair) {
      ankle.set(0, 0.112, 0).applyQuaternion(foot.quaternion).add(foot.position);
      hip
        .set(side * 0.105, 0.012, 0)
        .applyQuaternion(torso.quaternion)
        .add(torso.position);
      joint(knee, hip, ankle, 0.443, 0.44, side * 0.22 + lateral * 0.19, 0, 1);
      link(thigh, knee, hip, 0.443);
      link(shin, ankle, knee, 0.44);
      shoulder
        .set(side * 0.227, 0.496, 0)
        .applyQuaternion(torso.quaternion)
        .add(torso.position);
      wrist
        .set(side * 0.055, -0.106, side < 0 ? 0.276 : 0.431)
        .applyQuaternion(gun.quaternion)
        .add(gun.position);
      joint(elbow, shoulder, wrist, 0.308, 0.287, side * 0.59, -1, -0.29);
      link(sleeve, elbow, shoulder, 0.308);
      link(arm, elbow, wrist, 0.287);
    }
  }
  function reset() {
    drive = lateral = phase = 0;
    kickAge = hitAge = 1;
    update();
  }
  reset();
  return {
    root,
    update,
    reset,
    kick() {
      kickAge = 0;
    },
    hit() {
      hitAge = 0;
    },
  };
}
