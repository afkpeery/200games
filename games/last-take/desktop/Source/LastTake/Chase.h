#pragma once

// The chase and crew jobs are independent of presentation. Units are meters and seconds.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace Backlot
{
using Seed = std::uint32_t;
constexpr double LaneWidth = 2.35;
constexpr int RowCount = 18;
constexpr double FixedStep = 1. / 120.;

inline Seed DailySeed(const char* Date)
{
    Seed Result = 2166136261u;
    for (const char* P = "last-take:"; *P; ++P) Result = (Result ^ Seed(*P)) * 16777619u;
    for (; *Date; ++Date) Result = (Result ^ Seed(*Date)) * 16777619u;
    return Result;
}

struct Random
{
    Seed State = 0;
    double Next()
    {
        State = State * 1664525u + 1013904223u;
        return State / 4294967296.;
    }
    int Pick(int Count) { return int(Next() * Count); }
};

enum class Threat { Clear, Dolly, Stand, Cable, Wall, Pyro, Boom, Scaffold, Gap, Rigging };
enum class Item { Empty, Disc, Tape, Magnet, Boost, Double };
enum class Result { Active, MissedLeft, MissedRight, Fell, Caught };
enum class Signal { Quiet, Disc, Tape, Power, Stunt, Hit, Turn, Objective, NewSet };

inline bool Jumpable(Threat H) { return H == Threat::Gap || H == Threat::Stand || H == Threat::Cable; }
inline bool Low(Threat H) { return H == Threat::Boom || H == Threat::Scaffold || H == Threat::Rigging; }

inline int SetAt(double Meters)
{
    constexpr double Cap = 20. / .27;
    constexpr double Limit = 23. * Cap;
    const double Seconds = Meters > Limit ? Cap + (Meters-Limit)/33. :
        (std::sqrt(169. + .54*std::max(Meters,0.)) - 13.) / .27;
    return int(Seconds/30.) % 5;
}

struct Point
{
    double X = 0, Y = 0;
};

struct Pickup
{
    Item Kind = Item::Empty;
    double Offset = 0, Height = 0;
    int Lane = 0;
    bool Taken = false;
};

struct Tile
{
    int Index = -999, Heading = 0, Set = 0;
    Point Origin;
    int Turn = 0, Blocked = 0, Safe = 0;
    bool AfterTurn = false, Passed = false;
    Threat Hazard = Threat::Clear;
    std::array<Pickup,6> Picks{};

    double Start() const { return Index*10.; }
    Point At(double Forward, double Side = 0) const
    {
        if (Heading == 1) return {Origin.X-Side, Origin.Y+Forward};
        if (Heading == -1) return {Origin.X+Side, Origin.Y-Forward};
        return {Origin.X+Forward, Origin.Y+Side};
    }
    double Contact(double Distance) const
    {
        const double Center = Start()+5.;
        return Center - (Hazard == Threat::Dolly ? std::clamp(2.1-(Center-Distance)*.15,0.,3.) : 0.);
    }
};

struct Route
{
    Seed Course = 0;
    Random World;
    int Next = -1, End = 7, Heading = 0, Direction = 1;
    Point Origin{-10,0};
    bool Corner = false;
    std::array<Tile,RowCount> Rows{};

    Tile& Row(int Index) { return Rows[(Index+RowCount)%RowCount]; }
    const Tile& Row(int Index) const { return Rows[(Index+RowCount)%RowCount]; }
    const Tile& At(double Distance) const { return Row(int(std::floor(Distance/10.))); }
    Point Locate(double Distance, double Side = 0) const
    {
        const Tile& T = At(Distance);
        return T.At(Distance - T.Start(),Side);
    }

    void Reset(Seed Value)
    {
        *this = Route{};
        Course = World.State = Value;
        Direction = World.Pick(2) ? 1 : -1;
        Extend(0.);
    }

    void Extend(double Distance)
    {
        while (Next*10. < Distance+112.)
        {
            Tile& T = Row(Next);
            T = Tile{};
            T.Index = Next;
            T.Heading = Heading;
            T.Origin = Origin;
            T.Set = SetAt(T.Start());
            T.Turn = Next+1 == End ? Direction : 0;
            T.AfterTurn = Corner;
            Random R{Course + Seed(Next+32)*16977u};
            const bool Active = Next >= 2 && !Corner && !T.Turn && T.Set == SetAt(T.Start()-10.);
            if (Active && R.Next() < .73) T.Hazard = Threat(1+R.Pick(9));
            T.Blocked = R.Pick(3)-1;
            T.Safe = R.Pick(T.Hazard == Threat::Clear ? 3 : 2)-1;
            if (T.Hazard != Threat::Clear && T.Safe >= T.Blocked) ++T.Safe;
            if (!T.Turn && !Corner && Next >= 0)
            {
                for (int I=0; I<4; ++I) T.Picks[I] = {Item::Disc,2.+I*1.69,1.06,T.Safe};
                const bool Arc = Jumpable(T.Hazard);
                if (Arc || R.Next()<.14)
                {
                    int Risky = -1;
                    while (Risky == T.Safe || (T.Hazard != Threat::Clear && Risky == T.Blocked)) ++Risky;
                    T.Picks[4] = {Item::Tape,Arc ? 5. : 7.2,Arc ? 2.8 : 2.44,Arc ? T.Blocked : Risky};
                }
                if (Active && R.Next()<.14) T.Picks[5]={Item(3+R.Pick(3)),8.65,1.22,T.Safe};
            }
            Origin = T.At(10.);
            Corner = T.Turn != 0;
            if (Corner)
            {
                End += 6 + World.Pick(Heading == 0 ? 3 : 4);
                Heading += T.Turn;
                Direction = Heading == 0 ? (World.Pick(2) ? 1 : -1) : -T.Turn;
            }
            ++Next;
        }
    }
};

struct Chase
{
    Route Road;
    Result Outcome = Result::Active;
    Signal Cue = Signal::Quiet;
    double CueSeconds = 0, Time = 0, Distance = 0, Speed = 13, DistanceScore = 0;
    double Side = 0, Height = 0, Vertical = 0, Slide = 0, Pressure = .24, Grace = 0;
    double Magnet = 0, Boost = 0, Twice = 0, LastPickup = -10, Expires = 0;
    int Lane = 0, Buffered = 0, Points = 0, CDs = 0, Tapes = 0, Stunts = 0, Streak = 0, Best = 0;

    void Reset(Seed Value) { *this = Chase{}; Road.Reset(Value); }
    int Score() const { return int(Points + DistanceScore); }
    void Shift(int Step) { Lane = std::clamp(Lane+Step,-1,1); }
    void Jump() { if (Height <= 0 && Slide <= 0) Vertical = 7.2; }
    void Duck() { if (Height == 0 && Vertical == 0) Slide = .79; }
    void Notify(Signal Event, double Duration=.75)
    {
        if ((Cue == Signal::Objective || Cue == Signal::Stunt || Cue == Signal::Hit) &&
            CueSeconds > 0 && (Event == Signal::Disc || Event == Signal::Tape)) return;
        Cue = Event;
        CueSeconds = Duration;
    }
    const Tile* Upcoming() const
    {
        const int Here = int(Distance/10.);
        for (int I=Here; I<=Here+10; ++I) if (Road.Row(I).Turn) return &Road.Row(I);
        return nullptr;
    }
    bool CanTurn(const Tile& T) const { return T.Start()+10.-Distance <= Speed*1.45; }
    void Turn(int Direction)
    {
        const Tile* Next = Upcoming();
        if (Next && CanTurn(*Next)) { Buffered = Direction; Expires = Time+1.80; }
    }
    void Reward(int Bonus) { Points += Bonus; Notify(Signal::Objective,1.5); }
    void Collect(Item Kind)
    {
        if (Kind == Item::Disc || Kind == Item::Tape)
        {
            const bool IsCD = Kind == Item::Disc;
            Points += (IsCD ? 5 : 25) * (Twice > 0 ? 2 : 1);
            Streak = Time-LastPickup < 2.1 ? Streak+1 : 1;
            LastPickup = Time;
            Best = std::max(Streak,Best);
            Notify(IsCD ? Signal::Disc : Signal::Tape,.4);
            if (IsCD) { if (++CDs == 18) Reward(125); }
            else if (++Tapes == 3) Reward(250);
            return;
        }
        if (Kind == Item::Magnet) Magnet = 8;
        if (Kind == Item::Boost) Boost = 5;
        if (Kind == Item::Double) Twice = 10;
        Notify(Signal::Power);
    }

    void Resolve(Threat H)
    {
        if (Boost > 0 || H == Threat::Clear) return;
        if ((Jumpable(H) && Height > (H == Threat::Gap ? .50 : .69)) || (Low(H) && Slide > 0))
        {
            if (++Stunts == 5) Reward(350);
            else Notify(Signal::Stunt);
        }
        else if (H == Threat::Gap) Outcome = Result::Fell;
        else if (Grace <= 0)
        {
            Pressure += .315;
            Grace = .74;
            Streak = 0;
            Notify(Signal::Hit);
            if (Pressure >= 1.) Outcome = Result::Caught;
        }
    }
    void Tick(double DT)
    {
        if (Outcome != Result::Active) return;
        Time += DT;
        auto Decay = [DT](double& Value) { Value = std::max(0.,Value-DT); };
        Decay(CueSeconds); Decay(Slide); Decay(Grace); Decay(Boost); Decay(Magnet); Decay(Twice);
        if (CueSeconds == 0) Cue = Signal::Quiet;
        Pressure = std::max(.19,Pressure-DT*.009);
        Speed = std::min(33.,13.+Time*.27) * (Boost > 0 ? 1.22 : 1.) * (Grace > 0 ? .82 : 1.);
        const double Before = Distance;
        const Tile& Current = Road.At(Before);
        Distance += Speed*DT;
        Side += (Lane*LaneWidth-Side)*(1.-std::exp(-15.*DT));
        if (Height > 0 || Vertical > 0)
        {
            Vertical -= DT*18.8;
            Height = std::max(0.,Height+Vertical*DT);
            if (!Height) Vertical = 0;
        }
        if (Current.Turn && Distance >= Current.Start()+10.)
        {
            if (Buffered != Current.Turn || Expires < Time)
            {
                Outcome = Current.Turn < 0 ? Result::MissedLeft : Result::MissedRight;
                Distance = Current.Start()+10.;
            }
            else
            {
                Buffered = Lane = 0;
                Side = 0;
                Notify(Signal::Turn);
            }
        }
        DistanceScore += (Distance-Before) * (Twice > 0 ? 2 : 1);
        if (Outcome != Result::Active) return;
        Road.Extend(Distance);
        const int Here = int(Distance / 10.);
        for (int I=Here-1; I<=Here+1; ++I)
        {
            Tile& T = Road.Row(I);
            if (!T.Passed && Before <= T.Contact(Before) && Distance >= T.Contact(Distance))
            {
                T.Passed = true;
                if (std::abs(Side-T.Blocked*LaneWidth)<=.86) Resolve(T.Hazard);
                if (Outcome != Result::Active) return;
            }
            for (auto& P : T.Picks)
            {
                if (P.Kind == Item::Empty || P.Taken) continue;
                const double Ahead = std::abs(T.Start()+P.Offset-Distance);
                const double DeltaY = std::abs(P.Lane*LaneWidth-Side);
                const double DeltaZ = std::abs(P.Height-(Height+(Slide > 0 ? .65 : 1.16)));
                if ((Ahead<1.08 && DeltaY<.72 && DeltaZ<.82) || (Magnet > 0 && Ahead<5 && DeltaY<5))
                {
                    P.Taken = true;
                    Collect(P.Kind);
                }
            }
        }
    }
};

// Each crew member has one pickup for another department. These jobs are
// separate from ranked runs, so free-roam activity cannot change daily scores.
struct Calls
{
    int Source = -1, Delivered = 0;
    static constexpr int Destination(int Index) { return (Index + 2) % 5; }
    bool Done(int Index) const { return (Delivered & (1 << Index)) != 0; }
    bool Offer(int Index)
    {
        if (Index<0 || Index>=5 || Source>=0 || Done(Index)) return false;
        Source=Index;
        return true;
    }
    bool HandOff(int Index)
    {
        if (Source<0 || Destination(Source)!=Index) return false;
        Delivered |= 1<<Source;
        Source=-1;
        return true;
    }
    int Total() const
    {
        int N=0;
        for(int I=0;I<5;++I) if(Done(I)) ++N;
        return N;
    }
};
}
