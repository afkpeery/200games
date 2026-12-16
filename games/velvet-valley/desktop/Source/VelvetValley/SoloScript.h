#pragma once

#include "CoreMinimal.h"

namespace Satin
{
struct Exchange
{
    const TCHAR* Question;
    const TCHAR* Reply;
    const TCHAR* More;
};
struct Interview
{
    const TCHAR* Greeting;
    const TCHAR* Solos[2];
    const TCHAR* Curtain;
    Exchange Topics[4];
};

inline constexpr Interview Interviews[]={
    {
        TEXT("Come sit by the stage for a minute. I can put these fans down. Did you want the story behind them, or a look at the number?"),
        {TEXT("Scarlet Wings"),TEXT("The Last Feather")},
        TEXT("See that last little turn? The silk takes a beat to catch up. I can do the other arrangement if you like."),
        {
            {TEXT("Who taught you?"),
             TEXT("My aunt May. She used two folded newspapers to teach me the opening. Every Saturday we'd be in the kitchen before the kettle sang."),
             TEXT("May hated applause. She'd slip out before the bows and leave a paper fan folded on my dressing table.")},
            {TEXT("Why the red fans?"),
             TEXT("The lining came from a torn theater curtain. Under amber lights it turns the exact color of a ripe persimmon."),
             TEXT("Each rib has a tiny brass pin. I file every one by hand. A single burr can ruin a whole week's sewing.")},
            {TEXT("A favorite night?"),
             TEXT("A summer show on a pier in Santa Monica. Wind stole a fan clean out of my hand. The drummer caught it without missing a beat."),
             TEXT("I made him take a bow with me. We still send each other postcards whenever we play near the water.")},
            {TEXT("What comes next?"),
             TEXT("I'd like a little workshop with a front window. People could watch a prop being built before they see it onstage."),
             TEXT("I've got a coffee tin full of rent money and a key to the empty place next door. Ask me again in September.")}
        }
    },
    {
        TEXT("I have a few minutes before the band gets here. Pull up a chair. The piano sounds best from that side."),
        {TEXT("Midnight Blue"),TEXT("The Brass Pickup")},
        TEXT("The trick is leaving the drummer a little room. For an encore I can come in on a different pickup."),
        {
            {TEXT("Where did you start?"),
             TEXT("At a laundry on Central Avenue. The dryers kept perfect time. My sister would sing and I'd work out steps between the baskets."),
             TEXT("We saved our tips for a radio. The first night we brought it home, we danced straight through the news.")},
            {TEXT("How do you count?"),
             TEXT("I follow the bass. When it walks forward I let my heels lag a fraction. That little delay is where the swing lives."),
             TEXT("Listen when the horns stop. You'll hear my shoes answering the snare. That's the only solo I've ever asked for.")},
            {TEXT("A lucky charm?"),
             TEXT("A silver dime tucked into the piano bench. It was my first tip, and I like knowing I can always afford one phone call."),
             TEXT("I'd call my sister. She still knows every word to the first number we learned and exactly where I missed a step.")},
            {TEXT("Your dream gig?"),
             TEXT("A Sunday matinee with the whole band on the bill. Put the horn section up front for once and let the dancers trade places."),
             TEXT("I already have a name for it. The Second Cup. We'll serve strong coffee and finish in time for the last bus.")}
        }
    },
    {
        TEXT("You've caught me trying to name my new step. Stay a minute. Maybe you'll think of something after you see it."),
        {TEXT("Sunset Switch"),TEXT("After the Last Train")},
        TEXT("That turn used to take me two counts. I can fit it into one now. Want the version with the extra bass line?"),
        {
            {TEXT("Your first dance?"),
             TEXT("My cousin built a plywood floor over the grass for her wedding. Every time someone stepped on a loose board we'd all jump."),
             TEXT("The jump turned into my first routine. Somewhere there's a photograph of twelve people in the air and one very confused bride.")},
            {TEXT("Why disco?"),
             TEXT("It makes a whole room move together. You can be shy at the edge of the floor and still feel the bass through your shoes."),
             TEXT("I always face the quietest table for the first eight counts. By the chorus somebody there is usually keeping time.")},
            {TEXT("What do you collect?"),
             TEXT("Matchbooks from places I've danced. I write the last song of the night inside each one. I have a shoebox full of them."),
             TEXT("The oldest one still smells like orange peel. The club had a juice stand in front and a record shop in back.")},
            {TEXT("What would you teach?"),
             TEXT("How to recover from a wrong turn. If you keep your shoulders loose, a mistake can be the beginning of the next step."),
             TEXT("That's how I got the Sunset Switch. I went left when everybody else went right and the crowd asked us to do it again.")}
        }
    }
};
}
