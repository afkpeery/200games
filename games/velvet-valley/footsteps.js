// Short contact sounds built from a low sole impact, filtered surface noise
// and, on hard indoor floors, a few early reflections.
const floors = {
  street: { pitch: 112, edge: 0.17, grain: 0.88, ring: 0, echo: 0 },
  sidewalk: { pitch: 136, edge: 0.42, grain: 0.41, ring: 0, echo: 0 },
  wood: { pitch: 97, edge: 0.17, grain: 0.28, ring: 243, echo: 0.12 },
  carpet: { pitch: 82, edge: 0.01, grain: 0.22, ring: 0, echo: 0 },
  tile: { pitch: 153, edge: 0.57, grain: 0.21, ring: 912, echo: 0.24 },
};

function contact(audio, floor, variant) {
  const rate = 24000;
  const buffer = audio.createBuffer(1, rate * 0.16, rate);
  const samples = buffer.getChannelData(0);
  const { pitch, edge, grain, ring, echo } = floor;
  const angle = ((2 * Math.PI) / rate) * (0.96 + 0.025 * variant);
  let seed = 1977 + variant * 319,
    low = 0,
    mid = 0,
    phase = 0;
  let thud = 1,
    click = 1,
    scuff = 1;
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    mid += 0.23 * (noise - mid);
    low += 0.048 * (mid - low);
    phase += angle * pitch * (0.73 + 0.64 * thud);
    const sole = (0.32 * Math.sin(phase) + low) * thud;
    const scrape = (mid - low) * grain * scuff + (noise - mid) * edge * click;
    const resonance = ring ? 0.16 * Math.sin(i * angle * ring + 0.55 * thud) * thud : 0;
    samples[i] = (sole + scrape + resonance) * Math.min(1, i / 28, (samples.length - i) / 160);
    thud *= 0.9983;
    click *= 0.995;
    scuff *= 0.9988;
  }
  if (echo) {
    const delay = Math.round(rate * 0.019);
    for (let i = delay; i < samples.length; i++) samples[i] += echo * samples[i - delay];
  }
  return buffer;
}

const unit = (value) => Math.max(0, Math.min(1, value));

export function createFootsteps() {
  const samples = new Map();
  const active = new Set();
  let sequence = 0;

  function strike(audio, { surface = 'street', speed = 3, crouch = 0, side = 1, landing = false } = {}) {
    if (!audio || audio.state === 'closed' || (!landing && speed <= 0)) return;
    // A suspended live context queues nodes until the next user gesture.
    // OfflineAudioContext intentionally accepts events before rendering starts.
    if (audio.state === 'suspended' && !audio.startRendering) return;
    const floor = Object.hasOwn(floors, surface) ? floors[surface] : floors.street;
    if (!samples.has(floor)) samples.set(floor, []);
    const variants = samples.get(floor);
    const run = unit((speed - 3) / 7.65);
    const soft = unit(Number(crouch));
    const weight =
      (landing ? 0.26 : 0.12 + 0.072 * run) * (1 - 0.65 * soft) * (surface === 'carpet' ? 0.58 : 1);
    const now = audio.currentTime;
    const pan = audio.createStereoPanner?.();
    if (pan) {
      pan.pan.value = landing ? 0 : Math.sign(side) * 0.14;
      pan.connect(audio.destination);
    }
    let remaining = 2;

    function tap(delay, gain, rate, variant) {
      const source = audio.createBufferSource();
      const level = audio.createGain();
      source.buffer = variants[variant] ??= contact(audio, floor, variant);
      source.playbackRate.value = rate;
      level.gain.value = gain;
      source.connect(level).connect(pan || audio.destination);
      const voice = { source, level };
      active.add(voice);
      source.onended = () => {
        active.delete(voice);
        source.disconnect();
        level.disconnect();
        if (--remaining === 0) pan?.disconnect();
      };
      source.start(now + delay);
    }

    // A sprint shortens the roll through the sole. Landings put the second
    // shoe down almost immediately, with a softer, lower-pitched impact.
    const variant = sequence++ % 5;
    const pitch = (landing ? 0.84 : 1 + 0.07 * run) * (1 - soft * 0.08);
    tap(0, weight, pitch, variant);
    tap(
      landing ? 0.026 : 0.091 - 0.048 * run + 0.013 * soft,
      weight * (landing ? 0.78 : 0.52),
      pitch * (landing ? 0.96 : 1.17),
      (variant + 2) % 5,
    );
  }

  function stop() {
    for (const { source, level } of active) {
      const now = source.context.currentTime;
      level.gain.setTargetAtTime(0, now, 0.003);
      source.stop(now + 0.017);
    }
    active.clear();
  }

  return { strike, stop };
}
