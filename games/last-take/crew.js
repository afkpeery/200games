import * as T from 'three';
import { person, gait } from './characters.js';

// Keep the marked path clear. The runners work on the raised side porches,
// outside the lane boundaries, and use the same cloth and gait rigs as the cast.
export function stagehands(scene) {
  const lot = document.getElementById('lot'),
    orientation = new T.Quaternion();
  const team = new T.Group();
  scene.add(team);
  const box = new T.BoxGeometry();
  const board = new T.MeshStandardMaterial({ color: 0x282b2c });
  const sheet = new T.MeshStandardMaterial({ color: 0xf7deb8 });
  function runner(model, jacket, side, offset) {
    const who = person({ model, jacket, height: 1.78 });
    const limb = who.userData.rig.limbs[1];
    const clipboard = new T.Group();
    const cover = new T.Mesh(box, board),
      paper = new T.Mesh(box, sheet);
    cover.scale.set(0.25, 0.33, 0.018);
    paper.scale.set(0.224, 0.29, 0.019);
    paper.position.y = -0.009;
    clipboard.add(cover, paper);
    limb.wrist.add(clipboard);
    team.add(who);
    return (t) => {
      const phase = (t + offset) % 12;
      const a = T.MathUtils.smoothstep(phase, 0, 3) - T.MathUtils.smoothstep(phase, 6, 9);
      const moving = phase < 3 || (phase > 6 && phase < 9);
      const shift = phase > 6 ? -1 : 1;
      const advance =
        T.MathUtils.smoothstep(phase, 0, 0.58) -
        T.MathUtils.smoothstep(phase, 2.49, 3) +
        T.MathUtils.smoothstep(phase, 6, 6.58) -
        T.MathUtils.smoothstep(phase, 8.49, 9);
      who.position.set(side * 4.78, 0.184, -4.06 - a * 2.83 - (side === 1 ? 10 : 0));
      who.rotation.y = -side * Math.PI * 0.5 * (1 + shift * advance);
      gait(who, t, moving, { speed: 1.41 * advance, talking: !moving });
      limb.arm.rotation.x = -0.46;
      limb.arm.rotation.z = 0.42;
      limb.elbow.rotation.x = -0.58;
      limb.wrist.getWorldQuaternion(clipboard.quaternion).invert();
      clipboard.quaternion.multiply(who.getWorldQuaternion(orientation));
      clipboard.rotateX(0.32);
      who.userData.rig.head.rotation.x += 0.2 * (1 - advance);
    };
  }
  const left = runner('amir', '#53766d', -1, 4),
    right = runner('rafi', '#514035', 1, 1);
  return (clock, set) => {
    team.visible = !lot.hidden && set === 0;
    if (team.visible) {
      left(clock);
      right(clock);
    }
  };
}
