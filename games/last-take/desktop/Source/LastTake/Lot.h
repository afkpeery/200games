#pragma once
#include "Chase.h"

namespace Backlot
{
inline Point CrewSpot(int I) { return {10.+20.*I, I%2 ? 2.2 : -2.2}; }
inline Point CaseSpot(int I) { return {5.+20.*I, I%2 ? -1.45 : 1.45}; }

struct Lot
{
    Calls Jobs;
    double X = 1.5, Y = 0, Z = 0, VX = 0, VY = 0, VZ = 0;
    double Slide = 0, LowAmount = 0, Buffer = 0, Coyote = 0;
    bool Ground = true;

    int Nearest() const
    {
        for(int I=0; I<5; ++I)
        {
            const Point P = CrewSpot(I);
            if (std::hypot(P.X-X,P.Y-Y)<2.65) return I;
        }
        return -1;
    }
    static double Floor(double A, double B)
    {
        for(int I=0; I<5; ++I)
        {
            const Point P = CaseSpot(I);
            if (std::abs(A-P.X)<.84 && std::abs(B-P.Y)<.75) return .6;
        }
        return 0.;
    }
    bool Blocked(double A, double B) const
    {
        if (A<.5 || A>99.5 || std::abs(B)>3.3 || Floor(A,B)>Z+.005) return true;
        for(int I=0; I<5; ++I)
        {
            const Point P = CrewSpot(I);
            if (std::hypot(P.X-A,P.Y-B)<.67) return true;
        }
        return false;
    }
    void Jump() { Buffer = .12; }
    void Skid() { if(Ground && std::hypot(VX,VY)>5.9) Slide=.68; }
    void Move(double DT, double Forward, double Right, double Yaw, bool Sprint, bool Low)
    {
        Slide=std::max(0.,Slide-DT);
        Coyote=Ground ? .09 : std::max(0.,Coyote-DT);
        if(Buffer>0 && Coyote>0)
        {
            VZ=5.8;
            Slide=Buffer=Coyote=0;
            Ground=false;
        }
        Buffer=std::max(0.,Buffer-DT);
        const bool Crouch = Slide>0 || (Low && Ground);
        LowAmount+=(double(Crouch)-LowAmount)*(1.-std::exp(-DT*18.));
        const double Pace=(Crouch ? 2.15 : Sprint ? 8.3 : 4.3)/std::max(1.,std::hypot(Forward,Right));
        const double Response=1.-std::exp(-DT*(Slide>0 ? .96 : Ground ? 14. : 3.6));
        VX+=((Forward*std::cos(Yaw)-Right*std::sin(Yaw))*Pace-VX)*Response;
        VY+=((Right*std::cos(Yaw)+Forward*std::sin(Yaw))*Pace-VY)*Response;
        if(!Blocked(X+VX*DT,Y)) X+=VX*DT; else VX=0;
        if(!Blocked(X,Y+VY*DT)) Y+=VY*DT; else VY=0;
        VZ-=16.8*DT;
        Z+=VZ*DT;
        const double Support=Floor(X,Y);
        Ground=Z<=Support;
        if(Ground){Z=Support; VZ=0;}
    }
};
}
