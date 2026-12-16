import { savedStory, savedProfile } from './legacy.js';
import * as T from 'three';
import { person, gait, customizeAvatar } from './characters.js';
import { createBand } from './satin-band.js';
import { projection } from './career.js';
import { expand } from './expansion.js';
import { enhance } from './visuals.js';
import { valleyFleet } from './vehicles.js';
import { createFootsteps } from './footsteps.js';
import { createMovement } from './movement.js';
import { createPortrait } from './portrait.js';
const $ = (id) => document.getElementById(id);
let renderer;
try {
  renderer = new T.WebGLRenderer({ antialias: true });
} catch {
  $('satin-start').disabled = $('start').disabled = true;
  $('start').querySelector('span').textContent = '3D graphics unavailable';
  const help = document.createElement('p');
  help.className = 'graphics-help';
  help.append('Velvet Valley needs WebGL. Enable browser graphics acceleration, or ');
  const alternative = document.createElement('a');
  alternative.href = '../blinker/';
  alternative.textContent = 'play BLINKER';
  help.append(alternative, '.');
  $('start').after(help);
  $('pause').hidden = $('sound').hidden = true;
}
if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.setClearColor(0xd49c7e);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  $('game').appendChild(renderer.domElement);
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0xd8a58b, 0.0025);
  const camera = new T.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 1800);
  scene.add(new T.HemisphereLight(0xffd9a2, 0x6f7770, 2.7));
  const sun = new T.DirectionalLight(0xffcc82, 4);
  sun.position.set(-140, 100, -230);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -180, right: 180, top: 180, bottom: -180, far: 700 });
  sun.shadow.bias = -0.001;
  scene.add(sun);
  scene.add(sun.target);
  const mats = {};
  function mat(c) {
    return (mats[c] ??= new T.MeshStandardMaterial({ color: c, roughness: 0.78 }));
  }
  function box(w, h, d, c, x = 0, y = 0, z = 0, parent = scene) {
    const o = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c));
    o.position.set(x, y, z);
    o.castShadow = true;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  function sign(text, w, h, color, bg) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = bg;
    x.fillRect(0, 0, 1024, 256);
    x.fillStyle = color;
    x.textAlign = 'center';
    x.font = 'bold 100px Georgia';
    x.fillText(text, 512, 160);
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c) }));
    return m;
  }
  // Group fixed scenery by city block, so the renderer can cull whole blocks
  // and draw repeated architectural details in a single instanced call.
  const cityBlocks = new Map();
  const scenery = [];
  const unitBox = new T.BoxGeometry();
  function cityBox(w, h, d, color, x = 0, y = 0, z = 0) {
    const transform = new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z);
    addScenery(unitBox, color, x, z, transform, true);
  }
  function addScenery(geometry, color, x, z, transform, shadows) {
    const key = [Math.floor(x / 120), Math.floor(z / 120), geometry.id, color].join('/');
    if (!cityBlocks.has(key))
      cityBlocks.set(key, { geometry, material: mat(color), transforms: [], shadows });
    cityBlocks.get(key).transforms.push(transform);
  }
  function finishCity() {
    for (const { geometry, material, transforms, shadows } of cityBlocks.values()) {
      const mesh = new T.InstancedMesh(geometry, material, transforms.length);
      transforms.forEach((transform, index) => mesh.setMatrixAt(index, transform));
      mesh.castShadow = mesh.receiveShadow = shadows;
      mesh.computeBoundingSphere();
      mesh.computeBoundingBox();
      scenery.push(mesh);
      scene.add(mesh);
    }
    cityBlocks.clear();
  }
  cityBox(1600, 1, 1600, 0x9d9771, 0, -0.6, 0);
  const roads = [-240, -120, 0, 120, 240];
  for (const x of roads) {
    cityBox(20, 0.07, 620, 0x505054, x, 0, 0);
    cityBox(620, 0.08, 20, 0x505054, 0, 0, x);
    for (let z = -300; z < 300; z += 12) {
      cityBox(0.22, 0.09, 5, 0xc4b081, x, 0.06, z);
      cityBox(5, 0.1, 0.22, 0xc4b081, z, 0.06, x);
    }
    // Break the curb at intersections so crossing vehicles stay on the asphalt.
    for (const side of [-1, 1]) {
      let edge = -310;
      for (const crossing of [...roads, 320]) {
        const length = crossing - 10 - edge;
        cityBox(2, 0.35, length, 0xb5aa91, x + side * 11, 0.12, edge + length / 2);
        cityBox(length, 0.35, 2, 0xb5aa91, edge + length / 2, 0.12, x + side * 11);
        edge = crossing + 10;
      }
    }
  }
  const windowColors = [0x4d6060, 0x7b7764];

  let seed = 1977;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }
  const buildings = [];
  const colors = [0xb6957a, 0xd5bf9a, 0xcca78a, 0x928d80, 0xc7ac91, 0xb57e64];
  for (let x = -300; x <= 300; x += 30)
    for (let z = -300; z <= 300; z += 30) {
      if (roads.some((r) => Math.abs(x - r) < 20 || Math.abs(z - r) < 20)) continue;
      const w = 20 + rand() * 5,
        d = 19 + rand() * 5,
        h = 7 + rand() * 17;
      cityBox(w, h, d, colors[Math.floor(rand() * colors.length)], x, h / 2, z);
      buildings.push({ x, z, h, w: w / 2 + 2, d: d / 2 + 3 });
      cityBox(w + 1, 0.6, d + 1, 0xe0c7a0, x, h, z);
      for (let f = 3; f < h - 1; f += 4)
        for (let q = -w / 2 + 3; q < w / 2 - 1; q += 5) {
          cityBox(2, 1.8, 0.12, windowColors[0], x + q, f, z - d / 2 - 0.1);
          cityBox(2, 1.8, 0.12, windowColors[1], x + q, f, z + d / 2 + 0.1);
        }
      if (rand() > 0.6) cityBox(w * 0.6, 1, d * 0.5, 0x8a8375, x, h + 1, z);
    }
  for (const color of colors) mat(color).userData.buildingWall = true;
  const obstacles = [];
  function obstruction(x, z, width, depth) {
    obstacles.push({ x, z, w: width / 2, d: depth / 2 });
  }
  const club = sign('STARLIGHT', 25, 6, '#f7bc78', '#4b3838');
  club.position.set(-39, 13, -132);
  scene.add(club);
  const studio = sign('BELL PICTURES', 23, 5, '#e3cc96', '#546257');
  studio.position.set(170, 13, 103);
  scene.add(studio);
  const fleet = valleyFleet(scene, roads, rand);
  const { player, traffic } = fleet;
  let angle = 0,
    speed = 0;
  const missions = [
    {
      title: 'A favor for Frankie',
      act: 'CHAPTER 01 / FIRST IMPRESSIONS',
      objective: 'Meet Frankie outside the Starlight Club.',
      x: -4,
      z: -120,
      who: 'FRANKIE BELL',
      heading: 'Everybody starts somewhere.',
      text: 'Eli, right? June says you can drive. My editor is waiting at Bell Pictures. Take this reel over there — and keep it off the dashboard. That little can is our whole summer.',
      reward: 150,
    },
    {
      title: 'The last reel',
      act: 'CHAPTER 02 / MOVING PICTURES',
      objective: 'Deliver the film to Bell Pictures. Follow the gold marker.',
      x: 120,
      z: 116,
      who: 'JUNE VEGA',
      heading: 'You brought the picture.',
      text: 'Frankie says you have a good head on your shoulders. Around here, that is rarer than talent. There is a producer waiting at the Sunset Motor Inn. Give him this envelope. Tell him we are making the picture our way.',
      reward: 300,
    },
    {
      title: 'The golden hour',
      act: 'CHAPTER 03 / A SHOT AT THE BIG TIME',
      objective: 'Bring June’s envelope to the Sunset Motor Inn.',
      x: -120,
      z: 236,
      who: 'ELI MERCER',
      heading: 'A name in the credits.',
      text: 'The deal is done. The crew has their picture, and for the first time you have somewhere to be tomorrow. Out here, a little loyalty goes a long way. The Valley is yours to explore.',
      reward: 500,
    },
    {
      title: 'Lights before midnight',
      act: 'CHAPTER 04 / THE NIGHT CREW',
      objective: 'Meet Rosa at the lighting warehouse on foot.',
      x: 240,
      z: -120,
      who: 'ROSA CRUZ',
      heading: 'No lights, no movie.',
      text: 'The studio sent the wrong lamps. Pick up our replacement case from the camera shop on Ventura. Nico has it waiting. Bring a car — this gear is heavy.',
      reward: 225,
    },
    {
      title: 'Handle with care',
      act: 'CHAPTER 05 / PRECIOUS CARGO',
      objective: 'Collect the lighting case from Nico on Ventura.',
      x: -120,
      z: -240,
      who: 'NICO REYES',
      heading: 'The real magic.',
      text: 'These old lamps have lit a hundred pictures. Rosa knows how to make them sing. Get them back to the warehouse in one piece, and I will put in a good word for you.',
      reward: 275,
    },
    {
      title: 'The night shift',
      act: 'CHAPTER 06 / ALL HANDS ON SET',
      objective: 'Return to Rosa with the lighting case.',
      x: 240,
      z: -120,
      who: 'ROSA CRUZ',
      heading: 'Now we have a picture.',
      text: 'You made it. June needs one last favor: collect the invitation list from her at Bell Pictures. The premiere is tomorrow, and half the Valley thinks they are invited.',
      reward: 350,
    },
    {
      title: 'The guest list',
      act: 'CHAPTER 07 / BEHIND THE VELVET ROPE',
      objective: 'Speak to June at Bell Pictures.',
      x: 120,
      z: 116,
      who: 'JUNE VEGA',
      heading: 'Save a seat for the crew.',
      text: 'Give this list to Frankie at Starlight. And make sure he keeps a seat for every grip, runner and driver. The names in small print built this film too.',
      reward: 400,
    },
    {
      title: 'A place in the picture',
      act: 'CHAPTER 08 / OPENING NIGHT',
      objective: 'Return to Frankie at the Starlight Club.',
      x: -4,
      z: -120,
      who: 'FRANKIE BELL',
      heading: 'Your name is on the door.',
      text: 'Look at us, Eli. A real premiere. You kept the wheels turning when everything else stopped. There is a chair inside with your name on it. Enjoy the Valley — you earned it.',
      reward: 800,
    },
  ];
  let savedCareer,
    career,
    openClub = false;
  let stage = 0,
    cash = 250,
    active = false,
    paused = false,
    dialog = false,
    finished = false;
  try {
    const raw = localStorage.getItem('velvet-save');
    const saved = savedStory(raw, missions.length);
    if (saved) {
      savedCareer = JSON.parse(raw).career;
      stage = saved.stage;
      cash = saved.cash;
      if (stage >= missions.length) finished = true;
      $('start').querySelector('span').textContent = 'CONTINUE YOUR STORY';
    }
  } catch {}
  const beacon = new T.Group();
  scene.add(beacon);
  const ring = new T.Mesh(new T.TorusGeometry(5, 0.12, 8, 64), new T.MeshBasicMaterial({ color: 0xf6c66b }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.25;
  beacon.add(ring);
  const pillar = new T.Mesh(
    new T.CylinderGeometry(0.4, 0.4, 32, 12),
    new T.MeshBasicMaterial({ color: 0xffc76b, transparent: true, opacity: 0.18, depthWrite: false }),
  );
  pillar.position.y = 16;
  beacon.add(pillar);
  const diamond = new T.Mesh(new T.OctahedronGeometry(1.8), new T.MeshBasicMaterial({ color: 0xffd180 }));
  diamond.position.y = 9;
  beacon.add(diamond);
  function updateMission() {
    const m = missions[Math.min(stage, missions.length - 1)];
    beacon.visible = !finished;
    beacon.position.set(m.x, 0, m.z);
    $('act').textContent = finished ? 'STORY COMPLETE / THE ROAD IS OPEN' : m.act;
    $('missionTitle').textContent = finished ? career?.state.ending?.title || 'The Valley is yours' : m.title;
    $('objective').textContent = finished
      ? projection(career?.state || {}).after || 'Explore Los Angeles at your own pace.'
      : m.objective;
    $('cash').textContent = '$ ' + cash.toLocaleString();
  }
  updateMission();
  function save() {
    try {
      localStorage.setItem(
        'velvet-save',
        JSON.stringify({ stage, cash, career: career?.state ?? savedCareer }),
      );
      localStorage.setItem('velvet-character', JSON.stringify(profile));
    } catch {
      toast('Browser storage is unavailable. Progress lasts for this session.');
    }
  }
  let toastTimer;
  function toast(s) {
    clearTimeout(toastTimer);
    $('toast').textContent = s;
    toastTimer = setTimeout(() => ($('toast').textContent = ''), 3500);
  }
  function start() {
    if (stepsEnabled) startAudio();
    active = true;
    paused = false;
    $('menu').hidden = true;
    $('sceneLabel').hidden = true;
    $('hud').hidden = false;
    document.body.classList.add('playing');
    updateMission();
    toast(finished ? 'Welcome back to the Valley.' : 'Follow the gold marker. Your story starts here.');
  }
  $('start').onclick = start;
  function pause() {
    if (!active || dialog || !edit.hidden) return;
    paused = !paused;
    if (paused) footsteps.stop();
    else if (stepsEnabled) startAudio();
    movement.clear();
    $('pausepanel').hidden = !paused;
    $('pause').textContent = paused ? 'RESUME' : 'PAUSE';
  }
  $('pause').onclick = pause;
  $('resume').onclick = pause;
  $('home').onclick = (e) => {
    e.preventDefault();
    if (active) pause();
  };
  function respawn(restart = false) {
    expansion.reset(restart);
    fleet.reset();
    movement.clear();
    movement.reset();
    angle = speed = 0;
    avatar.position.set(-8, 0.043, 55);
    avatar.visible = true;
    inCar = false;
    mobileMode();
  }
  $('restart').onclick = () => {
    respawn(true);
    stage = 0;
    cash = 250;
    finished = false;
    save();
    paused = false;
    $('pausepanel').hidden = true;
    $('pause').textContent = 'PAUSE';
    updateMission();
    toast('A fresh start. Make it count.');
  };
  function interact() {
    if (!active || paused || dialog) return;
    if (expansion.interact()) return;
    if (inCar) {
      toast('Stop and press F to get out, then approach on foot.');
      return;
    }
    const near = nearestNpc();
    if (!near || near.distance > 5) return;
    const m = missions[Math.min(stage, missions.length - 1)];
    missionDialog =
      !finished && near.n.name === m.who && Math.hypot(avatar.position.x - m.x, avatar.position.z - m.z) < 8;
    dialog = true;
    movement.clear();
    near.n.model.rotation.y = Math.atan2(avatar.position.x - near.n.x, avatar.position.z - near.n.z);
    speed = 0;
    $('dialog').hidden = false;
    $('speaker').textContent = near.n.name;
    $('dialogTitle').textContent = missionDialog ? m.heading : near.n.heading;
    const { after, fee } = projection(career.state);
    const epilogue = stage === missions.length - 1 && after ? ' ' + after : '';
    const credit = fee ? '  ·  Career ' + (fee > 0 ? '+' : '−') + '$' + Math.abs(fee) : '';
    $('line').textContent = missionDialog ? m.text + epilogue + credit : near.n.line;
    $('next').textContent = missionDialog
      ? stage === missions.length - 1
        ? 'FINISH STORY →'
        : 'CONTINUE STORY →'
      : 'BACK TO THE VALLEY →';
  }
  $('next').onclick = () => {
    dialog = false;
    $('dialog').hidden = true;
    if (missionDialog) {
      const reward = missions[stage].reward + projection(career.state).fee;
      cash += reward;
      stage++;
      finished = stage >= missions.length;
      save();
      updateMission();
      toast(`MISSION PASSED · +$${reward}`);
    }
  };
  const keys = {};
  const locked = () => !active || paused || dialog || !edit.hidden;
  function lamps() {
    if (!locked() && inCar) toast(fleet.toggleLights() ? 'Headlamps on' : 'Headlamps off');
  }
  addEventListener('keydown', (e) => {
    if (!edit.hidden || e.target.isContentEditable || e.target.matches?.('input,select,textarea')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && !e.repeat) {
      pause();
      return;
    }
    if (e.code === 'KeyC' && !dialog && !e.repeat) {
      customize();
      return;
    }
    if (locked()) return;
    if (['Space', 'PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
      e.preventDefault();
    keys[e.key.toLowerCase()] = true;
    if (e.repeat) return;
    if (e.code === 'Space') movement.jump();
    if (e.code === 'KeyQ') expansion.journal();
    if (e.code === 'KeyM') expansion.invite();
    if (e.code === 'KeyE') interact();
    if (e.code === 'KeyF') toggleCar();
    if (e.code === 'KeyL') lamps();
    if (e.code === 'KeyR') {
      respawn();
      toast('Back on the boulevard.');
    }
  });
  addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
  });
  addEventListener('blur', () => {
    movement.clear();
    if (active && !paused && !dialog) pause();
  });
  for (const b of document.querySelectorAll('[data-key]')) {
    b.onpointerdown = (e) => {
      e.preventDefault();
      if (locked()) return;
      b.setPointerCapture(e.pointerId);
      keys[b.dataset.key] = true;
      if (b.dataset.key === ' ') movement.jump();
    };
    b.onpointerup =
      b.onpointercancel =
      b.onlostpointercapture =
        () => {
          keys[b.dataset.key] = false;
        };
  }
  $('touchE').onclick = interact;
  $('touchLamp').onclick = lamps;
  function mobileMode() {
    $('touchLamp').hidden = !inCar;
    $('touchJump').textContent = inCar ? 'Brake' : 'Jump';
    $('touchRun').hidden = $('touchLow').hidden = inCar;
    $('touchE').hidden = inCar;
  }
  let audio = null,
    radio = false,
    tick = 0;
  const footsteps = createFootsteps();
  let stepsEnabled = false;
  try {
    stepsEnabled = localStorage.getItem('velvet-step-audio') === 'on';
  } catch {
    // Audio settings can also be used for a single session.
  }
  function startAudio() {
    if (!globalThis.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  }
  function radioToggle() {
    radio = !radio;
    $('sound').textContent = radio ? '♫ RADIO ON' : '♫ RADIO OFF';
    if (radio) startAudio();
  }
  $('sound').onclick = radioToggle;
  const band = createBand();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) band.stop();
  });
  function music(dt) {
    if (radio && audio && expansion.show) {
      band.update(audio, expansion.show);
      return;
    }
    band.stop();
    tick += dt;
    if (!radio || tick < 0.23 || !audio) return;
    tick = 0;
    let n = Math.floor(performance.now() / 230) % 16,
      f = [110, 110, 164.81, 130.81, 110, 146.83, 164.81, 98][n % 8];
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.055, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.19);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + 0.2);
  }
  const ctx = $('map').getContext('2d');
  function map() {
    const focus = inCar ? player : avatar;
    ctx.fillStyle = '#343d37';
    ctx.fillRect(0, 0, 180, 180);
    const s = 0.25,
      ox = 90 - focus.position.x * s,
      oz = 90 - focus.position.z * s;
    ctx.strokeStyle = '#aaa18a';
    ctx.lineWidth = 4;
    for (const r of roads) {
      ctx.beginPath();
      ctx.moveTo(ox + r * s, 0);
      ctx.lineTo(ox + r * s, 180);
      ctx.moveTo(0, oz + r * s);
      ctx.lineTo(180, oz + r * s);
      ctx.stroke();
    }
    if (!finished) {
      const m = missions[stage];
      ctx.fillStyle = '#f6bd60';
      ctx.beginPath();
      ctx.arc(Math.max(7, Math.min(173, ox + m.x * s)), Math.max(7, Math.min(173, oz + m.z * s)), 4, 0, 7);
      ctx.fill();
    }
    expansion.drawMap(ctx, focus);
    if (expansion.inside) return;
    ctx.save();
    ctx.translate(90, 90);
    ctx.rotate(-angle);
    ctx.fillStyle = '#fff5dd';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.fill();
    ctx.restore();
  }
  let profile = savedProfile(null);
  try {
    profile = savedProfile(localStorage.getItem('velvet-character'));
  } catch {}
  let inCar = false,
    missionDialog = false;
  const avatar = person({ ...profile, model: 'amir' });
  avatar.position.set(-8, 0.043, 55);
  scene.add(avatar);
  // The seated double shares the player’s outfit and skeleton assets.
  const driver = person({ ...profile, model: 'amir', height: 2.8 });
  driver.userData.rig.shade.visible = false;
  driver.rotation.y = Math.PI;
  driver.position.set(-0.69, 0.11, -0.18);
  player.add(driver);
  driver.visible = false;
  gait(driver, 0, false, { driving: true });
  $('hud').querySelector('.wallet>span').textContent = profile.name.toUpperCase();
  function toggleCar() {
    if (locked()) return;
    if (expansion.inside) {
      toast('Leave the building before entering a car.');
      return;
    }
    if (inCar) {
      if (Math.abs(speed) > 3) {
        toast('Slow down before getting out.');
        return;
      }
      const candidates = [-1, 1].map(
        (side) =>
          new T.Vector3(
            player.position.x + Math.cos(angle) * 4 * side,
            0,
            player.position.z - Math.sin(angle) * 4 * side,
          ),
      );
      const exit = candidates.find((p) => !movement.blocked(p, 0.51));
      if (!exit) {
        toast('Both doors are blocked. Move the car.');
        return;
      }
      avatar.position.copy(exit);
      avatar.position.y = movement.ground(exit);
      movement.clear();
      movement.reset(player.rotation.y);
      fleet.halt();
      avatar.visible = true;
      inCar = false;
      speed = 0;
      mobileMode();
      toast('ON FOOT · WASD move · Shift run · E talk · F enter car');
    } else if (avatar.position.distanceTo(player.position) < 7) {
      if (movement.pose.jump > 0.06) {
        toast('Land before getting in.');
        return;
      }
      movement.clear();
      movement.reset(player.rotation.y);
      inCar = true;
      mobileMode();
      avatar.visible = false;
      angle = player.rotation.y;
      toast('PALOMINO · WASD drive · Space brake · L lights · F exit');
    } else toast('Walk closer to your Palomino to enter.');
  }
  const npcSpecs = [
    [
      'FRANKIE BELL',
      -4,
      -120,
      'The show goes on.',
      'Everyone sees the stars. I see the people who get them to work on time. Keep following that gold marker.',
      '#9a5536',
    ],
    [
      'JUNE VEGA',
      120,
      116,
      'A little perspective.',
      'The Valley is full of promises. Keep yours and you will always have a place on my crew.',
      '#8f745b',
    ],
    [
      'ELI MERCER',
      -120,
      236,
      'The producer’s assistant.',
      'The boss is inside. I handle the envelopes. They call me Eli too — small town, Hollywood.',
      '#5d6863',
    ],
    [
      'ROSA CRUZ',
      240,
      -120,
      'Light finds a way.',
      'A good crew can make a warehouse feel like the whole world. We just need the right lights.',
      '#804939',
    ],
    [
      'NICO REYES',
      -120,
      -240,
      'Old glass, new stories.',
      'Real lenses have character. Same goes for people. Stop by if June needs equipment.',
      '#586a72',
    ],
    [
      'MILES CARTER',
      12,
      40,
      'Welcome to Ventura.',
      'Your dark coupe is parked just down the road. Press F beside it. There is work waiting at Starlight.',
      '#70583f',
    ],
    [
      'DANA FOX',
      -132,
      8,
      'Between takes.',
      'I came here to act. Turns out I am pretty good at fixing engines too. Everyone gets a second role in this town.',
      '#7a5b66',
    ],
  ];
  const npcs = npcSpecs.map(([name, x, z, heading, line, jacket]) => {
    const model = person({ model: name, jacket });
    model.position.set(x, 0, z);
    model.rotation.y = Math.PI / 3;
    scene.add(model);
    const label = sign(name, 5.3, 1.02, '#fff0cf', '#352d24');
    label.material.map.colorSpace = T.SRGBColorSpace;
    label.position.set(x, 4.4, z);
    scene.add(label);
    return { name, x, z, heading, line, model, label };
  });
  function nearestNpc() {
    let best = null;
    for (const n of npcs) {
      const distance = avatar.position.distanceTo(n.model.position);
      if (!best || distance < best.distance) best = { n, distance };
    }
    return best;
  }
  const edit = document.createElement('section');
  edit.id = 'characterEditor';
  edit.hidden = true;
  edit.innerHTML = `<span class="eyebrow">YOUR PLACE IN THE PICTURE</span><h2>Create your character</h2><p>Drag the portrait to turn. Try a new look before you save.</p><label>Name<input id="charName" maxlength="24"></label><label>Skin tone<select id="charSkin"><option value="#ae8064">Warm tan</option><option value="#d5ad8b">Light</option><option value="#72503c">Deep brown</option><option value="#95654c">Medium brown</option></select></label><label>Leather jacket<select id="charJacket"><option value="#65402b">Tobacco</option><option value="#292c2d">Charcoal</option><option value="#814230">Oxblood</option><option value="#5b6452">Olive</option></select></label><label>Denim<select id="charPants"><option value="#344c60">Indigo</option><option value="#718894">Faded blue</option><option value="#383a3c">Washed black</option></select></label><button class="play" id="saveCharacter">SAVE & PLAY →</button>`;
  document.body.appendChild(edit);
  let portrait;
  function editorValues() {
    return {
      ...profile,
      name: $('charName').value.trim() || 'Eli Mercer',
      skin: $('charSkin').value,
      jacket: $('charJacket').value,
      pants: $('charPants').value,
    };
  }
  function preview() {
    portrait ??= createPortrait(renderer, scene, edit, profile, () => {
      redraw = true;
    });
    portrait.paint(editorValues());
    redraw = true;
  }
  edit.addEventListener('change', preview);
  addEventListener('charactersready', () => {
    redraw = true;
  });
  function customize() {
    if (dialog) return;
    movement.clear();
    paused = true;
    $('pausepanel').hidden = true;
    edit.hidden = false;
    document.body.classList.add('editing');
    $('charName').value = profile.name;
    $('charSkin').value = profile.skin;
    $('charJacket').value = profile.jacket;
    $('charPants').value = profile.pants;
    preview();
    portrait.front();
  }
  $('saveCharacter').onclick = () => {
    profile = editorValues();
    customizeAvatar(avatar, profile);
    customizeAvatar(driver, profile);
    $('hud').querySelector('.wallet>span').textContent = profile.name.toUpperCase();
    save();
    edit.hidden = true;
    document.body.classList.remove('editing');
    paused = false;
    $('pause').textContent = 'PAUSE';
    if (!active) start();
    if (openClub) {
      openClub = false;
      expansion.beginSatin();
    } else toast('Your character is ready. C · Customize anytime');
  };
  const customizeButton = document.createElement('button');
  customizeButton.className = 'small';
  customizeButton.textContent = 'C · CUSTOMIZE CHARACTER';
  customizeButton.onclick = customize;
  $('menu').insertBefore(customizeButton, $('menu').querySelector('.menufoot'));
  const touchF = document.createElement('button');
  touchF.textContent = 'F';
  touchF.onclick = toggleCar;
  document.querySelector('.mobile').appendChild(touchF);
  const startOriginal = $('start').onclick;
  $('start').onclick = () => {
    startOriginal();
    let hasCharacter = false;
    try {
      hasCharacter = !!localStorage.getItem('velvet-character');
    } catch {}
    if (!hasCharacter) customize();
    else toast('WASD · Walk | E · Talk | F · Enter car | C · Customize');
  };

  $('satin-start').onclick = () => {
    openClub = true;
    $('start').onclick();
    if (edit.hidden) {
      openClub = false;
      expansion.beginSatin();
    }
  };
  const expansion = expand({
    savedCareer,
    playerName: () => profile.name,
    cash: () => cash,
    bindCareer: (book) => {
      career = book;
    },
    radio: () => radio,
    radioToggle,
    scene,
    avatar,
    camera,
    box,
    sign,
    buildings,
    toast,
    npcs,
    traffic,
    player,
    obstruction,
    getPosition: () => (inCar ? player : avatar).position,
    inConversation: () => dialog,
    setConversation: (open) => {
      dialog = open;
      missionDialog = false;
      speed = 0;
      movement.clear();
    },
    missionNpc: () => (finished ? null : missions[stage].who),
    chapter: () => stage,
    active: () => active,
    locked: () => !active || paused || dialog,
    inCar: () => inCar,
    angle: () => angle,
    setAngle: (a) => {
      angle = a;
      movement.reset(a);
    },
    keys: () => keys,
    reward: (n) => {
      cash += n;
      save();
      updateMission();
    },
    prompt: (t) => {
      $('prompt').textContent = t;
    },
  });
  const people = [...npcs, ...(expansion.pedestrians ?? [])];
  const movement = createMovement({
    canvas: renderer.domElement,
    camera,
    avatar,
    player,
    roads,
    buildings,
    obstacles,
    npcs: people,
    fleet,
    keys,
    onFootfall(event) {
      if (!stepsEnabled || audio?.state !== 'running' || inCar || locked()) return;
      const floor = expansion.inside?.type;
      const surface = floor
        ? ({ club: 'carpet', motel: 'carpet', bank: 'tile' }[floor] ?? 'wood')
        : movement.ground(avatar.position) > 0.2
          ? 'sidewalk'
          : 'street';
      footsteps.strike(audio, { ...event, surface });
    },
    room: () => expansion,
    locked,
    driving: () => inCar,
  });
  movement.reset();
  for (const n of npcs) {
    n.model.position.y = movement.ground(n.model.position);
    n.model.visible = n.label.visible = false;
  }
  mobileMode();
  finishCity();
  let elapsed = 0,
    redraw = true;
  const atmosphere = enhance({
    scene,
    renderer,
    player,
    traffic,
    buildings,
    box,
    cityBox,
    mat,
    sun,
    camera,
    scenery,
    roads,
    obstruction,
    refresh: () => {
      redraw = true;
    },
  });
  const stepSound = document.createElement('button');
  stepSound.type = 'button';
  stepSound.id = 'stepSound';
  function showStepSetting() {
    stepSound.setAttribute('aria-pressed', String(stepsEnabled));
    stepSound.textContent = stepsEnabled ? 'Footsteps · On' : 'Footsteps · Off';
  }
  stepSound.onclick = () => {
    stepsEnabled = !stepsEnabled;
    if (stepsEnabled) startAudio();
    else footsteps.stop();
    showStepSetting();
    try {
      localStorage.setItem('velvet-step-audio', stepsEnabled ? 'on' : 'off');
    } catch {
      // Keep the session setting even with storage disabled.
    }
  };
  showStepSetting();
  if (globalThis.AudioContext) $('pausepanel').querySelector('.picture-controls')?.append(stepSound);
  let lastFrame = performance.now();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function animate() {
    requestAnimationFrame(animate);
    const now = performance.now();
    const delta = (now - lastFrame) / 1000;
    lastFrame = now;
    if (paused && !redraw) return;
    redraw = false;
    if (!edit.hidden) {
      portrait.render();
      return;
    }
    const dt = Math.min(delta, 0.16);
    const live = active && !paused && !dialog;
    if (!paused) elapsed += dt;
    music(dt);
    const focus = inCar ? player : avatar;
    if (dialog) {
      expansion.animateConversation?.(dt);
      if (missionDialog) {
        const near = nearestNpc();
        if (near) gait(near.n.model, elapsed, false, { talking: true });
      }
    }
    if (live) {
      // Small steps keep the car and player from tunnelling through geometry.
      const steps = Math.ceil(dt / 0.019);
      for (let i = 0; i < steps; i++) {
        const step = dt / steps;
        if (inCar) speed = movement.drive(step);
        else {
          movement.walk(step);
          speed = 0;
        }
        if (!expansion.inside) fleet.advance(step, inCar ? null : avatar.position, people);
      }
      angle = movement.angle;
      if (inCar) gait(driver, elapsed, false, { driving: true });
      else gait(avatar, elapsed, movement.pose.speed > 0.15, movement.pose);
      for (const n of npcs) {
        const distance = n.model.position.distanceTo(focus.position);
        n.model.visible = !expansion.inside && distance < 116;
        n.label.visible = n.model.visible && distance < 32;
        if (!n.model.visible) continue;
        gait(n.model, elapsed + n.x, false);
        n.label.quaternion.copy(camera.quaternion);
      }
      $('speed').textContent = inCar ? String(Math.round(Math.abs(speed) * 2.24)).padStart(2, '0') : '—';
      $('mode').textContent = inCar ? '1972 PALOMINO · COUPE' : 'ON FOOT · ' + profile.name.toUpperCase();
      const m = missions[Math.min(stage, missions.length - 1)],
        distance = Math.hypot(focus.position.x - m.x, focus.position.z - m.z);
      $('distance').textContent = finished ? 'FREE ROAM' : `${Math.round(distance)} M TO DESTINATION`;
      const near = nearestNpc();
      $('prompt').textContent = inCar
        ? Math.abs(speed) < 3
          ? 'F · Exit car'
          : ''
        : near && near.distance < 5
          ? 'E · Talk to ' + near.n.name
          : avatar.position.distanceTo(player.position) < 7
            ? 'F · Enter Palomino'
            : '';
      map();
      expansion.tick(dt);
    }

    driver.visible = inCar;
    fleet.illuminate(
      inCar,
      atmosphere.darkness,
      inCar && (keys[' '] || ((keys.s || keys.arrowdown) && speed > 0)),
    );
    fleet.render(focus.position, expansion.inside);
    if (active) {
      movement.view(dt, speed);
      sun.target.position.copy(focus.position);
    } else {
      camera.position.set(4.3 + (reduced.matches ? 0 : Math.sin(elapsed * 0.065) * 1.2), 3.25, 62);
      camera.lookAt(-16, 2.15, 51.6);
    }
    if (!reduced.matches && live) {
      diamond.rotation.y += dt;
      ring.scale.setScalar(1 + Math.sin(elapsed * 2) * 0.06);
    }
    if (active) expansion.present(dt);
    atmosphere.render(dt, expansion.inside, live);
  }
  animate();
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    redraw = true;
  });
}
