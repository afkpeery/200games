#pragma once
#include "CoreMinimal.h"

namespace Valley
{
struct Chapter
{
    const TCHAR* Title;
    const TCHAR* Objective;
    const TCHAR* Dialogue;
};

inline constexpr Chapter Script[] = {
    { TEXT("A favor for Frankie"),TEXT("Meet Frankie at the Starlight Lounge."),
      TEXT("June says you can drive. Take this reel over to Bell Pictures. Keep it off the dashboard. That little can is our whole summer.") },
    { TEXT("The last reel"),TEXT("Deliver the reel to June at Bell Pictures."),
      TEXT("The film survived. So might we. There's a producer waiting at the Sunset Motor Inn. Give his assistant this envelope. We're making the picture our way.") },
    { TEXT("The golden hour"),TEXT("Bring June's envelope to the Sunset Motor Inn."),
      TEXT("The deal is done. You've got a place on the crew. Rosa is at the lighting warehouse. She'll have a job for you before the sun is down.") },
    { TEXT("Lights before midnight"),TEXT("Meet Rosa outside the lighting warehouse."),
      TEXT("No lights, no movie. The studio sent the wrong lamps. Nico has a replacement case at the camera shop on Ventura. Give him my name.") },
    { TEXT("Handle with care"),TEXT("Collect the lighting case from Nico."),
      TEXT("These lamps have lit a hundred pictures. Rosa knows how to make them sing. Get them back to the warehouse in one piece.") },
    { TEXT("The night shift"),TEXT("Return the lamps to Rosa."),
      TEXT("Now we have a picture. June has the premiere list over at Bell. Pick it up. Half the Valley thinks they're invited.") },
    { TEXT("The guest list"),TEXT("Get the list from June at Bell Pictures."),
      TEXT("Give this list to Frankie. Save a seat for every grip, runner and driver. The names in small print built this film too.") },
    { TEXT("A place in the picture"),TEXT("Return to Frankie at the Starlight Lounge."),
      TEXT("A real premiere! You kept the wheels turning. There's a chair inside with your name on it. Enjoy the Valley. You earned it.") }
};

struct Resident
{
    const TCHAR* Name;
    const TCHAR* Rig;
    const TCHAR* Hello;
    const TCHAR* Advice;
};
inline constexpr Resident Locals[] = {
    {TEXT("Frankie Bell"),TEXT("shark"),TEXT("Everyone sees the stars. I see the people who get them to work on time."),TEXT("Mara has a side job inside Starlight. Bring good shoes.")},
    {TEXT("June Vega"),TEXT("founder"),TEXT("The Valley is full of promises. Keep yours and you'll always have a place on my crew."),TEXT("Artie needs a runner inside Bell Pictures. Find him at the production desk.")},
    {TEXT("Eli Mercer  /  Production assistant"),TEXT("sol"),TEXT("They call me Eli, too. Small town, Hollywood."),TEXT("Talk to Leon in the lobby for a midnight checkout job.")},
    {TEXT("Rosa Cruz"),TEXT("nia"),TEXT("A good crew makes a warehouse feel like the whole world."),TEXT("There's a bank down this boulevard. Pat needs a courier at Valley Credit.")},
    {TEXT("Nico Reyes"),TEXT("lou"),TEXT("Old glass, new stories. Real lenses have character. Same as people."),TEXT("The projectionists go to Starlight after a late show. Follow the gold lights.")},
    {TEXT("Miles Carter"),TEXT("rafi"),TEXT("The coupe is yours. Just bring it back in one piece."),TEXT("Stop next to the car and press F. Space brakes. The compass points toward your next stop.")},
    {TEXT("Dana Fox"),TEXT("bea"),TEXT("I came here to act. Turns out I'm pretty good at fixing engines, too."),TEXT("Press C on foot to change your outfit and choose a paint color. No charge for friends.")},
};

struct Venue
{
    const TCHAR* Sign;
    const TCHAR* Host;
    const TCHAR* Rig;
    const TCHAR* Line;
    const TCHAR* Job;
};
inline constexpr Venue Venues[] = {
    {TEXT("STARLIGHT LOUNGE"),TEXT("Mara  /  Lounge manager"),TEXT("edie"),TEXT("Bring the three cases outside before the doors open. The driver is waiting a block away."),TEXT("The Velvet Take")},
    {TEXT("BELL PICTURES"),TEXT("Artie  /  Production"),TEXT("courier"),TEXT("Those three reels have to be in the archive tonight. Pick them up and get clear of the lot."),TEXT("The Missing Archive")},
    {TEXT("SUNSET MOTOR INN"),TEXT("Leon  /  Night clerk"),TEXT("banker"),TEXT("Three bags, one checkout. Our guests have a train to catch."),TEXT("Midnight Checkout")},
    {TEXT("VALLEY LIGHTING"),TEXT("Ray  /  Best boy"),TEXT("amir"),TEXT("Rosa meets the crew out front. She knows the value of every last bulb."),TEXT("")},
    {TEXT("VENTURA CAMERA"),TEXT("Kit  /  Camera rental"),TEXT("kit"),TEXT("Nico fixes antique lenses on the sidewalk. He swears the daylight makes all the difference."),TEXT("")},
    {TEXT("VALLEY CREDIT"),TEXT("Pat  /  Reception"),TEXT("sol"),TEXT("Three boxes of ledgers are due at the accountant's office. Get them down the street before closing."),TEXT("The Golden Ledger")},
    {TEXT("VENTURA OUTFITTERS"),TEXT("Casey  /  Wardrobe"),TEXT("bea"),TEXT("Press C to try on the new collection. The coupe can use a fresh coat, too."),TEXT("")}
};

inline constexpr const TCHAR* Bodies[]={TEXT("amir"),TEXT("rafi"),TEXT("kit"),TEXT("bea")};
inline constexpr const TCHAR* Drivers[]={TEXT("Eli Mercer"),TEXT("Mae Rivera"),TEXT("Jo Taylor"),TEXT("Sam Blaine"),TEXT("Leon Hill"),TEXT("Alex Fox")};
inline constexpr const TCHAR* PaintNames[]={TEXT("Midnight"),TEXT("Havana"),TEXT("Honey"),TEXT("Lagoon"),TEXT("Petal"),TEXT("Pearl")};
inline const FLinearColor Paints[]={{.021f,.049f,.073f},{.53f,.067f,.03f},{.93f,.52f,.076f},{.036f,.355f,.294f},{.72f,.26f,.235f},{.84f,.77f,.62f}};
inline const FLinearColor Clothes[]={{1,1,1},{1,.5f,.34f},{.41f,.83f,1.f},{.58f,.43f,.76f},{.26f,.31f,.3f}};
inline const FLinearColor Hair[]={{1,1,1},{.36f,.34f,.3f},{1.44f,.83f,.5f},{1.7f,1.28f,.9f}};
inline const FLinearColor Skin[]={{1,1,1},{.74f,.61f,.54f},{1.18f,1.08f,1.02f},{.51f,.39f,.33f}};
}
