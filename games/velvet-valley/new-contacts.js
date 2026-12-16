// A contact is also the first and last stop on their own route. Sidewalk
// follow-ups unlock for either outcome of the corresponding original favor.
export const locals = {
  editor: {
    name: 'Ivy Rusk',
    role: 'Film editor',
    story:
      'I started in the negative vault. You learn to recognize a picture by the sound of the cans on the cart. A comedy weighs half as much as a western.',
  },
  accountant: {
    name: 'Nell Vance',
    role: 'Bookkeeper',
    story:
      'I keep a red pencil for mistakes and a blue one for miracles. Blue’s still got the point it came with.',
  },
  resident: {
    name: 'Lou Benton',
    role: 'Sound recordist',
    story:
      'I record sound during the week and book Saturday matinees at our family theater. Dad still calls upstairs to tell me when to change reels.',
  },
  tailor: {
    name: 'Bess Delgado',
    role: 'Costumer',
    story:
      'My first picture was a shipwreck. I spent three weeks sewing the same rip into eight identical pairs of pants.',
  },
};

export const contacts = [
  {
    id: 'half-a-second',
    title: 'Half a second',
    steps: [
      {
        target: 'editor',
        task: 'Meet Ivy in the Bell cutting room',
        line: ({ rep }) =>
          rep >= 60
            ? 'They say you’ve got an eye. My trailer runs twelve frames long. Shall we save the kid’s glance at the platform or the breath before the train leaves?'
            : 'Bell bought thirty seconds. I’ve got thirty and a half. I can lose the kid’s glance at the platform or the breath before the train leaves. Which do we keep?',
        choices: [
          {
            label: 'Keep the glance',
            flag: 'keepGlance',
            reply: 'Good. Run the train shot through the viewer and watch his eyes.',
          },
          {
            label: 'Keep the breath',
            flag: 'keepBreath',
            reply: 'Then listen for the whistle. See where the sound mark falls on the viewer.',
          },
        ],
      },
      {
        target: 'viewer',
        task: 'Check the train shot on the viewer',
        line: ({ flags }) =>
          flags.keepGlance
            ? 'The boy glances past the lens. Someone in the crowd is waving a white glove.'
            : 'The whistle starts twelve frames before the train moves. A white glove flickers in the crowd.',
        choices: [
          {
            label: 'Wind back twelve frames',
            reply: 'The glove comes up just as the boy draws breath. Marisol photographed that platform.',
          },
        ],
      },
      {
        target: 'guest:studio',
        task: 'Ask Marisol about the glove',
        line: ({ favors }) =>
          favors.studio
            ? 'Remember the daydreamer on my contact sheets? Same boy. That’s his mother waving. He didn’t know she’d come.'
            : 'His mother had come down on the bus to see him act. First he sees her, then he forgets his line. That’s the bit they kept.',
        choices: [
          {
            label: 'Ask about another cut',
            reply: 'Try the station clock. It gets a whole second all to itself. Ivy can have half of that.',
          },
        ],
      },
      {
        target: 'editor',
        task: 'Choose the final cut with Ivy',
        line: ({ flags }) =>
          flags.keepGlance
            ? 'Trim the breath and your glance stays. I can also shorten the clock and keep both, if you’ll stay for a second print.'
            : 'Trim the glance and we’ll hear that breath. Or stay for a second print and we can take the time out of the clock.',
        choices: [
          {
            label: 'Ship the first cut',
            flag: 'firstPrint',
            cash: 105,
            rep: 2,
            reply: 'Thirty seconds flat. The lab just paid us a rush bonus.',
          },
          {
            label: 'Rework the clock',
            flag: 'clockCut',
            cash: 50,
            rep: 5,
            reply:
              'There. His mother gets to see the whole thing. I’ll put you down for a cutting room credit.',
          },
        ],
      },
    ],
    thanks: ({ flags }) =>
      flags.clockCut
        ? 'His mother came to our screening in those same white gloves. I knew her from the back row.'
        : flags.keepGlance
          ? 'The kid’s glance made it into every theater in the Valley. Thanks for trusting his face.'
          : 'You could hear a whole room draw breath with that boy. Thanks for saving that sound.',
  },
  {
    id: 'six-stubs',
    title: 'Six blue stubs',
    steps: [
      {
        target: 'accountant',
        task: 'Meet Nell in Valley Credit records',
        line: ({ favors }) =>
          favors.bank === 'gift'
            ? 'I remember your gift to the crew fund. Can you help with another eighteen dollars? It’s sitting in my till with nobody’s name on it.'
            : 'There’s eighteen dollars too much in the crew fund till. The last six ticket stubs are blue. See if you can square them with my ledger.',
        choices: [
          {
            label: 'Count the tickets',
            flag: 'countStubs',
            reply: 'The blue ones came from the side door. Look for the little B in the margin.',
          },
          {
            label: 'Check the carbon copy',
            flag: 'readCarbon',
            reply: 'Turn the paper over. The usher writes hard enough to leave a dent in my desk.',
          },
        ],
      },
      {
        target: 'ledger',
        task: 'Reconcile the benefit ledger',
        line: ({ flags }) =>
          flags.readCarbon
            ? 'The indented copy reads “B1–B6, crew guests.” On the top sheet, each ticket is marked paid.'
            : 'Six blue stubs at three dollars each. Their numbers match six complimentary seats for the crew.',
        choices: [
          {
            label: 'Match the signatures',
            reply: 'All six guests paid at the side door. Kit Harmon initialed the envelopes.',
          },
        ],
      },
      {
        target: 'guest:bank',
        task: 'Find Kit Harmon on the sidewalk',
        line: 'Those six? Our volunteer ushers. They paid before we gave them free seats. They said we could put it toward supper if it saves a trip.',
        choices: [
          {
            label: 'Get the ushers’ vote',
            reply: 'Three want supper, three would take bus money. All six agreed to let Nell break the tie.',
          },
        ],
      },
      {
        target: 'accountant',
        task: 'Settle the six tickets with Nell',
        line: 'The hall pays a closing bonus if I can file the supper receipt tonight. Individual refunds mean a second round of envelopes. Your call.',
        choices: [
          {
            label: 'Buy supper for six',
            flag: 'usherSupper',
            cash: 95,
            rep: 2,
            reply: 'Six hot plates and one clean ledger. I’ll leave your bonus at the counter.',
          },
          {
            label: 'Return the bus money',
            flag: 'usherRefund',
            cash: 45,
            rep: 5,
            reply: 'Write each name in blue, would you? They get a ride home and the choice of where to eat.',
          },
        ],
      },
    ],
    thanks: ({ flags }) =>
      flags.usherRefund
        ? 'They all signed for their refunds. One of them drew a tiny bus in the margin.'
        : 'The cook gave the ushers pie on the house. Thanks for getting my books closed before midnight.',
  },
  {
    id: 'room-tone',
    title: 'Ten seconds of quiet',
    steps: [
      {
        target: 'resident',
        task: 'Meet Lou in Sunset Suite 12',
        line: 'The studio hired me to record ten seconds of quiet in this room. Hear that low note? It follows me all the way to the pillow.',
        choices: [
          {
            label: 'Listen by the phone',
            flag: 'listenLine',
            reply: 'Lift the receiver in Suite 12. See if the note changes when you get a dial tone.',
          },
          {
            label: 'Try the night desk',
            flag: 'callDesk',
            reply: 'Use my phone. Leon at the desk knows every squeak in this place.',
          },
        ],
      },
      {
        target: 'phone',
        task: 'Test the phone in Suite 12',
        line: ({ flags }) =>
          flags.callDesk
            ? 'Leon answers on the first ring. “That note? Somebody just rented the last double. Listen when I change the sign.”'
            : 'The hum survives the dial tone. It cuts out just as the red light outside the window goes dark.',
        choices: [
          {
            label: 'Listen for the click',
            reply: 'A relay clicks downstairs. The hum follows the vacancy sign at the front desk.',
          },
        ],
      },
      {
        target: 'prop:motel',
        task: 'Check the vacancy sign downstairs',
        line: 'There’s a faint rattle in the metal box below the vacancy sign. Lou has his tape machine running upstairs.',
        choices: [
          {
            label: 'Steady the case',
            flag: 'steadyCase',
            reply: 'The rattle stops under your palm. Lou gets a clean stretch of room tone.',
          },
          {
            label: 'Tap out four beats',
            flag: 'tapSign',
            reply: 'The box sings back in rhythm. Ten quiet seconds follow as the vibration dies away.',
          },
        ],
      },
      {
        target: 'resident',
        task: 'Pick a take with Lou in Suite 12',
        line: ({ flags, favors }) =>
          flags.tapSign
            ? 'I caught your four beats. The studio wants the quiet take. The players downstairs want that rhythm for a song.'
            : favors.motel
              ? 'We’ve got the quiet take. Vic’s bassist just rang from the desk. He wants a loop of that hum for their Friday set.'
              : 'There’s my quiet take. A couple of musicians at the desk also want the hum. They could play a whole tune over that note.',
        choices: [
          {
            label: 'Sell both takes to Bell',
            flag: 'exclusiveTape',
            cash: 120,
            rep: 2,
            reply: 'Bell pays extra for the whole reel. There’s a place for that hum in their next mystery.',
          },
          {
            label: 'Save the loop for the band',
            flag: 'bandLoop',
            cash: 55,
            rep: 5,
            reply: 'I’ll cut the loop myself. Let’s see if they can get a motel sign on the radio.',
          },
        ],
      },
    ],
    thanks: ({ flags }) =>
      flags.bandLoop
        ? 'The drummer counted them in, then the vacancy sign took over. You should’ve seen Leon dance.'
        : 'Bell ran the tape under a shot of an empty hallway. My dad leaned forward in his seat.',
  },
  {
    id: 'screen-test',
    title: 'The dancing checks',
    steps: [
      {
        target: 'tailor',
        task: 'Meet Bess in the Ventura costume loft',
        line: 'That checked coat sits still on a hanger. The minute Bell photographs it, the checks start dancing. Can you help me test a fix?',
        choices: [
          {
            label: 'Try the lining',
            flag: 'testLining',
            reply: 'Find the coat on my rack. I left enough blue lining to turn the lapels out.',
          },
          {
            label: 'Try a wider check',
            flag: 'testCheck',
            reply: 'Look for a square of brown wool pinned to the coat on my rack.',
          },
        ],
      },
      {
        target: 'rack',
        task: 'Match a swatch on the costume rack',
        line: ({ flags }) =>
          flags.testCheck
            ? 'The brown check is twice as wide as the original. A tag reads “Camera test 2.”'
            : 'The lapel folds back to reveal plain blue silk. A pin holds a tag reading “Camera test 1.”',
        choices: [
          {
            label: 'Note both test numbers',
            reply:
              'Bell has tests 1 and 2 on a single reel. Run them on the downstairs projector at Bell Pictures.',
          },
        ],
      },
      {
        target: 'prop:studio',
        task: 'Screen both tests at Bell Pictures',
        line: 'The blue silk stays smooth in close-up. The wide brown check holds up in a long shot. A title card warns that the whole scene plays in one take.',
        choices: [
          {
            label: 'Watch the last turn',
            reply: 'The actor turns his collar up as he walks toward the lens. Bess could use both fabrics.',
          },
        ],
      },
      {
        target: 'tailor',
        task: 'Choose the coat with Bess',
        line: ({ favors }) =>
          favors.range
            ? 'Jo says you’re good in a pinch. We can rent the brown coat as it is, or give the apprentices a night to line the collar in blue.'
            : 'The rental house will pay a finder’s fee for the brown coat. The apprentices would love a shot at sewing that blue collar themselves.',
        choices: [
          {
            label: 'Take the rental',
            flag: 'coatRental',
            cash: 110,
            rep: 2,
            reply: 'The actor can keep his collar down. I’ll send the rental house your name.',
          },
          {
            label: 'Give the apprentices a shot',
            flag: 'blueCollar',
            cash: 40,
            rep: 5,
            reply: 'They’ll each sign the lining. I did the same on my first picture.',
          },
        ],
      },
    ],
    thanks: ({ flags }) =>
      flags.blueCollar
        ? 'That flash of blue made the trailer. Four apprentices have a picture to put on their résumés.'
        : 'The brown coat came back with a bus token in the pocket. A little tip from our leading man.',
  },
  {
    id: 'fourteen-takes',
    title: 'Fourteen takes',
    requires: 'range',
    steps: [
      {
        target: 'guest:range',
        task: 'Check in with Jo Mercer',
        line: ({ favors }) =>
          favors.range === 'gift'
            ? 'You took my ticket to Casey and gave away the fee. Let me get you a better one. Ventura wants those boots in a window. There’s a catch in the fine print.'
            : 'Ventura wants my repaired boots in the window. A photograph of my feet just landed me a modeling job. Help me read the offer?',
        choices: [
          {
            label: 'Read the price first',
            flag: 'bootFee',
            reply: 'Seventy-five a week for the pair. Take a look at the little card in the display.',
          },
          {
            label: 'Look for the billing',
            flag: 'bootCredit',
            reply: 'Exactly. Whose feet are they selling? See what the card in Ventura’s display says.',
          },
        ],
      },
      {
        target: 'prop:range',
        task: 'Read the Ventura display card',
        line: 'The display card promises “The boots that outran the express.” Under the billing for the star, there’s a blank strip the width of a name.',
        choices: [
          {
            label: 'Measure the strip',
            reply: 'Room for nine letters. The printer’s initials match the monogram on the boots.',
          },
        ],
      },
      {
        target: 'tailor',
        task: 'Ask Bess about the monogram',
        line: ({ flags }) =>
          flags.blueCollar
            ? 'The same apprentices who signed that blue lining did the stamping. They left space for Jo.'
            : 'My apprentices stamped those initials. A star wears the close-up pair. Jo did the running in these.',
        choices: [
          {
            label: 'Count the letters',
            reply:
              'J-O, one space, M-E-R-C-E-R. Nine. Ventura will cut the fee if we change the card, but the apprentices can do it.',
          },
        ],
      },
      {
        target: 'guest:range',
        task: 'Set the billing with Jo',
        line: ({ flags }) =>
          flags.bootCredit
            ? 'Nine letters. First time I’d see my name in a window. If the card stays as printed, we both get full pay.'
            : 'The big fee meant a week off my feet. But a credit might get me my next picture. Which offer would you take?',
        choices: [
          {
            label: 'Print Jo’s name',
            flag: 'joInLights',
            cash: 40,
            rep: 5,
            reply: 'I’m bringing my folks by after dark. Dad’s going to read every letter out loud.',
          },
          {
            label: 'Keep the full weekly rate',
            flag: 'joHoliday',
            cash: 75,
            rep: 2,
            reply: 'A whole week with my feet up. If anyone asks, I’ve gone fishing.',
          },
        ],
      },
    ],
    thanks: ({ flags }) =>
      flags.joInLights
        ? 'Dad brought a folding chair and sat across the street for an hour. Says it was better than the picture.'
        : 'Caught two trout. Made it all the way home without putting those boots on.',
  },
  {
    id: 'the-boy-on-the-bus',
    title: 'The boy on the bus',
    requires: 'studio',
    steps: [
      {
        target: 'guest:studio',
        task: 'Check in with Marisol Lake',
        line: ({ favors }) =>
          favors.studio === 'gift'
            ? 'Your gift covered a week’s rental on the crew enlarger. I blew up frame twelve. Our daydreamer’s gone up on every bus and I still don’t know his name.'
            : 'The lab printed frame twelve nine feet wide. Our daydreamer rides every bus in the Valley. He deserves a print of his own. Help me find him?',
        choices: [
          {
            label: 'Check the call sheet',
            flag: 'photoRoster',
            reply:
              'Artie keeps the extras list at Bell’s production desk. The date’s on the edge of the negative.',
          },
          {
            label: 'Study the background',
            flag: 'photoClouds',
            reply:
              'See those clouds? We worked one rainy Thursday all summer. Artie at Bell can find that day’s report.',
          },
        ],
      },
      {
        target: 'host:studio',
        task: 'Search Artie’s production reports',
        line: ({ flags }) =>
          flags.photoRoster
            ? 'The boy signed in with his initials. R. C. for a platform scene. I can get you as far as the slate number.'
            : 'Thursday, rain delay, scene 47. One signature on the extras list reads R. C. That help?',
        choices: [
          {
            label: 'Match the slate',
            reply: 'It’s scene 47, take three. Ivy kept the outtakes in the cutting room upstairs.',
          },
        ],
      },
      {
        target: 'editor',
        task: 'Identify the extra with Ivy',
        line: ({ flags }) =>
          flags.clockCut
            ? 'The boy with the white glove in the crowd! His mother called after our screening. I’ve got her number.'
            : 'There he is in the outtake, waving to his mother. You can hear her shout “Ricky Calder!” Let me get her on the line.',
        choices: [
          {
            label: 'Ask about the print',
            reply:
              'Ricky would like one unmarked print. His mother also approved an interview if he gets the first copy.',
          },
        ],
      },
      {
        target: 'guest:studio',
        task: 'Choose a print run with Marisol',
        line: ({ rep }) =>
          rep >= 65
            ? 'Ricky’s mother said she’d trust your word. A paper wants to pay for his story, or I can make him a whole album from the outtakes.'
            : 'We can sell the interview to the evening paper and give Ricky the first copy. Or use the darkroom tonight to make his family an album.',
        choices: [
          {
            label: 'Book the interview',
            flag: 'rickyInPrint',
            cash: 115,
            rep: 2,
            reply: 'They promised him a byline. I’ll take a new portrait for the Sunday page.',
          },
          {
            label: 'Make a family album',
            flag: 'rickyAlbum',
            cash: 55,
            rep: 5,
            reply: 'I’ll bind it myself. On the first page, just his name in gold ink.',
          },
        ],
      },
    ],
    thanks: ({ flags }) =>
      flags.rickyAlbum
        ? 'Ricky added a ticket stub to the last page. His mother brought him to see us on his bus.'
        : 'Ricky used his column to review the bus routes. Gave the Ventura line three stars.',
  },
  {
    id: 'two-fridays',
    title: 'Two Fridays',
    requires: 'motel',
    steps: [
      {
        target: 'guest:motel',
        task: 'Check in with Vic Hayes',
        line: ({ favors }) =>
          favors.motel === 'gift'
            ? 'The crew fund told me what you did. Thanks. We got those two Fridays at Starlight, but a second band has the first night penciled in too.'
            : 'That address book got us two Fridays at Starlight. Turns out the first Friday’s promised to a second band. Can you check the dates with Mara?',
        choices: [
          {
            label: 'Check the dates',
            flag: 'checkDates',
            reply: 'Mara has the lounge calendar downstairs. Ask her to look under the eraser marks.',
          },
          {
            label: 'Suggest a double bill',
            flag: 'doubleBill',
            reply:
              'If anyone can squeeze two sets into a Friday, it’s Mara. Find her downstairs at Starlight.',
          },
        ],
      },
      {
        target: 'host:club',
        task: 'Open Mara’s lounge calendar',
        line: ({ flags }) =>
          flags.doubleBill
            ? 'Two bands fit if we can change over in three minutes. They’d have to share a drum kit.'
            : 'Look under the pencil. Both names in ink. The house band’s got a set at nine, Vic’s at ten. I need three minutes for the change.',
        choices: [
          {
            label: 'Time the changeover',
            reply: 'Play B7 on the jukebox. That’s their closer. Count the bars after the drummer stops.',
          },
        ],
      },
      {
        target: 'prop:club',
        task: 'Count the last bars of B7',
        line: ({ flags }) =>
          flags.bandLoop
            ? 'You recognize the hum of Lou’s motel tape between records. B7 ends with a full minute of solo piano.'
            : 'The drummer drops out a full minute early. Piano carries the last sixteen bars alone.',
        choices: [
          {
            label: 'Plan a shared kit',
            flag: 'sharedKit',
            reply:
              'Two minutes for the drum seat, a minute for the microphone. The piano covers the first move.',
          },
          {
            label: 'Look for a later slot',
            flag: 'laterSlot',
            reply: 'The sleeve advertises a late dance at eleven. Vic could play that set with his own kit.',
          },
        ],
      },
      {
        target: 'guest:motel',
        task: 'Set the Friday bill with Vic',
        line: ({ flags }) =>
          flags.sharedKit
            ? 'My kit can stay up all night. We’ll split the door. That eleven o’clock slot pays more, but the house drummer has to haul his own gear.'
            : 'Eleven pays a premium. Or I can put my drums out early and give the house band a hand. We’ll split the door that way.',
        choices: [
          {
            label: 'Share the kit at ten',
            flag: 'sharedStage',
            cash: 60,
            rep: 5,
            reply: 'I’ll lend him my brushes too. The pair that still match.',
          },
          {
            label: 'Book the late dance',
            flag: 'lateDance',
            cash: 110,
            rep: 2,
            reply: 'Finally, a set my sister can catch after her shift. I’ll leave her name at the door.',
          },
        ],
      },
    ],
    thanks: ({ flags }) =>
      flags.sharedStage
        ? 'We traded solos on the same snare. Told the crowd who put the show together.'
        : 'My sister came straight from the diner. Danced all night in her apron.',
  },
  {
    id: 'last-bus-home',
    title: 'Last bus home',
    requires: 'bank',
    steps: [
      {
        target: 'guest:bank',
        task: 'Check in with Kit Harmon',
        line: ({ favors }) =>
          favors.bank === 'gift'
            ? 'You’ve already helped the crew fund twice. Can I borrow your head for figures? Half our balcony has to leave the benefit early to catch the last bus.'
            : 'We sold the whole balcony for the benefit. The last bus leaves before the encore. Can you find another way to get the crew home?',
        choices: [
          {
            label: 'Check the timetable',
            flag: 'lastBus',
            reply: 'Leon at Sunset has the new summer schedule. See what leaves after eleven.',
          },
          {
            label: 'Ask about a shuttle',
            flag: 'askShuttle',
            reply: 'Sunset runs an airport van. Ask Leon at the desk how many seats he could spare.',
          },
        ],
      },
      {
        target: 'host:motel',
        task: 'Check late rides with Leon',
        line: ({ flags }) =>
          flags.askShuttle
            ? 'My van holds eight and it’s at the airport till midnight. Lou in Suite 12 has a better connection.'
            : 'The summer schedule’s worse. Last run moved up to ten forty. Lou in Suite 12 books buses for his family theater.',
        choices: [
          {
            label: 'Count the passengers',
            reply:
              'Twenty-four riders left their names at the desk. That’s one theater coach if Lou can get it.',
          },
        ],
      },
      {
        target: 'resident',
        task: 'Check Lou’s theater coach',
        line: 'Our matinee coach has twenty-four seats. We could run it for the crew at cost. A soap company will cover the bill for a five-minute pitch from the stage.',
        choices: [
          {
            label: 'Read the sponsor terms',
            reply:
              'Five minutes just before the encore and a bonus for the booking agent. Kit gets the final word.',
          },
        ],
      },
      {
        target: 'guest:bank',
        task: 'Fund the ride with Kit',
        line: ({ flags }) =>
          flags.usherRefund
            ? 'I saw those six bus refunds you arranged. This time the whole balcony gets a seat. Do we pay for the coach or give the soap man the microphone?'
            : 'Twenty-four seats exactly. We can spend the spare ticket money on a quiet ride home or put a soap pitch right before the encore.',
        choices: [
          {
            label: 'Pay from ticket sales',
            flag: 'quietCoach',
            cash: 45,
            rep: 5,
            reply: 'That leaves five minutes for a song. I’ll get the brass section back onstage.',
          },
          {
            label: 'Take the sponsor bonus',
            flag: 'soapPitch',
            cash: 120,
            rep: -2,
            reply:
              'I’ll tell the band to wait in the wings. They won’t like it, but we can keep the spare money in the fund.',
          },
        ],
      },
    ],
    thanks: ({ flags }) =>
      flags.quietCoach
        ? 'The driver asked the band for the sheet music. He whistled that encore all the way to Ventura.'
        : 'Everybody got home. The brass section still plays that soap jingle when they see me coming.',
  },
  {
    id: 'the-runout',
    title: 'One more turn',
    requires: 'club',
    steps: [
      {
        target: 'guest:club',
        task: 'Check in with Donnie Flores',
        line: ({ favors }) =>
          favors.club === 'gift'
            ? 'You gave away your pay on that pressing. Let me return the favor. A station wants the single, only their copy keeps repeating the last word.'
            : 'A station wants my single. The disc jockey swears the singer repeats the last word forever. Can you find out what he’s hearing?',
        choices: [
          {
            label: 'Check the pressing',
            flag: 'checkGroove',
            reply: 'Start with B7 in the Starlight jukebox. Watch the needle at the end of the song.',
          },
          {
            label: 'Check the player',
            flag: 'checkNeedle',
            reply: 'Starlight has an automatic return. Play B7 and see when the arm lifts.',
          },
        ],
      },
      {
        target: 'prop:club',
        task: 'Watch B7 finish on the jukebox',
        line: ({ flags }) =>
          flags.checkNeedle
            ? 'The arm lifts just before the last groove. The singer gets as far as “stay.”'
            : 'The last groove loops back into itself. The jukebox lifts the arm just as the singer whispers “stay.”',
        choices: [
          {
            label: 'Look for the matrix number',
            reply:
              'A tiny hand-etched B7-L. The sleeve says the singer is staying at Sunset under the name June Moon.',
          },
        ],
      },
      {
        target: 'phone',
        task: 'Call June Moon from the Suite 12 phone',
        line: '“You found my little trick! On a manual turntable that last word never ends. The station can fade me out. Ask Donnie if we can keep the loop on the shop copies.”',
        choices: [
          {
            label: 'Offer a radio edit',
            flag: 'offerEdit',
            reply:
              '“A separate cut for the station? I can live with that. Tell Donnie I’ll bring the master.”',
          },
          {
            label: 'Ask about a clean ending',
            flag: 'offerFade',
            reply: '“If he has to recut them all, at least let me sign the last copy that loops.”',
          },
        ],
      },
      {
        target: 'guest:club',
        task: 'Choose a pressing with Donnie',
        line: ({ flags }) =>
          flags.offerEdit
            ? 'Two cuts will eat most of our fee. The radio station will pay a bonus if the record in the shop sounds just like theirs.'
            : 'A clean ending on every copy pays a bonus. A second cut for radio costs more, but June gets to keep her trick in the shops.',
        choices: [
          {
            label: 'Cut a separate radio single',
            flag: 'radioCut',
            cash: 50,
            rep: 5,
            reply:
              'One for the air, one for the kids with headphones. Save me a seat at the listening booth.',
          },
          {
            label: 'Fade every copy',
            flag: 'cleanEnding',
            cash: 115,
            rep: 2,
            reply: 'I’ll put aside that last looping copy for June. Here’s your share of the bonus.',
          },
        ],
      },
    ],
    thanks: ({ flags }) =>
      flags.radioCut
        ? 'A kid brought his copy back yesterday. Thought it was broken. He bought a second one when I explained.'
        : 'June signed the test pressing and hung it above the lathe. One word, all the way around.',
  },
];
