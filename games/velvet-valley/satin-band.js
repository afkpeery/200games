// Four original bars per act. Each row is a bass line, keyboard voicing
// and lead phrase in MIDI notes. Zero leaves an eighth note empty.
const charts = {
  // Ruby uses a syncopated bass and three keyboard accents to the bar.
  ruby: {
    bpm: 102,
    swing: 0,
    comp: [0, 3, 6],
    bars: [
      [
        [45, 0, 0, 52, 45, 0, 52, 0],
        [60, 64, 67, 71],
        [0, 76, 0, 74, 0, 72, 0, 71],
      ],
      [
        [38, 0, 0, 45, 38, 0, 45, 0],
        [60, 64, 66, 69],
        [69, 0, 0, 0, 66, 0, 64, 0],
      ],
      [
        [43, 0, 0, 50, 43, 0, 50, 0],
        [59, 62, 66, 69],
        [0, 67, 0, 71, 74, 0, 0, 71],
      ],
      [
        [40, 0, 0, 47, 40, 0, 47, 44],
        [56, 62, 65, 71],
        [68, 0, 0, 71, 0, 77, 76, 0],
      ],
    ],
  },
  // Pearl swings the eighths over a walking bass.
  pearl: {
    bpm: 78,
    swing: 0.29,
    comp: [0, 5],
    bars: [
      [
        [37, 0, 41, 0, 44, 0, 36, 0],
        [53, 60, 63, 68],
        [72, 0, 0, 68, 0, 70, 0, 0],
      ],
      [
        [34, 0, 41, 0, 44, 0, 38, 0],
        [56, 60, 61, 65],
        [0, 65, 0, 68, 72, 0, 0, 0],
      ],
      [
        [39, 0, 46, 0, 49, 0, 45, 0],
        [54, 61, 65, 70],
        [70, 0, 0, 66, 0, 65, 0, 63],
      ],
      [
        [44, 0, 39, 0, 36, 0, 34, 0],
        [54, 60, 65, 70],
        [0, 60, 63, 0, 0, 65, 0, 68],
      ],
    ],
  },
  // Kit gets four on the floor, clipped chords and octave jumps.
  kit: {
    bpm: 122,
    swing: 0,
    comp: [1, 3, 4, 7],
    bars: [
      [
        [38, 50, 0, 45, 38, 50, 0, 45],
        [60, 64, 65, 69],
        [74, 0, 72, 0, 0, 69, 72, 0],
      ],
      [
        [43, 55, 0, 50, 43, 55, 0, 41],
        [59, 62, 65, 69],
        [0, 71, 74, 0, 0, 0, 76, 74],
      ],
      [
        [34, 46, 0, 41, 34, 46, 0, 41],
        [57, 62, 65, 70],
        [77, 0, 74, 0, 0, 70, 69, 0],
      ],
      [
        [33, 45, 0, 40, 33, 45, 0, 37],
        [55, 61, 64, 69],
        [0, 69, 73, 0, 76, 0, 0, 0],
      ],
    ],
  },
};

// The encore pianist plays a second chorus over the same rhythm section.
// Each bar gives the chord attacks in eighths, the voicing and the melody.
// prettier-ignore
const encores = {
  // Last light. Two broad arcs that settle into a half-time close.
  ruby: [
    [[1, 4, 7], [55, 60, 64, 69], [69, 0, 72, 76, 0, 79, 0, 76]],
    [[1, 4],    [54, 60, 64, 71], [74, 0, 0, 71, 0, 69, 0, 0]],
    [[1, 4, 7], [55, 59, 64, 69], [67, 0, 71, 74, 0, 79, 0, 76]],
    [[0, 4],    [56, 59, 62, 65], [77, 0, 0, 0, 76, 0, 0, 0]],
  ],
  // Blue velvet swing. Chords answer the pickups on the backbeat.
  pearl: [
    [[2, 6],    [53, 58, 63, 68], [0, 65, 68, 0, 70, 72, 0, 0]],
    [[1, 4],    [56, 61, 63, 65], [73, 0, 0, 72, 0, 68, 65, 0]],
    [[2, 6],    [54, 58, 61, 65], [0, 66, 70, 0, 73, 77, 0, 0]],
    [[1, 4, 6], [54, 58, 60, 63], [75, 0, 0, 72, 70, 0, 68, 0]],
  ],
  // Sunset express. Alternating octave calls over offbeat piano stabs.
  kit: [
    [[1, 3, 5, 7], [53, 57, 60, 65], [69, 81, 0, 77, 0, 74, 72, 0]],
    [[0, 3, 5, 6], [53, 59, 64, 69], [67, 79, 0, 76, 0, 74, 0, 71]],
    [[1, 3, 5, 7], [53, 58, 62, 67], [70, 82, 0, 79, 0, 77, 74, 0]],
    [[0, 3, 6],    [55, 61, 64, 66], [76, 0, 73, 69, 0, 73, 76, 0]],
  ],
};

// Synthesize once on demand. Wrapping every tail over the loop boundary
// keeps the downbeat clean even if rendering stalls for several frames.
function record(audio, artist, encore, rhythmTrack) {
  const { bpm, swing, comp, bars } = charts[artist];
  const jazz = artist === 'pearl',
    disco = artist === 'kit';
  const rate = 16000;
  const length = Math.round((rate * 60 * bars.length * 4) / bpm);
  const eighth = length / (bars.length * 8);
  const tracks = [rhythmTrack ?? audio.createBuffer(1, length, rate), audio.createBuffer(1, length, rate)];
  const rhythm = rhythmTrack ? null : tracks[0].getChannelData(0),
    keys = tracks[1].getChannelData(0);
  // A single small wavetable handles pitched instruments and the drum skins.
  const turn = 8192,
    mask = turn - 1,
    phase = turn / rate;
  const sine = new Float32Array(turn);
  for (let i = 0; i < turn; i++) sine[i] = Math.sin((i * 2 * Math.PI) / turn);
  let seed = 1977;

  function note(track, start, pitch, beats, level, color) {
    const step = phase * 440 * 2 ** ((pitch - 69) / 12);
    const n = Math.round(eighth * beats);
    const attack = rate * (jazz ? 0.013 : 0.006);
    for (let i = 0; i < n; i++) {
      const tail = 1 - i / n;
      const angle = i * step;
      const fundamental = sine[angle & mask];
      const harmonics = 0.65 * sine[(angle * 2) & mask] + 0.35 * sine[(angle * 3) & mask];
      const envelope = Math.min(1, i / attack) * tail * tail;
      track[(start + i) % length] += level * envelope * (fundamental + color * harmonics * tail);
    }
  }

  function drums(start, i) {
    const backbeat = i === 2 || i === 6;
    const kick = i === 0 || i === 4 || (disco ? backbeat : !jazz && i === 3);
    const n = Math.round(rate * (jazz ? 0.21 : 0.16));
    let angle = 0,
      previous = 0;
    for (let k = 0; k < n; k++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      const t = 1 - k / n;
      const cube = t * t * t;
      angle += phase * (48 + 91 * cube * cube * t * t);
      const thump = kick ? sine[angle & mask] * (jazz ? 0.06 : 0.105) : 0;
      const snare = backbeat ? 0.028 * noise + 0.019 * sine[(phase * 184 * k) & mask] : 0;
      const hat = (noise - previous) * (i % 2 ? 0.021 : 0.008) * (disco ? cube : cube * cube);
      rhythm[(start + k) % length] += (thump + snare + hat) * t * t;
      previous = noise;
    }
  }

  bars.forEach(([bass, chord, melody], bar) => {
    const [accents, voicing, lead] = encore ? encores[artist][bar] : [comp, chord, melody];
    for (let i = 0; i < 8; i++) {
      const start = Math.round((bar * 8 + i + (i % 2) * swing) * eighth);
      if (rhythm) {
        drums(start, i);
        if (bass[i]) note(rhythm, start, bass[i], disco ? 1.3 : 2.35, 0.085, 0.47);
      }
      if (accents.includes(i)) {
        for (const pitch of voicing)
          note(keys, start, pitch, jazz ? 5.4 : disco ? 0.84 : 2.1, 0.025, disco ? 0.69 : 0.24);
      }
      if (lead[i]) note(keys, start, lead[i], jazz ? 3.6 : disco ? 1.38 : 2.17, 0.065, jazz ? 0.12 : 0.42);
    }
  });
  return tracks;
}

export function createBand() {
  const records = new Map();
  let context, tracks, voices, lastMix;
  function stop() {
    if (!voices) return;
    const now = context.currentTime;
    for (const { source, level } of voices) {
      level.gain.cancelScheduledValues(now);
      level.gain.setTargetAtTime(0, now, 0.012);
      source.stop(now + 0.075);
    }
    voices = null;
  }

  function update(audio, show) {
    if (!audio || audio.state === 'closed' || !Object.hasOwn(charts, show?.artist) || show.phase === 'idle') {
      stop();
      return;
    }
    let at = audio.currentTime;
    const { artist } = show;
    const style = show.style === 'encore' ? 'encore' : 'signature';
    if (!records.has(artist)) records.set(artist, {});
    const songs = records.get(artist);
    if (!songs[style]) {
      songs[style] = record(audio, artist, style === 'encore', songs.rhythm);
      songs.rhythm = songs[style][0];
    }
    if (!voices || context !== audio || tracks !== songs[style]) {
      stop();
      context = audio;
      tracks = songs[style];
      at = audio.currentTime + 0.01;
      voices = tracks.map((buffer) => {
        const source = audio.createBufferSource(),
          level = audio.createGain();
        source.buffer = buffer;
        source.loop = true;
        level.gain.value = 0;
        source.connect(level).connect(audio.destination);
        source.onended = () => {
          source.disconnect();
          level.disconnect();
        };
        // When unmuting or resuming during a solo, join its current beat.
        source.start(at, (show.elapsed || 0) % buffer.duration);
        return { source, level };
      });
      lastMix = null;
    }
    const mix =
      show.cue === 'band' ? 1 : show.phase === 'feature' ? 0.72 : show.phase === 'bow' ? 0.55 : 0.46;
    if (mix === lastMix) return;
    lastMix = mix;
    voices[0].level.gain.setTargetAtTime(0.28 + 0.6 * mix, at, 0.024);
    voices[1].level.gain.setTargetAtTime(mix, at, 0.032);
  }
  return { update, stop };
}
