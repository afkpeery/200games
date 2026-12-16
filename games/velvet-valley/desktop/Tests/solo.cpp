#include "../Source/VelvetValley/Solo.h"
#include "../Source/VelvetValley/ClubMusic.h"
#include <cassert>
#include <iostream>

using namespace Satin;

static void VisitAll(const Campaign& Club)
{
    const auto Before=Club.Save();
    const auto Earnings=Club.Earnings(), Reputation=Club.Reputation();
    for (int Who=Ruby;Who<=Kit;++Who)
    {
        Visit Session;
        assert(Club.Nearest(0,2,Spots[Who].At())==Who);
        assert(Session.Begin(Club,Who,0,2));
        assert(!Session.Begin(Club,Who,0,2));
        assert(Session.Artist==Who && Session.Topic==-1 && !Session.FollowUp);
        assert(!Session.Ask(-1) && !Session.Ask(4));
        for (int Question=0;Question<4;++Question)
        {
            assert(Session.Ask(Question) && Session.Topic==Question && !Session.FollowUp);
            Session.More();
            assert(Session.FollowUp);
            assert(Session.Ask(Question) && !Session.FollowUp);
        }
        assert(Session.Play() && !Session.Play() && !Session.Ask(0));
        assert(!Session.Advance(-1.) && Session.Fraction()==0.);
        assert(!Session.Advance(2.) && Session.MotionTime()==2.);
        Session.More();
        assert(Session.Wide);
        Session.ReturnToTalk();
        assert(!Session.Dancing() && Session.Topic==3 && !Session.Alternate);
        for (int Repeat=0;Repeat<3;++Repeat)
        {
            assert(Session.Play() && !Session.Wide && Session.Alternate==bool(Repeat%2));
            assert(std::abs(Session.Duration()*Rate-Samples(Who))<=.5);
            const auto Start=Session.MotionTime();
            assert(Start==(Repeat%2 ? Session.Beat()*4. : 0.));
            assert(!Session.Advance(Session.Duration()*.5));
            assert(Session.Fraction()==.5 && Session.MotionTime()>Start);
            assert(Session.Energy()>.7 && Session.Energy()<=1.);
            assert(Session.Advance(Session.Duration()*.5));
            assert(Session.Finished() && Session.Fraction()==1. && !Session.Advance(50.));
        }
        Session.More();
        assert(Session.Open() && !Session.Finished() && Session.Topic==-1);
        Session.Close();
        assert(!Session.Open() && !Session.Alternate && Session.Artist==-1);
        // Direct access without choosing a question, then leave mid-dance.
        assert(Session.Begin(Club,Who,0,2) && Session.Play());
        assert(!Session.Advance(.5));
        Session.Close();
        assert(!Session.Advance(90.) && Session.Fraction()==0.);
        assert(Club.Save()==Before && Club.Earnings()==Earnings && Club.Reputation()==Reputation);
        assert(!Club.Set.Live());
    }
}

int main()
{
    Campaign Club;
    Visit Session;
    assert(!Session.Play() && !Session.Ask(0));
    assert(!Session.Begin(Club,-1,0,2) && !Session.Begin(Club,Sal,0,2));
    assert(!Session.Begin(Club,Kit,1,2) && !Session.Begin(Club,Pearl,0,3));
    for (int Artist=Ruby;Artist<=Kit;++Artist)
    {
        int Changed=0;
        double Power=0.;
        for (int I=0;I<Samples(Artist);++I)
        {
            const int Second=TrackSample(Artist,I,true);
            Changed+=Second!=TrackSample(Artist,I);
            Power+=double(Second)*Second;
            assert(std::abs(Second)<=23600);
        }
        assert(std::sqrt(Power/Samples(Artist))>1500. && Changed>Samples(Artist)/2);
        assert(std::abs(TrackSample(Artist,Samples(Artist)-1,true))<10);
    }

    for (int Path=0;Path<256;++Path)
    {
        Club={};
        VisitAll(Club);
        assert(Club.Help(Ruby)==HandOff::Accepted && Club.Help(Bess)==HandOff::Collected);
        for (int Chapter=0;Chapter<8;++Chapter)
        {
            const auto Who=Lead[Chapter];
            const auto Site=Club.Find(Who);
            assert(Club.Meeting(Who,Site.Venue,Site.Floor));
            if (Who==Kit || Who==Pearl)
            {
                assert(Site.Floor==3 && !Club.Meeting(Who,0,2));
                assert(Club.Nearest(0,3,Site.At())==Who);
            }
            assert(Club.Book((Path+Chapter)%3));
            VisitAll(Club);
            assert(Club.Choose(Who,(Path>>Chapter)&1));
            if (Chapter==0)
            {
                VisitAll(Club);
                assert(Club.Opening && Club.Begin(0,2,Booth.At()));
                assert(!Session.Begin(Club,Kit,0,2));
                const auto Pay=Club.Advance(60.);
                assert(Pay.Artist==Path%3 && Pay.CrewPay==35 && !Club.Opening);
            }
        }
        VisitAll(Club);
        assert(Club.ShowCount()==1 && Club.Encores==0 && Club.Carrying);
        Campaign Copy;
        assert(Copy.Restore(Club.Save()) && Copy.Save()==Club.Save());
    }
    std::cout<<"Solo visits passed for three artists across 256 paths, including chat, "
             <<"encores, interruptions, booking preservation, saves and music.\n";
}
