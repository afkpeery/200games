import * as T from './three.js';
import { duel, obstacles } from './duel.mjs';
import { controls } from './controls.js';
import { buildFoundry } from './foundry.js';
import { createMarker } from './marker.js';
import { createOpponent } from './opponent.js';
import { createSound } from './sound.js';
import { createPaint, drawMap } from './paint.js';

const $ = (id) => document.getElementById(id),
  canvas = $('game');
const { clamp, damp } = T.MathUtils;
let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: true });
} catch {
  $('headline').textContent = '3D arena unavailable';
  $('graphics-help').hidden = false;
  $('message').hidden = $('start').hidden = true;
  $('status').textContent = '3D GRAPHICS REQUIRED';
  for (const control of document.querySelectorAll('button,select,.choices')) control.hidden = true;
}
if (renderer) initializeArena(renderer);

function initializeArena(renderer) {
  const sound = createSound();
  const game = duel({ shot, impact, win });
  const { p1, p2 } = game;
  const input = controls(game, canvas, pause);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer:coarse)');
  const stacked = matchMedia('(max-aspect-ratio: 5/4)');
  const radar = $('radar').getContext('2d');
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(68, 1, 0.18, 160);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.autoClear = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  const foundry = buildFoundry(scene, obstacles);
  const paint = createPaint(scene);
  const players = [p1, p2].map((p, i) => {
    const actor = createOpponent(p.color);
    scene.add(actor.root);
    const view = $(i ? 'ghost' : 'viper');
    return {
      p,
      actor,
      view,
      sight: view.querySelector('.sight'),
      marker: i ? null : createMarker(p.color),
      speed: 0,
      strafe: 0,
      turn: 0,
    };
  });
  let width,
    height,
    needsRender = true,
    soundOn = false,
    zoom = 0,
    look = 0;
  function resize() {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    renderer.setSize(width, height, false);
    needsRender = true;
  }
  new ResizeObserver(resize).observe($('arena'));

  function hud() {
    for (const [p, id] of [
      [p1, 'hp1'],
      [p2, 'hp2'],
    ]) {
      $(id).innerHTML = Array.from(
        { length: 3 },
        (_, i) => '<i class="' + (i >= p.hp ? 'off' : '') + '"></i>',
      ).join('');
      $(id).setAttribute('aria-label', p.hp + ' hits left');
    }
    $('score').textContent = p1.score + ' : ' + p2.score;
    $('round').textContent = 'ROUND ' + game.round;
  }
  function help() {
    const items =
      game.mode === 'local'
        ? [
            ['W A S D', 'Viper'],
            ['Space', 'Fire'],
            ['↑ ← ↓ →', 'Ghost'],
            ['Enter', 'Fire'],
            ['Esc', 'Pause'],
          ]
        : coarse.matches
          ? [['Touch', 'Move & fire · Automatic aim']]
          : [
              ['W A S D', 'Move'],
              ['Mouse', 'Aim'],
              ['Click / Space', 'Fire'],
              ['Right click', 'Focus'],
              ['Esc', 'Pause'],
            ];
    $('help').replaceChildren(
      ...items.map(([binding, action]) => {
        const row = document.createElement('div'),
          key = document.createElement('kbd');
        key.textContent = binding;
        row.append(key, action);
        return row;
      }),
    );
  }
  coarse.addEventListener('change', help);
  function overlay(tag, title, emphasis, message, label) {
    document.body.dataset.state = game.state;
    $('status').textContent = tag;
    $('tag').textContent = tag;
    const em = document.createElement('em');
    em.textContent = emphasis;
    $('headline').replaceChildren(title, document.createElement('br'), em);
    $('message').textContent = message;
    $('start').firstElementChild.textContent = label;
    $('overlay').classList.remove('hidden');
    input.clear();
    needsRender = true;
  }
  function setMode(mode) {
    game.reset(mode);
    document.body.dataset.mode = mode;
    for (const id of ['ai', 'local']) $(id).setAttribute('aria-pressed', String(id === mode));
    $('difficulty').disabled = mode === 'local';
    paint.clear();
    zoom = look = 0;
    for (const { actor, marker } of players) {
      actor.reset();
      marker?.reset();
    }
    hud();
    help();
    overlay(
      'FIRST-PERSON PAINTBALL',
      'LEAVE YOUR',
      'MARK.',
      'Three hits to eliminate. First to three rounds wins.',
      'ENTER THE ARENA',
    );
  }
  function start(event) {
    if (game.state === 'playing') return;
    if (game.state !== 'paused') {
      zoom = look = 0;
      paint.clear();
      for (const v of players) {
        v.speed = v.turn = v.strafe = 0;
        v.marker?.reset();
        v.actor.reset();
        v.view.classList.remove('tag', 'hit', 'fire');
      }
    }
    if (game.mode === 'local') players[1].marker ??= createMarker(p2.color);
    game.start();
    input.begin(event);
    document.body.dataset.state = game.state;
    $('overlay').classList.add('hidden');
    $('status').textContent = 'DUEL IN PROGRESS';
    sound.resume();
    hud();
    last = performance.now();
    needsRender = true;
  }
  function pause() {
    if (game.state === 'paused') {
      start();
      return;
    }
    if (game.state !== 'playing') return;
    game.pause();
    sound.pause();
    overlay(
      'ROUND ' + game.round + '   /   ' + p1.score + ' : ' + p2.score,
      'DUEL',
      'PAUSED.',
      'Resume from the same position or start a new match.',
      'RESUME DUEL',
    );
    $('start').focus({ preventScroll: true });
  }
  $('ai').onclick = () => setMode('ai');
  $('local').onclick = () => setMode('local');
  $('start').onclick = start;
  $('restart').onclick = () => setMode(game.mode);
  $('pause').onclick = pause;
  $('sound').onclick = () => {
    soundOn = !soundOn;
    sound.enable(soundOn);
    if (soundOn) sound.tag();
    $('sound').setAttribute('aria-pressed', String(soundOn));
    $('sound').setAttribute('aria-label', soundOn ? 'Turn sound off' : 'Turn sound on');
  };
  $('screen').hidden = !document.fullscreenEnabled;
  $('screen').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      $('screen').hidden = true;
    }
  };
  document.addEventListener('fullscreenchange', () => {
    $('screen').setAttribute('aria-pressed', String(!!document.fullscreenElement));
    $('screen').setAttribute(
      'aria-label',
      document.fullscreenElement ? 'Exit full screen' : 'Enter full screen',
    );
    resize();
  });
  canvas.addEventListener('webglcontextlost', () => {
    if (game.state === 'playing') pause();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    renderer.shadowMap.needsUpdate = needsRender = true;
  });

  function flash(view, name) {
    view.classList.remove(name);
    void view.offsetWidth;
    view.classList.add(name);
  }
  function spatial(point) {
    if (game.mode === 'local') return [point.x / 12, 0];
    const x = point.x - p1.x,
      z = point.z - p1.z;
    const distance = Math.hypot(x, z);
    return [(z * Math.sin(p1.angle) - x * Math.cos(p1.angle)) / Math.max(0.1, distance), distance];
  }
  function shot(b) {
    const v = players[b.owner === p1 ? 0 : 1];
    v.marker?.kick();
    v.actor.kick();
    if (b.owner === p1 || game.mode === 'local') flash(v.view, 'fire');
    sound.shot(...spatial(b.owner));
  }
  function impact(b, enemy) {
    paint.impact(b, enemy);
    sound.impact(...spatial(b));
    if (!enemy) return;
    const index = enemy === p1 ? 0 : 1;
    players[index].actor.hit();
    flash(players[index].view, 'hit');
    flash(players[1 - index].view, 'tag');
    sound.tag(enemy === p1);
    hud();
  }
  function win(winner) {
    const match = game.state === 'match';
    hud();
    sound.round(match);
    overlay(
      match ? 'MATCH COMPLETE' : 'ROUND ' + game.round + ' COMPLETE',
      winner.name.toUpperCase() + ' TAKES',
      match ? 'THE MATCH.' : 'THE ROUND.',
      'Viper  ' + p1.score + '   –   ' + p2.score + '  Ghost',
      match ? 'PLAY AGAIN' : 'NEXT ROUND',
    );
  }

  // Frame the actual field and equipment on the title screen. This pose
  // never changes the spawns in the simulation.
  function titleView() {
    const aspect = width / height;
    camera.aspect = aspect;
    camera.fov = aspect < 1 ? 68 : 58;
    camera.updateProjectionMatrix();
    camera.position.set(-2.4, aspect < 0.8 ? 1.06 : 1.25, 4.25);
    camera.rotation.set(aspect < 0.8 ? -0.11 : -0.04, 0, 0);
    players[0].actor.root.visible = false;
    const ghost = players[1].actor;
    ghost.root.visible = true;
    ghost.root.position.set(-2.4 + Math.min(2.12, 0.74 * aspect), 0, 1.56);
    ghost.root.rotation.y = -0.91;
    ghost.update({ reduced: true });
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, width, height);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    players[0].marker.render(renderer, { aspect, dt: 0, time: 0, reduced: true });
  }
  function fieldView(i, x, y, w, h, dt) {
    const v = players[i],
      p = v.p,
      other = players[1 - i];
    v.actor.root.visible = false;
    other.actor.root.visible = Math.hypot(p.x - other.p.x, p.z - other.p.z) > 0.35;
    const aspect = w / h;
    const fov = 68 + clamp((1.3 - aspect) * 22, 0, 21) - 22 * zoom;
    camera.aspect = aspect;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.position.set(p.x, 1.28, p.z);
    // The barrel stays level as in the overhead game. Project its line onto
    // the screen even during a vertical glance, so the sight always tells the truth.
    const pitch = i === 0 ? look : 0;
    camera.rotation.set(-pitch, p.angle - Math.PI, 0, 'YXZ');
    const sightOffset = -Math.tan(pitch) / Math.tan((fov * Math.PI) / 360);
    v.sight.style.top = 50 + 50 * sightOffset + '%';
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    v.marker.render(renderer, {
      aspect,
      dt,
      time: game.time,
      speed: v.speed,
      strafe: v.strafe,
      turn: v.turn,
      aim: zoom,
      sightOffset,
      reduced: reduced.matches,
    });
  }
  function render(dt) {
    if (game.state === 'ready') {
      titleView();
      return;
    }
    for (const { actor, p } of players) {
      actor.root.position.set(p.x, 0, p.z);
      actor.root.rotation.y = p.angle;
    }
    if (game.mode === 'local') {
      renderer.setScissorTest(true);
      const w = stacked.matches ? width : Math.floor(width / 2);
      const h = stacked.matches ? Math.floor(height / 2) : height;
      fieldView(0, 0, height - h, w, h, dt);
      fieldView(
        1,
        stacked.matches ? 0 : w,
        0,
        stacked.matches ? width : width - w,
        stacked.matches ? height - h : height,
        dt,
      );
      renderer.setScissorTest(false);
    } else fieldView(0, 0, 0, width, height, dt);
    drawMap(radar, game);
  }
  function step(dt) {
    const u = input.read(dt, zoom);
    zoom = damp(zoom, Number(u.focus), 22, dt);
    look = damp(clamp(look + u.look, -0.23, 0.23), 0, zoom > 0.1 ? 16 : 3, dt);
    for (const v of players) {
      v.x = v.p.x;
      v.z = v.p.z;
      v.angle = v.p.angle;
    }
    game.step(dt, u.held, { fire: u.fire, turn: u.turn, auto: u.auto, level: Number($('difficulty').value) });
    for (const v of players) {
      const { p, actor } = v;
      const dx = (p.x - v.x) / Math.max(0.0001, dt * 5),
        dz = (p.z - v.z) / Math.max(0.0001, dt * 5);
      v.speed = Math.hypot(dx, dz);
      v.strafe = -dx * Math.cos(p.angle) + dz * Math.sin(p.angle);
      v.turn = clamp(Math.sin(v.angle - p.angle) / Math.max(0.001, dt * 4), -1, 1);
      const forward = dx * Math.sin(p.angle) + dz * Math.cos(p.angle);
      if (p === p2 || game.mode === 'local')
        actor.update({ dt, time: game.time, forward, strafe: v.strafe, reduced: reduced.matches });
    }
    // Avoid freezing the final burst against the defeated player's mask.
    if (game.state === 'playing') paint.update(game.bullets, dt);
    else paint.clear();
  }
  let last = performance.now(),
    slowFrames = 0,
    simplified = false;
  function loop(now) {
    requestAnimationFrame(loop);
    const frameMs = Math.max(0, now - last);
    last = now;
    const active = game.state === 'playing';
    if (!active && !needsRender) return;
    if (active && !simplified) {
      slowFrames = frameMs > 40 ? slowFrames + 1 : 0;
      if (slowFrames >= 10) {
        const ratio = renderer.getPixelRatio();
        if (ratio > 0.65) renderer.setPixelRatio(Math.max(0.65, ratio * 0.8));
        else {
          foundry.simplify();
          renderer.shadowMap.enabled = false;
          simplified = true;
        }
        slowFrames = 0;
      }
    }
    const dt = active ? Math.min(frameMs / 1000, 0.05) : 0;
    if (active) step(dt);
    render(dt);
    needsRender = false;
  }
  setMode('ai');
  resize();
  requestAnimationFrame(loop);
}
