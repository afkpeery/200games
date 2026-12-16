#pragma once
#include <algorithm>
#include <array>
#include <cmath>

// Shared by the UE controller and the standalone regression tests.
// Use centimeters, seconds and radians. North is +X and east is +Y.
namespace Valley
{
struct Point
{
    double X = 0;
    double Y = 0;

    Point operator+(Point B) const { return {X+B.X,Y+B.Y}; }
    Point operator-(Point B) const { return {X-B.X,Y-B.Y}; }
    Point operator*(double K) const { return {X*K,Y*K}; }
    double Distance(Point B) const { return std::hypot(X-B.X,Y-B.Y); }
};

constexpr double Pi=3.141592653589793;
constexpr double StreetPitch=12000.;
constexpr double WorldLimit=30900.;
inline double Across(double Position) { return std::abs(std::remainder(Position,StreetPitch)); }
inline bool Road(Point P)
{
    return std::abs(P.X) < WorldLimit && std::abs(P.Y) < WorldLimit &&
           std::min(Across(P.X),Across(P.Y)) < 994.;
}

struct Lot
{
    // Each entrance faces one of the cross streets. The hosts stand inside
    // while the story contacts wait on the sidewalk.
    Point Intersection;
    int Side;
    Point Local(double Along, double In) const
    {
        return Intersection + Point{2210.+Along,Side*(1400.+In)};
    }
    Point Door() const { return Local(0,0); }
    Point Contact() const { return Local(-315,-237); }
    bool Inside(Point P) const
    {
        const auto D=P-Door();
        return std::abs(D.X)<1090 && Side*D.Y>0 && Side*D.Y<1580;
    }
};

constexpr std::array<Lot,7> Lots={{
    {{12000,0},-1},        // Starlight
    {{-12000,12000},1},    // Bell Pictures
    {{-24000,-12000},-1},  // Sunset
    {{12000,24000},1},     // lighting
    {{24000,-12000},-1},   // camera shop
    {{0,24000},-1},        // Valley Credit
    {{0,0},1}              // Ventura Outfitters
}};
constexpr std::array<int,8> Contacts={0,1,2,3,4,3,1,0};
constexpr std::array<int,8> Rewards={150,300,500,225,275,350,400,800};
constexpr std::array<int,7> Fees={900,1200,700,0,0,1500,0};
constexpr std::array<Point,3> CaseLocations={{{-680,435},{652,521},{-438,1280}}};

inline int Interior(Point Position)
{
    for (int I=0;I<7;++I) if (Lots[I].Inside(Position)) return I;
    return -1;
}

struct Coupe
{
    Point Position={-5500,-412};
    double Heading=0;
    double Speed=0;
    double Steer=0;
    double Travel=0;
    double Accumulator=0;

    static Point Forward(double Angle) { return {std::cos(Angle),std::sin(Angle)}; }
    bool Parked() const { return std::abs(Speed)<300.; }
    bool Nearby(Point Person) const { return Position.Distance(Person)<700.; }
    Point Door(int Side) const { return Position+Forward(Heading+Side*Pi/2.)*208.; }
    static bool Fits(Point Center,double Yaw)
    {
        const Point Long=Forward(Yaw)*254., Wide=Forward(Yaw+Pi/2.)*104.;
        // Keep both bumpers and sides on a road even when turning at a corner.
        for (double L : {-1.,0.,1.})
            for (double W : {-1.,0.,1.})
                if (!Road(Center+Long*L+Wide*W)) return false;
        return true;
    }

    // Inputs reflect the borrowed coupe's top speed and reverse limit.
    // A fixed step and bicycle steering keep hard turns stable on slow frames.
    template<class Blocked>
    bool Drive(double Delta, double Pedal, double Wheel, bool Braking, Blocked Hit)
    {
        bool Bumped=false;
        constexpr double Step=1./120.;
        Accumulator+=std::clamp(Delta,0.,.16);
        while (Accumulator+1.e-10>=Step)
        {
            Accumulator-=Step;
            const double TurnLimit=.54/(1.+std::abs(Speed)/1850.);
            Steer+=std::clamp(std::clamp(Wheel,-1.,1.)*TurnLimit-Steer,-2.5*Step,2.5*Step);
            const bool Opposite=Pedal*Speed<0.;
            if (Braking || Opposite || std::abs(Pedal)<.01)
            {
                const double Drag=Braking ? 3600. : Opposite ? 2350. : 105.+std::abs(Speed)*.38;
                Speed=std::copysign(std::max(0.,std::abs(Speed)-Drag*Step),Speed);
            }
            else
            {
                const double Torque=Pedal>0 ? 1630.-std::min(990.,std::abs(Speed)*.24) : 925.;
                Speed=std::clamp(Speed+Torque*Pedal*Step,-1300.,4400.);
            }
            const double Path=Speed*Step;
            if (std::abs(Path)<.0001) continue;
            const double YawDelta=Path*std::tan(Steer)/295.;
            const double NewHeading=std::remainder(Heading+YawDelta,2.*Pi);
            const Point Next=Position+Forward(Heading+YawDelta*.5)*Path;
            if (!Fits(Next,NewHeading) || Hit(Next,NewHeading))
            {
                Speed=0;
                Bumped=true;
                continue;
            }
            Heading=NewHeading;
            Position=Next;
            Travel+=Path;
        }
        return Bumped;
    }
};

enum class JobEvent { None, TimedOut, LeftEarly, Paid };

struct Story
{
    int Stage=0;
    int Cash=250;
    int Jobs=0;
    int Active=-1;
    int Cases=0;
    double Remaining=0;
    // Body, clothes, hair, complexion, paint, driver's name.
    std::array<int,6> Style{};
    static constexpr std::array<int,6> Varieties={4,5,4,4,6,6};

    int Contact() const { return Stage<8 ? Contacts[Stage] : -1; }
    int Complete(int Person, bool OnFoot)
    {
        if (Person<0 || !OnFoot || Person!=Contact() || Active>=0) return 0;
        const int Reward=Rewards[Stage++];
        Cash+=Reward;
        return Reward;
    }

    bool Begin(int Venue)
    {
        if (Venue<0 || Venue>=7 || Fees[Venue]==0 || Active>=0 || (Jobs&(1<<Venue))) return false;
        Active=Venue;
        Cases=0;
        Remaining=90;
        return true;
    }

    bool Take(Point At)
    {
        if (Active<0 || Interior(At)!=Active) return false;
        for (int I=0;I<3;++I)
        {
            const Point Offset=CaseLocations[I];
            if ((Cases&(1<<I))==0 && At.Distance(Lots[Active].Local(Offset.X,Offset.Y))<=286.)
            {
                Cases|=1<<I;
                return true;
            }
        }
        return false;
    }

    int Count() const { return (Cases&1)+((Cases>>1)&1)+((Cases>>2)&1); }

    JobEvent Tick(double Seconds, Point At)
    {
        if (Active<0) return JobEvent::None;
        Remaining-=std::max(0.,Seconds);
        JobEvent Event=JobEvent::None;
        if (Remaining<=0) Event=JobEvent::TimedOut;
        else if (Cases!=7 && Interior(At)!=Active) Event=JobEvent::LeftEarly;
        else if (Cases==7 && At.Distance(Lots[Active].Door())>=10000.)
        {
            Cash+=Fees[Active];
            Jobs|=1<<Active;
            Event=JobEvent::Paid;
        }
        if (Event!=JobEvent::None) { Active=-1; Cases=0; Remaining=0; }
        return Event;
    }

    using Record=std::array<int,10>;
    Record Save() const
    {
        return {1,Stage,Cash,Jobs,Style[0],Style[1],Style[2],Style[3],Style[4],Style[5]};
    }
    bool Restore(const Record& Data)
    {
        if (Data[0]!=1 || Data[1]<0 || Data[1]>8 || Data[3]<0 || Data[3]>=128) return false;
        int Expected=250;
        for (int I=0;I<Data[1];++I) Expected+=Rewards[I];
        for (int I=0;I<7;++I)
        {
            if ((Data[3]&(1<<I))==0) continue;
            if (!Fees[I]) return false;
            Expected+=Fees[I];
        }
        if (Expected!=Data[2]) return false;
        for (int I=0;I<6;++I) if (Data[I+4]<0 || Data[I+4]>=Varieties[I]) return false;
        *this={};
        Stage=Data[1];
        Cash=Data[2];
        Jobs=Data[3];
        for (int I=0;I<6;++I) Style[I]=Data[I+4];
        return true;
    }
};
}
