import { Group } from 'three';
import { artists, castIds } from './career.js';
import { COMPANY } from './revue.js';
import { createSoloRoom } from './solo-room.js';
import { createSoloPerformer } from './solo-performer.js';
import { conversations, createSession } from './solo-session.js';

// One small set shared between both club floors. Only the selected performer
// is visible. Keep the original room and player at their exact coordinates.
export function createLounge(g, levels, { panel, page, button, add }) {
  const root = new Group();
  root.name = 'The Satin Room · private lounge';
  root.position.y = 100;
  root.visible = false;
  g.scene.add(root);
  const actors = new Map();
  let session = null,
    lights,
    clock = 0,
    meter,
    reaction,
    cheer,
    pause;
  function control(label, fn, cls, parent = panel) {
    return button(label, fn, '', null, cls, parent);
  }
  function meet(id = 'ruby') {
    session ??= createSession(g.playerName());
    if (!session.meet(id)) return;
    lights ??= createSoloRoom(root);
    if (!actors.has(id)) actors.set(id, createSoloPerformer(root, id));
    for (const [key, actor] of actors) actor.anchor.visible = key === id;
    levels.showRoom(false);
    root.visible = true;
    g.avatar.visible = false;
    talk();
  }
  function talk() {
    const { artist, line, topic, completed } = session.current;
    const bio = artists[artist],
      script = conversations[artist];
    page('The Satin Room  /  One on one', bio.name, 'solo-talk');
    panel.style.setProperty('--solo', bio.accent);
    const tabs = add('div', '', 'solo-cast');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Choose a dancer');
    for (const id of castIds) {
      const b = control(artists[id].name.split(' ')[0], () => meet(id), 'pick', tabs);
      b.dataset.meet = id;
      b.setAttribute('aria-pressed', String(id === artist));
    }
    panel.querySelector('h2').before(tabs);
    add('small', script.genre + '   ·   ' + bio.age, 'solo-credit');
    const speech = add('p', line, 'solo-line');
    speech.setAttribute('aria-live', 'polite');
    for (const [i, q] of script.questions.entries()) {
      const b = control(
        q[topic === i ? 2 : 0],
        () => {
          if (session.ask(i)) {
            talk();
            panel.querySelector('[data-ask="' + i + '"]').focus({ preventScroll: true });
          }
        },
        'question',
      );
      b.dataset.ask = i;
    }
    const requests = add('div', '', 'requests');
    for (const [i, style] of ['signature', 'encore'].entries()) {
      const label = i
        ? completed
          ? 'Encore'
          : 'Another dance'
        : completed
          ? 'Dance again'
          : 'Ask for a dance';
      const b = button(label, () => start(style), script.songs[i], null, 'request', requests);
      b.dataset.dance = style;
    }
  }
  function start(style) {
    const { artist } = session.current;
    const { tempo } = COMPANY.find((a) => a.id === artist);
    if (!session.dance(style, tempo)) return;
    const title = conversations[artist].songs[style === 'signature' ? 0 : 1];
    page(artists[artist].name + '   /   Private dance', title, 'solo-dance');
    const progress = add('div', '', 'solo-track');
    meter = add('div', '', '', progress);
    const heading = panel.querySelector('h2');
    heading.replaceChildren();
    add('span', title, 'song', heading);
    reaction = add('span', '', 'response', heading);
    reaction.setAttribute('role', 'status');
    const row = add('div', '', 'solo-transport');
    cheer = control(
      'Cheer',
      () => {
        if (session.cheer()) reaction.textContent = conversations[artist].cheer;
      },
      'cheer',
      row,
    );
    cheer.dataset.cheer = '';
    const music = control(
      '',
      () => {
        g.radioToggle();
        syncAudio();
      },
      'track',
      row,
    );
    function syncAudio() {
      music.textContent = g.radio() ? '♫ Music on' : '♫ Music off';
      music.setAttribute('aria-pressed', String(g.radio()));
    }
    music.dataset.music = '';
    syncAudio();
    pause = control('Pause', () => setPaused(!session.current.paused), 'hold', row);
    pause.dataset.hold = '';
    const back = control(
      'Back to chat',
      () => {
        if (session.finish()) talk();
      },
      'finish',
      row,
    );
    back.dataset.finish = '';
  }
  function setPaused(flag) {
    if (session?.current.mode !== 'dance') return;
    session.current.paused = flag;
    pause.textContent = flag ? 'Resume' : 'Pause';
    cheer.disabled = flag;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) setPaused(true);
  });
  function close() {
    if (!session) return;
    session = null;
    root.visible = false;
    levels.showRoom(true);
    g.camera.clearViewOffset();
    panel.style.removeProperty('--solo');
  }
  function frame(dancing) {
    // Keep the optical center on the performer. Shift the projection by
    // the actual dialog size, including line wraps and browser zoom.
    const camera = g.camera;
    const rect = panel.getBoundingClientRect();
    const w = innerWidth,
      h = innerHeight;
    const side = !dancing && rect.left > w * 0.34;
    const width = side ? rect.left : w,
      height = side ? h : rect.top;
    const distance = dancing ? 5.6 : 3.8;
    const center = dancing ? 1.78 : 2.17;
    const span = Math.max(
      ((dancing ? 4.12 : 2.76) * h) / Math.max(1, height),
      ((dancing ? 3.18 : 2.04) * h) / Math.max(1, width),
    );
    camera.position.set(0, 100 + center + (dancing ? 0.32 : 0.41), distance);
    camera.lookAt(0, 100 + center, 0);
    camera.userData.focusDistance = distance;
    camera.fov = (360 / Math.PI) * Math.atan(span / (2 * distance));
    camera.setViewOffset(w, h, (w - width) / 2, (h - height) / 2, w, h);
  }
  function present(dt, reduced) {
    if (!session) return false;
    if (session.tick(dt)) talk();
    const current = session.current;
    const { artist, elapsed, duration, paused, applause } = current;
    const dancing = current.mode === 'dance';
    const since = applause === null ? Infinity : elapsed - applause;
    const strength = since < 1.2 ? Math.sin((Math.PI * since) / 1.2) : 0;
    const step = paused ? 0 : dt;
    clock += step;
    if (dancing) {
      meter.style.transform = 'scaleX(' + elapsed / duration + ')';
      if (!strength && since > 1.2 && reaction.textContent) reaction.textContent = '';
    }
    actors.get(artist).update(step, { ...current, reduced, cheer: strength });
    lights(clock, artist, reduced);
    frame(dancing);
    return true;
  }
  return {
    meet,
    close,
    present,
    get show() {
      const song = session?.current;
      if (song?.mode !== 'dance') return null;
      return {
        artist: song.artist,
        style: song.style,
        phase: song.paused ? 'idle' : 'feature',
        elapsed: song.elapsed,
      };
    },
  };
}
