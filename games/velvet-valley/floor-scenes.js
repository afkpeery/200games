import { dressProp, tableDetails } from './floor-props.js';
import { decorators, walnut, dark, plant } from './floor-decor.js';
import { shell } from './floor-shell.js';
import { clubPiece } from './floor-club.js';

function sofa(m, w, satin) {
  const tint = satin ? 0x992b45 : 0x41706a;
  m.box(dark, 0, 0.325, 0, w, 0.63, 1.98);
  m.gold(0, 0.198, 1.016, w, 0.066, 0.051);
  const count = Math.ceil(w / 0.61);
  m.pad(tint, 0, 0.741, 0.077, w - 0.17, 0.369, 1.751);
  for (let i = 0; i < count; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / count;
    m.pad(tint, x, 1.51, -0.806, w / count - 0.036, 1.739, 0.504, 0, -0.12);
    for (const y of [1.321, 1.931]) m.oval(0x5a3432, x, y, -0.544 - (y - 1.5) * 0.11, 0.109, 0.111, 0.068);
  }
  for (const side of [-1, 1]) {
    m.pad(tint, side * (w / 2 - 0.105), 0.978, -0.035, 0.384, 0.888, 2.048);
    m.gold(side * (w / 2 - 0.105), 0.78, 0.98, 0.322, 0.068, 0.093);
  }
}

export function furnishUpstairs(root, plan) {
  const m = decorators(root);
  shell(m, plan);
  const animations = [];
  for (const p of plan.pieces) {
    m.at(p.x, p.z, p.yaw);
    m.shadow(0, 0, p.width * 1.55, p.depth * 1.68, 0.032);
    if (plan.key === 'club2' && clubPiece(m, p)) continue;
    switch (p.kind) {
      default:
        dressProp(m, p, animations);
        break;
      case 'palm':
        plant(m, 0, 0);
        break;
      case 'booth':
      case 'sofa':
        sofa(m, p.width, p.kind === 'booth');
        break;
      case 'coffee':
        m.soft(walnut, 0, 0.81, 0, p.width, 0.214, p.depth);
        for (const x of [-1.93, 1.93]) m.box(dark, x, 0.382, 0, 0.183, 0.76, p.depth - 0.27);
        tableDetails(m, plan);
        break;
    }
  }
  m.flush();
  return (time) => {
    for (const animate of animations) animate(time);
  };
}
