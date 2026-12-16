import { stagehands } from './crew.js';
import * as T from 'three';
import { photography } from './photography.js';

export function enhance({ scene, camera, renderer, hemi, key, rim, refresh }) {
  // Two practical lamps follow the active section as it moves around corners.
  const left = new T.PointLight(0xffb360, 17, 12, 2),
    right = new T.PointLight(0x76d5ff, 10, 13, 2);
  scene.add(left, right);
  renderer.toneMappingExposure = 1.23;
  const staff = stagehands(scene);
  const center = new T.Vector3(),
    across = new T.Vector3();
  return photography({
    scene,
    camera,
    renderer,
    hemi,
    sun: key,
    stage: true,
    refresh,
    step({ set, forward, darkness, level, clock }) {
      staff(clock, set);
      const close = camera.userData.conversation;
      center.copy(camera.position).addScaledVector(forward, close ? 1 : 10.8);
      center.y = close ? 2.46 : 3.46;
      across.set(-forward.z, 0, forward.x).normalize();
      left.position.copy(center).addScaledVector(across, close ? -1.44 : -3.6);
      right.position.copy(center).addScaledVector(across, close ? 1.6 : 3.64);
      left.color.setHex([0xffb867, 0x59e8d9, 0x55daff, 0xff8845, 0xff965c][set]);
      right.color.setHex([0xffdd9e, 0xff7254, 0x9dcfff, 0xff631d, 0x76bae6][set]);
      left.intensity = close ? 8 : level === 3 ? 0 : 16 + darkness * 8;
      right.intensity = close ? 5 : level === 3 ? 0 : 12 + darkness * 9;
      rim.color.setHex(set === 0 ? 0xffc987 : 0x87c5e4);
      rim.intensity = 1.06;
    },
  });
}
