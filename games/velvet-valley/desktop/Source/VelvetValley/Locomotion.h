#pragma once

#include <algorithm>
#include <cmath>

// Centimeters, seconds, degrees. The movement component supplies the velocity
// remaining after collision. The gait reads the distance actually traveled.
namespace ValleyMotion
{
constexpr double WalkSpeed=180.;
constexpr double SprintSpeed=590.;
constexpr double LowSpeed=100.;
constexpr double Pi=3.141592653589793;
struct XY
{
    double X=0.,Y=0.;
    XY operator+(XY B) const { return {X+B.X,Y+B.Y}; }
    XY operator-(XY B) const { return {X-B.X,Y-B.Y}; }
    XY operator*(double S) const { return {X*S,Y*S}; }
    double Dot(XY B) const { return X*B.X+Y*B.Y; }
    double Length() const { return std::hypot(X,Y); }
    double Yaw() const { return std::atan2(Y,X)*180./Pi; }
    XY Unit() const { return *this*(1./std::max(Length(),1.e-9)); }
    XY Limit(double Radius) const { return *this*std::min(1.,Radius/std::max(Length(),1.e-9)); }
    XY Rotate(double Angle) const
    {
        const double A=Angle*Pi/180., C=std::cos(A), S=std::sin(A);
        return {X*C-Y*S,X*S+Y*C};
    }
};

inline double Wrap(double Degrees) { return std::remainder(Degrees,360.); }
inline double Smooth(double T)
{
    T=std::clamp(T,0.,1.);
    return T*T*(3.-2.*T);
}
inline double Follow(double Current,double Target,double Response,double Delta)
{
    return Current+(Target-Current)*(1.-std::exp(-Response*Delta));
}
inline double Arc(double T)
{
    const double Height=std::sin(Pi*std::clamp(T,0.,1.));
    return Height*Height;
}

// Sidewalk pedestrians shorten the last step, pivot in place and then
// accelerate along the return leg. Distances stay within the original block.
struct Patrol
{
    double Position;
    double Yaw;
    static constexpr double Distance=3800., Speed=115., Ramp=.44, Pivot=.72;
    static constexpr double Traverse=Distance/Speed+Ramp, Leg=Traverse+Pivot;
    static Patrol Sample(double Time)
    {
        const double Phase=std::fmod(Time,2.*Leg);
        const bool Return=Phase>=Leg;
        const double T=Return ? Phase-Leg : Phase;
        const double Left=std::max(0.,Traverse-T);
        const double Along=T<Ramp ? Speed*T*T/(2.*Ramp) :
            Left<Ramp ? Distance-Speed*Left*Left/(2.*Ramp) : Speed*(T-Ramp*.5);
        const double Turn=180.*Smooth((T-Traverse)/Pivot);
        return {(Along-Distance*.5)*(Return ? -1. : 1.),(Return ? 180. : 0.)+Turn};
    }
};

struct Drive
{
    XY Push;
    double YawRate=0.;

    XY Ground(XY Current,XY Input,double Facing,double Limit,double Delta)
    {
        const int Steps=std::clamp(static_cast<int>(std::ceil(Delta*120.)),1,36);
        const double Dt=std::clamp(Delta,0.,.30)/Steps;
        Input=Input.Limit(1.);
        const bool Active=Input.Length()>.025;
        // A reversal starts with a braking step. Keep the center of mass above
        // the supporting leg until the body has rotated toward the new line.
        const double Ahead=Active ? 1.-Smooth((std::abs(Wrap(Input.Yaw()-Facing))-32.)/106.) : 0.;
        const XY Target=Input*(Limit*Ahead);
        for (int I=0;I<Steps;++I)
        {
            const XY Diff=Target-Current;
            if (Diff.Length()<.04) { Push={}; Current=Target; break; }
            const double Fast=Smooth((std::max(Current.Length(),Target.Length())-170.)/380.);
            const bool Slowing=Current.Dot(Diff)<0.;
            const double Force=Slowing ? 935.+720.*Fast : 674.+423.*Fast;
            const XY Want=Diff.Limit(Force/17.)*17.;
            const double Rise=(Slowing ? 12800. : 8100.)+4200.*Fast;
            if (Slowing && Current.Dot(Push)>0.) Push={};
            Push=Push+(Want-Push).Limit(Rise*Dt);
            const XY Next=Current+Push*Dt;
            if (Diff.Dot(Target-Next)<=0. || (!Active && Next.Length()<1.5))
            {
                Push={};
                Current=Target;
                break;
            }
            Current=Next;
        }
        return Current;
    }

    double Face(double Facing,double Target,double Speed,double Delta)
    {
        double Error=Wrap(Target-Facing);
        if (std::abs(Error)>179.9 && std::abs(YawRate)>1.)
            Error=std::copysign(std::abs(Error),YawRate);
        const double Cap=434.-138.*Smooth(Speed/540.);
        const double Response=3900.;
        const double Dt=std::clamp(Delta,0.,.1);
        const double Goal=std::copysign(std::min({Cap,15.*std::abs(Error),std::sqrt(2.*Response*std::abs(Error))}),Error);
        YawRate+=std::clamp(Goal-YawRate,-Response*Dt,Response*Dt);
        const double Step=YawRate*Dt;
        if (std::abs(Error)<.06 || (Step*Error>0 && std::abs(Step)>=std::abs(Error)))
        {
            YawRate=0.;
            return Wrap(Target);
        }
        return Wrap(Facing+Step);
    }
};

// The profile is sampled from the actual outsole vertices. The vertical
// offset prevents penetration. Integrating radius over angle moves the ankle
// around the contact patch without slipping as the heel lifts.
struct Sole
{
    struct Roll { double Height=0.,Forward=0.; };
    static constexpr int MinPitch=-60, MaxPitch=12;
    Roll Samples[MaxPitch-MinPitch+1];
    template <class HeightAt>
    void Build(HeightAt Height)
    {
        for (int Angle=MinPitch;Angle<=MaxPitch;++Angle)
        {
            auto& R=Samples[Angle-MinPitch];
            const double Theta=Angle*Pi/180.;
            R.Height=Height(std::sin(Theta),std::cos(Theta));
            if (Angle==MinPitch) continue;
            const auto& Last=Samples[Angle-MinPitch-1];
            R.Forward=Last.Forward-(Last.Height+R.Height)*Pi/360.;
        }
        const double Neutral=Samples[-MinPitch].Forward;
        for (auto& R:Samples) R.Forward-=Neutral;
    }
    Roll At(double Pitch) const
    {
        const double T=std::clamp(Pitch,double(MinPitch),double(MaxPitch))-MinPitch;
        const int I=std::min(int(T),MaxPitch-MinPitch-1);
        const auto& A=Samples[I];
        const auto& B=Samples[I+1];
        return {A.Height+(B.Height-A.Height)*(T-I),A.Forward+(B.Forward-A.Forward)*(T-I)};
    }
};

inline double RequiredDrop(double Reach,double OffsetSquared,double HipHeight,double AnkleHeight)
{
    const double Leg=Reach-.12;
    return HipHeight-AnkleHeight-std::sqrt(std::max(0.,Leg*Leg-OffsetSquared));
}

struct Foot
{
    XY Anchor;                      // World-space neutral ankle projected onto the floor
    double Yaw=0., Lift=0., Pitch=0.;
    bool Planted=true;
    bool Pivoting=false;
};

struct Pose
{
    Foot Shoes[2];
    double Sway=0.,Bob=0.,Twist=0.,Lean=0.,Bank=0.,Look=0.,Arm=0.;
    double Run=0.,Activity=0.,Crouch=0.,Flight=0.;
};

class Steps
{
    struct Landing
    {
        Foot Start;
        bool Swing=false;
        double Since=0.;
    };
    Landing Legs[2];
    XY LastRoot, Speed;
    double LastYaw=0., Phase=0., Turn=0., Touchdown=0.;
    int Collect=-1;
    bool Valid=false,Traveling=false,Jumped=false;

    void Plant(int I,XY Position,double Yaw)
    {
        Frame.Shoes[I]={Position,Yaw,0.,0.,true};
        Legs[I]={};
    }

    // After a stop, finish the lifted leg, then gather the trailing leg.
    // Keeping the other shoe fixed avoids sliding both heels to neutral.
    void Settle(XY Root,double Yaw,const XY (&Rest)[2],double Dt)
    {
        if (Collect<0)
        {
            double Priority=.38;
            for (int I=0;I<2;++I)
            {
                const auto& F=Frame.Shoes[I];
                const double Job=(F.Anchor-Root-Rest[I].Rotate(Yaw)).Length()
                    +.11*std::abs(Wrap(Yaw-F.Yaw))+F.Lift*4.+(F.Planted ? 0. : 48.);
                if (Job>Priority) { Collect=I; Priority=Job; }
            }
            if (Collect<0) return;
            // An abrupt stop during a sprint can interrupt a flight interval.
            // Set the lower foot down before gathering the other leg.
            const int Other=1-Collect;
            const auto& Heel=Frame.Shoes[Other];
            if (!Heel.Planted) Plant(Other,Heel.Anchor,Heel.Yaw);
            Legs[Collect]={Frame.Shoes[Collect],true,0.};
        }
        const int I=Collect;
        auto& From=Legs[I];
        auto& To=Frame.Shoes[I];
        const XY End=Root+Rest[I].Rotate(Yaw);
        const double Span=(End-From.Start.Anchor).Length();
        From.Since+=Dt;
        const double Part=From.Since/std::clamp(.095+.00165*Span,.11,.185);
        const double W=Smooth(Part);
        To.Anchor=From.Start.Anchor+(End-From.Start.Anchor)*W;
        To.Yaw=From.Start.Yaw+Wrap(Yaw-From.Start.Yaw)*W;
        To.Lift=From.Start.Lift*(1.-W)+std::min(5.5,Span*.28)*Arc(Part);
        To.Pitch=From.Start.Pitch*(1.-W);
        To.Planted=false;
        if (Part>=1.) { Plant(I,End,Yaw); Collect=-1; }
    }

public:
    Pose Frame;
    bool Active() const { return Traveling || Collect>=0 || Jumped || Frame.Activity>.012 || Touchdown>.01; }
    void Reset() { *this={}; }

    const Pose& Update(double Seconds,XY Root,double Yaw,const XY (&Rest)[2],
                       double Scale,bool Low,bool Air)
    {
        const double Dt=std::clamp(Seconds,.0001,.125);
        const XY Shift=Root-LastRoot;
        const double DeltaYaw=Wrap(Yaw-LastYaw);
        const bool Warp=!Valid || Seconds<=0 || Seconds>.235 || Shift.Length()>Dt*935.+12. ||
                        std::abs(DeltaYaw)>Dt*650.+18.;
        if (Warp || Air || Jumped)
        {
            if (Warp) Reset();
            if (!Air && Jumped) Touchdown=1.;
            Traveling=false;
            Collect=-1;
            Speed={};
            Turn=0.;
            for (int I=0;I<2;++I) Plant(I,Root+Rest[I].Rotate(Yaw),Yaw);
        }
        const XY Measured=(Warp || Air || Jumped) ? XY{} : Shift*(1./Dt);
        const double Rate=(Warp || Air || Jumped) ? 0. : DeltaYaw/Dt;
        const double ForwardAcceleration=(Measured-Speed).Rotate(-Yaw).X/Dt;
        Speed=Measured;
        Turn=Follow(Turn,Rate,18.,Dt);
        LastRoot=Root;
        LastYaw=Yaw;
        Valid=true;
        Jumped=Air;
        const double V=Speed.Length();
        const bool Moving=V>(Traveling ? 1.4 : 4.) || std::abs(Rate)>(Traveling ? 9. : 26.);
        const double Running=Smooth((V-188.)/255.);
        Frame.Crouch=Follow(Frame.Crouch,Low ? 1. : 0.,16.,Dt);
        Frame.Flight=Follow(Frame.Flight,Air ? 1. : 0.,17.,Dt);
        Frame.Run=Follow(Frame.Run,Running,14.,Dt);
        Frame.Activity=Follow(Frame.Activity,Moving ? Smooth(V/102.+std::abs(Rate)/386.) : 0.,Moving ? 16. : 12.,Dt);
        Touchdown=Follow(Touchdown,0.,10.,Dt);
        Scale=std::clamp(Scale,.85,1.14);
        if (Moving)
        {
            if (!Traveling)
            {
                // The foot on the inside of the turn lifts first.
                int Support=Rate<0. ? 1 : 0;
                if (!Frame.Shoes[Support].Planted && Frame.Shoes[1-Support].Planted) Support=1-Support;
                Phase=Support*.5;
                Collect=-1;
                for (auto& Leg : Legs) Leg.Swing=false;
            }
            const double Cadence=(1.72+.73*Smooth(V/180.)+1.57*Smooth((V-180.)/405.)
                                     +1.42*Smooth(std::abs(Turn)/320.))/std::sqrt(Scale);
            const double Period=2./Cadence;
            // Keep ground travel during stance proportional to leg length.
            // Running has a shorter stance and a real two-foot flight interval.
            const double Duty=std::clamp((77.-12.*Running)*Scale/(std::max(V,1.)*Period),
                                          .50*(1.-Running),.538);
            Phase=std::fmod(Phase+Dt/Period,1.);
            for (int I=0;I<2;++I)
            {
                const double T=std::fmod(Phase+I*.5,1.);
                auto& F=Frame.Shoes[I];
                auto& Leg=Legs[I];
                const double Ahead=Duty*.5*Period;
                const double Width=(I ? -1. : 1.)*std::min(3.7,2.2*Frame.Activity+Frame.Run);
                const XY Base=Rest[I]+XY{0.,Width};
                if (T<Duty)
                {
                    if (Leg.Swing)
                    {
                        const double Offset=Ahead-T*Period;
                        const double Angle=Yaw+std::clamp(Turn*Offset*.65,-18.,18.);
                        Plant(I,Root+Base.Rotate(Angle)+Speed*Offset,Angle);
                    }
                    // A heel pivot bounds ankle twist on sharp cuts. Preserve
                    // the ball of the foot in world space as the heel arcs.
                    const double AngleError=Wrap(Yaw-F.Yaw);
                    F.Pivoting=std::abs(AngleError)>32.;
                    if (F.Pivoting)
                    {
                        const XY Toe{10.*Scale,0.};
                        const XY Pivot=F.Anchor+Toe.Rotate(F.Yaw);
                        F.Yaw=Wrap(Yaw-std::copysign(32.,AngleError));
                        F.Anchor=Pivot-Toe.Rotate(F.Yaw);
                    }
                    const double Load=T/Duty;
                    // A heel strike unfolds to flat contact. At push-off the
                    // toes stay anchored while the ankle rolls over them.
                    F.Pitch=Frame.Activity*((7.-4.*Running)*(1.-Smooth(Load/.22))-
                             (15.+15.*Running)*Smooth((Load-.69)/.31));
                }
                else
                {
                    if (!Leg.Swing) Leg={F,true,0.};
                    const double U=(T-Duty)/(1.-Duty);
                    const double W=Smooth(U);
                    const double Prediction=(1.-T)*Period+Ahead;
                    const double Angle=Yaw+std::clamp(Turn*Prediction*.65,-23.,23.);
                    const XY Land=Root+Base.Rotate(Angle)+Speed*Prediction;
                    F.Anchor=Leg.Start.Anchor+(Land-Leg.Start.Anchor)*W;
                    const double Change=std::clamp((W-Leg.Since)/std::max(.00001,1.-Leg.Since),0.,1.);
                    Leg.Since=W;
                    F.Yaw=Wrap(F.Yaw+Wrap(Angle-F.Yaw)*Change);
                    F.Yaw=Wrap(Yaw+std::clamp(Wrap(F.Yaw-Yaw),-45.,45.));
                    F.Pivoting=false;
                    F.Lift=(8.+23.*Running)*Scale*Arc(U);
                    F.Pitch=Leg.Start.Pitch*(1.-W)-Running*22.*Arc(U*1.7)+
                            (7.-4.*Running)*Smooth((U-.57)/.43);
                    F.Planted=false;
                }
                // A sudden cut, external push or speed change can invalidate
                // a predicted landing. Replant within the anatomical envelope.
                const XY Center=Root+Rest[I].Rotate(Yaw);
                const double Radius=Scale*(43.+(F.Planted ? 0. : 12.*Running));
                if ((F.Anchor-Center).Length()>Radius)
                {
                    F.Anchor=Center+(F.Anchor-Center).Limit(Radius);
                    F.Planted=false;
                }
            }
        }
        else if (!Air) Settle(Root,Yaw,Rest,Dt);
        Traveling=Moving;
        const double Wave=std::sin(2.*Pi*Phase);
        const double Swing=std::cos(2.*Pi*Phase);
        const double Weight=Frame.Activity;
        Frame.Sway=-Wave*Weight*(2.65-1.35*Frame.Run);
        Frame.Bob=(1.75+4.2*Swing*Swing)*Weight+Touchdown*8.;
        Frame.Twist=-Swing*Weight*(5.+4.*Frame.Run);
        Frame.Arm=Swing*Weight*(21.+27.*Frame.Run);
        Frame.Bank=Follow(Frame.Bank,std::clamp(-Turn*V*.000145,-12.,12.),10.,Dt);
        Frame.Look=Follow(Frame.Look,std::clamp(Turn*.062,-24.,24.),14.,Dt);
        Frame.Lean=Follow(Frame.Lean,std::clamp(-ForwardAcceleration*.006,-8.,7.)-Frame.Run*10.,12.,Dt);
        return Frame;
    }
};
}
