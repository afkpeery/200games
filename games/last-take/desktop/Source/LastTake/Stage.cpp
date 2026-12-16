#include "LastTake.h"
#include "TakeCast.h"
#include "Camera/CameraComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"

namespace
{
const FLinearColor Tar(.025f,.034f,.043f), Plate(.24f,.30f,.33f), White(.88f,.81f,.64f);
const FLinearColor Copper(.34f,.14f,.055f), Gold(1.f,.42f,.045f), Red(.99f,.055f,.015f);
const FLinearColor Ice(.12f,.92f,.85f), Violet(.62f,.14f,.96f), Blue(.05f,.47f,1.f);
const FLinearColor Accents[] = {Gold,Ice,Blue,Red,Violet};
const FLinearColor Stone(.39f,.35f,.30f), SlateBlue(.11f,.14f,.19f);

template<class T>
T* AttachToSet(AActor* Owner)
{
    T* Component=NewObject<T>(Owner);
    Component->SetupAttachment(Owner->GetRootComponent());
    Component->SetMobility(EComponentMobility::Movable);
    Component->RegisterComponent();
    return Component;
}

FVector WorldPoint(Backlot::Point P,double Height)
{
    return FVector(P.X*100.,P.Y*100.,Height);
}
}

void ATakePawn::SetUpStage()
{
    AttachToSet<USkyAtmosphereComponent>(this);
    KeyLight=AttachToSet<UDirectionalLightComponent>(this);
    KeyLight->SetAtmosphereSunLight(true);
    KeyLight->SetLightSourceAngle(2.6f);
    auto* Sky=AttachToSet<USkyLightComponent>(this);
    Sky->SetRealTimeCaptureEnabled(true);
    Sky->SetIntensity(.64f);
    Fog=AttachToSet<UExponentialHeightFogComponent>(this);
    Fog->SetVolumetricFog(true);
    Fog->SetVolumetricFogScatteringDistribution(.45f);
    Fill=AttachToSet<UPointLightComponent>(this);
    Fill->SetIntensityUnits(ELightUnits::Lumens);
    Fill->SetSourceRadius(85);
    Fill->SetAttenuationRadius(1660);
    Fill->SetCastShadows(false);
    for(const TCHAR* Name : {TEXT("Glow"),TEXT("Metal"),TEXT("Asphalt"),TEXT("Concrete"),TEXT("Brick")})
    {
        const FString Path=FString::Printf(TEXT("/Game/Materials/M_%s.M_%s"),Name,Name);
        if(auto* Material=LoadObject<UMaterialInterface>(nullptr,*Path)) Surfaces.Add(Name,Material);
    }
    Hero=TakeCast::Spawn(this,TEXT("amir"),FVector::ZeroVector);
    Enforcer=TakeCast::Spawn(this,TEXT("rafi"),FVector::ZeroVector);
    if(Enforcer) Enforcer->SetRelativeScale3D(FVector(1.13));
    for (const TCHAR* Name : {TEXT("nia"),TEXT("sol"),TEXT("kit"),TEXT("edie"),TEXT("lou")})
    {
        const auto P=Backlot::CrewSpot(Crew.Num());
        auto* Body=TakeCast::Spawn(this,Name,WorldPoint(P,1.));
        if(Body) Body->SetRelativeRotation(FRotator(0,P.Y>0?-90:90,0));
        Crew.Add(Body);
    }
}

void ATakePawn::Lighting(int32 Set)
{
    if(Set==LastSet) return;
    LastSet=Set;
    const float Lux[] = { 15.f,1.2f,3.2f,7.f,9.f };
    const float Mist[] = { .025f,.064f,.017f,.035f,.014f };
    const FLinearColor Key[] = { {1.f,.67f,.39f},{.21f,.49f,.72f},{.57f,.71f,1.f},
                                 {.98f,.72f,.51f},{.91f,.46f,.42f} };
    KeyLight->SetRelativeRotation(FRotator(Set==1 ? -3 : -23,32+Set*73,0));
    KeyLight->SetIntensity(Lux[Set]);
    KeyLight->SetLightColor(Key[Set]);
    Fog->SetFogDensity(Mist[Set]);
    Fill->SetIntensity(Set==2?16000.f:5200.f);
    Fill->SetLightColor(FLinearColor::LerpUsingHSV(White,Accents[Set],.42f));
}

// Shapes authored in centimeters. The finite color palette keeps the batch
// count constant. Fixed scenery only updates when the camera changes tiles.
void ATakePawn::Shape(UStaticMesh* Mesh,const FString& Material,FLinearColor Tint,
                      FVector At,FVector Size,FRotator Rotation)
{
    if(!Mesh) return;
    const FString Key=(DynamicPass ? TEXT("D") : TEXT("S"))+Material+Mesh->GetName()+Tint.ToFColorSRGB().ToHex();
    FTakeBatch& Batch=Batches.FindOrAdd(Key);
    if(!Batch.Group)
    {
        auto* Group=NewObject<UInstancedStaticMeshComponent>(this);
        Group->SetupAttachment(RootComponent);
        Group->SetMobility(EComponentMobility::Movable);
        Group->SetStaticMesh(Mesh);
        Group->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Group->SetCanEverAffectNavigation(false);
        Group->SetCastShadow(Material!=TEXT("Glow"));
        auto* Base=Surfaces.Contains(Material)?Surfaces[Material].Get():Paint.Get();
        auto* Instance=UMaterialInstanceDynamic::Create(Base,this);
        Instance->SetVectorParameterValue(TEXT("Color"),Tint);
        Group->SetMaterial(0,Instance);
        Group->RegisterComponent();
        Batch.Group=Group;
        Batch.Dynamic=DynamicPass;
    }
    Batch.Instances.Emplace(Rotation.Quaternion(),At,Size/100.);
}

void ATakePawn::Flush()
{
    for (auto& Entry : Batches)
    {
        auto& B=Entry.Value;
        if(B.Dynamic!=DynamicPass) continue;
        if(B.Group->GetInstanceCount()!=B.Instances.Num())
        {
            B.Group->ClearInstances();
            if(B.Instances.Num()) B.Group->AddInstances(B.Instances,false,false,false);
        }
        else if(B.Instances.Num())
        {
            B.Group->BatchUpdateInstancesTransforms(0,B.Instances,false,true,true);
        }
        B.Instances.Reset();
    }
}

void ATakePawn::Sign(const FString& Text,FVector At,double Direction,float Height,FLinearColor Color)
{
    if(SignPool.Num()<=SignCount)
    {
        auto* Label=AttachToSet<UTextRenderComponent>(this);
        Label->SetHorizontalAlignment(EHTA_Center);
        Label->SetVerticalAlignment(EVRTA_TextCenter);
        SignPool.Add(Label);
    }
    auto* Label=SignPool[SignCount++].Get();
    Label->SetVisibility(true);
    Label->SetRelativeLocationAndRotation(At,FRotator(0,Direction,0));
    Label->SetTextRenderColor(Color.ToFColorSRGB());
    Label->SetWorldSize(Height);
    Label->SetText(FText::FromString(Text));
}

void ATakePawn::Dress(const Backlot::Tile& T)
{
    const FLinearColor Accent=Accents[T.Set];
    const bool Tour=Scene==ETakeScene::Backlot;
    const double Dir=T.Heading*90.;
    auto At=[&](double X,double Y,double Z) { return WorldPoint(T.At(X*.01,Y*.01),Z); };
    auto Block=[&](double X,double Y,double Z,double W,double D,double H,
                   FLinearColor Tint,const TCHAR* Material=TEXT("Flat"),double Roll=0.)
    {
        Shape(Cube,Material,Tint,At(X,Y,Z),{W,D,H},FRotator(0,Dir,Roll));
    };
    auto Round=[&](double X,double Y,double Z,double W,double H,FLinearColor Tint,double Roll=0.)
    {
        Shape(Drum,TEXT("Metal"),Tint,At(X,Y,Z),{W,W,H},FRotator(0,Dir,Roll));
    };
    const TCHAR* Surface=T.Set==1 ? TEXT("Asphalt") : T.Set==2 ? TEXT("Metal") : TEXT("Concrete");
    const FLinearColor FloorColor=T.Set==0?FLinearColor(.82f,.52f,.29f):T.Set==2?Plate:White;
    for(int L=-1;L<=1;++L)
    {
        const double Y=235.*L;
        if(T.Hazard==Backlot::Threat::Gap && L==T.Blocked)
        {
            for(double X : {205.,795.}) Block(X,Y,-13,410,235,26,FloorColor,Surface);
            for(double X : {405.,595.}) Block(X,Y,2,10,232,4,Red,TEXT("Glow"));
            Block(500,Y,-410,190,235,12,Tar);
        }
        else Block(500,Y,-13,1000,235,26,FloorColor,Surface);
        if(L<1 && !Tour)
            for(double X : {160.,500.,840.}) Block(X,Y+117.5,1,98,3,2,Plate,TEXT("Metal"));
    }
    if(T.Turn)
    {
        Block(1000,0,-14,760,760,25,FloorColor,Surface);
        Block(1210,-T.Turn*245.,133,22,250,266,Tar);
        for(double Y : {-344.,344.}) Block(804,Y,208,24,24,416,Plate,TEXT("Metal"));
        Block(804,0,408,35,754,98,Tar);
        for(double Y : {-208.,208.})
        {
            Block(781,Y,408,10,140,11,Accent,TEXT("Glow"));
            for(double R : {-42.,42.}) Block(781,Y+T.Turn*57.,408+R*.37,10,56,10,Accent,TEXT("Glow"),R*T.Turn);
        }
        Sign(T.Turn<0?TEXT("LEFT"):TEXT("RIGHT"),At(779,0,407),Dir+180.,58,White);
        return;
    }
    if(T.AfterTurn) return;
    for(double S : {-1.,1.})
    {
        const double Y=S*475.;
        Block(500,S*378.,-5,1000,52,23,Stone);
        Block(500,S*355.,7,1000,6,4,Accent,TEXT("Glow"));
        switch(T.Set)
        {
            case 0: // Timber storefronts with false fronts and a raised boardwalk.
                Block(500,Y,315,990,109,630,Copper);
                for(int I=0;I<14;++I) Block(34+I*71,Y-S*57,310,6,11,620,Stone);
                for(int I=0;I<5;++I) Block(500,Y-S*70,610+I*19,940-I*104,14,17,Copper);
                Block(500,S*407,322,980,98,20,Stone);
                for(double X : {56.,936.}) Block(X,S*370,156,16,16,312,Copper);
                Block(500,S*412,120,152,14,240,Tar);
                for(double X : {220.,780.})
                {
                    Block(X,S*409,163,144,18,120,Gold,TEXT("Glow"));
                    Block(X,S*396,162,9,12,126,Copper);
                    Block(X,S*396,165,152,12,8,Copper);
                }
                Block(500,S*408,461,610,36,112,Tar);
                Sign(S<0?TEXT("SALOON"):TEXT("SILVER BANK"),At(500,S*386,461),Dir-S*90,63,White);
                Round(863,S*389,48,67,96,Copper);
                for(double Z : {16.,78.}) Round(863,S*389,Z,70,8,Tar);
                break;
            case 1: // Rain-wet alley and steel escape balconies.
                Block(500,Y,855,1000,134,1710,SlateBlue,TEXT("Brick"));
                for(int Floor=0;Floor<5;++Floor)
                {
                    for(int K=0;K<4;++K)
                    {
                        const bool Lit=(Floor+K+T.Index)%3==0;
                        Block(120+K*251,S*405,195+Floor*302,124,12,144,Lit?White:Tar,Lit?TEXT("Glow"):TEXT("Metal"));
                    }
                    Block(285,S*388,299+Floor*302,455,80,14,Tar,TEXT("Metal"));
                    Block(285,S*359,382+Floor*302,455,8,7,Plate,TEXT("Metal"));
                    for(double X : {84.,215.,346.,479.}) Block(X,S*359,338+Floor*302,6,6,88,Plate);
                }
                Block(808,S*397,342,267,25,81,Tar);
                Sign(S<0 ? TEXT("HOTEL") : TEXT("JAZZ"),At(808,S*377,342),Dir-S*90,54,Ice);
                for(double Z : {294.,390.}) Block(808,S*378,Z,270,8,5,Ice,TEXT("Glow"));
                break;
            case 2: // Octagonal pressure hull, luminous ceiling strips, recessed panels.
                Block(500,S*433,240,1000,55,485,Plate,TEXT("Metal"));
                Block(500,S*329,485,1000,240,48,SlateBlue,TEXT("Metal"),45*S);
                Block(500,S*124,558,1000,250,42,Plate,TEXT("Metal"));
                Block(500,S*133,531,948,24,9,Ice,TEXT("Glow"));
                for(int K=0; K<4;++K)
                {
                    const double X=125+250*K;
                    Block(X,S*399,227,198,10,220,Tar,TEXT("Metal"));
                    Round(X,S*392,238,131,19,White,90);
                    Round(X,S*375,238,108,16,SlateBlue,90);
                    Block(X,S*379,92,140,13,8,Ice,TEXT("Glow"));
                    Block(X-118,S*390,216,32,52,432,Plate,TEXT("Metal"));
                }
                break;
            case 3: // Embrasures, standards and torch brackets.
                Block(500,Y,420,995,132,840,White,TEXT("Brick"));
                for(int I=0;I<6;++I) Block(70+I*166,Y,887,96,159,108,Stone);
                Round(461,S*481,392,207,775,Stone);
                for(int I=0;I<5;++I) Round(461,S*481,156*I+45,218,37,Plate);
                Block(755,S*397,451,165,8,344,Red);
                Block(755,S*390,451,38,7,241,Gold);
                Block(755,S*390,493,117,7,32,Gold);
                Round(226,S*385,171,14,72,Copper);
                Shape(Orb,TEXT("Glow"),Gold,At(226,S*385,225),{26,26,57});
                break;
            default: // HVAC units and moonlit studio skyline.
                Block(500,S*410,52,985,60,102,SlateBlue);
                for(double X : {245.,785.})
                {
                    Block(X,S*518,124,240,240,247,Plate,TEXT("Metal"));
                    for(int K=0; K<7;++K) Block(X,S*392,82+K*18,202,18,9,Tar,TEXT("Metal"));
                    Round(X,S*518,267,198,35,Tar);
                }
                for(int Tower=0;Tower<3;++Tower)
                {
                    const int H=880+((T.Index+7+Tower*3)%7)*270;
                    const double X=95.+Tower*328.;
                    Block(X,S*1740,H*.5-300,314,476,H,SlateBlue);
                    for(int W=0;W<7;++W)
                        Block(X,S*1498,W*166+105,251,10,47,(Tower+W)%3?Ice:Violet,TEXT("Glow"));
                }
        }
    }
    if(Tour && T.Index%2==0)
    {
        const auto Case=WorldPoint(Backlot::CaseSpot(T.Set),30.);
        Shape(Cube,TEXT("Metal"),Tar,Case,{114,94,60});
        for(double Shift : {-37.,37.}) Shape(Cube,TEXT("Metal"),Plate,Case+FVector(Shift,0,0),{12,96,61});
        Block(118,0,428,42,755,95,Tar);
        Sign(SetName(T.Set),At(88,0,428),Dir+180,43,Accent);
        Sign(SetName(T.Set),At(147,0,428),Dir,43,Accent);
    }
}

void ATakePawn::Action(const Backlot::Tile& T)
{
    const double Dir=T.Heading*90.;
    const double Pulse=Calm?0.:Clock;
    auto At=[&](double X,double Y,double Z) { return WorldPoint(T.At(X*.01,Y*.01),Z); };
    auto Prop=[&](UStaticMesh* Mesh,const TCHAR* Material,FLinearColor Tint,FVector Loc,FVector Size,
                  double PitchAngle=0.,double Heading=0.,double Roll=0.)
    {
        Shape(Mesh,Material,Tint,Loc,Size,FRotator(PitchAngle,Dir+Heading,Roll));
    };
    for(const auto& P : T.Picks)
    {
        if(P.Taken || P.Kind==Backlot::Item::Empty) continue;
        const double Bob=Calm ? 0. : 8.*FMath::Sin(4.*Pulse+P.Offset+T.Index);
        const FVector Center=At(P.Offset*100,P.Lane*235.,P.Height*100.+Bob);
        const double Spin=FMath::Sin(Pulse*3.+P.Offset)*41.;
        const FVector Right=FRotator(0.,Dir+Spin,0.).RotateVector(FVector::RightVector);
        const FVector Out=FRotator(0.,Dir+Spin,0.).Vector();
        if(P.Kind==Backlot::Item::Disc)
        {
            Prop(Drum,TEXT("Glow"),Ice,Center,{55,55,4},90.,Spin);
            Prop(Drum,TEXT("Metal"),White,Center-Out*3.,{49,49,4},90.,Spin);
            Prop(Drum,TEXT("Glow"),Violet,Center-Out*5.,{21,21,4},90.,Spin);
            Prop(Drum,TEXT("Metal"),Tar,Center-Out*8.,{10,10,4},90.,Spin);
        }
        else if(P.Kind==Backlot::Item::Tape)
        {
            Prop(Cube,TEXT("Glow"),Gold,Center,{11,88,46},0.,Spin);
            Prop(Cube,TEXT("Flat"),Tar,Center-Out*7.,{6,81,38},0.,Spin);
            for(double Side : {-1.,1.})
                Prop(Drum,TEXT("Glow"),White,Center-Out*12.+Right*Side*24.,{19,19,4},90.,Spin);
            Prop(Cube,TEXT("Flat"),Gold,Center-Out*12.,{3,21,13},0.,Spin);
        }
        else
        {
            const FLinearColor Tint=P.Kind==Backlot::Item::Magnet?Red:P.Kind==Backlot::Item::Boost?Blue:Violet;
            Prop(Orb,TEXT("Glow"),Tint,Center,{70,70,70});
            for(int Side : {-1,1})
                Prop(Cube,TEXT("Glow"),White,Center+FVector(0,0,24.*Side),{65,65,5},0.,Spin);
        }
    }

    using Backlot::Threat;
    const auto H=T.Hazard;
    if(H==Threat::Clear || H==Threat::Gap) return;
    const double X=(T.Contact(Run.Distance)-T.Start())*100., Y=T.Blocked*235.;
    auto Block=[&](double DX,double DY,double Z,double W,double D,double Height,FLinearColor Tint,
                   const TCHAR* Material=TEXT("Flat"),double Roll=0.)
    {
        Prop(Cube,Material,Tint,At(X+DX,Y+DY,Z),{W,D,Height},0,0,Roll);
    };
    if(Backlot::Jumpable(H))
    {
        for(double Shift : {-18.,18.})
            Prop(Drum,TEXT("Metal"),Tar,At(X+Shift,Y,28),{45,45,178},0.,0.,90.);
        Block(0,0,57,22,184,13,Gold,TEXT("Glow"));
        for(double Shift : {-58.,58.}) Block(0,Shift,29,68,13,52,Plate,TEXT("Metal"));
        if(H==Threat::Stand) Prop(Drum,TEXT("Glow"),White,At(X,Y+56.,84),{42,42,33},90.);
    }
    else if(Backlot::Low(H))
    {
        const double Sway=H==Threat::Boom ? 10.*FMath::Sin(Pulse*4.) :
            H==Threat::Scaffold ? 3.*FMath::Sin(Pulse*37.) : 0.;
        for(double DY : {-94.,94.}) Block(0,DY,245,10,12,217,Plate,TEXT("Metal"));
        Block(0,0,176,38,196,52,Tar,TEXT("Metal"),Sway);
        Block(-24,0,147,12,196,9,Ice,TEXT("Glow"),Sway);
        if(H==Threat::Boom)
            Prop(Orb,TEXT("Flat"),Plate,At(X,Y+71.*FMath::Sin(Pulse*4.),160),{50,33,76});
        else if(H==Threat::Scaffold)
            for(double R : {-35.,35.}) Block(0,0,251,17,223,12,Copper,TEXT("Flat"),R);
    }
    else if(H==Threat::Dolly)
    {
        Block(0,0,36,167,149,42,Plate,TEXT("Metal"));
        for(double DX : {-52.,52.}) for(double DY : {-80.,80.})
            Prop(Drum,TEXT("Flat"),Tar,At(X+DX,Y+DY,22),{44,44,19},0.,0.,90.);
        Block(0,0,100,28,22,100,Tar,TEXT("Metal"));
        Block(0,0,148,102,74,65,SlateBlue,TEXT("Metal"));
        Prop(Drum,TEXT("Metal"),Plate,At(X-61,Y,148),{58,58,40},90.);
        Prop(Drum,TEXT("Glow"),Red,At(X-83,Y,148),{41,41,5},90.);
        for(double DX : {-22.,22.}) Prop(Drum,TEXT("Flat"),Tar,At(X+DX,Y,201),{48,48,29},0.,0.,90.);
    }
    else if(H==Threat::Pyro)
    {
        Block(0,0,16,52,194,32,Tar);
        for(int Jet=-2;Jet<=2;++Jet)
        {
            const double Height=151.+69.*FMath::Sin(Pulse*12.+Jet*1.8);
            Prop(Orb,TEXT("Glow"),Red,At(X,Y+35.*Jet,Height*.5+24.),{40,43,Height});
            Prop(Orb,TEXT("Glow"),Gold,At(X-16.,Y+35.*Jet,Height*.31+24.),{27,28,Height*.6});
        }
    }
    else
    {
        Block(0,0,136,60,192,272,Copper,TEXT("Brick"));
        for(double R : {-48.,48.}) Block(-34,0,137,8,239,17,Red,TEXT("Glow"),R);
    }
}

void ATakePawn::Present(float DT,bool Reset)
{
    const bool Tour=Scene==ETakeScene::Backlot;
    const bool TitleCard=Scene==ETakeScene::Slate;
    const int Current=Tour ? -2 : int(Run.Distance/10.);
    Lighting(SetIndex());
    if(Reset || Current!=BuiltTile)
    {
        BuiltTile=Current;
        SignCount=0;
        DynamicPass=false;
        if(Tour)
        {
            for(int I=0;I<10;++I)
            {
                Backlot::Tile Piece;
                Piece.Index=I;
                Piece.Set=I/2;
                Piece.Origin={I*10.,0};
                Dress(Piece);
            }
        }
        else
        {
            for(int I=FMath::Max(-1,Current-2); I<Run.Road.Next; ++I) Dress(Run.Road.Row(I));
        }
        for(int I=SignCount;I<SignPool.Num();++I) SignPool[I]->SetVisibility(false);
        Flush();
    }

    FVector Player;
    FRotator Facing=FRotator::ZeroRotator;
    FVector Camera;
    FRotator CameraAim;
    const double MoveClock=Calm&&TitleCard?0.:Clock;
    DynamicPass=true;
    if(Enforcer) Enforcer->SetVisibility(!Tour);
    for(int I=0; I<Crew.Num(); ++I)
    {
        USceneComponent* Body=Crew[I].Get();
        if(!Body) continue;
        Body->SetVisibility(Tour);
        if(!Tour) continue;
        const auto Spot=Backlot::CrewSpot(I);
        const FVector Toward(Lot.X-Spot.X,Lot.Y-Spot.Y,0);
        const auto Aim=Toward.Size()<5. ? Toward.Rotation() : FRotator(0.,Spot.Y>0?-90.:90.,0.);
        Body->SetRelativeRotation(FMath::RInterpTo(Body->GetRelativeRotation(),Aim,DT,7.f));
        TakeCast::Pose(Body,Clock,Speaking==I || (Lot.Jobs.Total()==5 && MessageTime>0));
        const bool Target=Lot.Jobs.Source>=0 && Backlot::Calls::Destination(Lot.Jobs.Source)==I;
        const FVector Marker=WorldPoint(Spot,227.+(Calm?0.:7.*FMath::Sin(Clock*3.f)));
        const auto Tint=Target ? Ice : Lot.Jobs.Done(I) ? Plate : Gold;
        Shape(Cube,TEXT("Glow"),Tint,Marker,FVector(Target?21.:12.),FRotator(45,45,0));
    }

    if(Tour)
    {
        Player={Lot.X*100.,Lot.Y*100.,1.+Lot.Z*100.};
        const FRotator Orbit(Pitch,Yaw,0.);
        const FVector AimPoint=Player+FVector(0,0,155.-Lot.LowAmount*65.);
        const FVector ViewDir=Orbit.Vector();
        double Back=310.;
        if(FMath::Abs(ViewDir.Y)>.001)
            Back=FMath::Min(Back,(337.+FMath::Sign(ViewDir.Y)*Player.Y)/FMath::Abs(ViewDir.Y));
        Back=FMath::Max(2.,Back);
        Camera=AimPoint-ViewDir*Back;
        Camera.Z=FMath::Max(Camera.Z,75.);
        CameraAim=(AimPoint+ViewDir*290.-Camera).Rotation();
        Facing=FRotator(0.,Yaw,0.);
        if(Hero)
        {
            Hero->SetVisibility(Back>84.);
            Hero->SetRelativeLocationAndRotation(Player,Facing);
            TakeCast::Pose(Hero,Clock,false,std::hypot(Lot.VX,Lot.VY)>.4,!Lot.Ground,float(Lot.LowAmount));
        }
        View->SetFieldOfView(82.f);
    }
    else
    {
        for(int I=FMath::Max(-1,Current-1);I<Run.Road.Next;++I) Action(Run.Road.Row(I));
        const auto& T=Run.Road.At(Run.Distance);
        const float TargetYaw=T.Heading*90.f;
        ChaseYaw=Reset ? TargetYaw : FMath::FInterpTo(ChaseYaw,TargetYaw,DT,Calm?14.f:9.f);
        const FRotator Follow(0,ChaseYaw,0);
        Player=WorldPoint(Run.Road.Locate(Run.Distance,Run.Side),Run.Height*100.+1.);
        Facing=FRotator(0,TargetYaw,0);
        if(Hero)
        {
            Hero->SetVisibility(true);
            Hero->SetRelativeLocationAndRotation(Player,Facing);
            TakeCast::Pose(Hero,Clock,false,!TitleCard,Run.Height>.04,Run.Slide>0?1.:0.);
        }
        if(Enforcer)
        {
            const double Behind=Run.Distance-(4.85-3.65*Run.Pressure);
            const double Offset=TitleCard ? 1.1 : -1.25+Run.Side*.37;
            const FVector Enemy=WorldPoint(Run.Road.Locate(Behind,Offset),1.);
            Enforcer->SetRelativeLocationAndRotation(Enemy,(Player-Enemy).GetSafeNormal2D().Rotation());
            TakeCast::Pose(Enforcer,Clock,false,!TitleCard);
        }
        const FVector Center=WorldPoint(Run.Road.Locate(Run.Distance,Run.Side*.46),0);
        Camera=Center-Follow.Vector()*652.+FVector(0,0,361.+Run.Height*20.);
        if(TitleCard) Camera+=FVector(36.,-96.+(Calm?0.:FMath::Sin(MoveClock*.35)*42.),-35.);
        CameraAim=(Center+Follow.Vector()*722.+FVector(0,0,84.)-Camera).Rotation();
        if(!Calm) CameraAim.Roll=FMath::Clamp((ChaseYaw-TargetYaw)*.055f,-5.f,5.f);
        View->SetFieldOfView(TitleCard ? 69.f : 76.f + (!Calm && Run.Boost>0 ? 9.f : 0.f));
    }
    if(SetIndex()==1 && !Calm)
    {
        for(int Drop=0;Drop<105;++Drop)
        {
            const double Altitude=710.-FMath::Fmod(Clock*1420.+Drop*127.,710.);
            const FVector Rain=Player+Facing.RotateVector({double((Drop*3191)%2450-480),double((Drop*281)%710-355),Altitude});
            Shape(Cube,TEXT("Metal"),Plate,Rain,{1.1,1.1,38},FRotator(-7,0,0));
        }
    }
    if(!Tour && Run.Boost>0)
    {
        for(int I=0;I<2;++I) Shape(Cube,TEXT("Glow"),Blue,Player+Facing.RotateVector({-94.,I?24.:-24.,26.}),
            {170,6,6},Facing);
    }
    Flush();
    Fill->SetRelativeLocation(Player+Facing.RotateVector({-44.,75.,320.}));
    View->SetRelativeLocationAndRotation(Camera,CameraAim);
}
