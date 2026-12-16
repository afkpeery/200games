import test from 'node:test';
import assert from 'node:assert/strict';
import { artists, fates, openCareer, performance, projection, rankOf } from '../career.js';
import { savedStory } from '../legacy.js';
import { contacts } from '../new-contacts.js';
import { satin, finale } from '../satin-story.js';

// Save a copy at commit time so replay tests operate on the same data a browser
// could restore. Only the campaign ledger owns the player's cash.
function open({ stage = 0, cash = 250, career: saved, favors = {} } = {}) {
  const writes = [];
  const career = openCareer({
    quests: [satin, ...contacts],
    finale,
    saved,
    resources: () => ({ stage, cash, favors }),
    commit: (delta) => {
      cash += delta;
      writes.push(JSON.parse(JSON.stringify({ stage, cash, favors, career: career.state })));
    },
  });
  return { career, writes, reload: () => open(writes.at(-1)).career };
}

const hired = { version: 1, steps: { satin: 1 } };
const cues = (show) => show.marks.map((c) => c.mark);
function play(career, artist = 'pearl', contract = 'share') {
  const show = performance(artist, career.state.shifts, contract);
  return career.settle(show, cues(show));
}

test('A legacy story starts the career without changing the original chapter, cash or offers', () => {
  const old = savedStory('{"stage":6,"cash":723}', 8);
  const { career, writes, reload } = open(old);
  assert.equal(career.context().stage, 6);
  assert.equal(career.context().cash, 723);
  assert.equal(career.state.rep, 50);
  assert.deepEqual(career.state.trust, { ruby: 40, pearl: 40, kit: 40 });
  assert.equal(career.goal(satin).target, 'booker');
  assert.ok(career.canBook());
  assert.equal(career.track('bill'), false);
  assert.equal(play(career), null);
  assert.equal(writes.length, 0);
  career.choose('satin', 0, 0, 'booker');
  const next = reload();
  assert.equal(next.context().stage, 6);
  assert.equal(next.context().cash, 748);
  assert.equal(next.tracked().target, 'console');
});

test('Damaged career data is bounded and a missing ending reopens the vote', () => {
  const { career } = open({
    career: {
      version: 1,
      xp: -7,
      rep: 210,
      fund: '120',
      shifts: 2,
      trust: { ruby: -7, pearl: 999, kit: 'low' },
      stars: { pearl: 7 },
      steps: { satin: 8, ghost: 35 },
      ending: { code: 'unknown' },
      tracked: 'ghost',
      lastArtist: 'ghost',
      history: [null, ...Array.from({ length: 40 }, () => 'x'.repeat(600))],
      flags: { handCarry: true, unknown: true },
    },
  });
  const state = career.state;
  assert.equal(state.rep, 100);
  assert.equal(state.xp, 0);
  assert.equal(state.fund, 0);
  assert.deepEqual(state.trust, { ruby: 0, pearl: 100, kit: 40 });
  assert.equal(state.stars.pearl, 2);
  assert.deepEqual(state.flags, { handCarry: true });
  assert.equal(career.tracked(), null);
  assert.equal(state.lastArtist, null);
  assert.equal(state.history.length, 30);
  assert.ok(state.history.every((row) => row.length <= 320));
  assert.equal(career.position(satin), 7);
  assert.equal(state.ending, null);
});

test('Wrong targets, skipped steps, insufficient cash and repeated selections do not pay or advance', () => {
  const { career, writes } = open({ cash: 0, career: { ...hired, shifts: 1 } });
  const before = structuredClone(career.state);
  assert.equal(career.choose('missing', 1, 0, 'ruby'), null);
  assert.equal(career.choose('satin', 1, 1, 'kit'), null);
  assert.equal(career.choose('satin', 2, 1, 'ruby'), null);
  for (const value of [99, -1, '1', 'length']) assert.equal(career.choose('satin', 1, value, 'ruby'), null);
  assert.ok(career.reason(satin.steps[1].choices[0]));
  assert.equal(career.choose('satin', 1, 0, 'ruby'), null);
  assert.equal(writes.length, 0);
  assert.deepEqual(career.state, before);
  assert.ok(career.choose('satin', 1, 2, 'ruby'));
  assert.equal(career.choose('satin', 1, 2, 'ruby'), null);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].cash, 85);
  assert.equal(writes[0].career.flags.column, true);
  assert.equal(writes[0].career.steps.satin, 2);
});

test('Call sheets rotate all three cues with their instructions and reject invalid bookings', () => {
  for (const [id, actor] of Object.entries(artists)) {
    for (let n = 0; n < 4; n++) {
      const { marks } = performance(id, n);
      assert.deepEqual(
        marks.map((c) => c.phase),
        ['intro', 'feature', 'bow'],
      );
      for (const [i, c] of marks.entries()) {
        assert.equal(c.mark, actor.marks[(n + i) % 3]);
        assert.equal(c.note, actor.notes[(n + i) % 3]);
      }
    }
  }
  assert.throws(() => performance('unknown', 0));
  for (const value of [-1, 0.5, '1']) assert.throws(() => performance('ruby', value));
  assert.throws(() => performance('ruby', 0, 'unknown'));
  const { career, writes } = open({ career: hired });
  const show = performance('kit', 0);
  for (const patch of [{ id: 1 }, { artist: 'missing' }, { contract: 'missing' }]) {
    assert.equal(career.settle({ ...show, ...patch }, cues(show)), null);
  }
  for (const bad of [null, [], ['spot', 'fans'], ['spot', 'band', 'unknown']]) {
    assert.equal(career.settle(show, bad), null);
  }
  assert.equal(writes.length, 0);
});

test('Contract choices divide one show differently and never pay twice after reloading', () => {
  for (const [contract, dancerPay, cash, fund] of [
    ['guarantee', 108, 30, 12],
    ['share', 83, 52, 6],
    ['benefit', 96, 0, 36],
  ]) {
    const { career, reload } = open({ career: hired });
    assert.equal(career.track('bill'), true);
    const show = performance('kit', 0, contract);
    const result = career.settle(show, cues(show));
    assert.equal(result.hits, 3);
    assert.equal(result.tips, 27);
    assert.deepEqual([result.dancerPay, result.cash, result.fund], [dancerPay, cash, fund]);
    assert.equal(result.door, dancerPay + cash + fund + result.house);
    const loaded = reload();
    assert.equal(loaded.context().cash, 250 + cash);
    assert.equal(loaded.state.fund, fund);
    assert.equal(loaded.state.stars.kit, 1);
    assert.equal(loaded.state.lastArtist, 'kit');
    assert.equal(loaded.tracked().target, 'ruby');
    assert.equal(loaded.settle(show, cues(show)), null);
    assert.equal(loaded.state.shifts, 1);
  }
});

test('Missed cues reduce the draw and after-show conversations award trust only once', () => {
  const { career, reload } = open({ career: hired });
  assert.equal(career.connect('pearl'), null);
  const show = performance('pearl', 0);
  const missed = career.settle(show, cues(performance('pearl', 1)));
  const perfect = play(open({ career: hired }).career);
  assert.equal(missed.hits, 0);
  assert.ok(missed.cash < perfect.cash && missed.door < perfect.door);
  assert.ok(career.state.trust.pearl < 40 && career.state.rep < 50);
  const before = career.state.trust.pearl;
  assert.ok(career.connect('pearl'));
  assert.equal(career.state.trust.pearl, before + 5);
  assert.equal(reload().connect('pearl'), null);
});

test('Rank boundaries change taxi fares, story completion pay, paid shifts and film fees', () => {
  assert.deepEqual([0, 29, 30, 84, 85, 164, 165, 299, 300].map(rankOf), [0, 0, 1, 1, 2, 2, 3, 3, 4]);
  assert.equal(open({ cash: 11 }).career.ride(), false);
  const paid = open({ cash: 12 }).career;
  assert.ok(paid.ride());
  assert.equal(paid.context().cash, 0);
  const assistant = open({ cash: 0, career: { ...hired, xp: 30 } }).career;
  assert.ok(assistant.ride());
  const q = contacts.find((c) => !c.requires);
  const last = q.steps.length - 1;
  const finish = (xp) => {
    const { career } = open({ career: { version: 1, xp, steps: { [q.id]: last } } });
    assert.ok(career.choose(q.id, last, 0, q.steps[last].target).completed);
    return career.context().cash;
  };
  assert.equal(finish(85) - finish(84), 15);
  const producer = open({ career: { ...hired, xp: 165 } }).career;
  assert.equal(play(producer).cash - play(assistant).cash, 20);
  assert.equal(play(producer, 'kit', 'benefit').cash, 0);
  assert.equal(projection({ rep: 50, xp: 300 }).fee, 75);
  assert.equal(projection({ rep: 75, xp: 300 }).fee, 125);
  assert.equal(projection({ rep: 34, xp: 0 }).fee, -25);
});

test('Every ending changes future work, and an off-bill player cannot book another show', () => {
  const standard = play(open({ career: hired }).career);
  for (const [code, fate] of Object.entries(fates)) {
    const ending = { code, title: fate.label, text: fate.after };
    const { career } = open({ career: { version: 1, steps: { satin: 8 }, ending, shifts: 1 } });
    assert.deepEqual(projection(career.context()), { fee: fate.film, after: fate.after });
    const show = play(career);
    if (code === 'out') {
      assert.equal(show, null);
      assert.equal(career.track('bill'), false);
    } else assert.equal(show.cash, standard.cash + fate.show);
  }
});

test('Favor credit survives a reload and a fresh start clears tracked work, bonuses and history', () => {
  const q = contacts.find((q) => q.requires);
  const favors = {};
  const { career, reload } = open({ favors });
  career.favor('unknown', true);
  assert.equal(career.state.rep, 50);
  assert.equal(career.track(q.id), false);
  favors[q.requires] = 'gift';
  assert.ok(career.favor(q.requires, true));
  assert.equal(career.track(q.id), true);
  const loaded = reload();
  assert.equal(loaded.tracked().target, q.steps[0].target);
  assert.equal(loaded.state.rep, 54);
  const xp = loaded.state.xp;
  loaded.favor(q.requires, true);
  assert.equal(loaded.state.xp, xp);
  loaded.reset();
  assert.deepEqual(loaded.state, open().career.state);
});

test('The last chapter stores a single payment, decision and ending together', () => {
  const { career, writes, reload } = open({ career: { version: 1, steps: { satin: 7 }, shifts: 1 } });
  const step = satin.steps[7];
  const choice = step.choices.findIndex((c) => c.flag === 'signedAgent');
  const result = career.choose('satin', 7, choice, step.target);
  assert.equal(result.ending.code, 'agent');
  assert.equal(writes.length, 1);
  const save = writes[0];
  assert.equal(save.cash, 250 + step.choices[choice].cash);
  assert.equal(save.career.steps.satin, 8);
  assert.equal(save.career.flags.signedAgent, true);
  assert.deepEqual(save.career.ending, result.ending);
  const loaded = reload();
  assert.equal(loaded.choose('satin', 7, choice, step.target), null);
  assert.equal(loaded.context().cash, save.cash);
});

test('Green Room projects require a show, the artist’s trust and a funded crew account', () => {
  const { career, reload, writes } = open({ career: hired });
  assert.equal(career.invest('ruby'), null);
  const show = performance('ruby', 0, 'benefit');
  career.settle(show, ['spot', 'band', 'fans']);
  assert.equal(career.state.fund, 36);
  assert.equal(career.invest('ruby'), null);
  assert.equal(career.invest('pearl'), null);
  play(career, 'kit', 'benefit');
  play(career, 'ruby', 'guarantee');
  assert.ok(career.invest('ruby'));
  assert.equal(career.state.fund, 48);
  const next = reload();
  assert.equal(next.invest('ruby'), null);
  assert.ok(next.invest('kit'));
  assert.equal(next.invest('nobody'), null);
  assert.equal(next.state.fund, 12);
  assert.deepEqual(next.state.projects, { ruby: true, kit: true });
  next.reset();
  assert.deepEqual(next.state.projects, {});
  assert.equal(writes.length, 4);
});

test('Each artist’s project affects her later shows and keeps the other acts unchanged', () => {
  for (const id of Object.keys(artists)) {
    function benefits(funded) {
      const career = open({
        career: { ...hired, shifts: 1, stars: { [id]: 1 }, projects: { [id]: funded }, lastArtist: id },
      }).career;
      const bill = play(career, id);
      return [bill.door, bill.tips, career.state.trust[id]];
    }
    const before = benefits(false);
    const deltas = benefits(true).map((n, i) => n - before[i]);
    assert.deepEqual(deltas, { ruby: [24, 0, 0], pearl: [0, 18, 0], kit: [12, 0, 3] }[id]);
  }
});

test('A donated delivery credits the crew once and leaves the player’s own cash alone', () => {
  const career = openCareer({
    quests: [satin],
    finale,
    resources: () => ({ cash: 250, donations: { club: 75 } }),
    commit: (n) => assert.equal(n, 0),
  });
  career.favor('club', true);
  career.favor('club', true);
  assert.equal(career.state.fund, 75);
});
