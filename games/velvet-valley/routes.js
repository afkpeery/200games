import { floorPlan, upstairs } from './floor-plans.js';
import { fixtures } from './valley-venues.js';
import { requests } from './valley-errands.js';

export const meters = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);

// Resolve a pin to one walking destination at a time. Sidewalk actors move
// between intersections, so keep a reference to the position on their model.
export function createRoutes(g, levels, life, sites, inside, career) {
  const directory = new Map();
  for (const site of sites) {
    const type = site.type;
    const guest = life.pedestrians.find((p) => p.id === type);
    directory.set('guest:' + type, {
      site,
      floor: 0,
      label: requests[type].name,
      point: guest.model.position,
    });
    directory.set('host:' + type, { site, floor: 1, label: site.host.split(' · ')[0] });
    directory.set('prop:' + type, { site, floor: 1, label: fixtures[type][0] });
    for (let i = 0; i < upstairs[type].length; i++) {
      const { targets } = floorPlan(type, i + 2);
      for (const t of targets) {
        if (t.id !== 'lift') directory.set(t.id, { site, floor: i + 2, label: t.label, point: t });
      }
    }
  }
  const destination = (id) => directory.get(id);
  function address(id) {
    const { floor, label, site } = destination(id);
    return floor === 0 ? label + ' · Sidewalk' : site.name + ' · ' + floor + 'F · ' + label;
  }
  function next() {
    const goal = career.tracked();
    if (!goal) return null;
    const { target: id } = goal;
    const { point, site, floor, label } = destination(id);
    const here = inside();
    if (!here) {
      if (floor === 0) return { id, point, label: 'E · ' + label };
      return { id, point: site.entry, label: 'B · ' + site.name + ' · ' + floor + 'F' };
    }
    const correct = floor !== 0 && site === here;
    if (!correct && levels.floor === 1)
      return { id: 'exit', point: { x: 0, z: 10.4 }, label: 'B · Exit to street' };
    if (!correct || levels.floor !== floor)
      return { id: 'lift', point: levels.targets[0], label: 'E · Lift to ' + (correct ? floor : 1) + 'F' };
    return { id, point: point || life.positionOf(id.split(':')[0]), label: 'E · ' + label };
  }
  function near() {
    if (!inside()) {
      const who = life.extra();
      return who?.id ? 'guest:' + who.id : null;
    }
    let best = null,
      dist = Infinity;
    for (const t of levels.targets) {
      const d = meters(g.avatar.position, t);
      if (d < dist && d < (t.id === 'lift' ? 4 : 3.55)) {
        dist = d;
        best = t.id;
      }
    }
    if (best || levels.floor > 1) return best;
    const t = life.interiorTarget();
    return t ? t + ':' + inside().type : null;
  }
  function mark(ctx, focus) {
    const n = next();
    if (!n) return;
    const p = n.point;
    const x = inside() ? p.x * 5.9 : (p.x - focus.position.x) * 0.25;
    const y = inside() ? 8 + p.z * 5.9 : (p.z - focus.position.z) * 0.25;
    const scale = Math.max(1, Math.abs(x) / 81, Math.abs(y) / 81);
    ctx.save();
    ctx.translate(90 + x / scale, 90 + y / scale);
    ctx.strokeStyle = '#160d09';
    ctx.lineWidth = 1.7;
    ctx.fillStyle = '#ffca69';
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-4, -4, 8, 8);
    ctx.strokeRect(-4, -4, 8, 8);
    ctx.restore();
  }
  function update(title) {
    const route = document.getElementById('directions');
    const n = next();
    route.hidden = !inside() && !n;
    document.body.classList.toggle('tracking', !!n);
    if (route.hidden) return;
    const current = inside();
    const level = levels.floor;
    const stats = career.state;
    const where = current ? current.name + ' / ' + level + 'F' : 'VALLEY JOURNAL';
    const text = [
      where + '   ·   REP ' + stats.rep,
      title || upstairs[current?.type]?.[level - 2] || 'Lobby',
      n
        ? n.label + ' · ' + Math.round(meters(g.getPosition(), n.point)) + ' m'
        : level > 1
          ? 'E · Talk or use   /   B · Lift near doors'
          : 'E · Lift on left    /    B · Street',
    ];
    text.forEach((line, i) => {
      if (route.children[i].textContent !== line) route.children[i].textContent = line;
    });
  }
  return { near, address, destination, mark, update, next };
}
