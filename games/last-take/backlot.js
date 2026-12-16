import * as T from 'three';
import { person, gait } from './characters.js';

// The backlot has its own call sheet. No exploration event can affect a run score.
const saveKey = 'last-take.backlot.v1';
const stations = [
  {
    name: 'Nia',
    role: 'Director',
    model: 'nia',
    jacket: '#8e493c',
    x: 1.38,
    s: 4.2,
    radius: 0.81,
    task: 'Talk to Nia',
  },
  { name: 'Foley booth', role: 'Alley microphone', x: -1.47, s: 28, radius: 1.13, task: 'Record the rain' },
  { name: 'Camera B', role: 'Orbital unit', x: 1.45, s: 48, radius: 1.35, task: 'Film the distress signal' },
  {
    name: 'Sol',
    role: 'Sound editor',
    model: 'sol',
    jacket: '#42586b',
    x: -1.42,
    s: 68,
    radius: 0.81,
    task: 'Choose a cut with Sol',
  },
  {
    name: 'Edie',
    role: 'Projectionist',
    model: 'edie',
    jacket: '#547154',
    x: 1.48,
    s: 88,
    radius: 0.81,
    task: 'Deliver the tape to Edie',
  },
];

function readProgress() {
  try {
    const entry = JSON.parse(localStorage.getItem(saveKey));
    if (
      Number.isInteger(entry?.stage) &&
      entry.stage >= 0 &&
      entry.stage <= stations.length &&
      (entry.stage < 4 || ['rain', 'signal'].includes(entry.cut))
    )
      return entry;
  } catch {
    /* Storage is optional. */
  }
  return { stage: 0, cut: null };
}

export function createBacklot({ world, env, sets, $, camera, effect, clearInput, reduce }) {
  const {
    rng,
    group,
    box,
    black,
    iron,
    amber,
    teal,
    sign,
    batch,
    buildFloor,
    setPiece,
    gate,
    hazard,
    pickup,
    tube,
    bar,
    part,
  } = env;
  const root = group(world);
  const marker = new T.Vector3();
  const progress = readProgress();
  const done = () => progress.stage === stations.length;
  let nearby = null,
    speaker = null,
    saved = true,
    recording = -1,
    rollStarted = -10;
  const showEffect = (i, time) => {
    if (i === 1 || i === 2) {
      recording = i;
      rollStarted = time;
    }
    effect(i, progress.cut);
  };
  let elapsed = 0;
  const dialog = $('conversation');
  const entries = stations.map((station) => ({ ...station }));
  function setText(id, text) {
    if ($(id).textContent !== text) $(id).textContent = text;
  }
  function updateSheet() {
    const stage = progress.stage;
    const cut = progress.cut === 'rain' ? 'Rain cut' : 'Signal cut';
    setText('lot-task', done() ? cut + ' · Crew pass earned' : entries[stage].task);
    setText('lot-part', done() ? 'Wrapped' : 'Scene ' + (stage + 1) + ' / 5');
    setText('lot-credit', done() ? 'Crew pass · ' + cut : stage ? 'Resume · Scene ' + (stage + 1) : 'Free roam');
    setText('lot-saved', saved ? '' : 'Session only');
    if (entries[1].light) entries[1].light.material = stage > 1 ? teal : amber;
    if (entries[2].camera) {
      entries[2].light.material = stage > 2 ? teal : amber;
    }
    if (entries[3].tape) entries[3].tape.visible = stage < 4;
    if (entries[4].tape) entries[4].tape.visible = done();
  }
  updateSheet();

  function instrumentCamera(job) {
    // The orbital unit reuses the runner dolly. Dress the lens for the insert shot.
    const unit = job.camera;
    const aluminium = new T.MeshStandardMaterial({
      color: 0xd3d6c8,
      roughness: 0.36,
      metalness: 0.27,
      emissive: 0x242c30,
    });
    const details = group(unit);
    const glass = new T.MeshStandardMaterial({ color: 0x152e40, roughness: 0.09, metalness: 0.58 });
    for (const [z, r, mat] of [
      [0.46, 0.189, aluminium],
      [0.488, 0.181, black],
      [0.508, 0.152, iron],
      [0.521, 0.137, glass],
    ]) {
      part(details, tube, mat, 0, 1.29, z, r, 0.024, r).rotation.x = Math.PI / 2;
    }
    box(details, aluminium, 0, 1.482, -0.13, 0.684, 0.056, 0.72);
    box(details, iron, -0.35, 1.285, -0.135, 0.06, 0.318, 0.48);
    sign(details, 'UNIT B', -0.418, 1.311, -0.135, 0.41, 0.101, '#292c2a', '#ddd5b3').rotation.y = -Math.PI / 2;
    box(details, aluminium, 0, 1.047, -0.12, 0.668, 0.064, 0.7);
    for (const x of [-0.265, 0.265]) {
      bar(details, aluminium, [x, 1.51, -0.08], [x, 1.652, -0.08], 0.023);
    }
    bar(details, black, [-0.27, 1.652, -0.08], [0.27, 1.652, -0.08], 0.036);
    box(details, iron, -0.39, 1.65, -0.035, 0.374, 0.235, 0.186);
    box(details, black, -0.39, 1.65, 0.063, 0.34, 0.201, 0.034);
    for (let n = 0; n < 8; n++) {
      const h = 0.026 + 0.031 * ((n * 3) % 4);
      box(details, teal, -0.53 + n * 0.039, 1.57 + h * 0.5, 0.082, 0.022, h, 0.007);
    }
    sign(details, 'CAMERA B', 0, 0.387, 0.794, 0.91, 0.143);
    for (let n = 0; n < 5; n++) box(details, aluminium, -0.39, 1.28, -0.281 + n * 0.071, 0.035, 0.163, 0.025);
    batch(details);
    job.light = box(unit, amber, -0.258, 1.37, 0.25, 0.107, 0.066, 0.04);
  }

  function build() {
    if (root.children.length) return;
    for (let n = -1; n <= 9; n++) {
      const set = Math.max(0, Math.floor(n / 2));
      const tile = group(root, 0, 0, -n * 10);
      buildFloor(tile, set, null, 10);
      setPiece(tile, set, rng(4571 + n), n + 2);
      if (n > 0 && n % 2 === 0) gate(tile, set, 0);
      if (n === 9) {
        box(tile, iron, 0, 2.5, -8, 8, 5, 0.46);
        sign(tile, 'END OF LOT', 0, 2.48, -7.75, 3.55, 0.51);
      }
      batch(tile);
    }
    for (const [i, job] of entries.entries()) {
      const base = (job.base = group(root, job.x, 0, -job.s));
      if (job.model) {
        job.actor = person({ model: job.model, jacket: job.jacket, height: 1.84 });
        base.add(job.actor);
      }
      if (i === 1) {
        const stand = hazard('boom', base, 0, 0);
        job.mic = stand.body;
        box(base, black, 0, 0.52, 0, 1.87, 1.04, 0.68);
        sign(base, 'FOLEY', 0, 0.74, 0.35, 0.92, 0.22);
        const desk = group(base);
        box(desk, iron, 0, 1.045, 0, 1.98, 0.089, 0.714);
        box(desk, iron, 0, 0.38, 0.35, 1.74, 0.265, 0.043);
        for (const x of [-0.72, -0.56, 0.56, 0.72]) {
          part(desk, tube, black, x, 0.38, 0.396, 0.068, 0.052, 0.068).rotation.x = Math.PI / 2;
          box(desk, teal, x, 0.412, 0.428, 0.012, 0.048, 0.006);
        }
        batch(desk);
        job.light = box(base, amber, 0, 0.405, 0.387, 0.748, 0.025, 0.033);
        job.meter = box(base, teal, 0, 0.336, 0.387, 0.65, 0.03, 0.033);
      }
      if (i === 2) {
        job.camera = hazard('dolly', base, 0, 0).body;
        instrumentCamera(job);
      }
      if (i >= 3) {
        const table = group(base, job.x < 0 ? -1.07 : 1.07, 0, 0);
        box(table, black, 0, 0.44, 0, 1.04, 0.88, 0.66);
        box(table, iron, 0, 0.875, 0, 1.12, 0.055, 0.73);
        sign(table, 'EDIT  /  05', 0, 0.62, 0.34, 0.82, 0.16);
        job.tape = pickup('vhs', table, 0, 1.14, 0, 0).g;
      }
    }
    updateSheet();
  }

  function close() {
    speaker = null;
    if (dialog.open) dialog.close();
    clearInput();
    if (root.visible) $('game').querySelector('canvas').focus({ preventScroll: true });
  }

  function dialogue(line, answers) {
    setText('speaker', speaker.name);
    setText('department', speaker.role);
    setText('dialogue-line', line);
    const options = $('answers');
    options.replaceChildren(
      ...answers.map(([label, act]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.onclick = act;
        return button;
      }),
    );
    if (!dialog.open) dialog.showModal();
    options.firstElementChild.focus({ preventScroll: true });
  }
  function deliver(cut) {
    const stage = progress.stage;
    if (cut) progress.cut = cut;
    progress.stage++;
    try {
      localStorage.setItem(saveKey, JSON.stringify(progress));
    } catch {
      saved = false;
    }
    updateSheet();
    showEffect(stage, elapsed);
    const response = [
      'First stop, the noir alley. Get a clean recording of that rain. Then head to the spaceship for a shot of the beacon.',
      'Rain recorded. The boom has picked up a faint pulse underneath it. Can you catch that pulse on Camera B?',
      'Signal captured. The beacon flashes in time with the rain. Sol has an edit bay at the castle.',
      progress.cut === 'rain'
        ? 'I’ll fade the signal out under the rain. Here’s the tape. Edie is up on the roof.'
        : 'I’ll cut to black on the third pulse. Here’s the tape. Take it to Edie on the roof.',
      progress.cut === 'rain'
        ? 'The last shot faded into rain. Nobody moved until the credits rolled. Welcome to the crew.'
        : 'The last pulse hit and the whole roof went dark. Perfect timing. Welcome to the crew.',
    ];
    dialogue(response[stage], [[done() ? 'Keep exploring' : 'Continue', close]]);
  }
  function interact() {
    if (!nearby || dialog.open) return;
    speaker = nearby;
    clearInput();
    const i = entries.indexOf(speaker);
    const stage = progress.stage;
    const replay = () => {
      showEffect(i, elapsed);
      close();
    };
    if (i === stage) {
      switch (i) {
        case 0:
          dialogue(
            'Our final reel got soaked in the rain machine. We have one shot to rebuild it before the rooftop screening. Can you help?',
            [
              ['Count me in', () => deliver()],
              [
                'What’s the story?',
                () =>
                  dialogue(
                    'A pilot hears a distress call through a storm. We need the storm and the signal. You and Sol get to decide what the audience hears last.',
                    [['I’ll do it', () => deliver()]],
                  ),
              ],
            ],
          );
          break;
        case 1:
          dialogue('The rain machine is running. The boom is live. Roll sound for the storm sequence?', [
            ['Roll sound', () => deliver()],
          ]);
          break;
        case 2:
          dialogue('The distress beacon is blinking off camera. Pan left and roll for three flashes?', [
            ['Pan and record', () => deliver()],
          ]);
          break;
        case 3:
          dialogue(
            'I’ve lined up the storm and the beacon. Should our pilot hear the rain again, or should we leave the audience with the signal?',
            [
              ['Fade to rain', () => deliver('rain')],
              ['End on the signal', () => deliver('signal')],
            ],
          );
          break;
        case 4:
          dialogue('The audience is seated. Have you got the final cut?', [
            ['Hand over the tape', () => deliver()],
          ]);
          break;
      }
    } else {
      const reminder = done()
        ? 'The screening is over. Enjoy the lot.'
        : 'The call sheet says “' + entries[stage].task + '.”';
      const line = [
        'Cut together five sets and the audience sees a single impossible place.',
        'Foley trick — the thunder on this track comes from a sheet of tin.',
        'The beacon is a bicycle lamp reflected in a playing card.',
        'I cut on the actor’s breath. It buys us half a second of silence.',
        'I keep the projector warm between screenings.',
      ][i];
      const actions = [[done() ? 'Thanks' : 'Got it', close]];
      if ((i === 1 || i === 2 || i === 4) && i < stage)
        actions.unshift([i === 2 ? 'Replay flashes' : 'Play audio', replay]);
      dialogue(line + ' ' + reminder, actions);
    }
  }
  $('lot-use').onclick = interact;
  $('walk-away').onclick = close;
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });

  function update(x, s, time) {
    elapsed = time;
    const age = time - rollStarted;
    const pan = T.MathUtils.smoothstep(age, 0, 0.86);
    const booth = entries[1],
      unit = entries[2];
    const live = recording === 1 && age < 1.7;
    booth.mic.rotation.z = live && !reduce ? 0.09 * Math.sin(age * 5) * Math.sin(age * 1.84) : 0;
    booth.light.material = live || progress.stage < 2 ? amber : teal;
    booth.meter.scale.x = live && !reduce ? 0.26 + 0.49 * Math.abs(Math.sin(age * 14)) : 0.26;
    booth.meter.position.x = (booth.meter.scale.x - 0.748) * 0.5;
    const roll = recording === 2 && age < 0.95;
    unit.camera.rotation.y = progress.stage < 3 ? 0.17 : roll && !reduce ? 0.17 - 0.97 * pan : -0.8;
    unit.light.material = progress.stage < 3 || (roll && (reduce || age % 0.31 < 0.15)) ? amber : teal;
    const index = Math.min(4, Math.floor(s / 20));
    setText('lot-location', sets[index].name);
    nearby = null;
    for (const job of entries) {
      const dist = Math.hypot(x - job.x, s - job.s);
      job.base.visible = dist < 38;
      if (!job.base.visible) continue;
      if (dist <= 2.45) nearby = job;
      if (job.actor) {
        job.actor.rotation.y = dist < 5 ? Math.atan2(x - job.x, job.s - s) : 0;
        gait(job.actor, reduce ? 0 : time, false, { speed: 0, talking: job === speaker && !reduce });
      }
    }
    $('lot-use').hidden = !nearby;
    if (nearby) setText('lot-verb', (nearby.model ? 'Talk to ' : 'Use ') + nearby.name);
    const target = entries[progress.stage];
    const sign = $('lot-marker');
    sign.hidden = true;
    if (target) {
      const d = Math.hypot(x - target.x, s - target.s);
      const dir =
        Math.abs(s - target.s) < 1 ? (x < target.x ? 'Right' : 'Left') : s > target.s ? 'Back' : 'Ahead';
      setText('lot-range', nearby === target ? 'Here' : dir + ' · ' + Math.ceil(d) + ' m');
      if (d < 30 && !speaker) {
        marker.set(target.x, target.mic ? 3.24 : 2.29, -target.s).project(camera);
        sign.hidden = marker.z > 1 || marker.z < 0 || Math.abs(marker.x) > 0.97 || Math.abs(marker.y) > 0.93;
        sign.style.left = 50 + marker.x * 50 + '%';
        sign.style.top = 50 - marker.y * 50 + '%';
      }
    } else setText('lot-range', '');
  }

  // Frame both sides of a conversation along the player's approach, with
  // the camera on the open side when the player is close to a set wall.
  function frameShot(camera, runner, x, s) {
    if (!speaker) return;
    const dx = speaker.x - x,
      dz = s - speaker.s;
    const d = Math.hypot(dx, dz);
    const mobile = camera.aspect < 0.9;
    if (speaker.actor) {
      const fx = dx / d,
        fz = dz / d;
      const depth = Math.max(2.6, d + 0.84);
      const left = speaker.x - fx * depth;
      const side = Math.abs(left - fz) < 3.2 ? 1 : -1;
      camera.position.set(
        T.MathUtils.clamp(left - fz * side, -3.25, 3.25),
        1.68,
        -speaker.s - fz * depth + fx * side,
      );
      runner.root.rotation.y = Math.atan2(-fx, -fz);
      camera.lookAt(speaker.x + fz * side * 0.18, 1.12, -speaker.s - fx * side * 0.18);
    } else {
      // Insert shot of the boom or camera, clear of the player's silhouette.
      runner.root.visible = false;
      camera.position.set(speaker.x - Math.sign(speaker.x) * 1.16, 1.82, -speaker.s + 3.25);
      camera.lookAt(speaker.x, speaker.mic ? 1.12 : 0.83, -speaker.s);
    }
    camera.fov = mobile ? 58 : 43;
  }

  const blocks = [...entries, { x: -2.49, s: 68, radius: 0.92 }, { x: 2.55, s: 88, radius: 0.92 }];
  root.visible = false;
  return {
    blocks,
    interact,
    update,
    frameShot,
    get talking() {
      return !!speaker;
    },
    spawn() {
      return Math.max(0.55, entries[Math.min(4, progress.stage)].s - 1.73);
    },
    open(active) {
      recording = -1;
      root.visible = active;
      if (active) build();
      else if (dialog.open) close();
    },
  };
}
