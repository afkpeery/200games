import * as T from 'three';
import { neighborhood } from './valley-life.js';
import { createLevels } from './levels.js';
import { createJournal } from './journal.js';
export function expand(g) {
  const { scene, avatar, camera, box, sign, buildings, toast } = g;
  const ui = document.createElement('section');
  ui.id = 'actionHud';
  ui.hidden = true;
  ui.innerHTML =
    '<b id="weaponName"></b><span id="weaponAmmo"></span><small id="jobStatus"></small><small>1–3 equip · 0 holster · J fire · T reload<br>B enter/exit · E interact · H start job</small>';
  document.body.appendChild(ui);
  const cross = document.createElement('div');
  cross.id = 'crosshair';
  cross.hidden = true;
  cross.textContent = '+';
  document.body.appendChild(cross);
  const weapons = [
    {
      name: 'MARQUEE .38',
      kind: 'Revolver',
      mag: 6,
      reserve: 60,
      delay: 0.45,
      reload: 1.7,
      range: 65,
      pellets: 1,
      color: 0x8a8f91,
    },
    {
      name: 'SUNSET 12',
      kind: 'Shotgun',
      mag: 5,
      reserve: 35,
      delay: 0.85,
      reload: 2.4,
      range: 32,
      pellets: 7,
      color: 0x704328,
    },
    {
      name: 'VALLEY 9',
      kind: 'Machine pistol',
      mag: 24,
      reserve: 144,
      delay: 0.1,
      reload: 1.5,
      range: 50,
      pellets: 1,
      color: 0x343b40,
    },
  ];
  weapons.forEach((w) => (w.ammo = w.mag));
  let selected = -1,
    cooldown = 0,
    reloading = 0,
    inside = null,
    job = null,
    shots = [];
  let completed = [];
  try {
    completed = JSON.parse(localStorage.getItem('velvet-jobs') || '[]');
  } catch {}
  const held = new T.Group();
  avatar.add(held);
  held.position.set(0.56, 1.65, -0.55);
  const gunModels = weapons.map((w, i) => {
    const m = new T.Group();
    box(0.13, 0.15, i === 1 ? 0.95 : 0.4, w.color, 0, 0, i === 1 ? -0.25 : 0, m);
    box(0.1, 0.26, 0.12, 0x332c25, 0, -0.16, 0.12, m);
    if (i === 0) {
      const cyl = new T.Mesh(
        new T.CylinderGeometry(0.12, 0.12, 0.15, 12),
        new T.MeshStandardMaterial({ color: 0x9ea3a5, metalness: 0.85, roughness: 0.2 }),
      );
      cyl.rotation.z = Math.PI / 2;
      m.add(cyl);
    }
    if (i === 2) box(0.1, 0.3, 0.13, 0x272c30, 0, -0.2, -0.06, m);
    if (i === 1) box(0.17, 0.13, 0.35, 0x66432c, 0, -0.04, -0.28, m);
    held.add(m);
    m.visible = false;
    return m;
  });
  function equip(n) {
    if (g.locked() || g.inCar()) return;
    selected = n;
    reloading = 0;
    gunModels.forEach((m, i) => (m.visible = i === n));
    updateHud();
  }
  function updateHud() {
    ui.hidden = !g.active();
    cross.hidden = selected < 0 || g.inCar() || g.locked();
    const w = weapons[selected];
    document.getElementById('weaponName').textContent = w ? w.name + ' / ' + w.kind : 'HOLSTERED';
    document.getElementById('weaponAmmo').textContent = w
      ? reloading > 0
        ? 'RELOADING…'
        : w.ammo + ' / ' + w.reserve
      : 'Explore · Meet the crew · Find an open door';
    document.getElementById('jobStatus').textContent = job
      ? (job.phase === 'loot' ? 'JOB · Collect cases ' + job.collected + '/3 · ' : 'JOB · Getaway · ') +
        Math.ceil(job.time) +
        's · ' +
        job.site.name
      : inside
        ? inside.name + ' · B exit · ' + (inside.job ? 'H start ' + inside.job.name : 'E speak to host')
        : 'BLUE DOORS · Enterable locations';
  }
  function reload() {
    const w = weapons[selected];
    if (!w || g.locked() || g.inCar() || reloading || w.ammo === w.mag || !w.reserve) return;
    reloading = w.reload;
    updateHud();
  }
  const targets = [];
  function shoot() {
    if (g.locked() || g.inCar() || selected < 0 || cooldown > 0 || reloading) return;
    const w = weapons[selected];
    if (!w.ammo) {
      reload();
      return;
    }
    w.ammo--;
    cooldown = w.delay;
    held.position.z = -0.4;
    const origin = avatar.position.clone().add(new T.Vector3(0, 1.7, 0));
    for (let p = 0; p < w.pellets; p++) {
      const a = g.angle() + (p - (w.pellets - 1) / 2) * 0.035;
      const dir = new T.Vector3(-Math.sin(a), 0, -Math.cos(a));
      const ray = new T.Raycaster(origin, dir, 0, w.range);
      const hits = ray.intersectObjects(
        targets.filter((t) => t.visible),
        false,
      );
      const end = hits.length ? hits[0].point : origin.clone().addScaledVector(dir, w.range);
      if (hits.length) {
        hits[0].object.visible = false;
        toast('TARGET DOWN');
      }
      const line = new T.Line(
        new T.BufferGeometry().setFromPoints([origin, end]),
        new T.LineBasicMaterial({ color: 0xffd794, transparent: true, opacity: 0.9 }),
      );
      scene.add(line);
      shots.push({ line, life: 0.08 });
    }
    if (job) job.time = Math.max(1, job.time - 2);
    if (!inside) {
      for (const n of g.npcs) {
        if (n.model.position.distanceTo(avatar.position) < 25) n.model.rotation.y += Math.PI;
      }
    }
    updateHud();
  }
  const room = new T.Group();
  room.position.y = 100;
  room.visible = false;
  scene.add(room);
  box(26, 0.3, 26, 0x756047, 0, -0.2, 0, room);
  box(26, 6, 0.5, 0x675447, 0, 3, -13, room);
  box(0.5, 6, 26, 0x786652, -13, 3, 0, room);
  box(0.5, 6, 26, 0x786652, 13, 3, 0, room);
  box(10, 6, 0.5, 0x675447, -8, 3, 13, room);
  box(10, 6, 0.5, 0x675447, 8, 3, 13, room);
  const lamp = new T.PointLight(0xffd49a, 150, 35, 1.3);
  lamp.position.set(0, 5, 0);
  room.add(lamp);
  let host;
  const cases = [];
  for (const [x, z] of [
    [7, -7],
    [7, 1],
    [-6, 5],
  ]) {
    const c = box(0.9, 0.65, 0.7, 0xc5a15e, x, 0.4, z, room);
    c.visible = false;
    cases.push(c);
  }
  for (let i = 0; i < 4; i++) {
    const target = box(1.3, 2, 0.2, 0xac4b36, -8 + i * 5, 1.7, -10, room);
    targets.push(target);
  }
  const specs = [
    {
      name: 'STARLIGHT LOUNGE',
      x: -30,
      z: -150,
      type: 'club',
      host: 'Mara · Lounge manager',
      line: 'We open at sundown. Frankie is outside making sure everyone gets here.',
      job: { name: 'The Velvet Take', reward: 900 },
    },
    {
      name: 'BELL PICTURES',
      x: 150,
      z: 90,
      type: 'studio',
      host: 'Artie · Production desk',
      line: 'The screening room is through the hall. June is waiting outside.',
      job: { name: 'The Missing Archive', reward: 1200 },
    },
    {
      name: 'SUNSET MOTOR INN',
      x: -150,
      z: 210,
      type: 'motel',
      host: 'Leon · Night clerk',
      line: 'A quiet room and a clean slate. That is what everybody asks for.',
      job: { name: 'Midnight Checkout', reward: 700 },
    },
    {
      name: 'VENTURA OUTFITTERS',
      x: 30,
      z: 30,
      type: 'range',
      host: 'Casey · Range host',
      line: 'Use 1, 2 or 3 to equip. J fires in the direction you face; T reloads. The red targets reset when you re-enter.',
    },
    {
      name: 'VALLEY CREDIT',
      x: 210,
      z: -30,
      type: 'bank',
      host: 'Pat · Reception',
      line: 'Business hours are almost over. The city never runs out of stories.',
      job: { name: 'The Golden Ledger', reward: 1500 },
    },
  ];
  const sites = specs.map((s) => {
    const distance = (b) => Math.hypot(b.x - s.x, b.z - s.z);
    const building = buildings.reduce((a, b) => (distance(a) < distance(b) ? a : b));
    // Ventura fronts the north sidewalk. Every other venue faces south.
    const direction = s.type === 'range' ? -1 : 1;
    const z = building.z + direction * (building.d - 1);
    const door = box(2.6, 3.8, 0.2, 0x244b55, building.x, 1.9, z);
    const marker = new T.Mesh(
      new T.TorusGeometry(1.5, 0.08, 8, 32),
      new T.MeshBasicMaterial({ color: 0x8cded8 }),
    );
    marker.rotation.x = Math.PI / 2;
    marker.position.set(building.x, 0.2, z + 2 * direction);
    scene.add(marker);
    return { ...s, entry: new T.Vector3(building.x, 0, z + 3 * direction), door, direction };
  });
  function nearestSite() {
    return sites.map((s) => ({ s, d: avatar.position.distanceTo(s.entry) })).sort((a, b) => a.d - b.d)[0];
  }
  const life = neighborhood(g, sites, room);
  const levels = createLevels(g, room, sites);
  const journal = createJournal(
    g,
    levels,
    life,
    sites,
    () => inside,
    () => job,
  );
  function buildDecor(s) {
    host = life.visit(s);
    lamp.color.set(s.type === 'club' ? 0xff9f72 : 0xffe0ae);
    host.visible = true;
    targets.forEach((t) => (t.visible = s.type === 'range'));
    cases.forEach((c) => (c.visible = false));
  }
  function door() {
    if (g.locked() || !g.active() || g.inCar()) return;
    if (inside) {
      if (levels.floor > 1) return journal.useLift();
      if (avatar.position.z < 8) {
        toast('Walk to the doorway at the south end of the room.');
        return;
      }
      const last = inside;
      inside = null;
      levels.leave();
      life.leave();
      room.visible = false;
      avatar.position.copy(last.entry);
      g.setAngle(last.direction < 0 ? Math.PI : 0);
      if (job && job.phase === 'loot') fail('Job abandoned before all cases were collected.');
      if (job && job.phase === 'escape') toast('GETAWAY · Put 100m between you and the building.');
      updateHud();
      return;
    }
    const n = nearestSite();
    if (n.d > 5) {
      toast('Find a blue doorway. Look for cyan markers on the map.');
      return;
    }
    enter(n.s);
  }
  function enter(site) {
    inside = site;
    room.visible = true;
    buildDecor(inside);
    levels.visit(inside);
    avatar.position.set(0, 100, 9);
    g.setAngle(0);
    equip(-1);
    toast(inside.name + ' · Lift on the left · B to exit');
    updateHud();
  }
  function beginJob() {
    if (g.locked() || !inside || !inside.job || job || levels.floor > 1) return;
    const id = inside.name;
    if (completed.includes(id)) {
      toast('This job is complete. Try another marked building.');
      return;
    }
    job = { site: inside, phase: 'loot', collected: 0, time: 90 };
    cases.forEach((c) => (c.visible = true));
    host.visible = false;
    toast('JOB STARTED · Collect 3 gold cases with E, exit and escape.');
    updateHud();
  }
  function fail(reason) {
    job = null;
    cases.forEach((c) => (c.visible = false));
    host.visible = !!inside;
    toast(reason);
    updateHud();
  }
  function interact() {
    if (g.locked()) return true;
    if (!job && journal.interact()) return true;
    if (!inside) return life.interact();
    if (job && job.phase === 'loot') {
      const c = cases.find(
        (c) => c.visible && avatar.position.distanceTo(c.getWorldPosition(new T.Vector3())) < 3,
      );
      if (c) {
        c.visible = false;
        job.collected++;
        if (job.collected === 3) {
          job.phase = 'escape';
          toast('ALL CASES COLLECTED · Reach the exit.');
        }
        updateHud();
        return true;
      }
    }
    return job ? true : life.interact();
  }
  function tick(dt) {
    if (!g.active()) return;
    room.updateMatrixWorld(true);
    cooldown = Math.max(0, cooldown - dt);
    held.position.z = T.MathUtils.lerp(held.position.z, -0.55, dt * 10);
    if (reloading > 0) {
      reloading -= dt;
      if (reloading <= 0) {
        const w = weapons[selected];
        if (w) {
          const n = Math.min(w.mag - w.ammo, w.reserve);
          w.ammo += n;
          w.reserve -= n;
        }
      }
    }
    if (job) {
      job.time -= dt;
      if (job.time <= 0) fail('JOB FAILED · Time ran out. No payout. Try again.');
      else if (job.phase === 'escape' && !inside && avatar.position.distanceTo(job.site.entry) > 100) {
        const reward = job.site.job.reward;
        completed.push(job.site.name);
        try {
          localStorage.setItem('velvet-jobs', JSON.stringify(completed));
        } catch {}
        g.reward(reward);
        job = null;
        toast('HEIST COMPLETE · +$' + reward);
      }
    }
    for (const shot of shots) {
      shot.life -= dt;
      if (shot.life <= 0) {
        scene.remove(shot.line);
        shot.line.geometry.dispose();
        shot.line.material.dispose();
      }
    }
    shots = shots.filter((s) => s.life > 0);
    if (inside) {
      avatar.position.x = T.MathUtils.clamp(avatar.position.x, -11.5, 11.5);
      avatar.position.z = T.MathUtils.clamp(avatar.position.z, -11.5, 11.5);
      avatar.position.y = 100;
      if (avatar.position.z > 8) g.prompt('B · Exit ' + inside.name);
      else if (job)
        g.prompt(job.phase === 'loot' ? 'E · Collect nearby gold case' : 'Return to the doorway · B exit');
      else g.prompt(inside.job ? 'H · Start ' + inside.job.name : 'E · Speak to host · 1–3 weapons · J fire');
    } else {
      const n = nearestSite();
      if (!g.inCar() && n.d < 5) g.prompt('B · Enter ' + n.s.name);
    }
    if (g.keys().j) shoot();
    if (levels.floor === 1) life.update(dt, job);
    journal.update();
    updateHud();
  }
  addEventListener('keydown', (e) => {
    if (e.repeat || g.locked() || e.target.isContentEditable || e.target.matches?.('input,select,textarea'))
      return;
    const k = e.key.toLowerCase();
    if (k === 'b') door();
    if (k === 'h') beginJob();
    if (k === 't') reload();
    if (['0', '1', '2', '3'].includes(k)) equip(Number(k) - 1);
  });
  const touch = document.querySelector('.mobile');
  for (const [label, fn] of [
    ['B', door],
    ['H', beginJob],
    ['J', shoot],
  ]) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = fn;
    touch.appendChild(b);
  }
  return {
    tick,
    interact,
    journal: journal.open,
    invite: journal.invite,
    beginSatin() {
      enter(sites.find((s) => s.type === 'club'));
      levels.go(2);
      avatar.position.set(-4.52, 100, 5.26);
      g.setAngle(-0.08);
      journal.begin();
    },
    present: journal.present,
    get show() {
      return journal.show;
    },
    blocked: (p, r) => levels.blocked(p, r) || (levels.floor === 1 && life.blocked(p, r)),
    animateConversation: life.animateConversation,
    pedestrians: life.pedestrians,
    door,
    beginJob,
    shoot,
    equip,
    reload,
    sites,
    weapons,
    get inside() {
      return inside;
    },
    get job() {
      return job;
    },
    get selected() {
      return selected;
    },
    reset(fresh = false) {
      journal.reset(fresh);
      levels.leave();
      life.leave();
      life.reset(fresh);
      inside = null;
      room.visible = false;
      job = null;
      avatar.position.y = 0;
      equip(-1);
    },
    drawMap(ctx, focus) {
      if (inside) {
        if (!levels.drawMap(ctx, focus, journal.goalId())) {
          life.drawMap(ctx, focus);
          journal.mark(ctx, focus);
        }
        return;
      }
      for (const s of sites) {
        const x = 90 + (s.entry.x - focus.position.x) * 0.25,
          z = 90 + (s.entry.z - focus.position.z) * 0.25;
        if (x > 2 && x < 178 && z > 2 && z < 178) {
          ctx.fillStyle = '#86d8d2';
          ctx.fillRect(x - 3, z - 3, 6, 6);
        }
      }
      life.drawMap(ctx, focus);
      journal.mark(ctx, focus);
    },
  };
}
