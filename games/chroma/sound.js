// Original mono one-shots, baked once so a burst needs only one source per event.
function makeKit(ctx, random) {
  const rate = 32000, frame = ms => Math.round(ms * rate / 1000);

  function clip(ms, compose, room = false) {
    const buffer = ctx.createBuffer(1, frame(ms), rate), out = buffer.getChannelData(0);
    // Time is in milliseconds. The pitch transient settles before the body decays.
    function ring(at, length, level, hz, sweep = 0, attack = 0.6) {
      const n = frame(length), start = frame(at), fall = Math.exp(-6 / n);
      const rise = frame(attack), bend = fall * fall, step = 2 * Math.PI / rate;
      let phase = 0;
      for (let i = 0; i < n; i++) {
        phase += (hz + sweep) * step;
        out[start + i] += Math.sin(phase) * level * Math.min(1, i / rise, (n - i) / 48);
        sweep *= bend;
        level *= fall;
      }
    }
    function spray(at, length, level, low, high) {
      const n = frame(length), start = frame(at), fall = Math.exp(-5 / n);
      const a = 1 - Math.exp(-2 * Math.PI * high / rate), b = 1 - Math.exp(-2 * Math.PI * low / rate);
      let top = 0, bottom = 0;
      for (let i = 0; i < n; i++) {
        top += (random() * 2 - 1 - top) * a;
        bottom += (top - bottom) * b;
        out[start + i] += (top - bottom) * level * Math.min(1, i / 8, (n - i) / 16);
        level *= fall;
      }
    }
    compose(ring, spray);
    if (room) {
      // Damped early reflections from the Foundry walls. No live reverb graph.
      const dry = out.slice(0, frame(100));
      for (const [delay, amount] of [[27, .19], [41, -.13], [64, .09], [91, .05], [123, -.03]]) {
        const start = frame(delay + 3 * random());
        let reflection = 0;
        for (let i = 0; i < dry.length; i++) {
          reflection += .31 * (dry[i] - reflection);
          out[start + i] += amount * reflection;
        }
      }
    }
    let peak = .001;
    for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
    for (let i = 0; i < out.length; i++) out[i] /= peak;
    return buffer;
  }

  const shots = [], impacts = [];
  for (let take = 0; take < 4; take++) {
    shots.push(clip(230, (ring, spray) => {
      // Valve tick, short pressure release, barrel resonance and returning bolt.
      spray(0, 8, .47, 1700, 11000);
      spray(1, 43, 1.22, 250, 4800);
      ring(1, 46, .45, 178 + 5 * take, 360);
      ring(1, 21, .26, 566 + 11 * take, 95);
      spray(2, 88, .36, 500, 2900);
      const bolt = 17 + 5 * random();
      spray(bolt, 15, .51, 950, 9200);
      ring(bolt, 20, .13, 2130 + 180 * random());
    }, true));
    impacts.push(clip(230, (ring, spray) => {
      // Thin shell cracking, soft impact, then a scatter of tiny liquid pops.
      spray(0, 12, .89, 1200, 9500);
      ring(1, 57, .48, 105, 125);
      spray(1, 63, 1.07, 170, 1850);
      for (let i = 0; i < 13; i++) {
        const at = 3 + random() ** 2 * 70, pitch = 550 + 1250 * random();
        ring(at, 11 + random() * 13, .15 / (1 + at / 27), pitch, -.63 * pitch);
        spray(at, 13, .26 / (1 + at / 35), 700, 5700);
      }
    }, true));
  }
  const taken = clip(285, (ring, spray) => {
    spray(12, 136, .68, 230, 1900);
    ring(14, 235, .59, 77, 106);
    ring(45, 198, .28, 160, 93);
  });
  const chime = (notes, start, gap, tail) => clip(start + notes.length * gap + tail, ring => {
    notes.forEach((hz, i) => {
      const at = start + gap * i;
      ring(at, tail, .64, hz, 0, 4);
      ring(at, tail * .5, .16, hz * 2.01, 0, 2);
      ring(at, tail, .3, hz / 2, 0, 6);
    });
  });
  return {
    shot: shots, impact: impacts, taken, tag: chime([880, 1175], 18, 48, 176),
    round: chime([440, 587, 740], 105, 77, 410),
    match: chime([440, 587, 740, 880, 1175], 105, 82, 615)
  };
}

export function createSound() {
  let ctx, kit, bus, paused = false, shot = 0, impact = 0, seed = 19751;
  // Keep audio variation independent of the arena and AI random stream.
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const voices = new Map(), page = globalThis.document;
  const quiet = () => paused || page?.hidden;
  function clear() {
    for (const [source, release] of voices) {
      source.stop();
      release();
    }
  }
  function sync() {
    if (!ctx || ctx.state === 'closed') return;
    if (quiet()) {
      clear();
      ctx.suspend().catch(() => {});
    } else ctx.resume().catch(() => {});
  }
  function enable(on) {
    if (!on) {
      page?.removeEventListener('visibilitychange', sync);
      clear();
      bus?.disconnect();
      ctx?.close?.()?.catch(() => {});
      ctx = bus = null;
      return;
    }
    if (!ctx) {
      try {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio({ latencyHint: 'interactive' });
        bus = ctx.createWaveShaper();
        bus.curve = Float32Array.from({length: 1025}, (_, i) => Math.tanh(i / 512 - 1));
        bus.connect(ctx.destination);
        kit ??= makeKit(ctx, random);
        page?.addEventListener('visibilitychange', sync);
      } catch {
        enable(false);
        return;
      }
    }
    sync();
  }

  function play(key, volume, pan = 0, distance = 0) {
    if (!ctx || quiet() || ctx.state !== 'running') return;
    const spatial = key === 'shot' || key === 'impact';
    if (voices.size >= (spatial ? 10 : 12)) return; // Reserve two cues for a deciding hit.
    const d = Math.max(0, Math.min(30, distance));
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    const nodes = [source, gain];
    source.buffer = spatial ? kit[key][(key === 'shot' ? shot++ : impact++) % 4] : kit[key];
    gain.gain.value = volume / (1 + .086 * d);
    if (spatial) {
      source.playbackRate.value = .972 + .056 * random();
      if (d > 1) {
        const filter = ctx.createBiquadFilter();
        filter.frequency.value = 15000 / (1 + .14 * d);
        filter.Q.value = -.8;
        nodes.push(filter);
      }
      if (ctx.createStereoPanner) {
        const stereo = ctx.createStereoPanner();
        stereo.pan.value = .88 * Math.max(-1, Math.min(1, pan));
        nodes.push(stereo);
      }
    }
    nodes.reduce((prev, next) => prev.connect(next)).connect(bus);
    const release = () => {
      for (const node of nodes) node.disconnect();
      voices.delete(source);
      source.onended = null;
    };
    voices.set(source, release);
    source.onended = release;
    source.start(ctx.currentTime + d / 343);
  }
  return {
    enable,
    shot: (pan, distance) => play('shot', .74, pan, distance),
    impact: (pan, distance) => play('impact', .6, pan, distance),
    tag: taken => play(taken ? 'taken' : 'tag', taken ? .33 : .17),
    round: match => play(match ? 'match' : 'round', .21),
    pause() { paused = true; sync(); },
    resume() { paused = false; sync(); }
  };
}
