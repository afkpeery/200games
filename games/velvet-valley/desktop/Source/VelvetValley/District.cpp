#include "Valley.h"
#include "ValleyArt.h"
#include "ValleyPeople.h"
#include "Script.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "UObject/ConstructorHelpers.h"

using namespace ValleyArt;

AValleyCity::AValleyCity()
{
    PrimaryActorTick.bCanEverTick=true;
    SetRootComponent(CreateDefaultSubobject<USceneComponent>(TEXT("StudioCity")));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Block(TEXT("/Engine/BasicShapes/Cube.Cube"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Drum(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Globe(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> DefaultPaint(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    Cube=Block.Object;
    Cylinder=Drum.Object;
    Sphere=Globe.Object;
    Basic=DefaultPaint.Object;
}

UMaterialInstanceDynamic* AValleyCity::Material(FString Kind,FLinearColor Color)
{
    const FString Key=Kind+Color.ToFColorSRGB().ToHex();
    if (auto* Found=Paint.Find(Key)) return Found->Get();
    UMaterialInterface* Base=Basic;
    if (Kind!=TEXT("Flat"))
    {
        const auto Path=FString::Printf(TEXT("/Game/Materials/M_%s.M_%s"),*Kind,*Kind);
        if (auto* Authored=LoadObject<UMaterialInterface>(nullptr,*Path)) Base=Authored;
    }
    auto* Result=UMaterialInstanceDynamic::Create(Base,this);
    Result->SetVectorParameterValue(TEXT("Color"),Color);
    if (Kind==TEXT("Asphalt")) Result->SetScalarParameterValue(TEXT("Wetness"),.09f);
    Paint.Add(Key,Result);
    return Result;
}

void AValleyCity::Primitive(UStaticMesh* Mesh,FVector At,FVector Dim,FRotator Tilt,FLinearColor Color,FString Kind,bool Solid)
{
    const auto Key=Mesh->GetName()+Kind+Color.ToFColorSRGB().ToHex()+(Solid ? TEXT("Block") : TEXT("Trim"));
    if (!Parts.Contains(Key))
    {
        auto* Group=NewObject<UInstancedStaticMeshComponent>(this);
        Group->SetupAttachment(RootComponent);
        Group->SetMobility(EComponentMobility::Movable);
        Group->SetStaticMesh(Mesh);
        Group->SetCollisionProfileName(Solid ? TEXT("BlockAll") : TEXT("NoCollision"));
        Group->SetCanEverAffectNavigation(false);
        Group->SetCastShadow(Kind!=TEXT("Glow") && Kind!=TEXT("Glass"));
        Group->SetMaterial(0,Material(Kind,Color));
        Parts.Add(Key,Group);
    }
    Layout.FindOrAdd(Key).Emplace(Tilt,At,Dim*.01);
}

void AValleyCity::Box(FVector At,FVector Dim,FLinearColor Color,FString Kind,bool Solid)
{
    Primitive(Cube,At,Dim,FRotator::ZeroRotator,Color,Kind,Solid);
}

void AValleyCity::Neon(FVector At,float Yaw,FString Text,float Size,FLinearColor Color)
{
    auto* Letters=Attach<UTextRenderComponent>(this,RootComponent,At);
    Letters->SetHorizontalAlignment(EHTA_Center);
    Letters->SetVerticalAlignment(EVRTA_TextCenter);
    Letters->SetRelativeRotation(FRotator(0,Yaw,0));
    Letters->SetText(FText::FromString(Text));
    Letters->SetTextRenderColor(Color.ToFColorSRGB());
    Letters->SetWorldSize(Size);
}

void AValleyCity::Lamp(FVector At,FLinearColor Color,float Lumens,float Reach)
{
    auto* Light=Attach<UPointLightComponent>(this,RootComponent,At);
    Light->SetIntensityUnits(ELightUnits::Lumens);
    Light->SetIntensity(Lumens);
    Light->SetLightColor(Color);
    Light->SetSourceRadius(14);
    Light->SetAttenuationRadius(Reach);
    Light->SetCastShadows(false);
}

void AValleyCity::Palm(FVector At,float Height,float Heading)
{
    // Keep the marquee lettering clear from both street approaches.
    for (const auto& Lot : Valley::Lots)
    {
        const auto Offset=ToPoint(At)-Lot.Door();
        if (std::abs(Offset.X)<1310. && std::abs(Offset.Y)<485.) return;
    }
    const double Lean=Height*.083;
    const FVector Shift=FRotator(0,Heading,0).Vector()*Lean;
    Primitive(Cylinder,At+Shift*.5+FVector(0,0,Height*.5),{34,34,Height*1.005},
              FRotator(-4.75,Heading,0),Copper*.44f,TEXT("Flat"),false);
    const auto Crown=At+Shift+FVector(0,0,Height);
    Primitive(Sphere,Crown,{125,125,115},FRotator::ZeroRotator,Ink,TEXT("Flat"),false);
    for (int I=0;I<13;++I)
    {
        const float Yaw=Heading+I*137.5f;
        const double Elevation=32.-I*2.75;
        const double Reach=195.+(I%3)*18.;
        FVector Base=Crown;
        for (int Leaf=0;Leaf<3;++Leaf)
        {
            const FRotator Direction(Elevation-Leaf*22.,Yaw+Leaf*3.,0);
            const FVector Spread=Direction.Vector()*Reach*.54;
            Primitive(Sphere,Base+Spread*.5,{Reach*.73,Leaf==1 ? 92. : 58.,13.},Direction,
                      I%2 ? Sage : FLinearColor(.13f,.29f,.085f),TEXT("Flat"),false);
            Base+=Spread;
        }
    }
}

void AValleyCity::BuildGrid()
{
    FRandomStream Random(1977);
    // Chunked ground keeps Lumen surface cards within neighborhood scale.
    for (int X=-5;X<=5;++X)
        for (int Y=-5;Y<=5;++Y)
            Box({6000.*X,6000.*Y,-39},{6000,6000,78},Flax,TEXT("Concrete"),true);

    for (int Route=-2;Route<=2;++Route)
    {
        const double Offset=Route*12000.;
        for (int Axis=0;Axis<2;++Axis)
        {
            auto Strip=[Axis,Offset](double Along,double Across,double Width,double Length,double Z,double Height)
            {
                return TPair<FVector,FVector>(
                    Axis ? FVector(Offset+Across,Along,Z) : FVector(Along,Offset+Across,Z),
                    Axis ? FVector(Width,Length,Height) : FVector(Length,Width,Height));
            };
            for (int Slab=0;Slab<16;++Slab)
            {
                const auto Road=Strip(-30000.+Slab*4000.,0,2000,4000,Axis ? 1.1 : 1.,2);
                Box(Road.Key,Road.Value,FLinearColor::White,TEXT("Asphalt"));
            }
            for (int I=-26;I<=26;++I)
            {
                const double Along=I*1200.;
                if (Valley::Across(Along)<1600) continue;
                for (int S : {-1,1})
                {
                    const auto PaintLine=Strip(Along,S*12.,11,654,2.45,.5);
                    Box(PaintLine.Key,PaintLine.Value,Amber);
                    const auto Curb=Strip(Along,S*1012.,26,1200,6,12);
                    Box(Curb.Key,Curb.Value,Flax,TEXT("Concrete"),true);
                    const auto WhiteLine=Strip(Along,S*762.,10,1190,2.5,.5);
                    Box(WhiteLine.Key,WhiteLine.Value,Flax);
                }
            }
            for (int Cross=-2;Cross<=2;++Cross)
            {
                for (int S : {-1,1}) for (int I=-5;I<=5;++I)
                {
                    const auto Zebra=Strip(12000.*Cross+S*1075.,I*168.,78,226,2.71,.5);
                    Box(Zebra.Key,Zebra.Value,Flax);
                }
            }
        }
        for (int I=-5;I<=5;++I)
        {
            const double Along=I*5800.+3100.;
            for (int S : {-1,1})
            {
                Palm({Along,Offset+S*1330.,0},Random.FRandRange(1040,1780),Random.FRandRange(0,360));
                Palm({Offset+S*1330.,Along,0},Random.FRandRange(880,1490),Random.FRandRange(0,360));
            }
        }
    }

    // Each intersection has both signal faces. The same phase controls traffic.
    for (int X=-2;X<=2;++X) for (int Y=-2;Y<=2;++Y)
    {
        const FVector Base(12000.*X+1110,12000.*Y+1110,0);
        Primitive(Cylinder,Base+FVector(0,0,207),{12,12,414},FRotator::ZeroRotator,Denim,TEXT("Flat"),false);
        for (int Axis : {0,1})
        {
            const FVector Beam=Axis ? FVector(1,0,0) : FVector(0,1,0);
            const FVector Along=Axis ? FVector(0,1,0) : FVector(1,0,0);
            const auto Center=Base+FVector(0,0,384)-Beam*498;
            Box(Center+Beam*249+FVector(0,0,25),Axis ? FVector(515,11,11) : FVector(11,515,11),Denim);
            Box(Center,Axis ? FVector(48,29,85) : FVector(29,48,85),Ink);
            for (int LampIndex=0;LampIndex<2;++LampIndex)
            {
                auto* Face=Attach<UStaticMeshComponent>(this,RootComponent,
                    Center-Along*14+FVector(0,0,LampIndex ? -20 : 20));
                Face->SetStaticMesh(Sphere);
                Face->SetCollisionEnabled(ECollisionEnabled::NoCollision);
                Face->SetRelativeScale3D(Axis ? FVector(.295,.10,.295) : FVector(.10,.295,.295));
                Face->SetCastShadow(false);
                Signals.Add(Face);
            }
        }
    }

    // Background street blocks leave the seven story addresses clear.
    const FLinearColor Tones[]={Stucco,Flax,Maroon,Sage,Denim,FLinearColor(.64f,.38f,.21f)};
    for (int I=-10;I<=10;++I) for (int J=-10;J<=10;++J)
    {
        const double X=3000.*I, Y=3000.*J;
        if (Valley::Across(X)<2280 || Valley::Across(Y)<2280) continue;
        bool Reserved=false;
        for (const auto& Lot : Valley::Lots)
        {
            const auto Center=Lot.Local(0,815);
            if (std::abs(Center.X-X)<2710 && std::abs(Center.Y-Y)<2550) Reserved=true;
        }
        if (Reserved) continue;
        const auto Tone=Tones[Random.RandRange(0,5)];
        const double W=Random.RandRange(1570,2540), D=Random.RandRange(1880,2660);
        const int Levels=Random.RandRange(1,5);
        const double H=355.*Levels;
        Box({X,Y,H/2},{W,D,H},Tone,Levels>3 ? TEXT("Brick") : TEXT("Plaster"),true);
        Box({X,Y,H+28},{W+58,D+58,56},Flax);
        Box({X-120,Y+150,H+140},{525,450,174},Silver);
        const int S=std::remainder(Y,12000.)>0 ? -1 : 1;
        const int T=std::remainder(X,12000.)>0 ? -1 : 1;
        for (int Floor=0;Floor<Levels;++Floor)
        {
            const double Z=Floor*355.+197.;
            for (int Window=-2;Window<=2;++Window)
            {
                const bool Lit=Random.FRand()<.19;
                const auto Surface=Lit ? TEXT("Glow") : TEXT("Flat");
                const auto TonePane=Lit ? Amber*.41f : Denim;
                Box({X+Window*W*.187,Y+S*(D*.5+6),Z},{W*.121,14,162},TonePane,Surface);
                Box({X+T*(W*.5+6),Y+Window*D*.184,Z},{14,D*.127,162},TonePane,Surface);
            }
            Box({X,Y+S*(D*.5+13),Z-93},{W,33,12},Flax);
            Box({X+T*(W*.5+13),Y,Z-93},{33,D,12},Flax);
        }
    }

    for (int S : {-1,1})
    {
        Box({S*31400.,0,140},{65,62900,280},Flax,TEXT("Concrete"),true);
        Box({0,S*31400.,140},{62900,65,280},Flax,TEXT("Concrete"),true);
    }
    for (int I=0;I<28;++I)
    {
        const double Yaw=I*360./28.;
        auto Hill=FRotator(0,Yaw,0).Vector()*67500.;
        Hill.Z=-3000;
        Primitive(Sphere,Hill,{55200,42000,Random.FRandRange(11800,26700)},FRotator(6,Yaw,0),Sage,TEXT("Flat"),false);
    }
    Neon({44700,0,6200},180,TEXT("V A L L E Y"),1540,Flax);
    for (int I=0;I<7;++I) { BuildVenue(I); BuildFloors(I); }
    for (const auto& Entry : Parts)
    {
        Entry.Value->AddInstances(Layout.FindChecked(Entry.Key),false,false,false);
        Entry.Value->RegisterComponent();
    }
    Layout.Empty();
}

void AValleyCity::BuildVenue(int32 Place)
{
    const auto& Address=Valley::Lots[Place];
    const int S=Address.Side;
    const auto Tone=Place==0 ? Maroon : Place==1 ? Flax : Place==2 ? Pool : Place==3 ? Denim : Place==4 ? Copper : Place==5 ? Sage : Stucco;
    const auto Accent=Place==0 || Place==2 ? Rose : Place==1 || Place==5 ? Mint : Amber;
    auto At=[Place](double U,double V,double Z) { return Local(Place,U,V,Z); };
    auto Block=[&](double U,double V,double Z,FVector Dim,FLinearColor Color,const TCHAR* Type=TEXT("Flat"),bool Solid=false)
    {
        Box(At(U,V,Z),Dim,Color,Type,Solid);
    };

    // A wide opening connects the lobby to the sidewalk.
    Block(0,790,4,{2200,1580,8},Flax,TEXT("Concrete"),true);
    Block(0,1575,230,{2200,35,460},Tone,TEXT("Plaster"),true);
    Block(0,784,460,{2320,1690,45},Flax,TEXT("Concrete"),true);
    Block(0,780,528,{2230,1640,96},Tone,TEXT("Plaster"));
    for (int End : {-1,1})
    {
        Block(End*1090,790,230,{36,1580,460},Tone,TEXT("Plaster"),true);
        Block(End*628,0,54,{930,40,108},Tone,TEXT("Concrete"),true);
        Block(End*625,0,218,{930,8,219},Pool,TEXT("Glass"),true);
        Block(End*625,0,376,{930,38,118},Tone,TEXT("Plaster"),true);
        for (int Post=0;Post<=3;++Post)
            Block(End*(163+307*Post),0,222,{24,45,434},Ink);
        Block(End*160,0,195,{9,58,390},Accent,TEXT("Glow"));
        Block(End*607,790,417,{530,35,12},Amber,TEXT("Glow"));
        // Period seating with walnut legs and padded backrests.
        Block(End*944,856,44,{122,409,76},Ink,TEXT("Flat"),true);
        Block(End*944,856,88,{128,420,25},Tone);
        Block(End*995,856,116,{23,412,136},Maroon);
        for (int Cushion=-1;Cushion<=1;++Cushion)
            Block(End*935,856+Cushion*136,101,{96,129,14},Place%2 ? Sage : Rose*.52f);
        // Matching display plinths and bottles.
        Block(End*926,220,80,{186,151,140},Ink,TEXT("Flat"),true);
        Block(End*926,220,158,{208,155,14},Copper);
        for (int Bottle=0;Bottle<5;++Bottle)
        {
            Primitive(Cylinder,At(End*918+(Bottle-2)*31,218,195),{20,20,62},FRotator::ZeroRotator,
                      Bottle%2 ? Pool : Flax,TEXT("Enamel"),false);
        }
    }
    // Deep canopy, incandescent chase bulbs, lettering and film title.
    Block(0,-99,370,{1950,262,51},Ink,TEXT("Flat"),true);
    Block(0,-232,376,{1952,8,58},Tone);
    Block(0,-235,408,{1960,14,9},Accent,TEXT("Glow"));
    Block(0,-235,344,{1960,14,7},Amber,TEXT("Glow"));
    Block(0,-88,480,{1960,85,136},Ink);
    for (int Bulb=-22;Bulb<=22;++Bulb)
        Primitive(Sphere,At(Bulb*42,-207,334),{13,13,13},FRotator::ZeroRotator,Amber,TEXT("Glow"),false);
    Neon(At(0,-133,479),-90*S,Valley::Venues[Place].Sign,102,Accent);
    Neon(At(0,-240,375),-90*S,Place==0 ? TEXT("TONIGHT   /   THE SUMMER REEL") :
         Place==1 ? TEXT("STAGE  07   /   NOW  SHOOTING") : Place==2 ? TEXT("VACANCY   /   24 HOURS") :
         TEXT("OPEN   /   VISITORS  WELCOME"),38,Flax);
    Lamp(At(0,-165,320),Accent,2800,946);
    Lamp(At(0,729,380),Flax,5200,1590);

    // Contact desk and interior wayfinding.
    Block(0,945,55,{490,88,103},Tone,TEXT("Plaster"),true);
    Block(0,945,115,{510,106,16},Ink,TEXT("Enamel"),true);
    Block(0,895,70,{462,4,8},Amber,TEXT("Glow"));
    Block(132,948,145,{78,56,42},Silver);
    Block(132,919,147,{61,4,29},Denim,TEXT("Glow"));
    Neon(At(0,Place==0 ? 1456 : 1552,260),-90*S,Valley::Venues[Place].Sign,76,Flax);

    if (Place==0)
    {
        // Listening room with a velvet curtain, raised stage and overhead cans.
        for (int Fold=-24;Fold<=24;++Fold)
            Primitive(Cylinder,At(Fold*42,1492,205),{55,62,403},FRotator::ZeroRotator,
                      Fold%2 ? Maroon : Maroon*.59f,TEXT("Flat"),false);
        Block(0,1440,27,{2020,183,48},Ink,TEXT("Flat"),true);
        for (int Note=0;Note<13;++Note)
            Block(347+Note*28,1405,98,{25,76,23},Note%3 ? Flax : Ink);
        for (int I=-2;I<=2;++I)
            Primitive(Cylinder,At(I*351,1180,402),{42,42,73},FRotator(20,0,0),Amber,TEXT("Glow"),false);
    }
    else if (Place==1 || Place==4)
    {
        // A projector with twin reels and a lens barrel.
        Block(700,1160,93,{112,124,174},Denim,TEXT("Flat"),true);
        Block(700,1160,219,{224,145,125},Ink);
        for (int Reel : {-1,1})
        {
            Primitive(Cylinder,At(700+Reel*83,1160,328),{155,155,41},FRotator(0,0,90),Silver,TEXT("Chrome"),false);
            for (int I=0;I<5;++I)
                Primitive(Cylinder,At(700+Reel*83+46*FMath::Sin(I*1.257),1160,328+46*FMath::Cos(I*1.257)),
                         {32,32,43},FRotator(0,0,90),Ink,TEXT("Flat"),false);
        }
        Primitive(Cylinder,At(700,1030,234),{62,62,124},FRotator(0,0,90),Silver,TEXT("Chrome"),false);
        Block(-774,1536,231,{532,14,286},Flax);
    }
    else if (Place==2)
    {
        // The balcony sits outside Suite 12. Its playable shell is built upstairs.
        for (int Door=-2;Door<=2;++Door)
        {
            Block(Door*421,-11,721,{190,24,280},Denim);
            Block(Door*421+176,-11,730,{117,28,129},Amber*.38f,TEXT("Glow"));
        }
        Block(0,-125,575,{2210,255,18},Silver);
        Block(0,-245,696,{2210,12,10},Pool);
        for (int Rail=-20;Rail<=20;++Rail) Block(Rail*55,-245,635,{4,4,123},Pool);
    }
    else if (Place==3)
    {
        // Film lamps on tripods, built in the same units as the cast.
        for (int I=-2;I<=2;++I)
        {
            const double X=I*397., Top=225.+I*16.;
            Primitive(Cylinder,At(X,1355,Top*.5),{8,8,Top},FRotator::ZeroRotator,Silver,TEXT("Chrome"),false);
            for (int Leg=0;Leg<3;++Leg)
            {
                const FRotator Tilt(0,Leg*120,0);
                const FVector Offset=Tilt.Vector()*27.;
                Primitive(Cylinder,At(X,1355,35)+Offset,{6,6,83},FRotator(40,Leg*120,0),Ink,TEXT("Flat"),false);
            }
            Primitive(Cylinder,At(X,1355,Top),{102,102,136},FRotator(0,0,90),Denim,TEXT("Enamel"),false);
            Primitive(Cylinder,At(X,1287,Top),{85,85,8},FRotator(0,0,90),I%2 ? Amber : Flax,TEXT("Glow"),false);
            Block(X,1244,Top+53,{88,87,6},Ink);
        }
    }
    else if (Place==5)
    {
        // Ledger room glass, chrome trim and individual archive drawers.
        Block(0,945,225,{510,5,116},Pool,TEXT("Glass"));
        for (int Frame=-1;Frame<=1;++Frame) Block(Frame*248,945,206,{6,12,169},Silver,TEXT("Chrome"));
        for (int Drawer=-2;Drawer<=2;++Drawer) for (int Row=0;Row<4;++Row)
        {
            const double X=650.+Drawer*134., Z=54+Row*91.;
            Block(X,1450,Z,{129,153,86},Sage,TEXT("Enamel"),true);
            Block(X,1371,Z,{68,6,18},Flax);
            Block(X,1365,Z-21,{51,12,6},Silver,TEXT("Chrome"));
        }
    }
    else
    {
        // Jacket rack with shoulders, lapels and curved sleeves.
        for (int End : {-1,1})
            Primitive(Cylinder,At(-638+End*307,1340,111),{9,9,218},FRotator::ZeroRotator,Silver,TEXT("Chrome"),false);
        Block(-638,1340,218,{625,9,8},Silver,TEXT("Chrome"));
        for (int Coat=0;Coat<7;++Coat)
        {
            const double X=-884.+Coat*81.;
            const auto Fabric=Coat%3 ? Valley::Clothes[Coat%5]*.54f : Maroon;
            Block(X,1340,215,{5,6,33},Silver,TEXT("Chrome"));
            Primitive(Sphere,At(X,1340,153),{72,42,107},FRotator::ZeroRotator,Fabric,TEXT("Flat"),false);
            for (int End : {-1,1})
            {
                Primitive(Sphere,At(X+End*31,1340,157),{18,25,83},FRotator(-83*End,0,0),Fabric,TEXT("Flat"),false);
                Primitive(Cube,At(X+End*9,1321,175),{44,3,9},FRotator(66*End,0,0),Flax,TEXT("Flat"),false);
            }
        }
        for (int Shelf=0;Shelf<4;++Shelf)
        {
            Block(756,1426,76+Shelf*74,{476,160,14},Copper);
            for (int Book=0;Book<9;++Book)
                Block(569+Book*45,1426,110+Shelf*74,{36,72,52},(Book+Shelf)%2 ? Flax : Sage);
        }
    }
}

void AValleyCity::BuildSky()
{
    Attach<USkyAtmosphereComponent>(this,RootComponent,FVector::ZeroVector);
    Sun=Attach<UDirectionalLightComponent>(this,RootComponent,{0,0,1550});
    Sun->SetAtmosphereSunLight(true);
    Sun->SetLightSourceAngle(1.8f);
    auto* Sky=Attach<USkyLightComponent>(this,RootComponent,FVector::ZeroVector);
    Sky->SetRealTimeCaptureEnabled(true);
    Sky->SetIntensity(.91f);
    Haze=Attach<UExponentialHeightFogComponent>(this,RootComponent,FVector::ZeroVector);
    Haze->SetFogDensity(.022f);
    Haze->SetVolumetricFog(true);
    Haze->SetVolumetricFogScatteringDistribution(.59f);
    AnimateStreet(0,FVector::ZeroVector);
}

void AValleyCity::AnimateStreet(float Seconds,FVector Viewer)
{
    // The sun starts at golden hour, sinks behind the ridge, then rises slowly.
    const float Dusk=.5f+.5f*FMath::Sin(Time*.015f-.25f);
    Sun->SetRelativeRotation(FRotator(-21.f+22.f*Dusk,150.f+Time*.03f,0.f));
    Sun->SetIntensity(11.f*(1.05f-Dusk));
    Sun->SetLightColor(FLinearColor(1,.88f-.36f*Dusk,.67f-.4f*Dusk));
    const auto Target=Destination();
    if (Beacon)
    {
        const bool Night=TrackingClub();
        const bool Visible=Night ? !Club.Set.Live() : Floor==1 && Progress.Contact()>=0;
        Beacon->SetVisibility(Visible && Progress.Active<0 && !Personal.Open(),true);
        const double Z=Night && Inside>=0 ? Satin::Base(Floor) : 0.;
        Beacon->SetRelativeLocation(World(Target,Z+276.+13.*FMath::Sin(Time*2.6f)));
        Beacon->SetRelativeRotation(FRotator(0,Time*58,0));
    }
    for (int I=0;I<Cases.Num();++I)
    {
        if (Progress.Active<0 || !Cases[I]->IsVisible()) continue;
        Cases[I]->SetRelativeRotation(FRotator(0,Time*32+I*75,0));
    }
    const bool NextPhase=FMath::Fmod(Time,19.f)<9.5f;
    if (NextPhase!=bNorthRed)
    {
        bNorthRed=NextPhase;
        auto* Stop=Material(TEXT("Glow"),Rose);
        auto* Go=Material(TEXT("Glow"),Mint);
        auto* Dim=Material(TEXT("Flat"),Ink);
        for (int I=0;I<Signals.Num();++I)
        {
            const bool Red=(I%4<2)==bNorthRed;
            const bool Active=Red==(I%2==0);
            Signals[I]->SetMaterial(0,Active ? (Red ? Stop : Go) : Dim);
        }
    }
    Traffic(Seconds);
    AnimatePeople(Seconds,Viewer);
}
