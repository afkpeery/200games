// These conversations only read the campaign state. The quest runner applies
// one choice at a time and saves its flag, including the final decision.
export const clubCast = {
  booker: {
    name: 'Sal Russo',
    role: 'House booker',
    story:
      'I used to carry a spare collar for the late show. Now I carry two pairs of glasses and the key to the cash drawer. Della keeps the other key. We count together.',
  },
  bartender: {
    name: 'Della Park',
    role: 'Bartender and night cashier',
    story:
      'Want a cherry Coke? I save the good cherries for the band. Someday I’ll open a place with a piano by the window and a cab waiting for the last person off shift.',
  },
  ruby: {
    name: 'Ruby Vale',
    role: 'Fan dancer · 32',
    story:
      'Watch my left hand on the last turn. Seven years to get that fan to close without a sound. I’m saving for a school with a sprung floor. No photographs during my act, please.',
  },
  pearl: {
    name: 'Pearl West',
    role: 'Lounge jazz dancer and arranger · 38',
    story:
      'I dance three sets. After that I’m at the piano, writing charts for my quartet. I want a record with all four names on the sleeve. Ask me before you run a tape.',
  },
  kit: {
    name: 'Kit Lane',
    role: 'Disco dancer and choreographer · 29',
    story:
      'I can get a room full of strangers on the same beat in eight bars. I’d like to take that act up the coast. Kit Lane goes on the poster. My other name stays in payroll.',
  },
};

const everyone = (points) => ({ ruby: points, pearl: points, kit: points });
const trusted = (ctx, minimum) => Object.values(ctx.trust).every((value) => value >= minimum);

function canJoin(ctx) {
  return ctx.flags.equalVote && ctx.rep >= 60 && trusted(ctx, 60);
}

function canTour(ctx) {
  return ctx.flags.tourHold && ctx.rep >= 50 && trusted(ctx, 45);
}

function keepJob(ctx) {
  return ctx.rep >= 40 && Object.values(ctx.trust).filter((value) => value >= 35).length >= 2;
}

export const satin = {
  id: 'satin',
  title: 'The Satin Room',
  steps: [
    {
      title: 'Two envelopes',
      target: 'booker',
      task: 'Meet Sal upstairs at Starlight Lounge, 2F.',
      line: (ctx) => {
        const welcome =
          ctx.favors.club === 'gift'
            ? 'Della told me about your gift to the crew fund. '
            : ctx.favors.club === 'paid'
              ? 'The house band’s still playing that single you brought us. '
              : '';
        return (
          welcome +
          'Half the neon’s out. Our sign says SIN again. The lease on this strip club runs out Friday. Three dancers want to run it. An outfit called Albion wants to film it. Both need a runner. Whose envelope do you take?'
        );
      },
      choices: [
        {
          label: 'Work for the dancers',
          reply:
            'Pearl counted that money out of her own purse. Work a shift here, then go see Ruby upstairs in the Green Room.',
          cash: 25,
          rep: 3,
          trust: everyone(7),
          flag: 'troupePay',
        },
        {
          label: 'Take Albion’s retainer',
          reply:
            'They want to hear what the dancers are offering. Work your first shift, then talk to Ruby in the Green Room. Tell her who’s paying you.',
          cash: 125,
          rep: -4,
          trust: everyone(-8),
          flag: 'albionPay',
        },
        {
          label: 'Punch the house clock',
          reply:
            'Punch in under your own name. Work a shift in the Satin Room. Ruby wants a word in the Green Room when you’re done.',
          cash: 55,
          rep: 4,
          trust: { pearl: 5, kit: 4 },
          flag: 'housePay',
        },
      ],
    },
    {
      title: 'The blue stitch',
      target: 'ruby',
      task: 'Find Ruby in the Green Room at Starlight, 3F.',
      line: (ctx) => {
        const greeting = ctx.flags.albionPay
          ? 'Sal told me about Albion’s envelope. I’d like to know what they bought. '
          : ctx.flags.troupePay
            ? 'First day on our payroll and I’ve got a mystery for you. '
            : 'Della says you punched out. ';
        return (
          greeting +
          'I mended this fan on the night bus from Burbank. See that same blue stitch in Albion’s brochure? We filmed rehearsal to check our turns. The release says private use. Ivy at Bell Pictures has the negative.'
        );
      },
      choices: [
        {
          label: 'Bring Ivy copies for all three',
          reply: 'Have the copy shop stamp the date. Pearl keeps a file for each of us in that old hatbox.',
          cash: -25,
          rep: 3,
          trust: { ruby: 13, pearl: 6, kit: 6 },
          flag: 'fileCopies',
        },
        {
          label: 'Take the original by hand',
          reply: 'That’s the only copy. I’ll be by the phone until Ivy calls.',
          rep: 1,
          trust: { ruby: 7, pearl: 3 },
          flag: 'handCarry',
        },
        {
          label: 'Sell the story to a columnist',
          reply:
            'You gave him my stage name? Now the phone’s going to ring all night. Take the release to Ivy while there’s still time.',
          cash: 85,
          rep: -5,
          trust: { ruby: -14, kit: -8 },
          flag: 'column',
        },
      ],
    },
    {
      title: 'Six feet of leader',
      target: 'editor',
      task: 'Take the release to Ivy at Bell Pictures, 2F.',
      line: (ctx) => {
        const news = ctx.flags.column
          ? 'That column cost Ruby a booking. '
          : ctx.flags.fileCopies
            ? 'Three dated copies. I’ll sign each one. '
            : 'I called Ruby. She can breathe again. ';
        return (
          news +
          'Albion lifted a frame off the workprint. They’re pulling the brochure. The women get their negative and every scrap of film back. That leaves a blank spot in Friday’s theater ad. What do we cut in?'
        );
      },
      choices: [
        {
          label: 'Shoot a new spot they direct',
          reply:
            'Ruby wants the three of them in silhouette, with final cut in writing. Ask Bess for the quick-change costumes.',
          cash: -65,
          rep: 4,
          trust: { ruby: 10, kit: 12 },
          flag: 'newSpot',
        },
        {
          label: 'Run Pearl’s approved band clip',
          reply:
            'Good. I’ve got a signed music cue and a beautiful close-up of Pearl’s hands at the piano. Bess still needs paying for Friday.',
          cash: 20,
          rep: 2,
          trust: { pearl: 12, ruby: 4 },
          flag: 'bandSpot',
        },
        {
          label: 'Sell the slot to Albion',
          reply:
            'Thirty seconds of Albion’s logo and a phone number. The show loses its ad. Tell Bess to finish the costumes for the live dates.',
          cash: 105,
          rep: -3,
          trust: everyone(-6),
          flag: 'soldSlot',
        },
      ],
    },
    {
      title: 'Forty seconds',
      target: 'tailor',
      task: 'See Bess in the Costume Loft at Ventura Outfitters, 2F.',
      line: (ctx) => {
        const fabric = ctx.flags.newSpot
          ? 'That backlight shows every seam. '
          : ctx.flags.bandSpot
            ? 'Heard Pearl on the Moviola. She swings. '
            : 'I hear the ad’s gone. There goes my rush money. ';
        return (
          fabric +
          'Kit has forty seconds between the fan number and her disco set. She figured out these snaps and sewed till four. Sal’s check only covers the cloth. Whose pocket do her hours come out of?'
        );
      },
      choices: [
        {
          label: 'Pay Kit for the extra hours',
          reply:
            'I’ll put the money in her hand. Take this carbon to Nell. She keeps the house books at Valley Credit.',
          cash: -45,
          rep: 4,
          trust: { kit: 15, pearl: 6 },
          flag: 'paidHours',
        },
        {
          label: 'File a claim with the house',
          reply: 'Kit says she’ll wait till payday if you get it in writing. Here’s her time sheet for Nell.',
          rep: 2,
          trust: { kit: 5, pearl: 4 },
          flag: 'hoursClaim',
        },
        {
          label: 'Collect the delivery fee and go',
          reply: 'You got paid for the drive. Kit worked half the night. I’ll send her hours to Nell myself.',
          cash: 60,
          rep: -4,
          trust: { kit: -14, pearl: -6 },
          flag: 'deliveryFee',
        },
      ],
    },
    {
      title: 'Carbon paper',
      target: 'accountant',
      task: 'Check the books with Nell at Valley Credit, 2F.',
      line: (ctx) => {
        const hours = ctx.flags.paidHours
          ? 'I’ve marked Kit paid. '
          : ctx.flags.hoursClaim
            ? 'Kit’s overtime is on Friday’s check. '
            : 'Bess rang me twice about Kit’s missing pay. ';
        const reserve = ctx.fund >= 36 ? 'The crew fund has $' + ctx.fund + ' tucked away. ' : '';
        return (
          hours +
          reserve +
          'Sal’s been charging the dancers for laundry the lease already covers. The refund gets them close to a deposit. The bank needs a guarantee for the rest.'
        );
      },
      choices: [
        {
          label: 'Put my savings in escrow',
          reply:
            'You’ll have a stake if they vote you in. Otherwise the money covers their first month. Lou Benton’s waiting at the motor inn.',
          cash: -110,
          rep: 5,
          trust: everyone(10),
          flag: 'escrow',
        },
        {
          label: 'Pledge a week of box receipts',
          reply:
            'A thin week could cost them the room. Book a house that sells out. Lou Benton knows every theater on the coast.',
          rep: 2,
          trust: { pearl: 7, kit: 4 },
          flag: 'receipts',
        },
        {
          label: 'Broker an Albion guarantee',
          reply:
            'They’ll cover the gap. In return, they take a cut at the door and you get a commission. Tell Lou what his seats are worth now.',
          cash: 120,
          rep: -5,
          trust: everyone(-9),
          flag: 'guarantee',
        },
      ],
    },
    {
      title: 'The B side',
      target: 'resident',
      task: 'Meet Lou in Suite 12 at Sunset Motor Inn, 2F.',
      line: (ctx) => {
        const stake = ctx.flags.escrow
          ? 'Nell says you put up your own dough. '
          : ctx.flags.receipts
            ? 'You need a full house. My family can fill three. '
            : 'Albion gets a piece of every ticket? Hard bargain. ';
        return (
          stake +
          'Listen to Pearl at the end of this tape. “Scale for every player, Lou. And I hear the cut before you press a single copy.” I can hold three theaters up the coast, book a matinee or get her a studio date.'
        );
      },
      choices: [
        {
          label: 'Hold the three tour dates',
          reply:
            'I’ll keep those dates open till the vote. Make sure Kit knows there’s room on the bus for her whole company.',
          cash: -50,
          rep: 4,
          trust: { pearl: 10, kit: 12, ruby: 6 },
          flag: 'tourHold',
        },
        {
          label: 'Book Pearl’s quartet locally',
          reply:
            'Saturday matinee. Four names on the marquee, four checks in the mail. Tell Kit the band’s home for the weekend.',
          cash: 45,
          rep: 4,
          trust: { pearl: 14, ruby: 6 },
          flag: 'matinee',
        },
        {
          label: 'Broker a studio session',
          reply:
            'The studio gets a fresh recording for its own singer. Pearl keeps her arrangements, but somebody else gets the billing.',
          cash: 115,
          rep: -2,
          trust: { pearl: -11, kit: -4 },
          flag: 'studioSession',
        },
      ],
    },
    {
      title: 'A pencil and a glass',
      target: 'kit',
      task: 'Join Kit for the vote at Starlight, Green Room, 3F.',
      line: (ctx) => {
        const offer = ctx.flags.tourHold
          ? 'Three theaters! I’ve been packing in my head all afternoon. '
          : ctx.flags.matinee
            ? 'Pearl pinned the matinee bill to the mirror. '
            : 'Pearl turned the studio offer face down. ';
        return (
          offer +
          'We wrote our own house rules. Paid rehearsals, three sets a night, tips stay with the dancer. No camera unless every dancer agrees. Ballots go in the highball glass. What job do you want on yours?'
        );
      },
      choices: [
        {
          label: 'Ask for an equal working share',
          reply:
            'Four people, four votes. You’d work the door and open the books every Sunday. I’ll take the proposal down to Sal.',
          rep: 5,
          trust: everyone(9),
          flag: 'equalVote',
        },
        {
          label: 'Let the dancers own it outright',
          reply:
            'I’ll put Pearl in charge of bookings. If we go on tour, we’ll need somebody we trust behind the wheel.',
          rep: 4,
          trust: everyone(10),
          flag: 'dancerVote',
        },
        {
          label: 'Pitch Albion’s exclusive deal',
          reply:
            'Albion wants a cut of every date we play? Write it on the ballot. I want Sal to read that one out loud.',
          cash: 75,
          rep: -5,
          trust: everyone(-10),
          flag: 'agencyVote',
        },
      ],
    },
    {
      title: 'Last call for signatures',
      target: 'booker',
      task: 'Settle the contracts with Sal in the Satin Room, 2F.',
      line: (ctx) => {
        const vote = ctx.flags.equalVote
          ? 'The equal-share motion went to a vote. '
          : ctx.flags.dancerVote
            ? 'Pearl has the booking pencil now. '
            : 'The women voted down Albion’s exclusive. ';
        const warning = keepJob(ctx) ? '' : 'If you leave it to the crew tonight, they’ll ask for your keys. ';
        return (
          vote +
          'Ruby’s got the negative in her hatbox. The sun’s down. Pearl’s playing us in and Albion’s on the phone. ' +
          warning +
          'Where do I put your name?'
        );
      },
      choices: [
        {
          label: 'Sign as a working partner',
          requires: canJoin,
          reason: 'Ask for an equal share at the vote. You need 60 reputation and 60 trust from each dancer.',
          reply: 'Three votes in favor. Sign under Kit. Della will show you how to balance the drawer.',
          flag: 'signedPartner',
        },
        {
          label: 'Take the company on tour',
          requires: canTour,
          reason: 'Hold Lou’s three dates. You need 50 reputation and 45 trust from each dancer.',
          reply: 'Call Lou and tell him to print the tickets. You leave at six.',
          cash: 175,
          flag: 'signedTour',
        },
        {
          label: 'Take Albion’s buyout',
          reply:
            'You’ll sell ad space for them. No rights to the acts, no keys to the club. They’ll send a car on Monday.',
          cash: 320,
          rep: -5,
          trust: everyone(-10),
          flag: 'signedAgent',
        },
        {
          label: 'Let the crew vote on keeping me',
          reply: (ctx) =>
            keepJob(ctx)
              ? 'Della’s saved you a place on next week’s schedule.'
              : 'I’m sorry. They want their keys back before the next set.',
          flag: 'crewBallot',
        },
      ],
    },
  ],
  thanks: (ctx) => ctx.ending?.text || finale(ctx).text,
};

export function finale(ctx) {
  const flags = ctx.flags;
  const credit = flags.newSpot
    ? 'The first ad carries the dancers’ own directing credit. '
    : flags.bandSpot
      ? 'Pearl’s piano spot sells out your first Friday. '
      : 'Della paints a new sign to make up for the lost ad. ';
  if (flags.signedPartner)
    return {
      code: 'partner',
      title: 'Four keys',
      text:
        'You own a quarter of the Satin Room booking company. ' +
        credit +
        'On Sundays you count the door money over eggs. Ruby takes the early hours for her dance school. Nobody can sell a single frame without all three signatures.',
    };
  if (flags.signedTour)
    return {
      code: 'tour',
      title: 'North on 101',
      text:
        'You manage the road company. Kit gets top billing as choreographer. ' +
        (flags.paidHours
          ? 'She still has that first overtime envelope in her suitcase. '
          : 'She insists on a separate check for fittings. ') +
        'Your first postcard to Della shows a vacancy sign outside Santa Barbara.',
    };
  if (flags.signedAgent)
    return {
      code: 'agent',
      title: 'A desk by the freeway',
      text: 'Albion gives you an expense account and a window over the Hollywood Freeway. You sell thirty seconds at a time. When the Satin Room ad comes up, Kit buys the slot through somebody else.',
    };
  if (keepJob(ctx))
    return {
      code: 'crew',
      title: 'Friday regular',
      text:
        'The dancers keep all three shares. You have a steady job on the night crew and a key to the loading door. ' +
        (flags.escrow ? 'Your deposit pays the first month’s rent. ' : '') +
        'On payday, Pearl waits while you check the hours. Every last one is there.',
    };
  return {
    code: 'out',
    title: 'The last timecard',
    text: 'Della hands you your final envelope. The dancers hire their own crew. A week later you pull up at the red light outside Starlight and hear Pearl’s opening chord through the roof of the car.',
  };
}
