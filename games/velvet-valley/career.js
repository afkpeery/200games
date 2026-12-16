// The producer's book lives in the story save. A choice and its pay are committed
// in the same write. Conversation previews and cancelled shows change nothing.
export const artists = {
  ruby: {
    name: 'Ruby Vale',
    age: 32,
    act: 'Crimson fans',
    accent: '#f39b83',
    marks: ['fans', 'spot', 'band'],
    notes: [
      'Two plumes crossed overhead. Open the feather fans on my count.',
      'Hold a single amber spot while I drop the cape.',
      'Bring the band back for my exit. Listen for the snare.',
    ],
  },
  pearl: {
    name: 'Pearl West',
    age: 38,
    act: 'Midnight blues',
    accent: '#fce8bc',
    marks: ['band', 'fans', 'spot'],
    notes: [
      'My first step needs a bass line. Call in the band.',
      'Pass the feather fans for my slow turn.',
      'Keep the spot on me until I step off the runway.',
    ],
  },
  kit: {
    name: 'Kit Lane',
    age: 29,
    act: 'Electric blue',
    accent: '#8edcde',
    marks: ['spot', 'band', 'fans'],
    notes: [
      'Give me a blue spot on the mirrored curtain.',
      'I’m counting the disco break. Bring up the band.',
      'Finish with a flash of silver from the fans.',
    ],
  },
};
export const projects = {
  ruby: {
    name: 'Sunday dance school',
    effect: 'Former students bring their families. Ruby’s sets add $24 to the door.',
    note: 'Ruby opens the school on Sundays. A student from her first class has already asked about teaching the next one.',
  },
  pearl: {
    name: 'Quartet recording',
    effect: 'Radio play brings $18 more in tips to Pearl’s band at each set.',
    note: 'The record has all four names on the sleeve. Pearl leaves a copy in the jukebox with a nickel taped to the back.',
  },
  kit: {
    name: 'Tour rehearsal space',
    effect: 'A second company can cover for Kit. Consecutive Kit shows keep full trust and attendance.',
    note: 'Kit chalks two parallel lines across the floor. Her understudies learn every step on both sides of the runway.',
  },
};
export const projectCost = 36;
export const billings = {
  guarantee: { name: 'Guaranteed fee', hint: 'Protect the artist’s pay. Smaller fee for you, more trust.' },
  share: { name: 'Split the door', hint: 'Divide the night’s receipts. Your take depends on the crowd.' },
  benefit: { name: 'Crew benefit', hint: 'Contribute your cut to the crew fund and earn more standing.' },
};
export const signals = { spot: 'Spotlight', band: 'Band', fans: 'Fans' };
const phases = ['intro', 'feature', 'bow'];
const clamp = (v, min = 0, max = 100) => Math.min(max, Math.max(min, v));
const safe = (v, d = 0, max = 10000000) => (Number.isSafeInteger(v) ? clamp(v, 0, max) : d);
export const castIds = Object.keys(artists);
export const ranks = [
  { name: 'Runner', at: 0, perk: 'Start at Starlight. Meet the crews on each upper floor.' },
  { name: 'Assistant', at: 30, perk: 'Free cab rides to the five venue entrances.' },
  { name: 'Coordinator', at: 85, perk: 'Get a $15 coordination fee on each finished neighborhood story.' },
  { name: 'Producer', at: 165, perk: 'Earn a $20 production fee on paid nights.' },
  { name: 'Headliner', at: 300, perk: 'Add $75 to every remaining film chapter.' },
];
export const fates = {
  partner: {
    label: 'Working partner',
    show: 35,
    film: 60,
    after:
      'Your name shares the marquee with the three women who bought the room. Every new bill earns your share.',
  },
  tour: {
    label: 'Road manager',
    show: 20,
    film: 100,
    after:
      'Three train cases wait beside the roadster. You leave the premiere with a touring company and the next city already booked.',
  },
  agent: {
    label: 'Studio agent',
    show: 0,
    film: 140,
    after:
      'The studio sends a car and a stack of commission checks. The dancers have hired another agent for their live dates.',
  },
  crew: {
    label: 'Stage crew',
    show: 12,
    film: 20,
    after:
      'After the premiere you slip back to the light board. You have a standing shift and a key to the back door.',
  },
  out: {
    label: 'Off the bill',
    show: 0,
    film: -50,
    after:
      'The company takes back its keys. The picture runs without your name on the lobby card, and your calls go to the answering service.',
  },
};
export const speak = (value, context) => (typeof value === 'function' ? value(context) : value);
export function rankOf(xp) {
  return ranks.findLastIndex((r) => xp >= r.at);
}
export function projection(ctx) {
  const fee =
    (ctx.rep >= 75 ? 50 : ctx.rep < 35 ? -25 : 0) +
    (rankOf(ctx.xp) === 4 ? 75 : 0) +
    (fates[ctx.ending?.code]?.film || 0);
  return { fee, after: fates[ctx.ending?.code]?.after || '' };
}

export function performance(artist, id, contract = 'share') {
  if (
    !Number.isSafeInteger(id) ||
    id < 0 ||
    !Object.hasOwn(artists, artist) ||
    !Object.hasOwn(billings, contract)
  )
    throw Error('Unknown booking');
  const cast = artists[artist];
  // Repeat shows start at a different musical mark. The call sheet always
  // gives the exact choreography rather than relying on a reaction timer.
  const marks = phases.map((phase, i) => {
    const index = (i + id) % 3;
    return { phase, mark: cast.marks[index], note: cast.notes[index] };
  });
  return { id, artist, contract, marks };
}

export function openCareer({ quests, finale, saved, resources, commit }) {
  const byId = new Map(quests.map((q) => [q.id, q]));
  const fresh = () => ({
    version: 1,
    rep: 50,
    xp: 0,
    trust: { ruby: 40, pearl: 40, kit: 40 },
    steps: {},
    flags: {},
    visits: {},
    shifts: 0,
    stars: {},
    fund: 0,
    tracked: null,
    ending: null,
    history: [],
    charms: {},
    projects: {},
    lastArtist: null,
  });
  let s = fresh();
  const validFlags = new Set(
    quests.flatMap((q) => q.steps.flatMap((step) => step.choices.map((c) => c.flag).filter(Boolean))),
  );
  if (saved?.version === 1) {
    for (const k of ['xp', 'shifts', 'fund']) s[k] = safe(saved[k]);
    s.rep = safe(saved.rep, 50, 100);
    for (const id of castIds) {
      s.trust[id] = safe(saved.trust?.[id], 40, 100);
      s.stars[id] = safe(saved.stars?.[id], 0, s.shifts);
      if (saved.charms?.[id] === true) s.charms[id] = true;
      if (s.stars[id] && saved.projects?.[id] === true) s.projects[id] = true;
    }
    for (const q of quests) {
      const n = safe(saved.steps?.[q.id]);
      if (n > 0 && n <= q.steps.length) s.steps[q.id] = n;
    }
    if (byId.has('satin') && saved.steps?.satin === byId.get('satin').steps.length) {
      const e = saved.ending;
      if (e && Object.hasOwn(fates, e.code) && typeof e.title === 'string' && typeof e.text === 'string')
        s.ending = { title: e.title.slice(0, 130), text: e.text.slice(0, 1400), code: e.code };
      else s.steps.satin = byId.get('satin').steps.length - 1;
    }
    for (const flag of validFlags) if (saved.flags?.[flag] === true) s.flags[flag] = true;
    for (const t of ['club', 'studio', 'range', 'bank', 'motel']) {
      if (saved.visits?.[t]) s.visits[t] = true;
    }
    if (castIds.includes(saved.lastArtist)) s.lastArtist = saved.lastArtist;
    if (byId.has(saved.tracked) || saved.tracked === 'bill') s.tracked = saved.tracked;
    if (Array.isArray(saved.history))
      s.history = saved.history
        .filter((v) => typeof v === 'string')
        .slice(-30)
        .map((v) => v.slice(0, 320));
  }
  const context = () => ({ ...s, ...resources() });
  const position = (q) => s.steps[q.id] || 0;
  const done = (q) => position(q) >= q.steps.length;
  const unlocked = (q) => !q.requires || Boolean(context().favors[q.requires]);
  const needsShift = (q) => q.id === 'satin' && position(q) === 1 && !s.shifts;
  function goal(q) {
    if (!q || !unlocked(q) || done(q)) return null;
    if (needsShift(q)) return { target: 'console', task: 'Run a show at the stage console' };
    return q.steps[position(q)];
  }
  function tracked() {
    if (s.tracked === 'bill') return { target: 'console', task: 'Book a shift at the stage console' };
    return goal(byId.get(s.tracked));
  }
  function track(id) {
    if (id === 'bill' ? canBook() : id !== null && !goal(byId.get(id))) return false;
    s.tracked = id;
    commit(0);
    return true;
  }
  function log(line) {
    s.history.push(line);
    if (s.history.length > 30) s.history.shift();
  }
  function apply({ cash = 0, rep = 0, trust = {}, xp = 0 }, description, closing = false) {
    const before = rankOf(s.xp),
      standing = s.rep;
    s.rep = clamp(s.rep + rep);
    s.xp += xp;
    const changes = [];
    if (cash) changes.push((cash > 0 ? '+$' : '−$') + Math.abs(cash));
    if (s.rep !== standing) changes.push((s.rep > standing ? '+' : '') + (s.rep - standing) + ' rep');
    for (const id of castIds) {
      const previous = s.trust[id];
      s.trust[id] = clamp(previous + (trust[id] || 0));
      const d = s.trust[id] - previous;
      if (d) changes.push(artists[id].name.split(' ')[0] + ' ' + (d > 0 ? '+' : '') + d);
    }
    if (xp) changes.push('+' + xp + ' XP');
    if (rankOf(s.xp) > before) changes.push('Level ' + (rankOf(s.xp) + 1) + ' · ' + ranks[rankOf(s.xp)].name);
    const receipt = changes.join(' · ');
    log(description + (receipt ? '  /  ' + receipt : ''));
    if (closing) {
      const { title, text, code } = finale({ ...context(), cash: resources().cash + cash });
      s.ending = { title, text, code };
    }
    commit(cash);
    return receipt;
  }
  function reason(c) {
    const ctx = context();
    if (!c) return 'Unavailable';
    if ((c.cash || 0) < 0 && ctx.cash + c.cash < 0) return 'Needs $' + -c.cash;
    if (c.requires && !c.requires(ctx)) return speak(c.reason, ctx) || 'Not available yet';
    return '';
  }
  function choose(id, index, choice, target) {
    const q = byId.get(id),
      step = goal(q);
    if (
      !Number.isInteger(choice) ||
      !step ||
      step.target !== target ||
      position(q) !== index ||
      needsShift(q)
    )
      return null;
    const c = step.choices[choice];
    if (!c || reason(c)) return null;
    if (c.flag) s.flags[c.flag] = true;
    s.steps[id] = index + 1;
    const completed = done(q);
    const bonus = completed && id !== 'satin' && rankOf(s.xp) >= 2 ? 15 : 0;
    s.tracked = completed ? null : id;
    const receipt = apply(
      { ...c, cash: (c.cash || 0) + bonus, xp: (id === 'satin' ? 15 : 8) + (completed ? 15 : 0) },
      q.title + ' · ' + c.label,
      completed && id === 'satin',
    );
    return {
      receipt,
      reply: speak(c.reply, context()),
      completed,
      ending: completed && id === 'satin' ? s.ending : null,
    };
  }
  function canBook() {
    if (!byId.has('satin') || !position(byId.get('satin')))
      return 'Ask Sal Russo about the open shift first.';
    if (s.ending?.code === 'out')
      return 'The crew voted to end your bookings. Your seat in the audience is still here.';
    return '';
  }
  function settle({ artist, id, contract }, cues) {
    if (
      canBook() ||
      id !== s.shifts ||
      !castIds.includes(artist) ||
      !Object.hasOwn(billings, contract) ||
      !Array.isArray(cues) ||
      cues.length !== 3 ||
      !cues.every((c) => Object.hasOwn(signals, c))
    )
      return null;
    const show = performance(artist, id, contract);
    const hits = cues.filter((c, i) => c === show.marks[i].mark).length;
    const regular = s.lastArtist === artist && !(artist === 'kit' && s.projects.kit);
    const door =
      84 +
      hits * 22 +
      (artist === 'ruby' && s.projects.ruby ? 24 : 0) +
      Math.floor(s.rep * 0.46) +
      (s.trust[artist] >= 65 ? 18 : 0) -
      (regular ? 12 : 0);
    const fund = contract === 'benefit' ? 36 : contract === 'guarantee' ? 12 : 6;
    const dancerPay =
      contract === 'guarantee'
        ? 96 + hits * 4
        : contract === 'benefit'
          ? 78 + hits * 6
          : Math.round(door * 0.48);
    const tips =
      hits * 9 + (artist === 'pearl' && s.projects.pearl ? 18 : 0) + (s.trust[artist] >= 55 ? 12 : 0);
    const cut = contract === 'guarantee' ? 12 + hits * 6 : contract === 'share' ? Math.round(door * 0.3) : 0;
    const bonus = (s.ending ? fates[s.ending.code].show : 0) + (rankOf(s.xp) >= 3 ? 20 : 0);
    const cash = cut + (cut ? bonus : 0);
    const trustChange = (hits - 2) * 4 + { guarantee: 7, share: 0, benefit: 5 }[contract] - (regular ? 3 : 0);
    const rep = hits - 2 + (contract === 'benefit' ? 3 : 0) + (hits === 3 ? 1 : 0);
    s.lastArtist = artist;
    s.shifts++;
    s.fund += fund;
    s.stars[artist] = (s.stars[artist] || 0) + 1;
    if (s.tracked === 'bill') s.tracked = done(byId.get('satin')) ? null : 'satin';
    const receipt = apply(
      { cash, rep, trust: { [artist]: trustChange }, xp: 6 + hits * 2 },
      'Show ' + s.shifts + ' · ' + artists[artist].act + ' · ' + hits + '/3 cues',
    );
    return { hits, door, dancerPay, tips, fund, cash, receipt, house: door - dancerPay - cut - fund };
  }
  function connect(id) {
    if (!castIds.includes(id) || s.charms[id] || !s.stars[id]) return null;
    s.charms[id] = true;
    return apply({ rep: 1, xp: 5, trust: { [id]: 5 } }, 'Notes after the show · ' + artists[id].name);
  }
  function favor(id, gift) {
    if (!['club', 'motel', 'range', 'studio', 'bank'].includes(id) || s.visits[id]) return;
    s.visits[id] = true;
    if (gift) s.fund += resources().donations?.[id] || 0;
    return apply({ rep: gift ? 4 : 2, xp: 9 }, 'Neighborhood favor · ' + id);
  }
  function projectReason(id) {
    if (!castIds.includes(id)) return 'Unknown proposal';
    if (s.projects[id]) return 'Funded';
    if (s.ending?.code === 'out') return 'The crew holds the keys now.';
    if (!s.stars[id]) return 'Book a set with ' + artists[id].name + ' first.';
    if (s.trust[id] < 45) return 'Needs 45 trust. Try a guaranteed fee.';
    if (s.fund < projectCost) return 'Needs $' + (projectCost - s.fund) + ' more in the crew fund.';
    return '';
  }
  function invest(id) {
    if (projectReason(id)) return null;
    s.fund -= projectCost;
    s.projects[id] = true;
    return apply(
      { rep: 2, xp: 10, trust: { [id]: 6 } },
      projects[id].name + ' · −$' + projectCost + ' from the fund',
    );
  }
  function ride() {
    const cost = rankOf(s.xp) >= 1 ? 0 : 12;
    if (context().cash < cost) return false;
    commit(-cost);
    return true;
  }
  return {
    get state() {
      return s;
    },
    context,
    position,
    done,
    unlocked,
    goal,
    needsShift,
    tracked,
    track,
    reason,
    choose,
    canBook,
    settle,
    connect,
    favor,
    ride,
    invest,
    projectReason,
    reset() {
      s = fresh();
    },
  };
}
