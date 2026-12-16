#pragma once

#include "Satin.h"

namespace Satin
{
// A personal visit is transient. The ledger, contracts, existing booking and
// three-cue shift are all owned by Campaign and stay untouched by this path.
enum class PersonalPage { Closed, Talk, Dance, Curtain };

struct Visit
{
    PersonalPage Page=PersonalPage::Closed;
    int Artist=-1;
    int Topic=-1;
    bool FollowUp=false;
    bool Alternate=false;
    bool Wide=false;
    double Elapsed=0.;

    bool Open() const { return Page!=PersonalPage::Closed; }
    bool Dancing() const { return Page==PersonalPage::Dance; }
    bool Finished() const { return Page==PersonalPage::Curtain; }
    double Beat() const { return Open() ? 60./Tempo[Artist] : 0.; }
    double Duration() const { return 16.*Beat(); }
    double Fraction() const { return Open() ? std::clamp(Elapsed/Duration(),0.,1.) : 0.; }
    double MotionTime() const
    {
        if (!Dancing()) return 0.;
        if (!Alternate) return Elapsed;
        // Lead four beats later and add a slight syncopation
        // that returns to the backing track at the end of each beat.
        return Elapsed+Beat()*(4.+.043*std::sin(2.*Valley::Pi*Elapsed/Beat()));
    }
    double Energy() const
    {
        const double Shape=std::sin(Valley::Pi*Fraction());
        return Alternate ? .72+.27*Shape : .32+.48*Shape;
    }
    bool Begin(const Campaign& Club,int Who,int Venue,int Floor)
    {
        if (Open() || Who<Ruby || Who>Kit || Venue!=0 || Floor!=2 || Club.Set.Live()) return false;
        Artist=Who;
        Page=PersonalPage::Talk;
        return true;
    }
    bool Ask(int Question)
    {
        if (!Open() || Dancing() || Question<0 || Question>3) return false;
        FollowUp=Page==PersonalPage::Talk && Topic==Question && !FollowUp;
        Topic=Question;
        Page=PersonalPage::Talk;
        return true;
    }
    void More()
    {
        if (Dancing()) Wide=!Wide;
        else if (Page==PersonalPage::Talk && Topic>=0) FollowUp=!FollowUp;
        else if (Finished()) { Page=PersonalPage::Talk; Topic=-1; FollowUp=false; }
    }
    bool Play()
    {
        if (!Open() || Dancing()) return false;
        Page=PersonalPage::Dance;
        Elapsed=0.;
        Wide=false;
        return true;
    }
    bool Advance(double Seconds)
    {
        if (!Dancing()) return false;
        Elapsed+=std::max(0.,Seconds);
        if (Elapsed+1.e-8<Duration()) return false;
        Elapsed=Duration();
        Page=PersonalPage::Curtain;
        Alternate=!Alternate;
        return true;
    }
    void ReturnToTalk()
    {
        if (!Open()) return;
        Elapsed=0.;
        Page=PersonalPage::Talk;
    }
    void Close() { *this={}; }
};
}
