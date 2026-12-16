import assert from 'node:assert/strict';
import test from 'node:test';
import { createBand } from '../satin-band.js';

// Run the real synthesizer. Only the audio clock, connections and playback
// calls are simulated so these checks also work in Node without a sound card.
function audioClock() {
  return {
    currentTime: 12,
    sources: [],
    createBuffer(channels, length, sampleRate) {
      assert.equal(channels, 1);
      const samples = new Float32Array(length);
      return { duration: length / sampleRate, sampleRate, getChannelData: () => samples };
    },
    createGain() {
      return {
        gain: {
          cancelScheduledValues() {},
          setTargetAtTime(value) {
            this.value = value;
          },
        },
        connect() {},
      };
    },
    createBufferSource() {
      const source = {
        connect(level) {
          this.level = level;
          return level;
        },
        start(at, offset) {
          this.at = at;
          this.offset = offset;
        },
        stop(at) {
          this.stopAt = at;
        },
      };
      this.sources.push(source);
      return source;
    },
  };
}

for (const [artist, bpm] of [
  ['ruby', 102],
  ['pearl', 78],
  ['kit', 122],
]) {
  test(artist + ' keeps the house rhythm and plays a second piano part for all four bars', () => {
    const audio = audioClock();
    const band = createBand();
    const show = { artist, phase: 'feature' };
    band.update(audio, show);
    const [rhythm, piano] = audio.sources;
    const bass = rhythm.buffer.getChannelData(0);
    const original = bass.slice();
    band.update(audio, { ...show, style: 'signature', cue: 'band' });
    assert.equal(audio.sources.length, 2, 'the signature uses the regular show arrangement');
    assert.equal(piano.level.gain.value, 1);
    band.update(audio, { ...show, style: 'encore' });
    const [, , backing, encore] = audio.sources;
    assert.equal(audio.sources.length, 4);
    assert.ok(piano.stopAt > audio.currentTime);
    assert.equal(backing.buffer, rhythm.buffer);
    assert.deepEqual(bass, original, 'rendering the encore must not overdub the shared rhythm track');
    const first = piano.buffer.getChannelData(0);
    const second = encore.buffer.getChannelData(0);
    assert.equal(first.length, second.length);
    for (let bar = 0; bar < 4; bar++) {
      let change = 0;
      for (let i = Math.floor((bar * first.length) / 4); i < Math.floor(((bar + 1) * first.length) / 4); i++) {
        change += Math.abs(first[i] - second[i]);
      }
      assert.ok(change > (first.length / 4) * 0.002, 'distinct piano phrase in bar ' + (bar + 1));
    }
  });

  for (const style of ['signature', 'encore']) {
    test(artist + ' ' + style + ' runs for 16 beats and rejoins both tracks at the elapsed offset', () => {
      const audio = audioClock();
      const band = createBand();
      const show = { artist, style, phase: 'feature' };
      band.update(audio, show);
      const { sources } = audio;
      assert.equal(sources.length, 2);
      for (const source of sources) {
        const { duration, sampleRate } = source.buffer;
        assert.ok(Math.abs(duration - (16 * 60) / bpm) <= 0.5 / sampleRate);
        assert.ok(source.loop);
        assert.equal(source.offset, 0);
        let peak = 0;
        for (const sample of source.buffer.getChannelData(0)) peak = Math.max(peak, Math.abs(sample));
        assert.ok(peak > 0.015 && peak < 1, 'audio is finite, audible and below clipping');
      }
      audio.currentTime += 2;
      band.update(audio, { ...show, phase: 'idle' });
      assert.ok(sources.every((source) => source.stopAt > audio.currentTime));
      audio.currentTime += 4;
      const elapsed = 2.125;
      band.update(audio, { ...show, elapsed });
      band.update(audio, { ...show, elapsed: elapsed + 0.03 });
      assert.equal(sources.length, 4, 'ordinary frames leave playback uninterrupted');
      assert.equal(sources[2].at, sources[3].at);
      for (const i of [0, 1]) {
        assert.equal(sources[i + 2].buffer, sources[i].buffer);
        assert.equal(sources[i + 2].offset, elapsed);
      }
      band.stop();
      band.update(audio, { ...show, elapsed: sources[0].buffer.duration + elapsed });
      assert.ok(Math.abs(sources[4].offset - elapsed) < 0.5 / sources[4].buffer.sampleRate);
      assert.equal(sources[5].offset, sources[4].offset);
    });
  }
}
