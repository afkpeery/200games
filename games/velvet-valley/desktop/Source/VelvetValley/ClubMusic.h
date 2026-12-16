#pragma once
#include "Satin.h"
#include <cstdint>

// Mono PCM generated before playback. Four bars line up with the count-in
// and three cue windows. The stage tracks use different meters of emphasis.
namespace Satin
{
constexpr int Rate=22050;
inline double Note(int Key,double T)
{
    return 2.*Valley::Pi*440.*std::exp2((Key-69)/12.)*T;
}
inline double Pluck(int Key,double Time,double Decay)
{
    const double P=Note(Key,Time);
    const double Envelope=std::min(1.,Time*160.)*std::exp(-Decay*Time);
    return Envelope*(std::sin(P)+.22*std::sin(2.*P)+.06*std::sin(4.*P));
}
inline int Samples(int Artist)
{
    return static_cast<int>(std::round(Rate*960./Tempo[Artist]));
}
inline std::int16_t TrackSample(int Artist,int Index,bool Alternate=false)
{
    constexpr int Music[3][4][4]={
        {{38,53,57,64},{43,53,59,62},{36,55,59,64},{33,52,56,62}},
        {{41,55,57,64},{46,56,62,65},{39,55,58,62},{36,52,58,62}},
        {{33,55,60,64},{38,53,57,60},{43,55,59,62},{40,56,59,64}}
    };
    constexpr int LeadLine[3][8]={{57,60,64,69,67,64,60,57},{64,67,69,72,70,67,64,60},{76,72,69,67,64,62,67,72}};
    const double T=Index/static_cast<double>(Rate), Beat=60./Tempo[Artist];
    const int N=std::min(15,static_cast<int>(T/Beat));
    const double Local=T-Beat*N;
    const double BarT=Local+Beat*(N%4);
    const auto& Chord=Music[Artist][(N/4+(Alternate ? 2 : 0))%4];
    const int Bass=Chord[0]+(Artist==1 ? (N%4)*2 : N%2 ? 12 : 0);
    double Wave=.31*Pluck(Bass,Local,5.);
    for (int I=1;I<=3;++I)
        Wave+=.135*Pluck(Chord[I],BarT,Artist==0 ? 1.65 : 2.7);
    const bool Swing=Artist==1;
    const double Offbeat=Beat*(Swing ? .667 : .5);
    if (Local>Offbeat)
    {
        const double U=Local-Offbeat;
        Wave+=.19*Pluck(LeadLine[Artist][N%8],U,12.);
        if (Artist==2) Wave+=.14*Pluck(Bass+12,U,9.);
    }
    // Second arrangement for the optional encore. Each instrument answers
    // the lead with a different pickup while keeping the original tempo.
    if (Alternate)
    {
        if (Artist==Ruby) Wave+=.115*Pluck(Chord[2]+12,Local,4.7);
        if (Artist==Pearl && Local>Beat*.333)
            Wave+=.165*Pluck(Chord[3],Local-Beat*.333,8.4);
        if (Artist==Kit && Local>Beat*.75)
            Wave+=.205*Pluck(Chord[0]+12,Local-Beat*.75,11.);
    }
    if (Artist==2 || N%2==0)
        Wave+=.21*std::sin(2.*Valley::Pi*(66.*Local+3.*(1.-std::exp(-43.*Local))))*std::exp(-19.*Local);
    const double Hat=Local>Offbeat ? Local-Offbeat : Local;
    const unsigned Hash=static_cast<unsigned>(Index)*2654435761u;
    const double Noise=static_cast<double>((Hash^(Hash>>13))&65535)/32768.-1.;
    Wave+=.085*Noise*std::exp(-58.*Hat);
    const double Release=std::clamp((16.*Beat-T)*12.,0.,1.);
    return static_cast<std::int16_t>(std::clamp(Wave*Release,-1.,1.)*23600.);
}
inline std::int16_t CueSample(int Artist,int Button,int Index)
{
    constexpr int Notes[3][3]={{69,72,76},{65,69,72},{76,79,83}};
    const double T=Index/static_cast<double>(Rate);
    const int Key=Notes[Artist][Button];
    double Wave=Pluck(Key,T,7.);
    if (Button==0 && T>.115) Wave+=.62*Pluck(Key+7,T-.115,8.);
    if (Button==1) Wave+=.31*Pluck(Key+12,T,11.);
    if (Button==2) Wave*=.5+.5*std::cos(11.*Valley::Pi*T);
    return static_cast<std::int16_t>(std::clamp(Wave,-1.,1.)*17400.);
}
}
