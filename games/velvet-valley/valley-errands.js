// Optional work has its own save slot. The eight main story chapters and their
// rewards remain entirely under the control of game.js.
export const requests = {
  range: {
    name: 'Jo Mercer',
    role: 'Wardrobe runner',
    parcel: 'Repair ticket',
    pay: 35,
    ask: 'My boots split halfway through a chase scene. Can you leave this repair ticket with Casey at Ventura Outfitters?',
    story: 'They only filmed my feet, would you believe it? Fourteen takes of the same six steps.',
    receipt: 'Jo’s boots are back from the cobbler. This is the last ticket I needed for the books.',
    thanks: 'They stitched the soles by hand. Good as new. I even got a close-up.',
  },
  studio: {
    name: 'Marisol Lake',
    role: 'Still photographer',
    parcel: 'Contact sheets',
    pay: 65,
    ask: 'The lab finally came through. Would you take these contact sheets to Artie at Bell Pictures?',
    story:
      'Try frame twelve. The whole cast is looking straight at me except one extra, who’s watching the clouds.',
    receipt: 'Frame twelve. That’s our poster, right there. Tell Marisol the grain looks beautiful.',
    thanks: 'They picked the one with the daydreamer. He’ll be on every bus in town.',
  },
  motel: {
    name: 'Vic Hayes',
    role: 'Session drummer',
    parcel: 'Lost address book',
    pay: 55,
    ask: 'My bassist left his address book in the van. Could you drop it with Leon at the Sunset Motor Inn?',
    story:
      'You lose a page of numbers in this town, you lose a year of work. We wrote down every club from here to Monterey.',
    receipt: 'He’s been calling the desk every hour about this. I’ll put it straight in his pigeonhole.',
    thanks: 'He called the minute he got it back. We’ve got two Fridays booked already.',
  },
  bank: {
    name: 'Kit Harmon',
    role: 'Union secretary',
    parcel: 'Benefit pledge',
    pay: 50,
    ask: 'Can you get the pledge for our benefit concert to Pat at Valley Credit? The hall needs a deposit.',
    story:
      'It’s a little fund for the crew between pictures. Nobody should have to sell their tools to make rent.',
    receipt: 'This covers the deposit. I’ll call the hall before they give our Saturday away.',
    thanks: 'We’ve sold out the balcony. Pat was the first one in line.',
  },
  club: {
    name: 'Donnie Flores',
    role: 'Record cutter',
    parcel: 'Test pressing',
    pay: 75,
    ask: 'I pressed a single for the house band. Take it to Mara at the Starlight Lounge? Mind the heat.',
    story: 'The singer came in with a melody and a broken guitar string. We cut both sides before breakfast.',
    receipt: 'You made it in time for sound check. I’ll slide this into the jukebox tonight.',
    thanks: 'I heard my own record through an open window this morning. That’s a first.',
  },
};

const key = 'velvet-neighborhood-v1';
const known = (id) => Object.hasOwn(requests, id);

export function errandBook(g) {
  let data;
  const fresh = () => ({ active: null, completed: {}, props: {} });
  data = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    for (const id of Object.keys(requests)) {
      if (['paid', 'gift'].includes(saved?.completed?.[id])) data.completed[id] = saved.completed[id];
      if (saved?.props?.[id] === true) data.props[id] = true;
    }
    if (known(saved?.active) && !data.completed[saved.active]) data.active = saved.active;
  } catch {
    /* Storage is optional. */
  }

  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      g.toast('Browser storage unavailable. Favors last for this visit only.');
    }
  }
  return {
    get active() {
      return data.active;
    },
    result: (id) => data.completed[id],
    enabled: (id) => !!data.props[id],
    toggle(id) {
      if (known(id)) {
        data.props[id] = !data.props[id];
        persist();
      }
    },
    accept(id) {
      if (!known(id) || data.active || data.completed[id]) return false;
      data.active = id;
      persist();
      return true;
    },
    abandon() {
      data.active = null;
      persist();
    },
    finish(id, gift = false) {
      if (!known(id) || data.active !== id || data.completed[id]) return false;
      data.completed[id] = gift ? 'gift' : 'paid';
      data.active = null;
      persist();
      if (!gift) g.reward(requests[id].pay);
      return true;
    },
    reset() {
      data = fresh();
      persist();
    },
  };
}
