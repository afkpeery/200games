#pragma once
#include "CoreMinimal.h"
#include "Satin.h"

namespace Satin
{
struct Professional
{
    const TCHAR* Name;
    const TCHAR* Job;
    const TCHAR* Model;
    const TCHAR* Terms;
};
inline constexpr Professional Cast[Count]={
    {TEXT("Ruby Vale"),TEXT("32    /    Fan dance    /    Independent contractor"),TEXT("satin_ruby"),
     TEXT("My fans took six months to build. A booking covers tonight's set. Anyone putting it on film needs a separate agreement.")},
    {TEXT("Pearl West"),TEXT("38    /    Jazz    /    Independent contractor"),TEXT("satin_pearl"),
     TEXT("I pay the musicians out of my guarantee. Put their names on every cue sheet and leave room for a live ending.")},
    {TEXT("Kit Lane"),TEXT("29    /    Disco    /    Independent contractor"),TEXT("satin_kit"),
     TEXT("I choreograph every number. My name stays on the bill and the steps stay mine. I approve the cut before a reel leaves here.")},
    {TEXT("Sal Russo"),TEXT("Club booker"),TEXT("shark"),
     TEXT("The artists set their own guarantees. Make a booking with one of them and run the lights from the console by the entrance.")},
    {TEXT("Ivy Rusk"),TEXT("Film editor"),TEXT("bea"),
     TEXT("An edge number can tell you which roll a shot came from. Dates matter when two people claim the same negative.")},
    {TEXT("Bess Delgado"),TEXT("Costumer"),TEXT("founder"),
     TEXT("I keep a fitting card for every commission. You can date a show to the week by the way a cuff is stitched.")},
    {TEXT("Nell Vance"),TEXT("Bookkeeper"),TEXT("edie"),
     TEXT("These books go back fifteen years. Every mortgage, every guarantee and every cent paid into the performers' fund.")},
    {TEXT("Lou Benton"),TEXT("Sound recordist"),TEXT("lou"),
     TEXT("One microphone above the piano and another at the stage lip. The room sounds different when the audience leans in.")},
    {TEXT("Jane Bell"),TEXT("Lighting designer"),TEXT("kit"),
     TEXT("The Satin Room still uses my dimmer packs. Pearl likes her light warm. Kit wants a cool wash before the downbeat.")},
    {TEXT("Oscar Cole"),TEXT("Laboratory technician"),TEXT("banker"),
     TEXT("We print a short test strip before we run a reel. It's a good way to catch a color shift without wasting film.")},
    {TEXT("Dot Palmer"),TEXT("Stage manager"),TEXT("bea"),
     TEXT("The Green Room is where everyone can check a contract in peace. The call sheets are on the mirror.")}
};
inline constexpr const TCHAR* Trusted[]={
    TEXT("I put you on the fan company's accounts. After what you did for the cast, I can trust you to handle my next tour."),
    TEXT("The musicians ask for you by name. That's the best recommendation I can give a stagehand."),
    TEXT("I added your credit to the call sheet. I want you at the desk when we try the new choreography.")
};
inline constexpr const TCHAR* Guarded[]={
    TEXT("I won't sign another film release with you. You can still run my live show if we settle up first."),
    TEXT("My band remembers those missed agreements. We'll take a live booking and keep the recording rights ourselves."),
    TEXT("I keep my own books now. Live shows only. You'll have to earn my trust back one set at a time.")
};
inline constexpr const TCHAR* FloorNames[]={
    TEXT("THE SATIN ROOM"),TEXT("CUTTING ROOM"),TEXT("SUITE 12"),TEXT("LIGHTING BOOTH"),
    TEXT("PRINT LAB"),TEXT("RECORDS OFFICE"),TEXT("COSTUME LOFT"),TEXT("GREEN ROOM")
};
inline const TCHAR* Room(int Venue,int Floor) { return FloorNames[Floor==3 ? 7 : Venue]; }
inline constexpr const TCHAR* ActNames[]={TEXT("Fan dance"),TEXT("Jazz"),TEXT("Disco")};
inline constexpr const TCHAR* ButtonNames[]={TEXT("1   MUSIC"),TEXT("2   LIGHTS"),TEXT("3   FAN")};
inline constexpr const TCHAR* Items[]={
    TEXT("a repaired silk fan"),TEXT("a brass cue reel"),TEXT("a blue lighting gel"),
    TEXT("an exposure test"),TEXT("a signed payroll copy")
};

struct Scene
{
    const TCHAR* Title;
    const TCHAR* Line;
    const TCHAR* First;
    const TCHAR* Second;
    const TCHAR* ResultA;
    const TCHAR* ResultB;
};
inline constexpr Scene Scenes[8]={
    {TEXT("The late booking"),
     TEXT("Someone is selling our 1968 rehearsal reels. I need a stagehand tonight. The house offers a bonus to use its old contract. The artists want a guarantee in writing and a separate vote on film rights."),
     TEXT("Put separate booking and film terms in writing."),TEXT("Take the bonus for the old house form."),
     TEXT("The artists sign for a single night."),TEXT("The artists ask whose side you're on.")},
    {TEXT("The unmarked can"),
     TEXT("I found a can marked TEST. Ruby recognized her opening number. The producer says rehearsal tapes came with the room. A signature on the back of this call sheet says otherwise."),
     TEXT("Log the call sheet and let the cast keep the original."),TEXT("Send the call sheet to the producer for appraisal."),
     TEXT("Kit identifies the first reel."),TEXT("Kit loses access to the original.")},
    {TEXT("Edge numbers"),
     TEXT("The negative includes three acts and private rehearsals. I can trace the cuts and set aside anything the performers never approved. The distributor wants a faster quote."),
     TEXT("Pay Ivy to inventory every approved take."),TEXT("Send a rough duration estimate for a quick sale."),
     TEXT("Ivy delivers a signed inventory."),TEXT("The distributor takes the lead.")},
    {TEXT("A seam in time"),
     TEXT("Ruby paid for the costumes. I saved her receipts along with a fitting book that dates every number. The costume buyer offered cash for the whole collection this morning."),
     TEXT("Photocopy the receipts for Ruby's claim."),TEXT("Broker the sale and leave the papers with the buyer."),
     TEXT("Bess verifies Ruby's commissions."),TEXT("The buyer takes the records.")},
    {TEXT("The option"),
     TEXT("The club lease gives the performers' fund first refusal on a sale. I can certify its balance before the option lapses. The landlord will pay you to bring a different investor."),
     TEXT("File a certified balance for the members."),TEXT("Introduce the landlord to the investor."),
     TEXT("The bank certifies the purchase option."),TEXT("A rival bid arrives at Starlight.")},
    {TEXT("Room tone"),
     TEXT("Listen to the talkback before the first take. Sal agreed to a single screening. Pearl also named every musician. If I keep this leader intact, we have a witness."),
     TEXT("Preserve the leader and credit the musicians."),TEXT("Deliver a music-only copy to the sales agent."),
     TEXT("Lou signs a transcript for the cast."),TEXT("Pearl asks for the missing credits.")},
    {TEXT("Three signatures"),
     TEXT("Ruby wants the building, Kit wants editing rights, I want our band on payroll. We can vote together. The investor wants you to represent the club alone."),
     TEXT("Give all three artists an equal vote."),TEXT("Accept the investor's management offer."),
     TEXT("The cast elects a committee."),TEXT("The committee questions your mandate.")},
    {TEXT("Who owns the night?"),
     TEXT("We decide which takes can screen. With three records, reputation 60 and trust 45 each, we can buy Starlight together. If the bid falls short, there's a festival slot. A distributor wants a licensed edit, too."),
     TEXT("Back the cast bid with a festival fallback."),TEXT("Negotiate the commercial screening license."),
     TEXT("The cast takes its vote."),TEXT("The distributor requests a decision.")}
};

struct Conclusion
{
    const TCHAR* Title;
    const TCHAR* Text;
};
inline constexpr Conclusion Endings[]={
    {TEXT("The Satin Room"),TEXT("Talk to Sal on the second floor of Starlight.")},
    {TEXT("The cast owns Starlight"),TEXT("Ruby, Pearl and Kit hold the deed together and retain their reels. You become their production partner. Management adds $50 per shift.")},
    {TEXT("Festival premiere"),TEXT("The landlord keeps the building. The artists own the approved cut and hire you to tour it with the band. Festival work adds $30 per shift.")},
    {TEXT("The commercial deal"),TEXT("The distributor leases one approved edit. The investor buys Starlight. You handle bookings for a $20 premium per shift.")},
    {TEXT("The vote falls apart"),TEXT("The artists withhold their reels and hire a different representative. The landlord keeps the club. You can work individual shifts at the standard rate.")}
};
}
