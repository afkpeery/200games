#include "Lot.h"
#include <cassert>
#include <iostream>

using namespace Backlot;

int main()
{
    constexpr auto Date = "2026-12-16";
    assert(DailySeed(Date)==1469430457u);
    Chase Run;
    Run.Reset(DailySeed(Date));
    const int Expected[] = {7,-14,-21,27,35,-43,50,-57,64};
    int Turn=0, Sets=0, Hazards=0;
    for(int I=0; I<3000; ++I)
    {
        Run.Road.Extend(I*10.);
        const auto& T=Run.Road.Row(I);
        const auto& Next=Run.Road.Row(I+1);
        assert(T.Index==I && std::abs(T.Heading)<=1);
        assert(Next.Origin.X==T.At(10).X && Next.Origin.Y==T.At(10).Y);
        Sets |= 1<<T.Set;
        Hazards |= 1<<int(T.Hazard);
        assert(T.Safe>=-1 && T.Safe<=1);
        if (T.Hazard!=Threat::Clear) assert(T.Blocked!=T.Safe && !T.Turn && !T.AfterTurn);
        if (T.Turn && Turn<9) assert((I+1)*T.Turn==Expected[Turn++]);
    }
    assert(Turn==9 && Sets==31 && Hazards==1023);
    Run.Reset(DailySeed(Date));
    Run.Distance=69.99;
    Run.Turn(-1); Run.Tick(FixedStep);
    assert(Run.Outcome==Result::MissedRight);
    Run.Reset(DailySeed(Date));
    Run.Distance=69.99;
    Run.Shift(-1); Run.Turn(1); Run.Tick(FixedStep);
    assert(Run.Outcome==Result::Active && Run.Lane==0 && Run.Buffered==0);
    Run.Reset(42);
    Run.Resolve(Threat::Gap);
    assert(Run.Outcome==Result::Fell);
    Run.Reset(73);
    Run.Jump();
    for(int I=0; I<35; ++I) Run.Tick(FixedStep);
    assert(Run.Height>1.);
    Run.Resolve(Threat::Gap);
    Run.Resolve(Threat::Cable);
    Run.Resolve(Threat::Stand);
    for(int I=0; I<70; ++I) Run.Tick(FixedStep);
    assert(Run.Height==0.);
    Run.Duck();
    Run.Resolve(Threat::Boom);
    const int Before=Run.Points;
    Run.Resolve(Threat::Rigging);
    Run.Resolve(Threat::Scaffold);
    assert(Run.Stunts==6 && Run.Points-Before==350);
    Run.Reset(7);
    for(int I=0;I<19;++I) Run.Collect(Item::Disc);
    for(int I=0;I<3;++I) Run.Collect(Item::Tape);
    assert(Run.Points==19*5+125+3*25+250 && Run.Best==22);
    Run.Collect(Item::Double); Run.Collect(Item::Tape);
    assert(Run.Points==595);
    Run.Collect(Item::Magnet); Run.Collect(Item::Boost);
    Run.Resolve(Threat::Gap);
    Run.Tick(FixedStep);
    assert(Run.Outcome==Result::Active && Run.CDs>19 && Run.Speed>15.);
    Run.Reset(81);
    for(int I=0;I<3;++I){Run.Grace=0; Run.Resolve(Threat::Wall);}
    assert(Run.Outcome==Result::Caught);

    // Long chase using normal item and damage rules. Track the safe CD line and buffer all corners.
    Run.Reset(DailySeed(Date));
    Sets=0;
    for(int I=0; I<170*120; ++I)
    {
        const Tile* Next=Run.Upcoming();
        assert(Next);
        if(Run.CanTurn(*Next)) Run.Turn(Next->Turn);
        const auto& T=Run.Road.At(Run.Distance+3.5);
        Run.Lane=T.Safe;
        Sets|=1<<T.Set;
        Run.Tick(FixedStep);
        assert(Run.Outcome==Result::Active);
    }
    assert(Sets==31 && Run.Distance>4000 && Run.CDs>200);
    Lot L;
    for(int I=0; I<125; ++I) L.Move(FixedStep,1,0,0,true,false);
    assert(L.Nearest()==0);
    L.Skid();
    L.Move(FixedStep,0,0,0,false,false);
    assert(L.Slide>0);
    L=Lot{};
    L.X=3.; L.Y=1.45;
    for(int I=0;I<90;++I) L.Move(FixedStep,1,0,0,false,false);
    assert(L.X<4.17 && L.Z==0);
    L.Jump();
    for(int I=0;I<95;++I) L.Move(FixedStep,0,I<45?-1:0,1.5707963267948966,false,false);
    assert(L.X>4.17);
    for(int I=0;I<5;++I)
    {
        assert(L.Jobs.Offer(I) && !L.Jobs.Offer(I));
        assert(!L.Jobs.HandOff(I));
        assert(L.Jobs.HandOff(Calls::Destination(I)));
        assert(!L.Jobs.Offer(I));
    }
    assert(L.Jobs.Total()==5);
    std::cout << "Passed daily route, 3,000 tiles, five sets, nine hazards, all powers and jobs. "
              << Run.Distance << " m autonomous run, " << Run.Score() << " points.\n";
}
