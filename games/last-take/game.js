import * as T from 'three';
import { Motion, checkHazard } from './movement.mjs';
import { createBacklot } from './backlot.js';
import { environment } from './environment.js';
import { enhance } from './visuals.js';
import { character as createActor, animateRunner } from './characters.js';
(() => {
  'use strict';

  // Tuning: world units are meters. A set lasts about 30 seconds at baseline speed.
  const CONFIG = {
    startSpeed: 13,
    acceleration: 0.27,
    maxSpeed: 33,
    setSeconds: 30,
    tile: 10,
    laneWidth: 2.35,
    turnWindow: 1.45,
    obstacleRate: 0.73,
    powerRate: 0.14,
    cdPoints: 5,
    vhsPoints: 25,
    boostSpeed: 1.22,
    magnetSeconds: 8,
    boostSeconds: 5,
    multiplierSeconds: 10,
    previewDistance: 112,
  };

  const SETS = [
    {
      name: 'Old West street',
      floor: 0x82664a,
      side: 0x59402b,
      fog: 0x32251e,
      accent: 0xffa04f,
      surface: 'dirt',
    },
    {
      name: 'Film noir alley',
      floor: 0x444947,
      side: 0x354746,
      fog: 0x17232a,
      accent: 0x41ffdb,
      surface: 'stone',
    },
    {
      name: 'Spaceship interior',
      floor: 0x58666d,
      side: 0x2a3840,
      fog: 0x0b2027,
      accent: 0x6cf8ff,
      surface: 'metal',
    },
    {
      name: 'Medieval castle',
      floor: 0x68615b,
      side: 0x686159,
      fog: 0x302b32,
      accent: 0xff9c56,
      surface: 'stone',
    },
    {
      name: 'Soundstage rooftop',
      floor: 0x626567,
      side: 0x40454a,
      fog: 0x273139,
      accent: 0xffc284,
      surface: 'metal',
    },
  ];

  const $ = (id) => document.getElementById(id);
  const clamp = T.MathUtils.clamp;
  const mix = T.MathUtils.lerp;
  const TAU = Math.PI * 2;
  const lanes = [-1, 0, 1];
  const motionReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const colors = { iron: 0x343c40, black: 0x141719, cream: 0xe9d5a4, danger: 0xff9d42, cyan: 0x58f6e5 };
  const scene = new T.Scene();
  scene.background = new T.Color(0x32251e);
  scene.fog = new T.FogExp2(0x32251e, 0.027);
  const camera = new T.PerspectiveCamera(56, 1, 0.08, 160);
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    $('error').hidden = false;
    for (const id of ['start', 'daily', 'backlot', 'tilt', 'mute']) $(id).hidden = true;
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.domElement.tabIndex = -1;
  $('game').append(renderer.domElement);
  const world = new T.Group();
  scene.add(world);
  const hemi = new T.HemisphereLight(0xb8d8eb, 0x563321, 1.43);
  const key = new T.DirectionalLight(0xffbc83, 2.25);
  key.position.set(-4, 8, -7);
  const rim = new T.DirectionalLight(0x5ec7d8, 1.65);
  rim.position.set(6, 4, 1);
  scene.add(hemi, key, rim);

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 0.9 ? 69 : 56;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  }
  addEventListener('resize', resize);
  resize();

  const env = environment({ scene, renderer, SETS, CONFIG, lanes, TAU, colors, mix, clamp });
  const {
    rng,
    material,
    group,
    box,
    iron,
    sign,
    batch,
    discard,
    lightStand,
    gate,
    buildFloor,
    setPiece,
    hazard,
    pickup,
    hazardTypes,
    hazardLabels,
    hazardHelp,
    powerLabels,
  } = env;
  const atmosphere = enhance({ scene, camera, renderer, hemi, key, rim, SETS, refresh: () => draw(0, true) });
  const runner = createActor(false),
    chaser = createActor(true);
  scene.add(runner.root, chaser.root);
  const lot = createBacklot({
    world,
    env,
    sets: SETS,
    $,
    camera,
    effect: lotEffect,
    clearInput,
    reduce: motionReduced,
  });
  const exploring = () => runMode === 'backlot';
  // Route generation: alternate a lateral dogleg with a return to the original heading.
  const segments = [],
    tiles = [],
    turns = [];
  const pvec = new T.Vector3();
  const routePoint = new T.Vector3();
  const lerpPos = new T.Vector3();
  const aim = new T.Vector3();
  const fogTarget = new T.Color();
  let worldRng,
    distance,
    nextTile,
    seed,
    index,
    state = 'title';
  let lane = 0,
    motor = new Motion(),
    pressure,
    grace,
    buffered;
  let cds, vhs, points, metersScore, streak, lastPickup, clock, phase, lastFoot, toast, flash, slow, speed;
  let camAngle = 0,
    wasTalking = false;
  const buffs = { magnet: 0, boost: 0, mult: 0 };
  const OBJECTIVES = [
    { key: 'cds', label: 'Collect CDs', target: 18, reward: 125 },
    { key: 'vhs', label: 'Collect VHS tapes', target: 3, reward: 250 },
    { key: 'stunts', label: 'Clear hazards with jumps or slides', target: 5, reward: 350 },
  ];
  let runMode = 'endless',
    runDay = '',
    stunts = 0,
    bestStreak = 0;
  const completedObjectives = new Set();
  function nominalDistance(t) {
    const cap = (CONFIG.maxSpeed - CONFIG.startSpeed) / CONFIG.acceleration;
    const a = Math.min(t, cap);
    return CONFIG.startSpeed * a + 0.5 * CONFIG.acceleration * a * a + Math.max(0, t - cap) * CONFIG.maxSpeed;
  }
  function setAt(s) {
    const cap = (CONFIG.maxSpeed - CONFIG.startSpeed) / CONFIG.acceleration;
    const capDistance = nominalDistance(cap);
    const seconds =
      s > capDistance
        ? cap + (s - capDistance) / CONFIG.maxSpeed
        : (Math.sqrt(CONFIG.startSpeed ** 2 + 2 * CONFIG.acceleration * Math.max(0, s)) - CONFIG.startSpeed) /
          CONFIG.acceleration;
    return Math.floor(seconds / CONFIG.setSeconds) % SETS.length;
  }
  function extendRoute(target) {
    while (segments.at(-1).end < target) {
      const prev = segments.at(-1);
      const angle = prev.angle - (prev.turn * Math.PI) / 2;
      const length =
        (prev.angle === 0 ? 6 + Math.floor(worldRng() * 3) : 6 + Math.floor(worldRng() * 4)) * CONFIG.tile;
      const q = {
        start: prev.end,
        end: prev.end + length,
        x: prev.x - Math.sin(prev.angle) * (prev.end - prev.start),
        z: prev.z - Math.cos(prev.angle) * (prev.end - prev.start),
        angle,
        turn: angle === 0 ? (worldRng() < 0.5 ? -1 : 1) : -prev.turn,
      };
      segments.push(q);
      turns.push({ s: prev.end, dir: prev.turn, done: false });
    }
  }
  function findSegment(s) {
    for (const seg of segments) if (s < seg.end) return seg;
    return segments.at(-1);
  }
  function route(s, x, out, seg = findSegment(s)) {
    const step = s - seg.start,
      sn = Math.sin(seg.angle),
      cs = Math.cos(seg.angle);
    return out.set(seg.x - sn * step + cs * x, 0, seg.z - cs * step - sn * x);
  }
  function generateTile(s) {
    const seg = findSegment(s),
      turnEnd = seg.end - s === CONFIG.tile,
      turnStart = seg.start === s && s > 0;
    const set = setAt(s),
      startsSet = set !== setAt(s - CONFIG.tile);
    const root = group(world);
    route(s, 0, root.position, seg);
    root.rotation.y = seg.angle;
    const fixed = group(root),
      dynamic = group(root);
    const r = rng((seed + Math.imul(index + 31, 16977)) >>> 0);
    const active = s >= 20 && !turnEnd && !turnStart && !startsSet;
    const kind = active && r() < CONFIG.obstacleRate ? hazardTypes[Math.floor(r() * hazardTypes.length)] : null;
    const blocked = lanes[Math.floor(r() * 3)];
    const free = kind ? lanes.filter((item) => item !== blocked) : lanes;
    const safe = free[Math.floor(r() * free.length)];
    const width = CONFIG.laneWidth;
    buildFloor(fixed, set, kind === 'gap' ? blocked : null, CONFIG.tile);
    if (turnEnd) {
      // The corner pad fills the square shared by the two perpendicular paths.
      const floor = material(SETS[set].floor, SETS[set].surface);
      box(fixed, floor, 0, -0.176, -10, 8.15, 0.34, 8.15);
      gate(fixed, set, -8.4, seg.turn);
      const barrier = box(fixed, iron, -seg.turn * 2.43, 1, -12.8, 2.72, 2, 0.42);
      barrier.rotation.y = seg.turn * 0.06;
      sign(fixed, 'DEAD END', -seg.turn * 2.43, 1.46, -12.57, 1.72, 0.24);
    } else if (!turnStart) setPiece(fixed, set, r, index);
    if (startsSet) gate(fixed, set, -0.4);
    if (s === 0) {
      sign(fixed, 'LAST TAKE  /  BACKLOT', 0, 3.75, -7.6, 6.04, 0.54);
      lightStand(fixed, 4.11, -6.5, 2.43);
      env.shaft(fixed, 3.37, 1.21, -6.4, 0.35);
    }
    batch(fixed);
    const threat = kind ? hazard(kind, dynamic, blocked * width, -5) : null;
    if (threat) Object.assign(threat, { s: s + 5, lane: blocked });
    const pickups = [];
    if (!turnEnd && !turnStart && s >= 0) {
      const arc = kind === 'gap' || kind === 'cable' || kind === 'stand';
      for (let n = 0; n < 4; n++) {
        const z = 2 + n * 1.69;
        pickups.push(pickup('cd', dynamic, safe * width, 1.06, -z, s + z));
      }
      if (arc || r() < 0.14) {
        const risky = arc ? blocked : lanes.find((l) => l !== safe && (!kind || l !== blocked));
        const z = arc ? 5 : 7.2;
        pickups.push(pickup('vhs', dynamic, risky * width, arc ? 2.8 : 2.44, -z, s + z));
      }
      if (active && r() < CONFIG.powerRate) {
        const choice = ['magnet', 'boost', 'mult'][Math.floor(r() * 3)];
        pickups.push(pickup(choice, dynamic, safe * width, 1.22, -8.65, s + 8.65));
      }
    }
    tiles.push({ root, s, threat, pickups });
    index++;
  }
  function prepareWorld() {
    extendRoute(distance + CONFIG.previewDistance + CONFIG.tile);
    while (nextTile < distance + CONFIG.previewDistance) {
      generateTile(nextTile);
      nextTile += CONFIG.tile;
    }
    while (tiles[0]?.s < distance - 34) discard(tiles.shift().root);
    while (segments.length > 2 && segments[0].end < distance - 40) segments.shift();
    while (turns[0]?.s < distance - 15) turns.shift();
  }

  // Synthesized industrial percussion, bass, and surface foley.
  const audio = { ctx: null, master: null, noise: null, muted: false, beat: 0, next: 0 };
  function audioStart() {
    if (!audio.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      audio.ctx = new AudioContext();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = audio.muted ? 0 : 0.43;
      const limiter = audio.ctx.createDynamicsCompressor();
      audio.master.connect(limiter).connect(audio.ctx.destination);
      const count = audio.ctx.sampleRate;
      audio.noise = audio.ctx.createBuffer(1, count, count);
      const samples = audio.noise.getChannelData(0);
      const random = rng(464);
      for (let i = 0; i < count; i++) samples[i] = random() * 2 - 1;
    }
    audio.ctx.resume().catch(() => {});
    audio.next = audio.ctx.currentTime + 0.05;
  }
  function tone(at, f0, f1, len, volume, type = 'sine') {
    if (!audio.ctx || audio.muted) return;
    const osc = audio.ctx.createOscillator(),
      envelope = audio.ctx.createGain();
    const filter = audio.ctx.createBiquadFilter();
    filter.frequency.value = type === 'sawtooth' ? 488 : 2400;
    osc.type = type;
    osc.frequency.setValueAtTime(f0, at);
    osc.frequency.exponentialRampToValueAtTime(f1, at + len);
    envelope.gain.setValueAtTime(0.001, at);
    envelope.gain.exponentialRampToValueAtTime(volume, at + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.001, at + len);
    osc.connect(filter).connect(envelope).connect(audio.master);
    osc.start(at);
    osc.stop(at + len + 0.01);
  }
  function noise(at, freq, len, volume, kind = 'bandpass') {
    if (!audio.ctx || audio.muted) return;
    const source = audio.ctx.createBufferSource(),
      eq = audio.ctx.createBiquadFilter(),
      env = audio.ctx.createGain();
    source.buffer = audio.noise;
    eq.type = kind;
    eq.frequency.value = freq;
    eq.Q.value = 0.83;
    env.gain.setValueAtTime(volume, at);
    env.gain.exponentialRampToValueAtTime(0.001, at + len);
    source.connect(eq).connect(env).connect(audio.master);
    source.start(at);
    source.stop(at + len);
  }
  function sound(name) {
    if (!audio.ctx) return;
    const t = audio.ctx.currentTime;
    if (name === 'cd') tone(t, 680 + (streak % 8) * 40, 875 + (streak % 8) * 40, 0.075, 0.07, 'triangle');
    if (name === 'vhs' || name === 'streak' || name === 'power') {
      [440, 554, 660, 880].forEach((n, i) => tone(t + i * 0.046, n, n * 1.006, 0.22, 0.11, 'triangle'));
      if (name === 'power') tone(t, 80, 740, 0.36, 0.18, 'sawtooth');
    }
    if (name === 'jump' || name === 'turn') tone(t, 185, 49, 0.24, 0.08, 'sawtooth');
    if (name === 'hit' || name === 'death') {
      noise(t, 420, 0.27, 0.33);
      tone(t, 92, 22, 0.43, 0.48, 'triangle');
    }
    if (name === 'step') {
      const type = SETS[tileSet(distance)].surface;
      noise(t, type === 'metal' ? 2150 : type === 'dirt' ? 720 : 1280, 0.083, type === 'metal' ? 0.16 : 0.22);
      tone(t, type === 'metal' ? 173 : 98, 52, 0.081, 0.087, 'triangle');
    }
  }
  function quietOnSet() {
    if (audio.muted || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') return;
    const line = new SpeechSynthesisUtterance('Quiet on set!');
    line.lang = 'en-US';
    line.rate = 0.82;
    line.pitch = 0.69;
    line.volume = 0.25;
    speechSynthesis.speak(line);
  }
  function music() {
    if (!audio.ctx || audio.ctx.state !== 'running') return;
    const now = audio.ctx.currentTime;
    if (audio.next < now) audio.next = now + 0.015;
    while (audio.next < now + 0.11) {
      const beat = audio.beat++ % 16,
        t = audio.next;
      audio.next += 60 / (92 + speed * 2.3) / 4;
      if (beat === 0 || beat === 6 || beat === 8 || beat === 10) tone(t, 112, 38, 0.17, 0.37);
      if (beat === 4 || beat === 12) {
        noise(t, 1590, 0.14, 0.3);
        tone(t, 180, 83, 0.084, 0.1, 'triangle');
      }
      if (beat % 2 === 0 || speed > 25) noise(t, 6900, 0.052, beat % 4 ? 0.07 : 0.12, 'highpass');
      if (beat % 2 === 0) {
        const riff = [55, 55, 55, 65.4, 55, 49, 58.3, 49];
        const pitch = riff[beat / 2];
        tone(t, pitch, pitch * 0.995, 0.18, 0.155, 'sawtooth');
        tone(t, pitch * 1.5, pitch * 1.49, 0.13, 0.06, 'square');
      }
    }
  }

  // Game state, collision resolution, score and personal leaderboard.
  const dustRandom = rng(162);
  const dustCount = motionReduced ? 38 : 125;
  const dustData = Array.from({ length: dustCount }, () => [dustRandom(), dustRandom(), dustRandom()]);
  const dustGeo = new T.BufferGeometry();
  const dustPositions = new Float32Array(dustCount * 3);
  dustGeo.setAttribute('position', new T.BufferAttribute(dustPositions, 3));
  const dustMat = new T.PointsMaterial({
    color: 0xffb879,
    size: 0.063,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const dust = new T.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  scene.add(dust);
  const todayFormat = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const dailyLabel = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
  });
  function dailySeed(day) {
    let hash = 2166136261;
    for (const digit of 'last-take:' + day) hash = Math.imul(hash ^ digit.charCodeAt(0), 16777619);
    return hash >>> 0;
  }
  function rankRecords(records) {
    return records.sort((a, b) => b.distance - a.distance || b.score - a.score).slice(0, 5);
  }
  function readRecords(key) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(saved))
        return rankRecords(saved.filter((row) => Number.isFinite(row?.distance) && Number.isFinite(row?.score)));
    } catch {
      /* Storage can be unavailable in private or file contexts. */
    }
    return [];
  }
  const endlessKey = 'last-take.records';
  let scoreHistory = readRecords(endlessKey);
  const dailyHistory = new Map();
  function getDailyRecords(day) {
    if (!dailyHistory.has(day)) dailyHistory.set(day, readRecords(endlessKey + '.daily.' + day));
    return dailyHistory.get(day);
  }
  function refreshDailyInfo() {
    const now = new Date();
    const records = getDailyRecords(todayFormat.format(now));
    $('daily-info').textContent =
      'Daily route · ' +
      dailyLabel.format(now) +
      (records.length ? ' · Best ' + records[0].distance.toLocaleString() + ' m' : '');
  }
  const fullScore = () => Math.floor(metersScore + points);
  function lotEffect(stage, cut) {
    if (!audio.ctx) return;
    const t = audio.ctx.currentTime;
    if (stage === 1 || (stage === 4 && cut === 'rain')) {
      noise(t, 2400, 1.7, 0.14);
      noise(t + 0.19, 158, 1.37, 0.23, 'lowpass');
    } else if (stage === 2 || stage === 4) {
      for (let i = 0; i < 3; i++) tone(t + i * 0.31, 827, 805, 0.19, 0.12);
    } else sound('vhs');
  }

  function show(next) {
    state = next;
    $('title').hidden = next !== 'title';
    $('paused').hidden = next !== 'paused';
    $('death').hidden = next !== 'death';
    if (next !== 'running') clearInput();
    $('hud').hidden = exploring() || next === 'title' || next === 'death';
    $('pause').hidden = next !== 'running';
    $('lane-buttons').hidden = exploring() || next !== 'running';
    $('lot').hidden = !exploring() || next !== 'running';
    $('pause-mode').textContent = exploring() ? 'Backlot · Free roam' : 'Backlot Runner';
    $('lot-guide').hidden = !exploring();
    $('finish').textContent = exploring() ? 'Main menu' : 'End run';
    if (next !== 'running') $('cue').textContent = '';
    if (next === 'title') refreshDailyInfo();
  }
  function reset(play, mode = runMode, day = runDay) {
    for (const tile of tiles) discard(tile.root);
    tiles.length = segments.length = turns.length = 0;
    runMode = mode;
    runDay = day;
    seed = play && runMode === 'daily' ? dailySeed(runDay) : (Math.random() * 4294967296) >>> 0;
    worldRng = rng(seed);
    segments.push({ start: 0, end: 70, x: 0, z: 0, angle: 0, turn: worldRng() < 0.5 ? -1 : 1 });
    distance = clock = phase = points = metersScore = cds = vhs = streak = flash = slow = 0;
    stunts = bestStreak = 0;
    completedObjectives.clear();
    speed = CONFIG.startSpeed;
    lastPickup = lastFoot = -10;
    lane = grace = 0;
    motor = new Motion();
    clearInput();
    pressure = 0.24;
    bufferClear();
    toast = { text: '', time: 0 };
    camAngle = 0;
    for (const key of Object.keys(buffs)) buffs[key] = 0;
    nextTile = -10;
    index = 0;
    lot.open(exploring());
    if (exploring()) {
      segments[0].end = 100;
      distance = lot.spawn();
      speed = 0;
    } else prepareWorld();
    $('mode').hidden = runMode !== 'daily';
    updateObjectiveHud();
    show(play ? 'running' : 'title');
    camera.position.set(0, 3.75, 6.8);
    if (play) {
      audioStart();
      audio.beat = 0;
      if (!exploring()) {
        notify('ACTION', 1.2);
        quietOnSet();
      }
      renderer.domElement.focus({ preventScroll: true });
    }
    draw(0, true);
  }
  function bufferClear() {
    buffered = { dir: 0, target: null };
  }
  function notify(text, time = 1.1) {
    toast = { text, time };
  }
  function objectiveProgress(key) {
    return { cds, vhs, stunts }[key];
  }
  function updateObjectiveHud() {
    const next = OBJECTIVES.find((item) => !completedObjectives.has(item.key));
    $('objective').textContent = next
      ? next.label + ' · ' + objectiveProgress(next.key) + ' / ' + next.target
      : 'All stunt objectives complete';
  }
  function checkObjective(key) {
    const objective = OBJECTIVES.find((item) => item.key === key);
    if (objectiveProgress(key) < objective.target || completedObjectives.has(key)) {
      updateObjectiveHud();
      return;
    }
    completedObjectives.add(key);
    points += objective.reward;
    notify('OBJECTIVE COMPLETE · +' + objective.reward, 1.65);
    sound('streak');
    updateObjectiveHud();
  }
  function die(reason) {
    if (state !== 'running' && state !== 'paused') return;
    sound('death');
    const daily = runMode === 'daily';
    const row = { distance: Math.floor(distance), score: fullScore() };
    const records = rankRecords([...(daily ? getDailyRecords(runDay) : scoreHistory), row]);
    if (daily) dailyHistory.set(runDay, records);
    else scoreHistory = records;
    try {
      localStorage.setItem(daily ? endlessKey + '.daily.' + runDay : endlessKey, JSON.stringify(records));
    } catch {}
    $('result').textContent = reason + ' · ' + row.distance + ' m · ' + row.score.toLocaleString() + ' points';
    $('run-stats').textContent =
      'Best streak ' +
      bestStreak +
      ' · Clean stunts ' +
      stunts +
      ' · Objectives ' +
      completedObjectives.size +
      '/' +
      OBJECTIVES.length;
    $('board-label').textContent = daily
      ? 'Daily best distances · this browser'
      : 'Endless best distances · this browser';
    $('records').replaceChildren(
      ...records.map((record, i) => {
        const li = document.createElement('li'),
          left = document.createElement('span'),
          right = document.createElement('span');
        left.textContent = i + 1 + '.  ' + record.distance + ' m';
        right.textContent = record.score.toLocaleString() + ' pts';
        li.append(left, right);
        return li;
      }),
    );
    show('death');
    $('restart').focus();
  }
  function stumble(kind) {
    if (grace > 0 || buffs.boost > 0) return;
    grace = 0.74;
    pressure += 0.315;
    streak = 0;
    flash = 1;
    $('flash').classList.add('hit');
    slow = motionReduced ? 0 : 0.18;
    sound('hit');
    notify(hazardLabels[kind] + ' · STUMBLE');
    if (pressure >= 1) die('The stunt enforcer caught you');
  }
  function collect(item) {
    item.taken = true;
    item.g.visible = false;
    if (item.kind === 'cd' || item.kind === 'vhs') {
      const isCD = item.kind === 'cd';
      if (isCD) cds++;
      else vhs++;
      points += (isCD ? CONFIG.cdPoints : CONFIG.vhsPoints) * (buffs.mult > 0 ? 2 : 1);
      streak = clock - lastPickup < 2.1 ? streak + 1 : 1;
      bestStreak = Math.max(streak, bestStreak);
      lastPickup = clock;
      sound(item.kind);
      if (streak % 8 === 0) {
        flash = 0.66;
        $('flash').classList.remove('hit');
        sound('streak');
        notify(streak + ' PICKUP STREAK');
      }
      checkObjective(isCD ? 'cds' : 'vhs');
    } else {
      buffs[item.kind] =
        CONFIG[{ magnet: 'magnetSeconds', boost: 'boostSeconds', mult: 'multiplierSeconds' }[item.kind]];
      sound('power');
      notify(powerLabels[item.kind].toUpperCase());
    }
  }
  function obstacleContact(event, at) {
    return event.kind === 'dolly' ? event.s - clamp(2.1 - (event.s - at) * 0.15, 0, 3) : event.s;
  }
  function updateTile(tile, previous, dt) {
    const { x: laneX, jump, sliding } = motor;
    const event = tile.threat;
    if (event) {
      const { body, g, kind, s } = event;
      const d = s - distance;
      const contact = obstacleContact(event, distance);
      if (kind === 'dolly') {
        g.position.z = -5 + s - contact;
        body.rotation.y = Math.sin(clock * 4) * 0.065;
      }
      if (kind === 'boom') body.rotation.z = Math.sin(clock * 4.2) * 0.24;
      if (kind === 'pyro') body.scale.y = 0.62 + Math.abs(Math.sin(clock * 16)) * 1.23;
      if (kind === 'scaffold') body.rotation.z = d < 4 ? Math.sin(clock * 37) * 0.14 : 0;
      const offset = Math.abs(motor.x - event.lane * CONFIG.laneWidth);
      const result = checkHazard(
        event,
        previous - obstacleContact(event, previous),
        distance - contact,
        offset,
        motor,
        buffs.boost > 0,
      );
      if (result === 'hit') {
        if (kind === 'gap') die('You fell through the set');
        else stumble(kind);
      } else if (result) {
        slow = motionReduced ? 0 : 0.2;
        notify(result === 'stunt' ? 'CLEAN STUNT' : 'CLOSE CALL', 0.57);
        if (result === 'stunt') {
          stunts++;
          checkObjective('stunts');
        }
      }
    }
    if (state !== 'running') return;
    for (const item of tile.pickups) {
      if (item.taken) continue;
      const z = item.s - distance;
      const characterHeight = jump + (sliding > 0 ? 0.65 : 1.16);
      const magnet = buffs.magnet > 0 && Math.abs(z) < 6.2 && Math.abs(item.g.position.x - laneX) < 5;
      if (magnet) {
        const follow = 1 - Math.exp(-dt * 13);
        item.g.position.x = mix(item.g.position.x, laneX, follow);
        item.g.position.y = mix(item.g.position.y, characterHeight, follow);
        item.g.position.z = mix(item.g.position.z, -(distance - tile.s), follow);
      } else item.g.position.y = item.y + Math.sin(clock * 4 + item.s) * 0.105;
      item.g.rotation.y = clock * 2.7 + item.s;
      item.g.rotation.z = Math.sin(clock * 2 + item.s) * 0.15;
      const pickupZ = magnet ? -(item.g.position.z + distance - tile.s) : z;
      if (
        Math.abs(pickupZ) < 1.08 &&
        Math.abs(item.g.position.x - laneX) < 0.72 &&
        Math.abs(item.g.position.y - characterHeight) < 0.82
      )
        collect(item);
    }
  }
  function step(realDt) {
    const dt = realDt * (slow > 0 ? 0.48 : 1);
    clock += dt;
    if (lot.talking) return;
    const launched = motor.advance(dt, ducking(), sprinting());
    if (launched === 'jump') {
      sound('jump');
      const gap = tiles.some(
        (tile) =>
          tile.threat?.kind === 'gap' &&
          tile.threat.lane === lane &&
          tile.threat.s - distance > 1 &&
          tile.threat.s - distance < speed * 0.63,
      );
      if (gap && !motionReduced) slow = 0.2;
    } else if (launched === 'slide' && audio.ctx) noise(audio.ctx.currentTime, 890, 0.3, 0.19);
    if (exploring()) {
      const dx = axis.x + Number(held('KeyD', 'ArrowRight')) - Number(held('KeyA', 'ArrowLeft'));
      const ds = axis.s + Number(held('KeyW', 'ArrowUp')) - Number(held('KeyS', 'ArrowDown'));
      distance = motor.walk(dt, dx, ds, distance, lot.blocks, 95.3);
      speed = 8 * motor.gait;
      phase += dt * (motor.gait > 0.05 ? 4 + speed * 1.24 : 0.74);
      if (speed > 1 && !motor.jump && !motor.sliding && clock - lastFoot > 0.55 - speed * 0.039) {
        lastFoot = clock;
        sound('step');
      }
      return;
    }
    slow = Math.max(0, slow - realDt);
    for (const key of Object.keys(buffs)) buffs[key] = Math.max(0, buffs[key] - dt);
    toast.time = Math.max(0, toast.time - dt);
    flash = Math.max(0, flash - realDt * 2.4);
    pressure = Math.max(0.19, pressure - dt * 0.009);
    grace = Math.max(0, grace - dt);
    speed =
      Math.min(CONFIG.maxSpeed, CONFIG.startSpeed + clock * CONFIG.acceleration) *
      (buffs.boost > 0 ? CONFIG.boostSpeed : 1) *
      (grace > 0 ? 0.82 : 1) *
      (1 + 0.14 * motor.sprint);
    const previous = distance,
      delta = speed * dt;
    distance += delta;
    metersScore += delta * (buffs.mult > 0 ? 2 : 1);
    phase += dt * (9 + speed * 0.25);
    motor.shift(dt, lane * CONFIG.laneWidth);
    const upcoming = turns.find((turn) => !turn.done);
    if (upcoming && distance >= upcoming.s) {
      if (buffered.dir !== upcoming.dir || buffered.target !== upcoming) {
        metersScore -= (distance - upcoming.s + 0.03) * (buffs.mult > 0 ? 2 : 1);
        distance = upcoming.s - 0.03;
        die('You missed the ' + (upcoming.dir < 0 ? 'left' : 'right') + ' turn');
        return;
      }
      upcoming.done = true;
      bufferClear();
      lane = 0;
      motor.x = 0;
      sound('turn');
    }
    prepareWorld();
    for (const tile of tiles) {
      if (tile.s < distance - 17 || tile.s > distance + 34) continue;
      updateTile(tile, previous, dt);
      if (state !== 'running') return;
    }
    if (tileSet(previous) !== tileSet(distance)) {
      notify(SETS[tileSet(distance)].name.toUpperCase(), 1.8);
      quietOnSet();
    }
    if (!motor.jump && !motor.sliding && clock - lastFoot > 0.31 - (speed - 13) * 0.0044) {
      lastFoot = clock;
      sound('step');
    }
    music();
  }

  function draw(dt, snap = false) {
    const { x: laneX, jump, sliding } = motor;
    const roam = exploring();
    if (wasTalking !== lot.talking) snap = true;
    wasTalking = lot.talking;
    runner.root.visible = true;
    const section = findSegment(distance);
    const set = tileSet(distance);
    route(distance, laneX, pvec, section);
    runner.root.position.copy(pvec);
    runner.root.rotation.y = roam ? motor.yaw : section.angle;
    const lean = roam || motionReduced ? 0 : clamp((laneX - lane * CONFIG.laneWidth) * 0.051, -0.1, 0.1);
    runner.root.rotation.z = mix(runner.root.rotation.z, lean, snap ? 1 : 1 - Math.exp(-dt * 23));
    const stride = roam ? (lot.talking ? 0 : motor.gait) : state === 'title' ? 0 : 1;
    animateRunner(
      runner,
      phase,
      lot.talking ? 0 : jump,
      !roam && sliding > 0,
      stride,
      roam && motor.duck && !lot.talking,
    );
    const behind = distance - mix(8.35, 2.55, clamp(pressure, 0, 1));
    route(behind, mix(-0.73, laneX, 0.45), chaser.root.position);
    chaser.root.rotation.y = findSegment(behind).angle;
    chaser.root.visible = !roam && state !== 'title';
    if (chaser.root.visible) animateRunner(chaser, phase * 1.04 + 1.9, 0, false);
    const t = snap ? 1 : 1 - Math.exp(-dt * 11);
    camAngle = mix(camAngle, section.angle, t);
    const sn = Math.sin(camAngle),
      cs = Math.cos(camAngle);
    const mobile = camera.aspect < 0.9,
      intro = state === 'title';
    const follow = motionReduced ? 0 : Math.min(0.28, jump * 0.16);
    const back = roam ? (mobile ? 5.8 : 5.35) : mobile ? 8.05 : 7.55;
    lerpPos.set(
      pvec.x + sn * back - laneX * cs * 0.56,
      (roam ? 3.31 : 3.48) + follow,
      pvec.z + cs * back + laneX * sn * 0.56,
    );
    camera.position.lerp(lerpPos, t);
    const offset = intro && !mobile ? -2.8 : 0;
    const lookAhead = roam ? 2.15 : mobile ? 6.0 : 7.7;
    aim.set(
      pvec.x - sn * lookAhead + cs * (offset - laneX * 0.55),
      1.02 + follow,
      pvec.z - cs * lookAhead - sn * (offset - laneX * 0.55),
    );
    camera.lookAt(aim);
    const widen = motionReduced ? 0 : (buffs.boost > 0 ? 5 : 0) + (slow > 0 ? -3 : 0) + motor.sprint * 2.35;
    camera.fov = mix(camera.fov, (mobile ? 69 : 56) + widen, t);
    camera.userData.conversation = lot.talking;
    if (lot.talking) lot.frameShot(camera, runner, laneX, distance);
    camera.updateProjectionMatrix();
    fogTarget.setHex(SETS[set].fog);
    scene.fog.color.lerp(fogTarget, t * 0.38);
    scene.background.copy(scene.fog.color);
    scene.fog.density = mix(scene.fog.density, set === 3 ? 0.039 : set === 2 ? 0.022 : 0.028, t * 0.26);
    key.color.lerp(fogTarget.setHex(SETS[set].accent), t * 0.3);
    dustMat.color.setHex(set === 1 || set === 2 ? 0x9bd1d1 : 0xffb879);
    for (let i = 0; i < dustCount; i++) {
      const [a, b, c] = dustData[i];
      const ahead = ((((c * 38 - clock * (0.43 + b * 0.38)) % 38) + 38) % 38) - 5;
      const x = (a - 0.5) * 10 + Math.sin(clock * 0.9 + i) * 0.44;
      dustPositions[i * 3] = pvec.x - sn * ahead + cs * x;
      dustPositions[i * 3 + 1] = b * 4 + 0.14 + Math.sin(clock * 1.3 + i) * 0.23;
      dustPositions[i * 3 + 2] = pvec.z - cs * ahead - sn * x;
    }
    dustGeo.attributes.position.needsUpdate = true;
    if (roam) {
      camera.updateMatrixWorld();
      lot.update(laneX, distance, clock);
    }
    atmosphere.render(dt, set, state === 'running');
    $('flash').style.opacity = String(flash * (motionReduced ? 0.45 : 1));
    if (roam) return;
    if (state === 'running' || state === 'paused') {
      $('runner-state').hidden = !sliding && motor.sprint < 0.3;
      $('runner-state').textContent = sliding ? (motor.duck ? 'Crouch' : 'Slide') : 'Sprint';
      $('dist').textContent = Math.floor(distance).toLocaleString();
      $('score').textContent = fullScore().toLocaleString();
      $('cd').textContent = cds;
      $('vhs').textContent = vhs;
      $('set').textContent = SETS[set].name;
      const effects = Object.entries(buffs)
        .filter(([, time]) => time > 0)
        .map(([name, time]) => powerLabels[name] + ' ' + Math.ceil(time) + 's');
      $('power').hidden = !effects.length;
      $('power').textContent = effects.join(' · ');
      $('heat').style.width = Math.round(pressure * 100) + '%';
      $('pursuit').setAttribute('aria-valuenow', Math.round(pressure * 100));
    }
    if (state === 'running') {
      const next = turns.find((turn) => !turn.done);
      const remaining = next ? next.s - distance : Infinity;
      const obstacle = tiles.find(
        ({ threat }) =>
          threat &&
          !threat.done &&
          threat.lane === lane &&
          obstacleContact(threat, distance) - distance < speed * 0.96,
      )?.threat;
      let ready = '',
        ahead = '';
      if (obstacle) {
        const action = hazardHelp[obstacle.kind];
        const timing = { JUMP: 0.54, SLIDE: 0.69, 'SHIFT LANES': 0.96 }[action];
        if (obstacleContact(obstacle, distance) - distance <= speed * timing) ready = action;
        else ahead = action + ' AHEAD';
      }
      $('cue').textContent =
        remaining <= speed * CONFIG.turnWindow
          ? buffered.dir === next.dir
            ? 'TURN LOCKED'
            : next.dir < 0
              ? '← TURN LEFT'
              : 'TURN RIGHT →'
          : ready || (toast.time > 0 ? toast.text : ahead);
    }
  }
  function tileSet(s) {
    return exploring()
      ? clamp(Math.floor(s / 20), 0, SETS.length - 1)
      : setAt(Math.floor(s / CONFIG.tile) * CONFIG.tile);
  }
  function command(action) {
    if (state !== 'running' || lot.talking) return;
    if (action === 'jump' || action === 'slide') {
      motor.request(action);
      return;
    }
    if (exploring()) return;
    const dir = action.endsWith('left') ? -1 : 1;
    if (action === 'left' || action === 'right') {
      const next = turns.find((turn) => !turn.done);
      // Lock to a particular corner. Releasing sprint or a stumble won't expire it.
      if (next && (next.s - distance <= speed * (CONFIG.turnWindow + 0.12) || buffered.target === next)) {
        buffered = { dir, target: next };
        return;
      }
    }
    lane = clamp(lane + dir, -1, 1);
  }
  function pause(next) {
    if (next === 'paused' && state === 'running') {
      show('paused');
      $('resume').focus();
    } else if (next === 'running' && state === 'paused') {
      show('running');
      audioStart();
      $('resume').blur();
    }
  }
  const bindings = {
    ArrowLeft: 'left',
    ArrowRight: 'right',
    ArrowUp: 'jump',
    ArrowDown: 'slide',
    Space: 'jump',
    KeyA: 'lane-left',
    KeyD: 'lane-right',
    KeyW: 'jump',
    KeyS: 'slide',
    KeyC: 'slide',
  };
  const keys = new Set();
  const axis = { x: 0, s: 0, id: null };
  let touch = null,
    sprintToggle = false,
    duckToggle = false;
  const held = (...codes) => codes.some((code) => keys.has(code));
  const sprinting = () => sprintToggle || held('ShiftLeft', 'ShiftRight');
  const ducking = () => duckToggle || held('KeyC') || (!exploring() && held('ArrowDown', 'KeyS'));
  function syncButtons() {
    for (const id of ['lot-sprint', 'run-boost']) $(id).setAttribute('aria-pressed', String(sprintToggle));
    $('lot-duck').setAttribute('aria-pressed', String(duckToggle));
  }
  function resetStick() {
    axis.id = null;
    axis.x = axis.s = 0;
    $('stick').firstElementChild.style.transform = '';
  }
  function clearInput() {
    keys.clear();
    resetStick();
    touch = null;
    sprintToggle = duckToggle = false;
    syncButtons();
    motor.vx = motor.vs = motor.remaining = 0;
  }
  addEventListener('keydown', (event) => {
    if (event.repeat || lot.talking || event.ctrlKey || event.altKey || event.metaKey) return;
    const { code } = event;
    if (code === 'Escape' || code === 'KeyP') {
      pause(state === 'running' ? 'paused' : 'running');
      return;
    }
    if (state !== 'running') return;
    if (exploring() && code === 'KeyE') {
      event.preventDefault();
      lot.interact();
      return;
    }
    if (code === 'Space' && event.target instanceof HTMLButtonElement) return;
    if (!(code in bindings) && code !== 'ShiftLeft' && code !== 'ShiftRight') return;
    event.preventDefault();
    keys.add(code);
    if (exploring() && code !== 'Space') return;
    if (bindings[code]) command(bindings[code]);
  });
  addEventListener('keyup', (event) => keys.delete(event.code));
  addEventListener('blur', clearInput);

  function moveStick(event) {
    if (event.pointerId !== axis.id) return;
    const { left, top, width } = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - left - width / 2,
      z = top + width / 2 - event.clientY;
    const radius = Math.hypot(x, z),
      scale = radius < 5 ? 0 : 1 / Math.max(radius, 34);
    axis.x = x * scale;
    axis.s = z * scale;
    $('stick').firstElementChild.style.transform = 'translate(' + axis.x * 32 + 'px,' + -axis.s * 32 + 'px)';
  }
  $('stick').onpointerdown = (event) => {
    if (axis.id !== null) return;
    axis.id = event.pointerId;
    event.currentTarget.setPointerCapture(axis.id);
    moveStick(event);
  };
  $('stick').onpointermove = moveStick;
  $('stick').onlostpointercapture = (event) => {
    if (event.pointerId === axis.id) resetStick();
  };
  $('lot-jump').onclick = () => command('jump');
  $('lot-duck').onclick = () => {
    duckToggle = !duckToggle;
    sprintToggle = false;
    syncButtons();
  };
  $('lot-sprint').onclick = $('run-boost').onclick = () => {
    sprintToggle = !sprintToggle;
    duckToggle = false;
    syncButtons();
  };

  renderer.domElement.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' || state !== 'running' || touch || exploring()) return;
    touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
    renderer.domElement.setPointerCapture(event.pointerId);
  });
  function swipe(event) {
    if (!touch || touch.id !== event.pointerId) return;
    const x = event.clientX - touch.x,
      y = event.clientY - touch.y;
    if (Math.max(Math.abs(x), Math.abs(y)) < realSwipeThreshold()) return;
    command(Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'jump' : 'slide');
    touch = null;
  }
  function realSwipeThreshold() {
    return Math.max(24, Math.min(innerWidth, innerHeight) * 0.063);
  }
  renderer.domElement.addEventListener('pointermove', swipe);
  renderer.domElement.addEventListener('pointerup', (event) => {
    swipe(event);
    if (touch?.id === event.pointerId) touch = null;
  });
  renderer.domElement.addEventListener('pointercancel', (event) => {
    if (touch?.id === event.pointerId) touch = null;
  });
  $('lane-l').onclick = () => command('lane-left');
  $('lane-r').onclick = () => command('lane-right');
  let tiltOn = false,
    centerTilt = null,
    tiltLane = 0;
  let tiltStatusTimer = 0;
  function tilt(event) {
    if (!tiltOn || event.gamma === null || event.beta === null) return;
    clearTimeout(tiltStatusTimer);
    const angle = screen.orientation?.angle ?? window.orientation ?? 0;
    const value = angle === 90 ? event.beta : angle === -90 || angle === 270 ? -event.beta : event.gamma;
    if (centerTilt === null) centerTilt = value;
    const requested = clamp(Math.round((value - centerTilt) / 16), -1, 1);
    if (state === 'running' && !exploring() && requested !== tiltLane) lane = requested;
    tiltLane = requested;
  }
  addEventListener('deviceorientation', tilt);
  addEventListener('orientationchange', () => {
    centerTilt = null;
    tiltLane = 0;
  });
  $('tilt').onclick = async () => {
    if (tiltOn) {
      tiltOn = false;
      clearTimeout(tiltStatusTimer);
      $('tilt').textContent = 'Enable tilt';
    } else {
      try {
        if (typeof DeviceOrientationEvent === 'undefined') throw new Error();
        if (
          typeof DeviceOrientationEvent.requestPermission === 'function' &&
          (await DeviceOrientationEvent.requestPermission()) !== 'granted'
        )
          throw new Error();
        centerTilt = null;
        tiltLane = 0;
        tiltOn = true;
        $('tilt').textContent = 'Tilt enabled';
        tiltStatusTimer = setTimeout(() => {
          tiltOn = false;
          $('tilt').textContent = 'Tilt unavailable';
          $('tilt').setAttribute('aria-pressed', 'false');
        }, 1850);
      } catch {
        $('tilt').textContent = 'Tilt unavailable';
      }
    }
    $('tilt').setAttribute('aria-pressed', String(tiltOn));
  };
  $('backlot').onclick = () => reset(true, 'backlot', '');
  $('start').onclick = () => reset(true, 'endless', '');
  $('daily').onclick = () => reset(true, 'daily', todayFormat.format(new Date()));
  $('restart').onclick = () => reset(true);
  $('menu').onclick = () => {
    reset(false, 'endless', '');
    $('start').focus();
  };
  $('pause').onclick = () => pause('paused');
  $('resume').onclick = () => pause('running');
  $('finish').onclick = () => {
    if (exploring()) {
      reset(false, 'endless', '');
      $('backlot').focus();
    } else die('You wrapped the take');
  };
  $('mute').onclick = () => {
    audio.muted = !audio.muted;
    $('mute').textContent = audio.muted ? 'Unmute' : 'Mute';
    $('mute').setAttribute('aria-pressed', String(audio.muted));
    if (audio.ctx) audio.master.gain.setTargetAtTime(audio.muted ? 0 : 0.43, audio.ctx.currentTime, 0.035);
    if (audio.muted) window.speechSynthesis?.cancel();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !lot.talking) pause('paused');
  });
  let last = performance.now();
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, 0.12);
    last = now;
    if (state === 'running') {
      // Substeps keep lane, hazard and pickup collision stable on slower devices.
      const slices = Math.max(1, Math.ceil(dt * 120));
      for (let i = 0; i < slices && state === 'running'; i++) step(dt / slices);
      draw(dt);
    }
    requestAnimationFrame(frame);
  }
  addEventListener('resize', () => draw(0, true));
  addEventListener('charactersready', () => draw(0, true));
  reset(false);
  requestAnimationFrame(frame);
})();
