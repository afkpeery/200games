import test from 'node:test';
import assert from 'node:assert/strict';
import { clubCast, satin, finale } from '../satin-story.js';
import { artists, fates, openCareer, performance, speak } from '../career.js';
import { floorPlan, upstairs } from '../floor-plans.js';
import { contacts } from '../new-contacts.js';

function session(cash = 250, saved) {
  const career = openCareer({
    quests: [satin, ...contacts],
    finale,
    saved,
    resources: () => ({ cash, stage: 0, favors: {} }),
    commit: (delta) => {
      cash += delta;
    },
  });
  const pick = (flag) => {
    const step = career.goal(satin);
    const index = step.choices.findIndex((c) => c.flag === flag);
    const result = career.choose(satin.id, career.position(satin), index, step.target);
    assert.ok(result, 'Available choice ' + flag);
    assert.ok(result.reply);
    assert.equal(career.state.flags[flag], true);
    return result;
  };
  const shift = () => {
    const show = performance('ruby', career.state.shifts, 'share');
    const settled = career.settle(
      show,
      show.marks.map((cue) => cue.mark),
    );
    assert.equal(settled.hits, 3);
  };
  const resume = () => session(cash, JSON.parse(JSON.stringify(career.state)));
  return { career, pick, shift, resume };
}

test('The cast, eight stops and saved flags agree with the floors and other stories', () => {
  assert.equal(satin.steps.length, 8);
  const speakers = Object.entries(upstairs).flatMap(([type, rooms]) =>
    rooms.flatMap((_, i) =>
      floorPlan(type, i + 2)
        .targets.filter((t) => t.cast)
        .map((t) => t.id),
    ),
  );
  for (const [id, actor] of Object.entries(artists)) {
    assert.equal(clubCast[id].name, actor.name);
    assert.ok(actor.age >= 18);
    assert.ok(clubCast[id].role.includes(String(actor.age)));
    assert.ok(speakers.includes(id));
  }
  const flags = new Set(contacts.flatMap((q) => q.steps.flatMap((step) => step.choices.map((c) => c.flag))));
  const { career } = session();
  for (const step of satin.steps) {
    assert.ok(speakers.includes(step.target));
    assert.ok(step.task && step.title && speak(step.line, career.context()));
    assert.ok(step.choices.length >= 2);
    for (const c of step.choices) {
      assert.ok(c.flag && !flags.has(c.flag), c.flag);
      flags.add(c.flag);
      assert.ok(c.label && speak(c.reply, career.context()));
      if (c.requires) assert.ok(c.reason);
    }
  }
});

test('The opening retainer persists, a show is mandatory, and a private rehearsal stays private', () => {
  const start = session();
  start.pick('albionPay');
  const { career, pick, shift, resume } = start.resume();
  assert.equal(career.goal(satin).target, 'console');
  assert.equal(career.choose('satin', 1, 0, 'ruby'), null);
  shift();
  assert.match(speak(career.goal(satin).line, career.context()), /Albion’s envelope/);
  pick('fileCopies');
  const loaded = resume().career;
  assert.match(speak(loaded.goal(satin).line, loaded.context()), /Three dated copies/);
  assert.match(speak(loaded.goal(satin).line, loaded.context()), /negative and every scrap/);
});

const partnerPath = ['troupePay', 'fileCopies', 'newSpot', 'paidHours', 'escrow', 'tourHold', 'equalVote'];
const commissionPath = [
  'albionPay',
  'column',
  'soldSlot',
  'deliveryFee',
  'guarantee',
  'studioSession',
  'agencyVote',
];
function reachVote(path) {
  const run = session();
  run.pick(path[0]);
  run.shift();
  for (const flag of path.slice(1)) run.pick(flag);
  return run;
}

test('Reputation alone cannot buy a vote or reserve the theaters', () => {
  const run = reachVote([
    'troupePay',
    'fileCopies',
    'bandSpot',
    'paidHours',
    'receipts',
    'matinee',
    'dancerVote',
  ]);
  assert.ok(run.career.state.rep >= 60);
  assert.ok(Object.values(run.career.state.trust).every((n) => n >= 60));
  for (const choice of [0, 1]) {
    assert.ok(run.career.reason(satin.steps[7].choices[choice]));
    assert.equal(run.career.choose('satin', 7, choice, 'booker'), null);
  }
  assert.equal(run.career.position(satin), 7);
});

test('All five outcomes are reachable from a new save and stay settled on reload', () => {
  const routes = [
    [partnerPath, 'signedPartner', 'partner'],
    [partnerPath, 'signedTour', 'tour'],
    [commissionPath, 'signedAgent', 'agent'],
    [partnerPath, 'crewBallot', 'crew'],
    [commissionPath, 'crewBallot', 'out'],
  ];
  for (const [path, last, code] of routes) {
    const run = reachVote(path);
    const { ending } = run.pick(last);
    assert.equal(ending.code, code);
    assert.ok(fates[code]);
    const loaded = run.resume().career;
    assert.deepEqual(loaded.state.ending, ending);
    assert.equal(loaded.goal(satin), null);
    assert.equal(loaded.choose('satin', 7, 2, 'booker'), null);
    assert.equal(speak(satin.thanks, loaded.context()), ending.text);
    assert.equal(Boolean(loaded.canBook()), code === 'out');
  }
});
