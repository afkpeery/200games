import * as T from 'three';
import { person, gait } from './characters.js';
import { errandBook, requests } from './valley-errands.js';
import { furnish, fixtures, storefronts } from './valley-venues.js';

// Sidewalk routes stay between intersections and outside the vehicle lanes.
// The two script editors face each other and alternate speaking.
const cast = [
  ['range', 'kit', -11, 52.7, 0, -24, 'coffee', '#765449'],
  ['studio', 'nia', 11, -72, 0, 37, 'paper', '#476955'],
  ['motel', 'amir', 131, 62, 0, -38, 'bag', '#88512b'],
  ['bank', 'edie', -131, 199, 0, -38, 'paper', '#6b4751'],
  ['club', 'sol', 229, -175, 0, 34, 'bag', '#804833'],
  ['Sid Lane', 'banker', -11, -79, 0, 42, 'paper', '#594334'],
  ['Denny West', 'rafi', 11, 45, 0, 34, 'bag', '#a57540'],
  ['Mary Ross', 'edie', -11, 80, 0, 0, 'chat', '#885650'],
  ['Roy Ross', 'shark', -11, 82.1, 0, 0, 'chat', '#456758'],
];

const idleLines = {
  'Sid Lane': [
    'Night editor',
    'The evening edition goes to press at six. If you need a favor, look for violet dots on the map.',
  ],
  'Denny West': [
    'Produce clerk',
    'After closing, everything left on my stand goes to the actors’ kitchen over on Ventura.',
  ],
  'Mary Ross': [
    'Script reader',
    'A woman finds her own obituary in the paper. How’s that for the first ten minutes?',
  ],
  'Roy Ross': ['Story editor', 'Mary has the beginning. I’m trying to work out how it ends.'],
};

const cube = new T.BoxGeometry();
const sphere = new T.SphereGeometry(0.5, 10, 8);
const drum = new T.CylinderGeometry(0.5, 0.5, 1, 12);
function handProp(model, activity) {
  const limb = model.userData.rig.limbs[1];
  const prop = new T.Group();
  prop.name = activity;
  limb.wrist.add(prop);
  function mesh(shape, color, x, y, z, w, h, d) {
    const piece = new T.Mesh(shape, new T.MeshStandardMaterial({ color }));
    piece.position.set(x, y, z);
    piece.scale.set(w, h, d);
    piece.castShadow = piece.receiveShadow = true;
    prop.add(piece);
    return piece;
  }
  prop.position.set(-0.029, -0.064, 0.039);
  if (activity === 'bag') {
    mesh(cube, 0xb68553, 0, -0.219, 0, 0.182, 0.238, 0.216);
    for (const side of [-1, 1]) {
      mesh(cube, 0xd4a66a, 0, -0.061, 0.06 * side, 0.012, 0.13, 0.015);
      mesh(sphere, side < 0 ? 0xd76a36 : 0x578144, side * 0.039, -0.104, 0.041, 0.08, 0.092, 0.122);
    }
    mesh(sphere, 0xe4b366, -0.025, -0.069, -0.071, 0.067, 0.207, 0.069).rotation.z = 0.3;
  } else if (activity === 'paper') {
    mesh(cube, 0xddd1af, 0, 0, 0, 0.202, 0.27, 0.011);
    for (const side of [-1, 1]) {
      mesh(cube, 0x45382a, 0, 0.09, 0.006 * side, 0.173, 0.027, 0.002);
      mesh(cube, 0x807358, 0.038, 0.011, 0.006 * side, 0.084, 0.079, 0.002);
    }
  } else {
    mesh(drum, 0xf5d69a, 0, -0.01, 0, 0.081, 0.14, 0.081);
    mesh(drum, 0x94482b, 0, -0.01, 0, 0.083, 0.06, 0.083);
    mesh(drum, 0x422717, 0, 0.061, 0, 0.076, 0.004, 0.076);
  }
  const orientation = new T.Quaternion();
  return (t, near) => {
    limb.arm.rotation.x = activity === 'bag' ? -0.03 : activity === 'paper' ? -0.45 : -0.21;
    limb.elbow.rotation.x = activity === 'bag' ? 0.37 : activity === 'paper' ? -0.64 : -0.33;
    limb.arm.rotation.z = activity === 'bag' ? 0.31 : 0.48;
    limb.wrist.getWorldQuaternion(prop.quaternion).invert();
    prop.quaternion.multiply(model.getWorldQuaternion(orientation));
    if (activity === 'paper') {
      prop.rotateX(0.36);
      if (!near) model.userData.rig.head.rotation.x += 0.31;
    } else if (activity === 'bag') prop.rotateX(0.09 * Math.sin(t * 5));
  };
}

function passerby(g, values, i) {
  const [role, modelId, x, z, dx, dz, activity, jacket] = values;
  const id = requests[role] ? role : null;
  const name = id ? requests[id].name : role;
  const model = person({ model: modelId, name, jacket, height: 2.92 + (i % 4) * 0.08 });
  g.scene.add(model);
  const hold = activity !== 'chat' && handProp(model, activity);
  let progress = i ? i * 1.47 : 0;
  const speed = 1.88 + (i % 3) * 0.19;
  const duration = Math.hypot(dx, dz) / speed;
  const stationary = !duration;
  model.position.set(x, 0.297, z);
  const update = (dt, time, dialog = false) => {
    const here = model.position;
    const p = g.avatar.position;
    const distance = here.distanceToSquared(p);
    const near = dialog || (!g.inCar() && distance < 22);
    const walk = !near && !stationary && here.distanceToSquared(g.player.position) > 5.25 ** 2;
    if (walk) progress += dt;
    const leg = duration + 1.6;
    const turn = progress % leg;
    const reverse = Math.floor(progress / leg) % 2;
    const u = duration ? Math.min(1, turn / duration) : 0;
    const fraction = reverse ? 1 - u : u;
    here.set(x + fraction * dx, 0.297, z + fraction * dz);
    model.visible = distance < 85 * 85;
    if (!model.visible) return;
    const yaw = near
      ? Math.atan2(p.x - here.x, p.z - here.z)
      : stationary
        ? i === 7
          ? 0
          : Math.PI
        : Math.atan2(dx, dz) + (reverse + T.MathUtils.smoothstep(turn, duration, leg)) * Math.PI;
    const angle = yaw - model.rotation.y;
    model.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * (dt ? 1 - Math.exp(-dt * 7) : 1);
    const talking = dialog || (stationary && !near && Math.sin(time * 1.51) * (i === 7 ? 1 : -1) > 0.2);
    gait(model, time, walk && turn < duration, { talking, speed });
    if (hold) hold(time, near);
  };
  update(0, 0);
  return { id, name, model, update };
}

function conversation(g) {
  const panel = document.createElement('dialog');
  panel.id = 'neighborhood';
  panel.setAttribute('aria-labelledby', 'neighbor-title');
  const style = document.createElement('style');
  style.textContent = `
    #neighborhood{position:fixed;inset:auto 0 6vh;margin:auto;width:min(560px,93vw);max-height:82vh;padding:clamp(17px,3vw,30px);border:1px solid #b38e65;background:#251e1af5;color:#ffefcb;box-shadow:0 14px 54px #110a05b0}
    body:has(#neighborhood[open]) :is(.mobile,#actionHud,#hud,#crosshair){visibility:hidden}
    #neighborhood::backdrop{background:#2118103d}
    #neighborhood h2{font:italic 32px Georgia;margin:7px 0 12px}
    #neighborhood small,#favor-note{color:#e9b878;text-transform:uppercase;font:600 11px system-ui;letter-spacing:1.5px}
    #neighborhood p{margin:4px 0 18px;line-height:1.55;font-size:15px}
    #neighborhood div{display:flex;flex-wrap:wrap;gap:7px}
    #neighborhood button{padding:11px 15px;background:#453532;border:1px solid #ba9674a6;color:#fff0d2;font-weight:600}
    #neighborhood button:first-child{background:#edbb70;color:#27190e}
    #neighborhood button:hover,#neighborhood button:focus-visible{outline:2px solid #ffecc7;outline-offset:1px}
    #favor-note[hidden]{display:none}
    #favor-note{display:block;margin-top:10px;color:#ffd5ff;letter-spacing:1px;line-height:1.45;max-width:300px}
  `;
  document.head.append(style);
  document.body.append(panel);
  let actor;
  function exit() {
    if (!panel.open) return;
    panel.close();
    actor = null;
    g.setConversation(false);
  }
  panel.addEventListener('cancel', (event) => {
    event.preventDefault();
    exit();
  });
  panel.addEventListener('keydown', (event) => event.stopPropagation());
  function show(who, title, text, actions = [], speaker = null) {
    actor = speaker;
    panel.replaceChildren();
    function add(tag, content) {
      const e = document.createElement(tag);
      e.textContent = content;
      panel.append(e);
      return e;
    }
    add('small', who);
    add('h2', title).id = 'neighbor-title';
    add('p', text);
    const choices = add('div', '');
    for (const [label, fn] of [...actions, ['Leave', exit]]) {
      const button = document.createElement('button');
      button.textContent = label;
      button.onclick = fn;
      choices.append(button);
    }
    if (!panel.open) {
      g.setConversation(true);
      panel.showModal();
    }
    choices.firstChild.focus();
  }
  return {
    show,
    exit,
    get actor() {
      return actor;
    },
  };
}

const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const facing = (model, p) => (model.rotation.y = Math.atan2(p.x - model.position.x, p.z - model.position.z));

export function neighborhood(g, sites, room) {
  const book = errandBook(g);
  const dialog = conversation(g);
  const crowd = cast.map((values, i) => passerby(g, values, i));
  const venues = new Map();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const siteFor = (id) => sites.find((site) => site.type === id);
  const note = document.createElement('small');
  note.id = 'favor-note';
  document.querySelector('.mission').append(note);
  const position = g.avatar.position;
  let current = null,
    clock = 0;
  storefronts(g, sites);

  function streetside(guest) {
    const { name, id } = guest;
    const person = id ? requests[id] : null;
    if (!person) {
      const [role, line] = idleLines[name];
      dialog.show(role, name, line, [], guest);
      return;
    }
    const site = siteFor(id);
    const outcome = book.result(id);
    const actions = [];
    let line = person.ask;
    if (outcome)
      line = person.thanks + (outcome === 'gift' ? ' The crew fund got your donation. Thank you.' : '');
    else if (book.active === id) {
      line =
        'Still got the ' +
        person.parcel.toLowerCase() +
        '? Take it inside ' +
        site.name +
        ' and look for ' +
        site.host.split(' · ')[0] +
        '.';
      actions.push([
        'Return it',
        () => {
          book.abandon();
          dialog.exit();
          g.toast('Favor returned.');
        },
      ]);
    } else if (book.active) {
      line =
        person.story + ' Finish your delivery to ' + siteFor(book.active).name + ' first, then come see me.';
    } else
      actions.push([
        'Deliver to ' + site.name + ' · $' + person.pay,
        () => {
          if (book.accept(id)) {
            dialog.exit();
            g.toast('Violet star · ' + site.name);
          }
        },
      ]);
    actions.push([
      'Tell me more',
      () => dialog.show(person.role, name, person.story, [['Back', () => streetside(guest)]], guest),
    ]);
    dialog.show(person.role, name, line, actions, guest);
  }

  function talkHost() {
    const site = current;
    const id = site.type;
    const actor = venues.get(site).host;
    const r = requests[id];
    const actions = [];
    let line = id === 'range' ? 'Leave your boots with me and I’ll have them stitched by Friday.' : site.line;
    if (book.active === id) {
      line = r.receipt;
      for (const gift of [false, true])
        actions.push([
          gift ? 'Donate to the crew fund' : 'Collect $' + r.pay,
          () => {
            if (book.finish(id, gift)) {
              g.onFavor?.(id, gift);
              dialog.show(
                site.name,
                site.host,
                gift
                  ? 'I’ll put it in the fund under your name.'
                  : 'You earned every dollar. Stay for a minute if you like.',
                [],
                actor,
              );
            }
          },
        ]);
    } else if (book.result(id)) {
      line =
        r.name +
        ' left you a note. “' +
        r.thanks +
        '”' +
        (book.result(id) === 'gift' ? ' The crew fund received your gift.' : '');
    }
    actions.push([
      'About this place',
      () =>
        dialog.show(
          site.name,
          site.host,
          'Try the ' +
            fixtures[id][0] +
            ' on the right as you walk in. ' +
            (book.enabled(id) ? 'It’s already running.' : 'You can switch it on.'),
          [['Back', talkHost]],
          actor,
        ),
    ]);
    dialog.show(site.name, site.host, line, actions, actor);
  }

  function extra() {
    if (current || g.inCar()) return null;
    const original = g.npcs.find((n) => distance(position, n.model.position) < 5);
    if (original) return { story: original };
    let best = null,
      dist = 4.6;
    for (const guest of crowd) {
      const d = distance(position, guest.model.position);
      if (d < dist) {
        best = guest;
        dist = d;
      }
    }
    return best;
  }

  function interiorTarget() {
    const venue = venues.get(current);
    if (!venue) return null;
    if (venue.host.visible && distance(position, venue.host.position) < 4.5) return 'host';
    if (distance(position, venue.prop) < 4.2) return 'prop';
    return null;
  }

  function interact() {
    if (current) {
      const target = interiorTarget();
      if (target === 'host') talkHost();
      else if (target === 'prop') {
        const id = current.type;
        const [name, on, off, text] = fixtures[id];
        dialog.show(current.name, name.toUpperCase(), book.enabled(id) ? text : 'The ' + name + ' is off.', [
          [
            book.enabled(id) ? off : on,
            () => {
              book.toggle(id);
              venues.get(current).sync();
              dialog.exit();
              g.toast(book.enabled(id) ? text : 'Switched off.');
            },
          ],
        ]);
      } else g.toast('Host on the left · ' + fixtures[current.type][0] + ' on the right');
      return true;
    }
    const guest = extra();
    if (!guest) return false;
    if (!guest.story) {
      streetside(guest);
      return true;
    }
    const n = guest.story;
    if (n.name === g.missionNpc()) return false;
    const hint = book.active
      ? 'Take the ' +
        requests[book.active].parcel.toLowerCase() +
        ' to ' +
        siteFor(book.active).name +
        '. Look for the violet star.'
      : 'People with favors to ask are marked in violet. Stop by a cyan doorway and press B to go inside.';
    const memory =
      g.chapter() >= 8 ? 'Still here after the premiere? Good. The next picture starts Monday.' : hint;
    const again = () =>
      dialog.show(
        n.name,
        n.heading,
        n.line,
        [['Any leads?', () => dialog.show(n.name, 'Around town', memory, [['Back', again]], n.model)]],
        n.model,
      );
    again();
    return true;
  }

  function update(dt, job) {
    clock += dt;
    const dest = siteFor(book.active);
    note.hidden = !dest;
    const tip = dest
      ? requests[book.active].parcel +
        ' · ' +
        (current === dest
          ? 'E · ' + dest.host
          : dest.name + ' · ' + Math.round(distance(g.getPosition(), dest.entry)) + ' m · B at door')
      : '';
    if (note.textContent !== tip) note.textContent = tip;
    if (current) {
      const venue = venues.get(current);
      if (!reduce.matches) venue.animate(dt);
      facing(venue.host, position);
      gait(venue.host, clock, false);
      if (position.z > 8) g.prompt('B · Exit ' + current.name);
      else if (!job) {
        const target = interiorTarget();
        if (target === 'prop') g.prompt('E · Use ' + fixtures[current.type][0]);
        else if (target === 'host') g.prompt('E · Talk to ' + current.host);
        else
          g.prompt(
            'Host on the left · ' +
              fixtures[current.type][0] +
              ' on the right' +
              (current.job ? ' · H start job' : ''),
          );
      }
      return;
    }
    for (const guest of crowd) guest.update(reduce.matches ? 0 : dt, reduce.matches ? 0 : clock);
    for (const n of g.npcs) if (distance(position, n.model.position) < 6) facing(n.model, position);
    const guest = extra();
    if (guest && !guest.story) g.prompt('E · Talk to ' + guest.name);
  }

  return {
    book,
    extra,
    interiorTarget,
    positionOf(id) {
      const venue = venues.get(current);
      return id === 'host' ? venue?.host.position : venue?.prop;
    },
    pedestrians: crowd,
    visit(site) {
      document.body.classList.add('interior');
      current = site;
      for (const guest of crowd) guest.model.visible = false;
      if (!venues.has(site)) {
        const set = furnish(g, site, book);
        venues.set(site, set);
      }
      const set = venues.get(site);
      room.add(set.room);
      set.host.visible = true;
      set.sync();
      return set.host;
    },
    leave() {
      document.body.classList.remove('interior');
      if (current) venues.get(current).room.removeFromParent();
      current = null;
    },
    reset(fresh) {
      dialog.exit();
      if (fresh) {
        book.reset();
        for (const set of venues.values()) set.sync();
      }
    },
    animateConversation(dt) {
      if (reduce.matches || !dialog.actor) return;
      clock += dt;
      const actor = dialog.actor;
      if (actor.update) actor.update(dt, clock, true);
      else {
        facing(actor, position);
        gait(actor, clock, false, { talking: true });
      }
    },
    blocked: (p, r) => (current ? venues.get(current).blocked(p, r) : false),
    drawMap(ctx, focus) {
      if (current) {
        const venue = venues.get(current);
        ctx.save();
        ctx.fillStyle = '#362c24';
        ctx.fillRect(0, 0, 180, 180);
        ctx.fillStyle = '#524132';
        ctx.fillRect(15, 23, 150, 150);
        ctx.fillStyle = '#8e7253';
        const scale = 5.9;
        const x = (v) => 90 + v * scale,
          y = (v) => 98 + v * scale;
        for (const b of venue.boundaries)
          ctx.fillRect(x(b.x - b.w), y(b.z - b.d), 2 * b.w * scale, 2 * b.d * scale);
        ctx.textAlign = 'center';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillStyle = '#ffe6bb';
        ctx.fillText(current.name, 90, 16, 165);
        ctx.fillStyle = '#edbeff';
        ctx.fillText('HOST', x(venue.host.position.x), y(venue.host.position.z), 46);
        ctx.fillStyle = '#f2cb7f';
        ctx.fillText('USE', x(venue.prop.x), y(venue.prop.z) + 3);
        ctx.fillStyle = '#8dddd7';
        ctx.fillText('EXIT', 90, 172);
        ctx.fillText('LIFT', x(-6), y(9.4) + 5, 36);
        ctx.translate(x(position.x), y(position.z));
        ctx.rotate(-g.angle());
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(5, 6);
        ctx.lineTo(0, 3);
        ctx.lineTo(-5, 6);
        ctx.fillStyle = '#fff7d6';
        ctx.fill();
        ctx.restore();
        return;
      }
      ctx.save();
      ctx.fillStyle = '#f9b9ff';
      for (const guest of crowd)
        if (guest.id && !book.result(guest.id)) {
          const { x, z } = guest.model.position;
          ctx.beginPath();
          ctx.arc(
            90 + (x - focus.position.x) * 0.25,
            90 + (z - focus.position.z) * 0.25,
            2.4,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      if (book.active) {
        const dest = siteFor(book.active).entry;
        const clip = (n) => T.MathUtils.clamp(n, 10, 170);
        const x = clip(90 + (dest.x - focus.position.x) * 0.25),
          y = clip(90 + (dest.z - focus.position.z) * 0.25);
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#2a1a27';
        ctx.lineWidth = 2;
        ctx.strokeText('★', x, y + 6);
        ctx.fillText('★', x, y + 6);
      }
      ctx.restore();
    },
    update,
    interact,
  };
}
