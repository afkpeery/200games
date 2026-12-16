import {
  openCareer,
  artists,
  projects,
  projectCost,
  projection,
  ranks,
  rankOf,
  speak,
  fates,
  castIds,
} from './career.js';
import { clubCast, satin, finale } from './satin-story.js';
import { requests } from './valley-errands.js';
import { contacts, locals } from './new-contacts.js';
import { upstairs } from './floor-plans.js';
import { createRoutes, meters } from './routes.js';
import { createLounge } from './solo-lounge.js';
import { createStage } from './stage-control.js';

const cast = { ...clubCast, ...locals };
const stories = [satin, ...contacts];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const money = (n) => (n < 0 ? '−' : '+') + '$' + Math.abs(n);
const props = {
  rack: 'The quick-change costumes are sorted by number. A paper tag lists the alterations on each hem.',
  viewer: 'A train pulls out on a loop. Ivy has marked every twelfth frame with a red pencil.',
  ledger: 'Nell has clipped the rent receipts to a sheet of blue carbon paper.',
  phone: 'There’s a strip of masking tape under the dial. “Call Lou for Saturday bookings.”',
};

export function createJournal(g, levels, life, sites, inside, job) {
  const donations = Object.fromEntries(sites.map((s) => [s.type, requests[s.type].pay]));
  const career = openCareer({
    quests: stories,
    finale,
    saved: g.savedCareer,
    resources: () => ({
      cash: g.cash(),
      stage: g.chapter(),
      donations,
      favors: Object.fromEntries(sites.map((s) => [s.type, life.book.result(s.type)])),
    }),
    commit: g.reward,
  });
  g.bindCareer(career);
  g.onFavor = (id, gift) => career.favor(id, gift);
  const routes = createRoutes(g, levels, life, sites, inside, career);
  const toggle = document.getElementById('journal');
  const panel = document.createElement('dialog');
  panel.id = 'production';
  panel.setAttribute('aria-labelledby', 'page-title');
  document.body.append(panel);
  const stage = createStage(g, career, { add, button, page, close }, next);
  const lounge = createLounge(g, levels, { panel, page, add, button });
  const atClub = () => inside()?.type === 'club' && levels.floor > 1 && !job();
  function meet(id) {
    if (!atClub()) return;
    cutaway = true;
    const near = routes.near();
    lounge.meet(id || (artists[near] ? near : levels.nearbyDancer()) || 'ruby');
  }
  function invite() {
    if (g.active() && !g.locked()) meet();
  }
  const entry = button('M  ·  Meet dancers', invite, '', null, 'meet', document.getElementById('directions'));
  entry.id = 'meetDancers';
  entry.hidden = true;
  let talking = null,
    cutaway = false;
  const tracked = () => stories.find((q) => q.id === career.state.tracked);
  const goalId = () => routes.next()?.id;
  function add(tag, text, cls = '', parent = panel) {
    const e = document.createElement(tag);
    e.textContent = text;
    if (cls) e.className = cls;
    parent.append(e);
    return e;
  }
  function button(label, fn, note = '', reason = null, cls = 'decision', parent = panel) {
    const b = add('button', label, cls, parent);
    b.type = 'button';
    if (reason || note) add('small', reason || note, '', b);
    b.disabled = !!reason;
    b.onclick = fn;
    return b;
  }
  function close() {
    lounge.close();
    stage.clear();
    talking = null;
    if (panel.open) {
      panel.close();
      g.setConversation(false);
      if (cutaway) restoreCamera();
    }
  }
  function page(kicker, title, style = 'folio') {
    if (style !== 'scene') talking = null;
    panel.className = style;
    panel.replaceChildren();
    const closeBtn = button(style === 'stage' ? 'Cancel shift' : 'Close ×', close, '', null, 'exit');
    closeBtn.dataset.exit = '';
    add('small', kicker, 'kicker');
    add('h2', title).id = 'page-title';
    if (!panel.open) {
      g.setConversation(true);
      panel.showModal();
    }
    panel.scrollTop = 0;
    closeBtn.focus({ preventScroll: true });
  }
  panel.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  panel.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key.toLowerCase() === 'q' && !e.repeat && panel.className === 'folio') close();
  };
  function next() {
    const goal = career.tracked();
    if (goal) button('Continue  →', close, goal.task).dataset.next = '';
    else button('Back to the Valley', close).dataset.next = '';
    button('Open journal', () => book(), '', null, 'subtle');
  }
  function taxi(target) {
    const { site, floor, point, label } = routes.destination(target);
    const fare = rankOf(career.state.xp) > 0 ? 0 : 12;
    const name = floor ? site.name : label;
    const block = inside()
      ? 'Leave through the lobby to hail a cab.'
      : g.inCar()
        ? 'Step out of the car first.'
        : g.cash() < fare
          ? 'You need $12. The ride is free at level 2.'
          : '';
    if (inside() === site && floor) {
      add(
        'p',
        levels.floor === floor
          ? 'You’re on the right floor. Look for the gold diamond.'
          : 'Take the lift to ' + floor + 'F.',
        'stamp',
      );
      return;
    }
    button(
      'Cab to ' + name + '   /   ' + (fare ? '$12' : 'Free'),
      () => {
        if (inside() || g.inCar() || job() || !career.ride()) return;
        close();
        const p = g.avatar.position;
        if (floor) {
          p.copy(site.entry);
          g.setAngle(site.direction < 0 ? Math.PI : 0);
          g.toast('B · Enter ' + name);
        } else {
          // Walkers stay on a north/south sidewalk. Arrive behind the guest.
          p.copy(point);
          p.z += 2.7;
          g.setAngle(0);
          g.toast('E · Talk to ' + name);
        }
      },
      '',
      block,
      'cab',
    ).dataset.cab = target;
  }
  function pin(id) {
    if (career.track(id)) book();
  }
  function book(tab = 'stories') {
    const s = career.state,
      level = rankOf(s.xp),
      rank = ranks[level];
    page('LOS ANGELES    /    1977    ·    $' + g.cash() + '    ·    REP ' + s.rep, 'Valley journal');
    const tabs = add('div', '', 'tabs');
    for (const [id, name] of [
      ['stories', 'Stories'],
      ['room', 'Satin Room'],
      ['career', 'Career'],
    ]) {
      const b = button(name, () => book(id), '', null, 'tab', tabs);
      b.ariaPressed = String(tab === id);
      b.dataset.tab = id;
    }
    if (tab === 'stories') {
      const goal = career.tracked();
      if (goal) {
        add('small', 'TRACKED   /   ' + (tracked()?.title || 'Show console'), 'section');
        add('h3', goal.task);
        add('p', routes.address(goal.target), 'fine');
        taxi(goal.target);
        button('Unpin', () => pin(null), '', null, 'subtle');
      } else
        add(
          'p',
          'Choose a story to mark your next stop. Press B at a blue door. Walk left and press E by the lift.',
        );
      for (const q of stories) {
        if (career.done(q) || q.id === s.tracked || !career.unlocked(q)) continue;
        const step = career.goal(q);
        button(
          q.title + '   /   ' + career.position(q) + ' of ' + q.steps.length,
          () => pin(q.id),
          step.task + '   ·   ' + routes.address(step.target),
          null,
          'entry',
        ).dataset.pin = q.id;
      }
      const locked = stories.filter((q) => !career.unlocked(q));
      if (locked.length) {
        add('small', 'SIDEWALK LEADS', 'section');
        add('p', 'Complete a delivery to unlock each follow-up. A violet star marks your delivery.');
        for (const q of locked) {
          const id = 'guest:' + q.requires;
          const active = life.book.active === q.requires;
          const name = routes.destination(id).label;
          add('h3', name + '   /   ' + q.title);
          taxi(active ? 'host:' + q.requires : id);
        }
      }
      const done = stories.filter(career.done);
      if (done.length) {
        add('small', 'WRAPPED    /    ' + done.length + ' OF ' + stories.length, 'section');
        for (const q of done) {
          add('h3', q.title);
          add('p', speak(q.thanks, career.context()), 'fine');
        }
      }
    } else if (tab === 'room') {
      if (atClub()) button('Meet the dancers', () => meet(), 'Talk one on one or ask for a private dance.');
      else
        add(
          'p',
          'Meet the dancers one on one at Starlight. Press M in the Satin Room or the Green Room.',
          'fine',
        );
      add('small', s.shifts + ' SHOWS   /   $' + s.fund + ' IN THE CREW FUND', 'section');
      if (s.ending) {
        add('h3', s.ending.title + ' · ' + fates[s.ending.code].label);
        add('p', s.ending.text);
      }
      people();
      add(
        'p',
        'Use the Green Room locker on 3F to fund the artists’ projects. Each proposal costs $' +
          projectCost +
          ' from the crew fund, after at least one set and 45 trust with that artist.',
        'fine',
      );
      for (const id of castIds) if (s.projects[id]) add('p', projects[id].effect, 'stamp');
      add(
        'p',
        'Run the console on 2F at Starlight. Meet your headliner in the Green Room on 3F after her first set. Rotating the lead helps the house.',
      );
      if (!career.canBook()) button('Track the show console', () => pin('bill'));
      else if (!s.ending) button('Meet Sal Russo', () => pin('satin'));
      else add('p', career.canBook());
    } else {
      add('small', 'LEVEL ' + (level + 1) + ' OF 5   /   ' + s.xp + ' XP   ·   REP ' + s.rep, 'section');
      add('h3', rank.name);
      add('p', rank.perk);
      const next = ranks[level + 1];
      if (next) add('p', next.at - s.xp + ' XP to ' + next.name + '. ' + next.perk, 'fine');
      const { fee, after } = projection(s);
      add(
        'p',
        'Film adjustment ' +
          money(fee) +
          ' per remaining chapter. Reputation of 75 earns $50 extra. Below 35 you lose $25.',
      );
      if (after) add('p', after);
      add('small', 'RECENT DECISIONS', 'section');
      if (!s.history.length) add('p', 'Work shifts, make deliveries and follow stories to earn experience.');
      for (const note of [...s.history].reverse()) add('p', note, 'history');
    }
  }
  function people() {
    const s = career.state;
    for (const id of castIds) {
      const line = add('div', '', 'trust');
      add('b', artists[id].name, '', line);
      const bar = add('meter', '', '', line);
      bar.max = 100;
      bar.value = s.trust[id];
      bar.setAttribute('aria-label', artists[id].name + ' trust');
      add('span', s.trust[id] + ' trust · ' + (s.stars[id] || 0) + ' sets', '', line);
    }
  }
  function open() {
    if (g.locked()) return;
    if (job()) {
      g.toast('Finish this job before opening your journal.');
      return;
    }
    book();
  }
  toggle.onclick = open;
  function useLift() {
    if (!inside() || job() || g.locked()) return;
    if (routes.near() !== 'lift') {
      g.toast('Walk to the lift on the south wall. Look for LIFT on your map.');
      return;
    }
    page(inside().name + '   /   ' + levels.floor + 'F', 'Elevator', 'lift');
    const goal = career.tracked();
    const dest = goal && routes.destination(goal.target);
    const wanted = dest?.site === inside() && dest.floor ? dest.floor : 1;
    ['Street lobby', ...upstairs[inside().type]].forEach((name, i) => {
      const floor = i + 1;
      const now = levels.floor === floor;
      const label = floor === 1 ? 'B at the doorway to leave' : levelsList(inside().type, floor);
      button(
        floor + 'F    ·    ' + name,
        () => {
          close();
          levels.go(floor);
          g.toast(inside().name + ' / ' + name);
        },
        label + (dest && wanted === floor ? '   ·   Tracked stop' : ''),
        now ? 'You are here' : null,
      ).dataset.floor = floor;
    });
  }
  function levelsList(type, floor) {
    return Object.entries(cast)
      .filter(([id]) => {
        const d = routes.destination(id);
        return d.site.type === type && d.floor === floor;
      })
      .map(([, person]) => person.name.split(' ')[0])
      .join('  ·  ');
  }
  function speaker(id) {
    return cast[id]?.name || routes.destination(id).label;
  }
  function topic(q, id) {
    const step = career.goal(q),
      i = career.position(q);
    talking = id;
    const last = i === q.steps.length - 1;
    page(
      q.title + '    /    ' + (i + 1) + ' of ' + q.steps.length + '    ·    $' + g.cash(),
      step.title || speaker(id),
      'scene',
    );
    add('small', speaker(id) + (cast[id] ? '    /    ' + cast[id].role : ''), 'credit');
    add('p', speak(step.line, career.context()));
    if (last && q === satin) {
      add(
        'p',
        'Final decision   /   Rep ' +
          career.state.rep +
          '   ·   Trust   ' +
          castIds.map((k) => artists[k].name.split(' ')[0] + ' ' + career.state.trust[k]).join('  ·  '),
        'stamp',
      );
    }
    step.choices.forEach((choice, n) => {
      const effect = [
        choice.cash && money(choice.cash),
        choice.rep && (choice.rep > 0 ? '+' : '') + choice.rep + ' rep',
      ]
        .filter(Boolean)
        .join('  ·  ');
      button(
        choice.label,
        () => {
          const result = career.choose(q.id, i, n, id);
          if (!result) return;
          page(
            result.completed ? 'STORY COMPLETE    /    ' + q.title : speaker(id),
            result.ending?.title || q.title,
            'scene',
          );
          add('p', result.reply);
          add('p', result.receipt, 'stamp');
          if (result.ending) {
            const fate = fates[result.ending.code];
            add('p', result.ending.text);
            add(
              'p',
              fate.label +
                '   /   ' +
                money(fate.film) +
                ' per film chapter   ·   ' +
                (result.ending.code === 'out' ? 'Bookings closed' : money(fate.show) + ' per paid show'),
              'fine',
            );
          }
          next();
        },
        effect,
        career.reason(choice),
      ).dataset.choice = n;
    });
    secondary(id);
  }
  function secondary(id) {
    if (artists[id] && atClub()) {
      button(
        'Spend time with ' + artists[id].name.split(' ')[0],
        () => meet(id),
        'Talk one on one or ask for a private dance.',
      ).dataset.private = id;
    }
    if (id.includes(':'))
      button(
        'Other business',
        () => {
          close();
          life.interact();
        },
        '',
        null,
        'subtle',
      );
    if (artists[id] && career.state.stars[id] && !career.state.charms[id]) {
      button(
        'Compare notes on the show',
        () => {
          const receipt = career.connect(id);
          page('AFTER THE SHOW', speaker(id), 'scene');
          add(
            'p',
            {
              ruby: 'You caught the blue thread on the fan. I left it there so you’d know which side I turn to.',
              pearl: 'The bass player’s my brother. When you brought him up, I could hear him singing along.',
              kit: 'Next time, watch me tap my heel. That’s the downbeat. You’ll see it before you hear it.',
            }[id],
          );
          add('p', receipt, 'stamp');
          next();
        },
        '',
        null,
        'subtle',
      );
    }
  }
  function proposals(message) {
    page('Green Room   /   Crew fund   ·   $' + career.state.fund, 'The locker', 'booking');
    if (message) add('p', message, 'stamp');
    add(
      'p',
      'Each dancer has left a proposal in her locker. The crew votes to release $' +
        projectCost +
        ' per project after you book that artist and earn 45 trust. A benefit show raises $36.',
    );
    for (const [id, project] of Object.entries(projects)) {
      const reason = career.projectReason(id);
      button(
        artists[id].name + '   ·   ' + project.name,
        () => {
          const receipt = career.invest(id);
          if (receipt) proposals(project.note + '  ' + receipt);
        },
        project.effect,
        reason ? reason + '   /   ' + project.effect : null,
      ).dataset.project = id;
    }
    button('View the books', () => book('room'), '', null, 'subtle');
  }
  function interact() {
    const id = routes.near();
    if (!id) {
      const dancer = levels.nearbyDancer();
      if (dancer) {
        meet(dancer);
        return true;
      }
      if (levels.floor > 1) {
        g.toast('Approach a name or a fixture on the map. Press E to interact.');
        return true;
      }
      return false;
    }
    if (id === 'lift') {
      useLift();
      return true;
    }
    if (id === 'console') {
      stage.open();
      return true;
    }
    if (id === 'locker') {
      proposals();
      return true;
    }
    const options = stories.filter((q) => career.goal(q)?.target === id);
    if (options.length === 1) {
      topic(options[0], id);
      return true;
    }
    if (!options.length && id.includes(':')) return false;
    talking = id;
    const person = cast[id];
    page(person?.role || routes.address(id), speaker(id), 'scene');
    const wrapped = stories.find((q) => career.done(q) && q.steps[0].target === id);
    add('p', wrapped ? speak(wrapped.thanks, career.context()) : person?.story || props[id]);
    for (const q of options) {
      button(
        q.title,
        () => topic(q, id),
        q.id === career.state.tracked ? 'Tracked story' : career.goal(q).task,
      ).dataset.topic = q.id;
    }
    if (id === 'bartender') button('Check the books', () => book('room'));
    secondary(id);
    return true;
  }
  function update() {
    const title = career.state.tracked === 'bill' ? 'Show console' : tracked()?.title;
    routes.update(title);
    const label = 'Q · JOURNAL    /    LV ' + (rankOf(career.state.xp) + 1);
    if (toggle.textContent !== label) toggle.textContent = label;
    entry.hidden = !atClub();
    if (job()) return;
    const near = routes.near();
    const dancer = !near && levels.nearbyDancer();
    if (dancer) g.prompt('E · Meet ' + artists[dancer].name);
    else if (near === 'lift') g.prompt('E · Choose a floor');
    else if (levels.floor > 1) {
      g.prompt(near ? 'E · ' + speaker(near) : 'E · Interact near a name on the map');
    } else if (near && stories.some((q) => career.goal(q)?.target === near)) {
      g.prompt('E · ' + speaker(near) + '   /   Story available');
    }
  }

  function restoreCamera() {
    cutaway = false;
    g.avatar.visible = !g.inCar();
    g.camera.userData.focusDistance = 0;
    g.camera.fov = 52;
    g.camera.updateProjectionMatrix();
    g.setAngle(g.angle());
  }
  function present(dt) {
    const show = stage.active;
    const motion = reduced.matches;
    if (lounge.present(dt, motion)) return;
    if (!motion && !inside() && talking?.startsWith('guest:')) life.animateConversation(dt, talking);
    levels.update(dt, {
      goal: goalId(),
      show: show && { ...show, reduced: motion },
      talking,
      reduced: motion,
    });
    const actor = talking && levels.targets.find((t) => t.id === talking && t.model);
    if (!actor && !show) {
      if (cutaway) restoreCamera();
      return;
    }
    cutaway = true;
    g.avatar.visible = false;
    const camera = g.camera;
    if (show) {
      camera.userData.focusDistance = 0;
      levels.frameShow(camera);
      return;
    }
    // A fixed eye-level reverse angle keeps the speaker in the open portion
    // of the frame and prevents the player model from covering their face.
    const p = g.avatar.position,
      x = actor.x,
      z = actor.z;
    const bias = actor.id === 'booker' ? 0.2 : 0;
    const yaw = Math.atan2(p.x - x, p.z - z) + bias,
      dx = Math.sin(yaw),
      dz = Math.cos(yaw);
    const wide = innerWidth > 780;
    const distance = wide ? 3.35 : 3.8;
    camera.userData.focusDistance = distance * 0.97;
    const offset = wide ? distance * Math.min(0.33, 0.135 * camera.aspect) : 0;
    camera.position.set(x + distance * dx, 102.8, z + distance * dz);
    camera.lookAt(x + dz * offset, wide ? 102.38 : 102.11, z - dx * offset);
    camera.fov = wide ? 33 : 42;
    camera.updateProjectionMatrix();
  }
  return {
    open,
    update,
    interact,
    present,
    invite,
    goalId,
    useLift,
    mark: routes.mark,
    get show() {
      return lounge.show || stage.active;
    },
    begin() {
      if (!career.done(satin)) career.track('satin');
      else if (!career.canBook()) career.track('bill');
      g.toast(career.position(satin) ? 'Welcome back to the Satin Room.' : 'Walk forward to Sal · E to talk');
    },
    reset(fresh) {
      close();
      if (fresh) career.reset();
    },
  };
}
