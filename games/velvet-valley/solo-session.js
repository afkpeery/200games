import { artists } from './career.js';

// A conversation lasts for the visit. It never settles a booking or writes
// to the production ledger, even when the same song is played twice.
export const conversations = {
  ruby: {
    genre: 'Burlesque',
    hello: (name) =>
      `Come sit by me, ${name}. The room looks a little different from this side of the curtain.`,
    songs: ['Crimson silk', 'Last light'],
    questions: [
      [
        'Where did you learn to dance?',
        'My aunt ran a ballroom over a tire shop. Every time the air hose went off, we had to find the beat all over again.',
        'Can you still hear it?',
        'Every time the drummer hits that cymbal. I always smile, and he thinks I’m flirting.',
      ],
      [
        'What do you notice from the stage?',
        'The hands. People hide their faces behind the little lamps, but their fingers keep time on the tables.',
        'Were you watching mine?',
        'I was. You start a little early. Let me give you a count this time.',
      ],
    ],
    thanks: 'That last turn was just for you. I’ve got a slower finish if you’re staying.',
    cheered: 'I heard you over the band! That’s why I held the last pose a little longer.',
    encore: 'There. That’s how we used to close the ballroom on a Saturday night.',
    cheer: 'Ruby catches your eye.',
  },
  pearl: {
    genre: 'Lounge jazz',
    hello: (name) =>
      `Right here, ${name}. You can hear the bass through the seat. My brother’s playing tonight.`,
    songs: ['After midnight', 'Blue velvet swing'],
    questions: [
      [
        'Do you write the music too?',
        'On the backs of old menus. Della saved one for me last week. Best bridge I ever wrote, right under the price of a ham sandwich.',
        'What did you call it?',
        '“Blue Plate Special.” The boys make me order it every time we play.',
      ],
      [
        'What happens after closing?',
        'We take our shoes off, pull the piano out from the wall and play whatever the customers didn’t ask for.',
        'What would you play for me?',
        'Something in a slow four. You strike me as someone who likes to hear the space between the notes.',
      ],
    ],
    thanks:
      'Did you hear him leave out that last note? That’s my favorite part. Want to hear the swing number?',
    cheered: 'That little lift at the end? I put it in when I heard you clap.',
    encore: 'I’d put that take on the record. Even the squeak in the floor was in tune.',
    cheer: 'Pearl smiles your way.',
  },
  kit: {
    genre: 'Disco',
    hello: (name) =>
      `There you are, ${name}. I’ve been trying out a new turn. I could use an audience of one.`,
    songs: ['Electric blue', 'Sunset express'],
    questions: [
      [
        'How do you invent a new step?',
        'I watch the bus stop on Ventura. One guy does this beautiful little sidestep every time a car hits a puddle.',
        'Did it make the show?',
        'It opens the second chorus. I call it the Ventura Slide.',
      ],
      [
        'Where would you take the act?',
        'Up the coast. There’s a dance floor in Santa Cruz so close to the water you can feel the boards move.',
        'Who gets the front row?',
        'The girls who helped me build it. And I might know someone who can get you a seat.',
      ],
    ],
    thanks: 'You caught the turn! Want the other version? It comes in on the offbeat.',
    cheered: 'Now that’s a front row. You’d fit right in on tour.',
    encore: 'That’s the ending I’m keeping. I’ll tell the band we tried it out here first.',
    cheer: 'Kit waves back.',
  },
};

export function createSession(name) {
  const first = name.trim().split(/\s+/)[0] || 'Eli';
  let current = null;
  const visitors = new Map();
  function meet(artist) {
    if (!Object.hasOwn(artists, artist) || current?.mode === 'dance') return false;
    if (!visitors.has(artist)) {
      visitors.set(artist, {
        artist,
        mode: 'talk',
        line: conversations[artist].hello(first),
        topic: -1,
        completed: 0,
        elapsed: 0,
        style: null,
        duration: 0,
        paused: false,
        applause: null,
      });
    }
    current = visitors.get(artist);
    return true;
  }
  function ask(index) {
    if (current?.mode !== 'talk') return false;
    const question = conversations[current.artist].questions[index];
    if (!question) return false;
    const follow = current.topic === index;
    current.line = question[follow ? 3 : 1];
    current.topic = follow ? -1 : index;
    return true;
  }
  function dance(style, bpm) {
    if (current?.mode !== 'talk' || !['signature', 'encore'].includes(style) || !(bpm > 0)) return false;
    Object.assign(current, {
      mode: 'dance',
      style,
      elapsed: 0,
      duration: (16 * 60) / bpm,
      paused: false,
      applause: null,
    });
    return true;
  }
  function finish(complete = false) {
    if (current?.mode !== 'dance') return false;
    if (complete) {
      const lines = conversations[current.artist];
      current.line =
        current.applause !== null ? lines.cheered : current.style === 'encore' ? lines.encore : lines.thanks;
      current.topic = -1;
      current.completed++;
    }
    Object.assign(current, {
      mode: 'talk',
      elapsed: 0,
      duration: 0,
      style: null,
      paused: false,
      applause: null,
    });
    return true;
  }
  function tick(dt) {
    if (current?.mode !== 'dance' || current.paused) return false;
    current.elapsed += dt;
    return current.elapsed >= current.duration && finish(true);
  }
  function cheer() {
    if (current?.mode !== 'dance' || current.paused) return false;
    if (current.applause !== null && current.elapsed - current.applause < 1.2) return false;
    current.applause = current.elapsed;
    return true;
  }
  return {
    meet,
    ask,
    dance,
    finish,
    cheer,
    tick,
    get current() {
      return current;
    },
  };
}
