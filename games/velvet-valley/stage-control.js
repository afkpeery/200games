import { artists, billings, castIds, signals, performance as booking } from './career.js';

// The light desk is paced by the player. Waiting never drops a cue. Only the
// completed bow can settle a booking, so abandoning a rehearsal costs nothing.
export function createStage(g, career, ui, after) {
  const { page, add, button } = ui;
  let active = null,
    timer = 0;
  function clear() {
    clearTimeout(timer);
    active = null;
  }
  function open() {
    const s = career.state;
    const blocked = career.canBook();
    page('Starlight Lounge   /   2F', 'The call sheet', 'booking');
    if (blocked) {
      add('p', blocked);
      if (!s.ending)
        button('Track Sal Russo', () => {
          career.track('satin');
          ui.close();
        });
      return;
    }
    add('p', 'Choose the lead for show ' + (s.shifts + 1) + '. A new headliner brings back the regulars.');
    for (const id of castIds) {
      const a = artists[id];
      const b = button(
        a.name + '  ·  ' + a.act,
        () => terms(id),
        'Trust ' +
          s.trust[id] +
          ' / 100    ·    ' +
          (s.stars[id] || 0) +
          ' shows' +
          (id === s.lastArtist ? '    ·    Last lead' : ''),
      );
      b.dataset.artist = id;
      b.style.setProperty('--ink', a.accent);
    }
  }
  function terms(id) {
    page(artists[id].name + '    /    ' + artists[id].act, 'Tonight’s deal', 'booking');
    add(
      'p',
      'Call three cues from the light board. Finish the bow to collect. Leaving early cancels this booking.',
    );
    for (const [key, { name, hint }] of Object.entries(billings)) {
      button(name, () => cue(booking(id, career.state.shifts, key), []), hint).dataset.contract = key;
    }
    button('Change lead', open, '', null, 'subtle');
  }
  function cue(show, cues) {
    const current = cues.length,
      mark = show.marks[current];
    const label = ['Opening', 'Feature', 'Curtain call'][current];
    const title = artists[show.artist].name + '   /   ' + label + '   /   ' + (current + 1) + ' of 3';
    active = { artist: show.artist, phase: mark.phase, cue: null };
    page(title, mark.note, 'stage');
    const row = add('div', '', 'signal-row');
    for (const [key, name] of Object.entries(signals)) {
      button(
        name,
        () => {
          if (active?.cue || cues.length !== current) return;
          active.cue = key;
          cues.push(key);
          const hit = key === mark.mark;
          page(
            title,
            hit ? name + ' on cue.' : name + ' came in early. She called for ' + signals[mark.mark] + '.',
            'stage',
          );
          const next = () => {
            clearTimeout(timer);
            if (cues.length === 3) receipt(show, cues);
            else cue(show, cues);
          };
          button(cues.length === 3 ? 'Count the house →' : 'Next cue →', next).dataset.continue = '';
          timer = setTimeout(next, 2400);
        },
        '',
        null,
        'signal',
        row,
      ).dataset.signal = key;
    }
    const audio = button(
      g.radio() ? '♫ Radio on' : '♫ Radio off',
      () => {
        g.radioToggle();
        audio.textContent = g.radio() ? '♫ Radio on' : '♫ Radio off';
      },
      '',
      null,
      'audio',
      row,
    );
  }
  function receipt(show, cues) {
    clear();
    const bill = career.settle(show, cues);
    if (!bill) return ui.close();
    page(
      'Show ' + career.state.shifts + '    /    ' + artists[show.artist].name,
      bill.hits === 3 ? 'A full ovation' : bill.hits + ' of 3 cues hit',
      'booking',
    );
    add('p', bill.receipt, 'stamp');
    const ledger = add('dl', '', 'ledger');
    for (const [text, sum] of [
      ['Box office', bill.door],
      ['Artist fee', bill.dancerPay],
      ['Tips from guests', bill.tips],
      ['Added to crew fund', bill.fund],
      ['House balance', bill.house],
      ['Your pay, including bonuses', bill.cash],
    ]) {
      add('dt', text, '', ledger);
      add('dd', (sum < 0 ? '−' : '') + '$' + Math.abs(sum), '', ledger);
    }
    add('p', 'Crew fund $' + career.state.fund + '  ·  Talk backstage after a new headliner’s first show.');
    after();
    button('Book another show', open, '', null, 'subtle');
  }
  return {
    open,
    clear,
    get active() {
      return active;
    },
  };
}
