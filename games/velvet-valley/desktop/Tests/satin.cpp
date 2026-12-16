#include "../Source/VelvetValley/ClubMusic.h"
#include <array>
#include <cassert>
#include <cmath>
#include <iostream>
#include <limits>
using namespace Satin;

static void RoundTrip(Campaign& Club)
{
    const auto Record=Club.Save();
    Campaign Copy;
    assert(Copy.Restore(Record));
    assert(Record==Copy.Save());
    assert(Copy.Earnings()==Club.Earnings());
    assert(Copy.Reputation()==Club.Reputation());
    for (int A=0;A<3;++A) assert(Copy.Trust(A)==Club.Trust(A));
    Club=Copy;
}

static Receipt Run(Campaign& Club,int Artist,int Correct)
{
    const auto Paid=Club.Paid(Artist);
    const auto Cash=Club.Earnings();
    assert(Club.Book(Artist));
    assert(!Club.Begin(1,2,Booth.At()));
    assert(!Club.Begin(0,1,Booth.At()));
    assert(!Club.Begin(0,2,Spots[Sal].At()));
    assert(Club.Begin(0,2,Booth.At()));
    assert(!Club.Begin(0,2,Booth.At()));
    assert(!Club.Book(1));
    assert(!Club.Choose(Club.Speaker(),0));
    assert(Club.Help(Ruby)==HandOff::None);
    auto& Set=Club.Set;
    assert(Set.Beat()==-1 && Set.Press(0)==CueResult::Locked);
    Club.Advance(-2.);
    const double Bar=240./Tempo[Artist];
    assert(Set.Elapsed==0 && std::abs(Bar-Set.Bar())<1.e-7);
    int Pattern=0;
    for (int I=0;I<3;++I)
    {
        assert(Club.Advance(Bar).Artist==-1 && Set.Beat()==I);
        const int Wanted=Set.Want(I);
        Pattern|=1<<Wanted;
        assert(Set.Press(4)==CueResult::Locked);
        const bool Good=I<Correct;
        assert(Set.Press((Wanted+!Good)%3)==(Good ? CueResult::Hit : CueResult::Miss));
        assert(Set.Press(Wanted)==CueResult::Locked);
    }
    assert(Pattern==7);
    const auto Check=Club.Advance(Bar);
    assert(Check.Artist==Artist && Check.Cues==Correct);
    assert(Check.ArtistPay==Rates[Artist]+20*Correct && Club.Paid(Artist)-Paid==Check.ArtistPay);
    assert(Check.CrewPay==35+45*Correct+EncoreFees[static_cast<int>(Club.Fate)]);
    assert(Club.Earnings()==Cash+Check.CrewPay);
    assert(!Set.Live() && Club.Booking==-1 && Club.Advance(50).Artist==-1);
    RoundTrip(Club);
    return Check;
}

int main()
{
    Campaign Club;
    assert(Club.Reputation()==50 && Club.Trust(2)==40 && Club.Earnings()==0);
    for (int I=0;I<7;++I)
    {
        assert(AtLift(I,Landing(I,1).At()));
        assert(Landing(I,1).At().Distance(Valley::Lots[I].Door())<500.);
        assert(!AtLift(I,Valley::Lots[I].Contact()));
        assert(AtLift(I,Valley::Lots[I].Local(0,220)));
        assert(!AtLift(I,Valley::Lots[I].Local(780,950)));
        for (int F=1;F<=TopFloor(I);++F)
        {
            const auto Arrival=Landing(I,F).At();
            assert(Valley::Interior(Arrival)==I && Level(I,Base(F)+111)==F);
        }
    }
    for (int I=0;I<Count;++I)
        assert(Valley::Interior(Spots[I].At())==Spots[I].Venue && Spots[I].Floor<=TopFloor(Spots[I].Venue));
    for (int A=0;A<3;++A)
    {
        assert(std::abs(Samples(A)/double(Rate)-960./Tempo[A])<1./Rate);
        double Sum=0,Delta=0;
        int Previous=0;
        for (int I=0;I<Samples(A);++I)
        {
            int Sample=TrackSample(A,I);
            assert(std::abs(Sample)<=23600);
            Sum+=double(Sample)*Sample;
            Delta+=std::abs(Sample-Previous);
            Previous=Sample;
        }
        assert(std::sqrt(Sum/Samples(A))>1500 && Delta>1.e6 && std::abs(Previous)<10);
        for (int Key=0;Key<3;++Key)
        {
            int Peak=0;
            for (int I=0;I<Rate*3/4;++I)
                Peak=std::max(Peak,std::abs(int(CueSample(A,Key,I))));
            assert(Peak>9500 && Peak<=17400);
        }
    }
    assert(!Club.Book(-1) && !Club.Book(3) && !Club.Begin(0,2,Booth.At()));
    for (int A=0;A<3;++A) for (int Score=0;Score<=3;++Score) Run(Club,A,Score);
    assert(Club.Speaker()==Sal);
    assert(Club.Book(Pearl) && Club.Begin(0,2,Booth.At()));
    Club.Advance(1.);
    const int Money=Club.Earnings();
    RoundTrip(Club);
    assert(!Club.Set.Live() && Club.Booking==Pearl && Club.Earnings()==Money);
    assert(Club.Begin(0,2,Booth.At()));
    assert(Club.Advance(200).ArtistPay==Rates[Pearl]);
    for (const auto& Work : Favors)
    {
        const int Before=Club.Earnings();
        assert(Club.Help(Work.Client)==HandOff::Accepted);
        assert(Club.Help(Work.Client)==HandOff::None);
        RoundTrip(Club);
        assert(Club.Help(Work.Supplier)==HandOff::Collected);
        RoundTrip(Club);
        assert(Club.Help(Work.Supplier)==HandOff::None);
        assert(Club.Help(Work.Client)==HandOff::Delivered);
        assert(Club.Help(Work.Client)==HandOff::None);
        assert(Club.Earnings()==Before+Work.Pay);
        RoundTrip(Club);
    }
    assert(Club.CompletedCount()==5);
    std::array<int,5> Results{};
    for (int Path=0;Path<256;++Path)
    {
        Club={};
        for (int I=0;I<8;++I)
        {
            assert(Club.Chapter==I && Club.Speaker()==Lead[I]);
            const auto Target=Club.ClubTarget();
            assert(Target.Floor==(I==1 || I==6 ? 3 : 2));
            assert(Club.Nearest(Target.Venue,Target.Floor,Target.At())==Lead[I]);
            assert(Club.Nearest(Target.Venue,1,Target.At())==-1);
            assert(!Club.Choose((Lead[I]+1)%Count,0) && !Club.Choose(Lead[I],2));
            assert(Club.Choose(Lead[I],(Path>>I)&1));
            RoundTrip(Club);
            if (!I)
            {
                assert(Club.Opening && !Club.Choose(Sal,1));
                Run(Club,Ruby,3);
            }
        }
        const auto Outcome=Club.Fate;
        assert(Club.Decisions==Path && Club.Speaker()==-1 && !Club.Choose(Ruby,0));
        ++Results[static_cast<int>(Outcome)];
        Run(Club,Kit,2);
        assert(Club.Fate==Outcome && Club.Encores==1);
    }
    assert(!Results[0] && Results[1] && Results[2] && Results[3] && Results[4]);
    const auto Record=Club.Save();
    for (int I=0;I<16;++I)
        for (int Value : {std::numeric_limits<int>::max(),std::numeric_limits<int>::min()})
        {
            auto Bad=Record;
            Bad[I]=Value;
            assert(!Club.Restore(Bad) && Club.Save()==Record);
        }
    std::cout<<"Satin Room passed 256 routes, five handoffs, three soundtracks, cues, payroll, lift and save checks. Endings";
    for (int I=1;I<=4;++I) std::cout<<" "<<Results[I];
    std::cout<<"\n";
}
