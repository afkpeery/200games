#pragma once
#include "Story.h"

// No engine dependencies. An unfinished show never generates income or consumes
// a booking. A venue pays each artist's guarantee, even after missed cues.
namespace Satin
{
enum Person { Ruby, Pearl, Kit, Sal, Ivy, Bess, Nell, Lou, Jane, Oscar, Dot, Count };
enum class Ending { Open, Cooperative, Festival, Distribution, Fallout };
enum class HandOff { None, Accepted, Collected, Delivered };
enum class CueResult { Locked, Hit, Miss };
enum class Track { Film, Club, Booked, Request };

constexpr int FirstResident=14;
constexpr double FloorHeight=576.;
constexpr int TopFloor(int Venue) { return Venue==0 ? 3 : Venue>0 && Venue<7 ? 2 : 1; }
constexpr double Base(int Floor) { return FloorHeight*(Floor-1); }
constexpr std::array<int,3> Rates={185,210,175};
constexpr std::array<int,3> Tempo={96,116,124};
constexpr std::array<int,8> Lead={Sal,Kit,Ivy,Bess,Nell,Lou,Pearl,Ruby};

struct Address
{
    int Venue;
    int Floor;
    double Across;
    double Depth;
    Valley::Point At() const { return Valley::Lots[Venue].Local(Across,Depth); }
};
constexpr Address Booth{0,2,0,343};
constexpr Address Stage{0,2,0,1194};
constexpr Address Landing(int Venue,int Floor) { return {Venue,Floor,-440,220}; }
constexpr std::array<Address,Count> Spots={{
    {0,2,-610,765},{0,2,620,765},{0,2,620,433},{0,2,-617,439},
    {1,2,140,987},{6,2,-25,1110},{5,2,-130,993},{2,2,277,995},
    {3,2,185,1044},{4,2,-118,979},{0,3,523,933}
}};
inline bool AtLift(int Venue,Valley::Point Where)
{
    return Venue>=0 && Venue<7 && Valley::Lots[Venue].Inside(Where) && Landing(Venue,1).At().Distance(Where)<470.;
}
inline int Level(int Venue,double Z)
{
    if (Venue<0 || Venue>=7) return 1;
    return std::clamp(static_cast<int>(std::floor(Z/FloorHeight))+1,1,TopFloor(Venue));
}

struct Errand
{
    int Client;
    int Supplier;
    int Pay;
};
constexpr std::array<Errand,5> Favors={{{Ruby,Bess,95},{Pearl,Lou,110},{Kit,Jane,95},{Ivy,Oscar,120},{Dot,Nell,135}}};

// The two columns are distinct negotiations. Consequences accumulate across
// the tour and can be reviewed in the journal before the final vote.
struct Terms
{
    int Pay;
    int Reputation;
    std::array<int,3> Confidence;
    int Evidence;
};
constexpr std::array<Terms,8> UnionTerms={{
    {55,4,{4,4,4},0}, {65,3,{2,1,7},1}, {80,5,{3,4,2},1}, {90,4,{6,1,2},1},
    {80,5,{3,5,3},1}, {110,4,{1,7,2},1}, {95,6,{5,5,5},0}, {120,3,{3,3,3},0}
}};
constexpr std::array<Terms,8> HouseTerms={{
    {165,-5,{-4,-5,-2},0}, {180,-4,{-2,-4,-7},0}, {205,-5,{-3,-5,-1},0}, {190,-3,{-6,-2,-1},0},
    {240,-5,{-3,-4,-3},0}, {230,-3,{-1,-7,-1},0}, {290,-7,{-5,-6,-5},0}, {390,-2,{-2,-1,-1},0}
}};
constexpr int Dividends[]={0,850,425,1150,0};
constexpr int EncoreFees[]={0,50,30,20,0};

struct SetList
{
    int Artist=-1;
    int Rotation=0;
    int Played=0;
    int Hits=0;
    double Elapsed=0;
    bool Live() const { return Artist>=0; }
    double Bar() const { return Live() ? 240./Tempo[Artist] : 0.; }
    double Duration() const { return 4.*Bar(); }
    int Beat() const
    {
        if (!Live()) return -1;
        return std::clamp(static_cast<int>(std::floor(Elapsed/Bar()+1.e-9))-1,-1,3);
    }
    int Want(int Index) const
    {
        constexpr int Cues[3][3]={{2,1,0},{0,2,1},{1,0,2}};
        if (!Live() || Index<0 || Index>=3) return -1;
        return Cues[Artist][(Index+Rotation)%3];
    }
    int Score() const { return (Hits&1)+((Hits>>1)&1)+((Hits>>2)&1); }
    CueResult Press(int Button)
    {
        const int I=Beat();
        if (Button<0 || Button>2 || I<0 || I>=3 || (Played&(1<<I))) return CueResult::Locked;
        Played|=1<<I;
        if (Want(I)!=Button) return CueResult::Miss;
        Hits|=1<<I;
        return CueResult::Hit;
    }
};

struct Receipt
{
    int Artist=-1, Cues=0, ArtistPay=0, CrewPay=0;
};

struct Campaign
{
    int Chapter=0;
    int Decisions=0; // A set bit means the second option.
    bool Opening=false;
    Ending Fate=Ending::Open;
    int Booking=-1;
    std::array<int,3> Shows{};
    std::array<int,3> Cues{};
    int Encores=0;
    int Completed=0;
    int Request=-1;
    bool Carrying=false;
    SetList Set;

    int Speaker() const { return Chapter<8 && !Opening ? Lead[Chapter] : -1; }
    Address Find(int Who) const
    {
        if (Who==Kit && Chapter==1) return {0,3,-418,891};
        if (Who==Pearl && Chapter==6) return {0,3,-418,891};
        return Spots[Who];
    }
    // Personal visits remain available downstairs when a story meeting
    // takes place in the Green Room. Only that meeting advances the story.
    Address InRoom(int Who,int Floor) const
    {
        return Floor==2 && Who>=Ruby && Who<=Kit ? Spots[Who] : Find(Who);
    }
    bool Meeting(int Who,int Venue,int Floor) const
    {
        return Who>=0 && Who==Speaker() && Find(Who).Venue==Venue && Find(Who).Floor==Floor;
    }
    int Nearest(int Venue,int Floor,Valley::Point Where) const
    {
        if (Set.Live()) return -1;
        int PersonId=-1;
        double Best=360.;
        for (int I=0;I<Count;++I)
        {
            const auto Spot=InRoom(I,Floor);
            if (Spot.Venue!=Venue || Spot.Floor!=Floor) continue;
            const double Gap=Where.Distance(Spot.At());
            if (Gap<Best) { Best=Gap; PersonId=I; }
        }
        return PersonId;
    }
    Address ClubTarget() const
    {
        if ((Opening || Chapter==8) && Booking<0) return Find(Ruby);
        if (Speaker()<0) return Booth;
        return Find(Speaker());
    }
    const Terms& Deal(int I) const { return (Decisions&(1<<I)) ? HouseTerms[I] : UnionTerms[I]; }
    int Signed() const { return Chapter+(Opening ? 1 : 0); }
    int Proof() const
    {
        int File=0;
        for (int I=0;I<Signed();++I) File+=Deal(I).Evidence;
        return File;
    }
    int CompletedCount() const
    {
        int Total=0;
        for (int I=0;I<5;++I) if (Completed&(1<<I)) ++Total;
        return Total;
    }
    int ShowCount() const { return Shows[0]+Shows[1]+Shows[2]; }
    int Reputation() const
    {
        int Value=50+CompletedCount()*3;
        for (int I=0;I<Signed();++I) Value+=Deal(I).Reputation;
        for (int A=0;A<3;++A) Value+=2*Cues[A]-3*Shows[A];
        return std::clamp(Value,0,100);
    }
    int Trust(int A) const
    {
        if (A<0 || A>=3) return 0;
        int Value=40+4*Cues[A]-5*Shows[A]+((Completed&(1<<A)) ? 12 : 0);
        for (int I=0;I<Signed();++I) Value+=Deal(I).Confidence[A];
        return std::clamp(Value,0,100);
    }
    int Paid(int A) const { return Shows[A]*Rates[A]+20*Cues[A]; }
    int Earnings() const
    {
        const int Result=static_cast<int>(Fate);
        int Total=Dividends[Result]+Encores*EncoreFees[Result];
        for (int I=0;I<Signed();++I) Total+=Deal(I).Pay;
        for (int A=0;A<3;++A) Total+=35*Shows[A]+45*Cues[A];
        for (int I=0;I<5;++I) if (Completed&(1<<I)) Total+=Favors[I].Pay;
        return Total;
    }
    Ending Vote() const
    {
        const int Lowest=std::min({Trust(0),Trust(1),Trust(2)});
        if (Reputation()<34 || Lowest<22) return Ending::Fallout;
        if (Decisions&128) return Ending::Distribution;
        if (Proof()>=3 && Reputation()>=60 && Lowest>=45) return Ending::Cooperative;
        return Ending::Festival;
    }
    bool Choose(int Who,int Choice)
    {
        if (Who<0 || Speaker()!=Who || Choice<0 || Choice>1 || Set.Live()) return false;
        Decisions|=Choice<<Chapter;
        if (Chapter==0) Opening=true;
        else if (++Chapter==8) Fate=Vote();
        return true;
    }
    bool Book(int Artist)
    {
        if (Artist<0 || Artist>2 || Set.Live() || Shows[Artist]>=100000) return false;
        Booking=Artist;
        return true;
    }
    bool AtConsole(int Venue,int Floor,Valley::Point Where) const
    {
        return !Set.Live() && Booking>=0 && Venue==0 && Floor==2 && Where.Distance(Booth.At())<=294.;
    }
    bool Begin(int Venue,int Floor,Valley::Point Where)
    {
        if (!AtConsole(Venue,Floor,Where)) return false;
        Set={Booking,Shows[Booking]%3};
        return true;
    }
    Receipt Advance(double Seconds)
    {
        if (!Set.Live()) return {};
        Set.Elapsed+=std::max(0.,Seconds);
        if (Set.Elapsed+1.e-8<Set.Duration()) return {};
        const int A=Set.Artist;
        const int Score=Set.Score();
        const int Before=Earnings();
        ++Shows[A];
        Cues[A]+=Score;
        if (Fate!=Ending::Open) ++Encores;
        if (Opening) { Chapter=1; Opening=false; }
        Set={};
        Booking=-1;
        return {A,Score,Rates[A]+20*Score,Earnings()-Before};
    }
    int RequestTarget() const
    {
        if (Request<0) return -1;
        return Carrying ? Favors[Request].Client : Favors[Request].Supplier;
    }
    int RequestFor(int Who) const
    {
        if (Who<0) return -1;
        if (Request>=0) return RequestTarget()==Who ? Request : -1;
        for (int I=0;I<5;++I) if (Favors[I].Client==Who && !(Completed&(1<<I))) return I;
        return -1;
    }
    HandOff Help(int Who)
    {
        const int Index=RequestFor(Who);
        if (Set.Live() || Index<0) return HandOff::None;
        if (Request<0) { Request=Index; return HandOff::Accepted; }
        if (!Carrying) { Carrying=true; return HandOff::Collected; }
        Completed|=1<<Request;
        Request=-1;
        Carrying=false;
        return HandOff::Delivered;
    }

    // This is stored alongside the untouched original campaign record.
    using Record=std::array<int,16>;
    Record Save() const
    {
        return {1,Chapter,Decisions,Opening,static_cast<int>(Fate),Booking,
                Shows[0],Shows[1],Shows[2],Cues[0],Cues[1],Cues[2],Encores,Completed,Request,Carrying};
    }
    bool Restore(const Record& Data)
    {
        const auto In=[&](int I,int Low,int High) { return Data[I]>=Low && Data[I]<=High; };
        if (Data[0]!=1 || !In(1,0,8) || !In(3,0,1) || (Data[3] && Data[1]!=0) ||
            !In(2,0,(1<<(Data[1]+Data[3]))-1) || !In(4,0,4) || ((Data[1]==8)!=(Data[4]!=0)) ||
            !In(5,-1,2) || !In(13,0,31) || !In(14,-1,4) || !In(15,0,1) ||
            (Data[14]<0 ? Data[15]!=0 : (Data[13]&(1<<Data[14]))!=0)) return false;
        Campaign Copy;
        for (int A=0;A<3;++A)
        {
            if (!In(6+A,0,100000) || !In(9+A,0,Data[6+A]*3)) return false;
            Copy.Shows[A]=Data[6+A];
            Copy.Cues[A]=Data[9+A];
        }
        if ((Data[1]>0 && !Copy.ShowCount()) || (Data[5]>=0 && Copy.Shows[Data[5]]>=100000)) return false;
        if (!In(12,0,Data[1]==8 ? Copy.ShowCount()-1 : 0)) return false;
        Copy.Chapter=Data[1];
        Copy.Decisions=Data[2];
        Copy.Opening=Data[3]!=0;
        Copy.Fate=static_cast<Ending>(Data[4]);
        Copy.Booking=Data[5];
        Copy.Encores=Data[12];
        Copy.Completed=Data[13];
        Copy.Request=Data[14];
        Copy.Carrying=Data[15]!=0;
        if ((Copy.Fate==Ending::Cooperative && (Copy.Proof()<3 || (Copy.Decisions&128))) ||
            (Copy.Fate==Ending::Festival && (Copy.Decisions&128)) ||
            (Copy.Fate==Ending::Distribution && !(Copy.Decisions&128))) return false;
        *this=Copy;
        return true;
    }
};
}
