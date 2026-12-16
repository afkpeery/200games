#include "../Source/VelvetValley/Story.h"
#include <cassert>
#include <cstdio>

using namespace Valley;
static bool Empty(Point, double) { return false; }

int main()
{
    Story State;
    assert(State.Cash==250 && State.Contact()==0 && State.Active<0);
    for (int I=0;I<8;++I)
    {
        assert(!State.Complete(Contacts[I],false));
        assert(!State.Complete((Contacts[I]+1)%5,true));
        assert(State.Complete(Contacts[I],true)==Rewards[I]);
        assert(State.Stage==I+1);
        Story Copy;
        assert(Copy.Restore(State.Save()) && State.Save()==Copy.Save());
    }
    assert(State.Cash==3250 && State.Contact()==-1 && State.Complete(0,true)==0);
    int FeeSum=0;
    for (int I=0;I<7;++I)
    {
        const Lot L=Lots[I];
        assert(Interior(L.Contact())==-1 && Interior(L.Local(0,200))==I);
        assert(Coupe::Fits({L.Door().X,L.Intersection.Y+L.Side*470},0));
        assert(!Coupe::Fits(L.Door(),0));
        if (!Fees[I]) { assert(!State.Begin(I)); continue; }
        assert(State.Begin(I) && !State.Begin(I));
        assert(State.Tick(90,L.Local(0,200))==JobEvent::TimedOut);
        assert(State.Begin(I) && State.Tick(.1,L.Contact())==JobEvent::LeftEarly);
        assert(State.Begin(I));
        for (auto Offset : CaseLocations)
        {
            const auto Position=L.Local(Offset.X,Offset.Y);
            assert(State.Take(Position) && !State.Take(Position));
            assert(State.Tick(4,Position)==JobEvent::None);
        }
        assert(State.Count()==3 && State.Tick(5,L.Contact())==JobEvent::None);
        assert(State.Tick(20,L.Local(0,-10100))==JobEvent::Paid);
        assert(!State.Begin(I));
        FeeSum+=Fees[I];
    }
    assert(State.Cash==3250+FeeSum);
    State.Style={3,4,3,3,5,5};
    Story Copy;
    assert(Copy.Restore(State.Save()) && Copy.Style==State.Style);
    auto Bad=State.Save();
    Bad[1]=9;
    assert(!State.Restore(Bad));
    Bad=State.Save();
    ++Bad[2];
    assert(!State.Restore(Bad));
    Bad=State.Save();
    Bad[8]=-1;
    assert(!State.Restore(Bad));
    assert(State.Save()==Copy.Save());

    Coupe Car;
    assert(Car.Nearby({-5500,-650}) && Car.Parked() && Car.Nearby(Car.Door(-1)));
    assert(!Car.Nearby({0,0}));
    for (int I=0;I<300;++I) Car.Drive(1./60,1,0,false,Empty);
    assert(Car.Speed==4400 && Car.Position.X>6000 && !Car.Parked());
    Coupe Slow;
    for (int I=0;I<100;++I) Slow.Drive(1./20,1,0,false,Empty);
    assert(Slow.Position.Distance(Car.Position)<.001);
    for (int I=0;I<2*60;++I) Car.Drive(1./60,1,0,true,Empty);
    assert(Car.Parked() && Car.Speed==0);
    for (int I=0;I<160;++I) Car.Drive(1./60,-1,0,false,Empty);
    assert(Car.Speed==-1300);
    Car={};
    bool Stopped=false;
    for (int I=0;I<160;++I) Stopped |= Car.Drive(1./60,1,0,false,[](Point P,double){return P.X>-4010;});
    assert(Stopped && Car.Position.X<=-4010);
    Car={};
    for (int I=0;I<100;++I) Car.Drive(1./60,1,1,false,Empty);
    assert(Car.Heading>.1 && Car.Position.Y>-412 && Coupe::Fits(Car.Position,Car.Heading));
    // Every mission is reachable by a road segment on the rectangular grid.
    for (const auto& Venue : Lots)
    {
        for (int I=0;I<=100;++I)
        {
            const double T=I*.01;
            assert(Coupe::Fits({0.,Venue.Intersection.Y*T},Pi/2));
            assert(Coupe::Fits({Venue.Door().X*T,Venue.Intersection.Y},0));
        }
    }
    std::puts("All eight chapters, all four timed jobs, profiles, saves, steering, braking, limits and route checks passed.");
}
