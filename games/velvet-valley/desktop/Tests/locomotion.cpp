#include "../Source/VelvetValley/Locomotion.h"

#include <array>
#include <cassert>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <string>
#include <vector>

using namespace ValleyMotion;

namespace
{
struct XYZ
{
    float X,Y,Z;
    XY Flat() const { return {X,Y}; }
    double Distance(XYZ B) const { return std::hypot((Flat()-B.Flat()).Length(),Z-B.Z); }
};

struct Rig
{
    XYZ Joint[15]{};
    XY Neutral[2]{};
    Sole Soles[2]{};
    double Scale=0.;
    double Reach[2]{};

    explicit Rig(const std::filesystem::path& Path)
    {
        static_assert(sizeof(XYZ)==12);
        std::ifstream In(Path,std::ios::binary);
        assert(In);
        In.seekg(4);
        In.read(reinterpret_cast<char*>(Joint),sizeof(Joint));
        std::vector<XYZ> Shoes;
        for (int Section=0;Section<2;++Section)
        {
            In.seekg(64,std::ios::cur);
            std::uint32_t Count=0,Indices=0;
            In.read(reinterpret_cast<char*>(&Count),4);
            In.read(reinterpret_cast<char*>(&Indices),4);
            assert(Count && Count<65536 && Indices<500000);
            for (unsigned I=0;I<Count;++I)
            {
                XYZ V{};
                In.read(reinterpret_cast<char*>(&V),sizeof(V));
                In.seekg(20,std::ios::cur);
                if (Section==1) Shoes.push_back(V);
            }
            In.seekg(Count*12+Indices*2,std::ios::cur);
            assert(In.good());
        }
        Scale=(Joint[6].Z-Joint[8].Z)/83.;
        for (int Side=0;Side<2;++Side)
        {
            const int Hip=6+Side*6;
            const auto Ankle=Joint[Hip+2];
            Neutral[Side]=Ankle.Flat();
            Reach[Side]=Joint[Hip].Distance(Joint[Hip+1])+Joint[Hip+1].Distance(Ankle);
            const auto Hull=[&](double S,double C)
            {
                double Depth=0.;
                for (const auto& V : Shoes) if ((V.Y>0)==(Side!=0))
                    Depth=std::max(Depth,(Ankle.X-V.X)*S+(Ankle.Z-V.Z)*C);
                return Depth;
            };
            auto& Profile=Soles[Side];
            Profile.Build(Hull);
            assert(Profile.At(0.).Forward==0. && std::abs(Profile.At(0.).Height-Ankle.Z)<1.1);
            // Check fractional heel strike, flat support and toe-off against
            // all vertices, including the heel shape on each individual shoe.
            for (double Angle=-53.;Angle<11.;Angle+=.25)
            {
                const double A=Angle*Pi/180.;
                const auto Contact=Profile.At(Angle);
                const auto Above=Contact.Height-Hull(std::sin(A),std::cos(A));
                assert(Above>-.01 && Above<.12);
                const auto Change=(Profile.At(Angle+.25).Forward-Profile.At(Angle-.25).Forward)*360./Pi;
                assert(std::abs(Change+Contact.Height)<.25);
            }
        }
    }
};

struct Walker
{
    Drive Input;
    XY Root,Velocity;
    Steps Gait;
    double Yaw=0.;
    const Rig& Body;
    double Dt;
    Walker(const Rig& Shape,int Hz) : Body(Shape),Dt(1./Hz) {}
    const Pose& Frame(XY Stick,double Top=WalkSpeed,bool Low=false)
    {
        Velocity=Input.Ground(Velocity,Stick,Yaw,Top,Dt);
        const double Prev=Yaw;
        Yaw=Input.Face(Yaw,Stick.Length()>.025 ? Stick.Yaw() : Velocity.Length()>10 ? Velocity.Yaw() : Yaw,Velocity.Length(),Dt);
        assert(std::abs(Wrap(Yaw-Prev))<=434.*Dt+.061);
        Root=Root+Velocity*Dt;
        return Gait.Update(Dt,Root,Yaw,Body.Neutral,Body.Scale,Low,false);
    }
};
int Contacts=0;
double WorstDrop=0.;

void PaceTest(const Rig& Body,int Hz,double Top)
{
    Walker M(Body,Hz);
    const bool Running=Top>SprintSpeed-1;
    const bool Low=Top<WalkSpeed-1;
    M.Frame({},Top,Low);
    Pose Prev=M.Gait.Frame;
    int StepCount[2]{}, InFlight=0;
    for (int I=0;I<Hz*6;++I)
    {
        const auto& P=M.Frame({1.,0.},Top,Low);
        assert(M.Velocity.X>=0 && M.Velocity.X<=Top+.01);
        if (I==0) assert(M.Velocity.X<20.);
        if (I<Hz*2) { Prev=P; continue; }
        assert(std::abs(M.Velocity.X-Top)<.1);
        if (!P.Shoes[0].Planted && !P.Shoes[1].Planted) ++InFlight;
        for (int Side=0;Side<2;++Side)
        {
            const Foot& Now=P.Shoes[Side];
            const Foot& Old=Prev.Shoes[Side];
            if (Now.Planted)
            {
                assert(Now.Lift<.001);
                if (Old.Planted)
                {
                    assert((Old.Anchor-Now.Anchor).Length()<1.e-7);
                    assert(std::abs(Wrap(Old.Yaw-Now.Yaw))<1.e-7);
                    ++Contacts;
                }
                else ++StepCount[Side];
            }
            const auto Height=Body.Soles[Side].At(Now.Pitch);
            const XY FootXY=Now.Anchor-M.Root+XY{Height.Forward,0.};
            const XYZ Hip=Body.Joint[6+Side*6];
            const XY H=Body.Joint[0].Flat()+
                (Hip.Flat()-Body.Joint[0].Flat()).Rotate(-P.Twist)+XY{-6.*P.Crouch,P.Sway};
            const auto Offset=FootXY-H;
            const double Z=Height.Height+Now.Lift;
            const double Drop=RequiredDrop(Body.Reach[Side],Offset.Dot(Offset),Hip.Z,Z);
            assert(std::isfinite(Drop) && Drop<28.);
            WorstDrop=std::max(WorstDrop,Drop);
            const double Actual=std::max(Drop,P.Bob+34.*P.Crouch);
            assert(std::hypot(Offset.Length(),Hip.Z-Actual-Z)<Body.Reach[Side]);
        }
        Prev=P;
    }
    assert(std::abs(StepCount[0]-StepCount[1])<=1 && StepCount[0]>=3);
    if (Running) assert(InFlight>0);
    else assert(InFlight==0);
    const double Before=M.Root.X;
    for (int I=0;I<Hz;++I)
    {
        const double Old=M.Velocity.X;
        M.Frame({},Top,Low);
        assert(M.Velocity.X<=Old+.001 && M.Velocity.X>=0.);
    }
    const double Brake=M.Root.X-Before;
    assert(M.Velocity.Length()==0. && !M.Gait.Active());
    assert(Brake>2. && Brake<(Running ? 210. : 40.));
    for (int Side=0;Side<2;++Side)
    {
        const auto& F=M.Gait.Frame.Shoes[Side];
        assert(F.Planted && (F.Anchor-M.Root-Body.Neutral[Side]).Length()<.41);
    }
}

void Maneuvers(const Rig& Body,int Hz)
{
    Walker M(Body,Hz);
    for (int I=0;I<Hz;++I) M.Frame({1.,1.});
    assert(std::abs(M.Yaw-45.)<.2 && std::abs(M.Velocity.Length()-WalkSpeed)<.1);
    for (int I=0;I<Hz;++I) M.Frame({-1.,-1.});
    assert(std::abs(Wrap(M.Yaw+135.))<.5 && M.Velocity.X<0);
    for (int I=0;I<Hz;++I) M.Frame({});
    const auto Standing=M.Root;
    int Pivots=0;
    for (int I=0;I<Hz;++I)
    {
        const auto Before=M.Gait.Frame;
        M.Yaw=M.Input.Face(M.Yaw,63.,0.,M.Dt);
        const auto& After=M.Gait.Update(M.Dt,M.Root,M.Yaw,Body.Neutral,Body.Scale,false,false);
        for (int Side=0;Side<2;++Side)
        {
            const auto& Foot=After.Shoes[Side];
            const auto& Last=Before.Shoes[Side];
            assert(std::abs(Wrap(Foot.Yaw-M.Yaw))<51.);
            if (!Foot.Pivoting || !Foot.Planted || !Last.Planted) continue;
            const XY Toe{10.*Body.Scale,0.};
            const XY Was=Last.Anchor+Toe.Rotate(Last.Yaw);
            const XY Now=Foot.Anchor+Toe.Rotate(Foot.Yaw);
            assert((Was-Now).Length()<1.e-6);
            ++Pivots;
        }
    }
    assert(Pivots>0);
    assert(std::abs(Wrap(M.Yaw-63.))<.5 && (M.Root-Standing).Length()<1.e-9);
    for (int I=0;I<Hz;++I) M.Frame({});
    assert(!M.Gait.Active());
    for (int I=0;I<Hz/2;++I)
        M.Gait.Update(M.Dt,M.Root,M.Yaw,Body.Neutral,Body.Scale,false,true);
    assert(M.Gait.Frame.Flight>.98);
    M.Frame({});
    assert(M.Gait.Frame.Bob>3.);
    M.Root=XY{-10000.,-24000.};
    const auto& Reset=M.Frame({});
    for (int Side=0;Side<2;++Side)
        assert((Reset.Shoes[Side].Anchor-M.Root-Body.Neutral[Side].Rotate(M.Yaw)).Length()<.01);
}
}

int main()
{
    auto Last=Patrol::Sample(0.);
    for (int I=1;I<=static_cast<int>(Patrol::Leg*240.);++I)
    {
        const auto Now=Patrol::Sample(I/120.);
        assert(std::abs(Now.Position)<=Patrol::Distance*.5+.0001);
        assert(std::abs(Now.Position-Last.Position)<=Patrol::Speed/120.+.0001);
        if (std::abs(Now.Yaw-Last.Yaw)>.1) assert(std::abs(Now.Position-Last.Position)<.01);
        Last=Now;
    }
    const auto Directory=std::filesystem::path(__FILE__).parent_path().parent_path()/"Content/Valley/People";
    int Count=0;
    for (const auto& File : std::filesystem::directory_iterator(Directory))
    {
        if (File.path().extension()!=".rig") continue;
        Rig Body(File.path());
        for (int Hz : {30,60,120,144})
        {
            for (double Speed : {LowSpeed,115.,WalkSpeed,SprintSpeed}) PaceTest(Body,Hz,Speed);
            Maneuvers(Body,Hz);
        }
        ++Count;
    }
    assert(Count>=15 && Contacts>50000);
    std::cout<<"Verified "<<Count<<" rigs at 30/60/120/144 Hz, "<<Contacts
             <<" planted frames, acceleration, stopping, turns, jumps and teleports. Peak leg accommodation "
             <<WorstDrop<<" cm.\n";
}
