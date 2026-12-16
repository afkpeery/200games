import * as T from 'three';
import { person, gait } from './characters.js';
import { floorPlan, occupied, landing, lobbyLanding } from './floor-plans.js';
import { elevator } from './floor-decor.js';
import { furnishUpstairs } from './floor-scenes.js';
import { createRevue } from './revue.js';

function cast(root, plan) {
  const people = [];
  function place(target, seated = false) {
    const { cast: model, name, label, jacket, yaw, x, z } = target;
    const actor = person({ model, name: name || label, jacket, height: target.height || 3.08 });
    actor.position.set(x, seated ? 0.14 : 0, z);
    actor.rotation.y = yaw;
    actor.userData.rig.shade.scale.set(1.66, 1.68, 1);
    actor.userData.rig.shade.visible = !seated;
    root.add(actor);
    target.model = actor;
    people.push({ actor, target, seated });
  }
  for (const t of plan.targets) if (t.cast) place(t);
  if (plan.key === 'club2') {
    // Start from the seated passenger animation. Pose their hands on
    // their laps, then turn their gaze toward the lead on the runway.
    place({ x: -9.92, z: 4.7, yaw: 2.04, cast: 'amir', name: 'Patron', jacket: '#795144' }, true);
    place({ x: 9.92, z: -0.56, yaw: -1.98, cast: 'kit', name: 'Patron', jacket: '#52716f' }, true);
  }
  return (dt, time, player, reduced, talking, show) => {
    for (const [i, { actor, target, seated }] of people.entries()) {
      if (target.id === 'booker') actor.visible = !show;
      const dx = player.x - target.x,
        dz = player.z - target.z;
      const speaking = !seated && talking === target.id;
      const facing = !seated && (speaking || Math.hypot(dx, dz) < 5.2) ? Math.atan2(dx, dz) : target.yaw;
      const angle = facing - actor.rotation.y;
      actor.rotation.y +=
        Math.atan2(Math.sin(angle), Math.cos(angle)) * (reduced ? 1 : 1 - Math.exp(-dt * 7));
      gait(actor, reduced ? 0 : time + i * 0.78, false, { talking: speaking && !reduced, driving: seated });
      if (seated) {
        const { head, limbs } = actor.userData.rig;
        const nod = reduced ? 0 : Math.sin(time * 1.8 + i * 0.78);
        head.rotation.y += Math.sign(target.yaw) * 0.26;
        head.rotation.x += nod * 0.027 - 0.162;
        for (const { arm, elbow, knee, foot, side } of limbs) {
          arm.rotation.x = -0.135 + side * 0.053;
          elbow.rotation.x = -0.468 - side * 0.072;
          elbow.rotation.z = -side * 0.341;
          knee.rotation.x = 1.28 + side * 0.061;
          foot.rotation.x = 0.13;
        }
      }
    }
  };
}

function floorMap(ctx, plan, position, yaw, goal) {
  const x = (v) => 90 + 5.9 * v,
    z = (v) => 98 + 5.9 * v;
  ctx.save();
  ctx.fillStyle = '#23191d';
  ctx.fillRect(0, 0, 180, 180);
  ctx.fillStyle = '#453538';
  ctx.fillRect(15, 23, 150, 150);
  ctx.strokeStyle = '#a98c64';
  ctx.strokeRect(15, 23, 150, 150);
  for (const b of plan.blocks) {
    ctx.fillStyle = ['stage', 'runway', 'apron'].includes(b.kind) ? '#913b53' : '#735960';
    ctx.fillRect(x(b.x - b.w), z(b.z - b.d), 11.8 * b.w, 11.8 * b.d);
  }
  ctx.textAlign = 'center';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillStyle = '#f7dfbb';
  ctx.fillText(plan.floor + 'F  ·  ' + plan.name.toUpperCase(), 90, 16, 162);
  if (plan.key === 'club2') {
    ctx.fillStyle = '#fcdbb4';
    ctx.fillText('STAGE', 90, z(-7.1), 83);
  }
  for (const t of plan.targets) {
    const X = x(t.x),
      Z = z(t.z);
    ctx.fillStyle = t.id === goal ? '#ffcc64' : t.id === 'lift' ? '#8eeadd' : t.model ? '#ecc4fd' : '#ffda97';
    ctx.beginPath();
    ctx.arc(X, Z, t.id === goal ? 4.2 : 2.6, 0, 2 * Math.PI);
    ctx.fill();
    const title = t.id === 'lift' ? 'LIFT' : t.model ? t.label.split(' ')[0] : t.id;
    const top = t.id === 'lift' || t.id === 'console' ? Z + 14 : Z - 5;
    ctx.font = 'bold 10px sans-serif';
    const anchor = t.id === 'console' ? X - 5 : X;
    ctx.fillText(title.toUpperCase(), Math.max(35, Math.min(145, anchor)), top, 48);
  }
  ctx.translate(x(position.x), z(position.z));
  ctx.rotate(-yaw);
  ctx.fillStyle = '#fff9ea';
  ctx.strokeStyle = '#301d22';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

export function createLevels(g, groundRoom, sites) {
  const rooms = new Map();
  const playerShade = g.avatar.userData?.rig?.shade;
  const defaultScale = playerShade?.scale.clone();
  let site = null,
    current = null;
  const groundLift = new T.Group();
  groundLift.name = 'Main lobby · elevator';
  groundRoom.add(groundLift);
  groundLift.visible = false;
  const lobbyDoors = elevator(groundLift, 1);
  const marker = new T.Mesh(
    new T.OctahedronGeometry(0.233),
    new T.MeshBasicMaterial({ color: 0xffc866, toneMapped: false }),
  );
  marker.scale.y = 1.38;
  marker.visible = false;

  function build(plan) {
    const root = new T.Group();
    root.name = site.name + ' · ' + plan.name;
    root.position.y = 100;
    root.visible = false;
    g.scene.add(root);
    const doors = elevator(root, plan.floor);
    const animate = furnishUpstairs(root, plan);
    const actors = cast(root, plan);
    let revue;
    if (plan.key === 'club2') {
      const stage = new T.Group();
      stage.name = 'The Satin Room · performance deck';
      stage.position.y = 0.95;
      root.add(stage);
      revue = createRevue(stage);
    }
    return { root, plan, doors, animate, actors, revue, time: 0 };
  }

  function go(number, arrive = true) {
    if (!site) return false;
    const plan = floorPlan(site.type, number);
    if (!plan) return false;
    if (current?.plan.floor === number) return true;
    if (!rooms.has(plan.key)) {
      const entry = number === 1 ? { root: groundRoom, plan, doors: lobbyDoors, time: 0 } : build(plan);
      rooms.set(plan.key, entry);
    }
    if (current) current.root.visible = false;
    current = rooms.get(plan.key);
    groundRoom.visible = groundLift.visible = number === 1;
    current.root.visible = true;
    current.root.add(marker);
    if (number > 1) playerShade?.scale.set(1.66, 1.68, 1);
    else playerShade?.scale.copy(defaultScale);
    marker.visible = false;
    if (arrive) {
      const mark = number === 1 ? lobbyLanding : landing;
      g.avatar.position.set(mark.x, 100, mark.z);
      g.setAngle(mark.yaw);
    }
    current.root.updateMatrixWorld(true);
    return true;
  }

  function leave() {
    if (current) current.root.visible = false;
    marker.removeFromParent();
    playerShade?.scale.copy(defaultScale);
    groundRoom.visible = true;
    groundLift.visible = false;
    site = current = null;
  }

  function visit(next) {
    if (!sites.includes(next)) return false;
    if (current) leave();
    site = next;
    return go(1, false);
  }
  return {
    visit,
    leave,
    go,
    get floor() {
      return current?.plan.floor ?? 1;
    },
    get targets() {
      return current?.plan.targets ?? [];
    },
    blocked(p, r) {
      return current ? occupied(current.plan, p, r) : false;
    },
    update(dt, { show, reduced = false, talking = null, goal = null } = {}) {
      if (!current) return;
      const p = g.avatar.position;
      current.time += dt;
      const time = current.time;
      current.doors(dt, Math.hypot(p.x + 6, p.z - 9.4), reduced);
      current.actors?.(dt, time, p, reduced, talking, show);
      current.animate?.(reduced ? 0 : time, show, reduced);
      current.revue?.update(dt, { ...show, reduced: reduced || !!show?.reduced });
      const target = current.plan.targets.find((t) => t.id === goal);
      marker.visible = !!target && !talking && !show;
      if (marker.visible) {
        marker.position.set(
          target.x,
          (target.model ? 3.75 : 2.92) + (reduced ? 0 : 0.08 * Math.sin(time * 2)),
          target.z,
        );
        marker.rotation.y = reduced ? 0 : time;
      }
    },
    drawMap(ctx, focus, goal) {
      if (!current || current.plan.floor === 1) return false;
      floorMap(ctx, current.plan, focus.position || focus, g.angle(), goal);
      return true;
    },
    nearbyDancer() {
      return current?.revue?.nearby(g.avatar.position);
    },
    showRoom(visible) {
      if (current) current.root.visible = visible;
    },
    frameShow(camera) {
      if (!current?.revue) return false;
      const portrait = camera.aspect < 1;
      camera.position.set(0.18, 104.46, portrait ? 9.35 : 6.82);
      camera.lookAt(0, 102.799, -0.72);
      camera.fov = portrait
        ? Math.min(88, 56 / camera.aspect)
        : Math.max(41, Math.min(54, 65 / camera.aspect));
      camera.updateProjectionMatrix();
      return true;
    },
  };
}
