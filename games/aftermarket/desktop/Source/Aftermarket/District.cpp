#include "Meridian.h"
#include "MeridianPeople.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/SpotLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "UObject/ConstructorHelpers.h"

namespace
{
const FLinearColor Coal(.042f,.055f,.062f), Steel(.17f,.23f,.25f), Slate(.27f,.32f,.34f);
const FLinearColor Aqua(.17f,.93f,.78f), Amber(1.f,.45f,.14f), Pearl(.82f,.84f,.8f);
constexpr float StreetStart = -2350.f, StreetEnd = 11250.f;

const TCHAR* Signs[] = { TEXT("FOUNDRY"), TEXT("MERIDIAN BANK"), TEXT("NIGHT WINDOW"), TEXT("FREIGHT DISPATCH"),
    TEXT("AUCTION HOUSE"), TEXT("CROWNLINE"), TEXT("FORM & GRAIN"), TEXT("EXCHANGE") };
const TCHAR* People[] = { TEXT("founder"),TEXT("banker"),TEXT("shark"),TEXT("courier") };

template<typename T>
T* Part(AActor* Owner, USceneComponent* Parent, FVector At)
{
    auto* Piece = NewObject<T>(Owner);
    Piece->SetupAttachment(Parent);
    Piece->SetMobility(EComponentMobility::Movable);
    Piece->SetRelativeLocation(At);
    Piece->RegisterComponent();
    return Piece;
}
}

AMeridianCity::AMeridianCity()
{
    PrimaryActorTick.bCanEverTick = true;
    SetRootComponent(CreateDefaultSubobject<USceneComponent>(TEXT("District")));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> BoxAsset(TEXT("/Engine/BasicShapes/Cube.Cube"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> BaseAsset(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> TireAsset(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    Cylinder = TireAsset.Object;
    Cube = BoxAsset.Object;
    Shape = BaseAsset.Object;
}

UInstancedStaticMeshComponent* AMeridianCity::Batch(const FString& Kind, const FLinearColor& Color, bool Solid)
{
    const FString Key = Kind + Color.ToFColorSRGB().ToHex() + (Solid ? TEXT("Solid") : TEXT("Trim"));
    if (auto* Existing = Batches.Find(Key)) return Existing->Get();
    auto* Component = NewObject<UInstancedStaticMeshComponent>(this);
    Component->SetupAttachment(RootComponent);
    Component->SetMobility(EComponentMobility::Movable);
    Component->SetStaticMesh(Cube);
    Component->SetCollisionProfileName(Solid ? TEXT("BlockAll") : TEXT("NoCollision"));
    Component->SetCanEverAffectNavigation(false);
    Component->SetCastShadow(Kind != TEXT("Glow") && Kind != TEXT("Rain"));
    UMaterialInterface* Base = Shape;
    if (Kind != TEXT("Flat"))
    {
        const FString Path = FString::Printf(TEXT("/Game/Materials/M_%s.M_%s"), *Kind,*Kind);
        if (auto* Authored = LoadObject<UMaterialInterface>(nullptr,*Path)) Base = Authored;
    }
    auto* Material = UMaterialInstanceDynamic::Create(Base,this);
    Material->SetVectorParameterValue(TEXT("Color"),Color);
    if (Kind == TEXT("Asphalt")) Asphalt = Material;
    Component->SetMaterial(0,Material);
    Component->RegisterComponent();
    Batches.Add(Key,Component);
    return Component;
}

void AMeridianCity::Box(FVector At, FVector Dimensions, const FLinearColor& Color, const FString& Kind, bool Solid)
{
    Batch(Kind,Color,Solid)->AddInstance(FTransform(FQuat::Identity,At,Dimensions/100.));
}

void AMeridianCity::Light(FVector At, FLinearColor Color, float Lumens, float Radius, USceneComponent* Parent)
{
    auto* Bulb = Part<UPointLightComponent>(this,Parent ? Parent : RootComponent.Get(),At);
    Bulb->SetIntensityUnits(ELightUnits::Lumens);
    Bulb->SetIntensity(Lumens);
    Bulb->SetLightColor(Color);
    Bulb->SetAttenuationRadius(Radius);
    Bulb->SetCastShadows(false);
    Bulb->SetSourceRadius(9);
}

void AMeridianCity::Store(int32 Index, int32 Side, float X)
{
    // Store fronts are on the +/- Y sidewalks. The central bay is walkable.
    const auto Accent = Index%2 ? Aqua : Amber;
    const float S = static_cast<float>(Side);
    const int Floors = 3 + ((Index * 7) % 9);
    const float Height = Floors * 310.f;
    Box({X,S*1820,Height/2+417},{1730,1440,Height},Pearl,TEXT("Brick"),true);
    Box({X,S*1820,409},{1810,1540,24},Slate,TEXT("Concrete"),true);
    Box({X,S*1820,Height+438},{1770,1470,42},Steel);
    Box({X+250,S*1800,Height+532},{570,510,180},Coal);
    Box({X,S*2520,211},{1730,34,400},Pearl,TEXT("Brick"),true);
    for (int Sign : {-1,1})
    {
        Box({X+Sign*850,S*1820,211},{35,1440,400},Pearl,TEXT("Brick"),true);
        Box({X+Sign*500,S*1110,65},{730,40,105},Slate,TEXT("Concrete"),true);
        Box({X+Sign*500,S*1110,212},{730,10,190},Steel,TEXT("Glass"),true);
        for (int Post = 0; Post < 4; ++Post)
            Box({X+Sign*(133+237*Post),S*1104,211},{18,25,400},Coal);
        // Display cases, stock and pendant lighting.
        for (int Shelf=0; Shelf<4; ++Shelf)
        {
            Box({X+Sign*730,S*1820,56.+48*Shelf},{150,720,6},Steel);
            for (int Item=0;Item<6;++Item)
                Box({X+Sign*730,S*(1540.+Item*105.),77.+48*Shelf},{88,70,36},
                    (Shelf+Item+Index)%3 ? Pearl : Accent);
        }
        Box({X+Sign*804,S*1820,116},{12,720,206},Coal,TEXT("Flat"),true);
        Box({X+Sign*730,S*1820,30},{160,720,36},Coal,TEXT("Flat"),true);
        Box({X+Sign*732,S*1820,116},{164,722,206},Steel,TEXT("Glass"));
        Box({X+Sign*400,S*1640,382},{240,14,8},Accent,TEXT("Glow"));
        Box({X+Sign*490,S*1350,53},{240,102,80},Steel,TEXT("Flat"),true);
        Box({X+Sign*490,S*1350,99},{250,112,12},Pearl);
    }
    Box({X,S*1100,352},{1730,42,90},Coal,TEXT("Flat"),true);
    Box({X,S*1075,309},{1710,14,5},Accent,TEXT("Glow"));
    auto* Nameplate=Part<UTextRenderComponent>(this,RootComponent,{X,S*1071,350});
    Nameplate->SetHorizontalAlignment(EHTA_Center);
    Nameplate->SetVerticalAlignment(EVRTA_TextCenter);
    Nameplate->SetRelativeRotation(FRotator(0,-S*90,0));
    Nameplate->SetText(FText::FromString(Signs[Index]));
    Nameplate->SetTextRenderColor(Accent.ToFColorSRGB());
    Nameplate->SetWorldSize(66);
    Light({X,S*965,290},Accent,1350,550);
    Light({X,S*1740,330},Pearl,3200,1150);
    // Staff station. Counter depth keeps the dialogue point within reach.
    Box({X,S*1720,63},{550,85,102},Steel,TEXT("Flat"),true);
    Box({X,S*1720,117},{570,96,9},Pearl);
    Box({X+175,S*1715,149},{65,10,54},Coal);
    Box({X+175,S*1710,149},{59,2,46},Aqua,TEXT("Glow"));
    Box({X,S*1675,80},{518,4,5},Accent,TEXT("Glow"));
    for (int Floor=0; Floor<Floors; ++Floor)
    {
        const float Z = 565.f+Floor*310.f;
        for (int Column=-3;Column<=3;++Column)
        {
            const float CX = X + 229*Column;
            const bool Lit=(Index*11+Floor*13+Column*19+70)%7 < 2;
            Box({CX,S*1090,Z},{191,19,194},Lit ? Accent*.42f : Steel,Lit ? TEXT("Glow") : TEXT("Glass"));
            Box({CX,S*1079,Z},{6,6,198},Coal);
            Box({CX,S*1075,Z-102},{210,52,10},Slate);
        }
    }
    Stops[Index].Location = FVector(X,S*1840,13);
    if (Index<4)
    {
        auto* Body=MeridianPeople::Spawn(this,People[Index],Stops[Index].Location);
        if (Body) Body->SetRelativeRotation(FRotator(0,-S*90,0));
        Stops[Index].Body=Body;
    }
}

void AMeridianCity::BuildStreet()
{
    Stops = {
        {TEXT("Foundry  /  Mara Voss"), TEXT("The lease is signed. We need a night crew and a first investor."), TEXT("Work one shift  from $725  +4 rep"), TEXT("Fund tonight's venture  $600 to $2500")},
        {TEXT("Bank  /  Ellis Vale"), TEXT("One credit line at a time. We need 56 rep and heat at or below 26."), TEXT("Borrow $2300  /  owe $2530 plus 5% each close"), TEXT("Repay outstanding balance")},
        {TEXT("Night Window  /  Ivo Rook"), TEXT("Clients pay extra for discretion. The market remembers."), TEXT("Private shift  from $1150  +17 heat  -7 rep"), TEXT("Disclose the work  -$425  -20 heat  +8 rep")},
        {TEXT("Dispatch  /  Pax Mercer"), TEXT("My manifests give me a pretty good view of tomorrow."), TEXT("Get the closing forecast"), TEXT("Sort freight  from $725  +4 rep")},
        {TEXT("Auction House"), TEXT("Crownline units earn $350 on every close. Limit three."), TEXT("Buy a rental  -$2800"), TEXT("Upgrade an owned unit  -$400  +2 rep")},
        {TEXT("Crownline Tower"), TEXT("Residents need help moving in. We also have units for sale."), TEXT("Move furniture  from $725  +4 rep"), TEXT("Buy a rental  -$2800")},
        {TEXT("Form & Grain"), TEXT("We can make those rooms move-in ready."), TEXT("Upgrade an owned unit  -$400  +2 rep"), TEXT("Fit kitchens  from $725  +4 rep")},
        {TEXT("Meridian Exchange"), TEXT("The bell settles your venture, rent and interest."), TEXT("Get the closing forecast"), TEXT("Fund tonight's venture  $600 to $2500")}
    };
    Box({4500,0,-40},{16000,9000,80},Slate,TEXT("Concrete"),true);
    for (int Tile=0;Tile<16;++Tile)
        Box({-3000.+1000*Tile,0,0},{1000,1100,4},Pearl,TEXT("Asphalt"),true);
    for (int Stripe=0;Stripe<50;++Stripe)
        Box({-3400.+320*Stripe,0,2.6},{172,12,1},Amber);

    for (int Side : {-1,1})
    {
        Box({4500,Side*2050.,6},{16000,3000,12},Pearl,TEXT("Concrete"),true);
        Box({4500,Side*550.,6},{16000,22,14},Pearl,TEXT("Concrete"),true);
        Box({4500,Side*3530.,90},{16000,28,180},Steel,TEXT("Flat"),true);
        Box({4500+Side*7950.,0,110},{50,9000,220},Steel,TEXT("Flat"),true);
        for (int I=0;I<4;++I)
            Store(2*I+(Side>0 ? 1 : 0),Side,1300+2210*I);
        for (int Lamp=0;Lamp<6;++Lamp)
        {
            const float X=240+2210*Lamp;
            Box({X,Side*585.,236},{16,16,450},Coal,TEXT("Flat"),true);
            Box({X,Side*492.,455},{32,202,12},Steel);
            Box({X,Side*406.,442},{30,57,12},Pearl,TEXT("Glow"));
            Light({X,Side*408.,407},Lamp%2 ? Pearl : Amber,3600,1170);
            // Utility details and public seating.
            Box({X,Side*578.,13},{128,41,4},Coal);
            for (int Bar=-5;Bar<=5;++Bar) Box({X+Bar*10.,Side*578.,16},{4,40,2},Slate);
            Box({X,Side*988.,65},{260,67,100},Steel,TEXT("Flat"),true);
            for (int Slat=0;Slat<5;++Slat) Box({X,Side*(962.+Slat*13.),120},{261,11,8},Amber*.45f);
            Box({X+108,Side*842.,43},{49,49,62},Coal,TEXT("Flat"),true);
            Box({X+108,Side*842.,78},{52,52,10},Slate);
        }
        for (int Block=0;Block<12;++Block)
        {
            const float H=2150+((Block*13+Side*3+30)%9)*720;
            const float X=-4500+Block*1850;
            Box({X,Side*4600.,H/2},{1500,1400,H},Steel,TEXT("Brick"));
            for (int Row=0;Row<12;++Row)
                Box({X,Side*3890.,H-180.-Row*156.},{1380,15,66},
                    Row%5 ? Coal : Amber*.4f,Row%5 ? TEXT("Glass") : TEXT("Glow"));
        }
        BuildCar(Side,Side<0 ? -880 : 1060,false);
        BuildCar(Side,550+Side*3240,true);
        BuildCar(Side,6950+Side*3240,true);
    }
}

void AMeridianCity::BuildVisitors()
{
    const FString Names[]={TEXT("Nia"),TEXT("Sol"),TEXT("Edie"),TEXT("Rafi"),TEXT("Kit"),TEXT("Lou"),TEXT("Bea"),TEXT("Amir")};
    const int Targets[]={0,7,4,5,6,3,2,1};
    const TCHAR* Lines[]={
        TEXT("Could you take these rolls to the crew at the Foundry?"),
        TEXT("My short screens at the Exchange. They still need the subtitles."),
        TEXT("Can you leave this family photo at the auction desk?"),
        TEXT("There's a violin waiting to go home to Crownline."),
        TEXT("Form & Grain needs these samples before they cut the order."),
        TEXT("Can you get this manifest back to Dispatch?"),
        TEXT("Night Window kept my flowers dry. Take them these lilies?"),
        TEXT("The bank is expecting this ramp estimate for the ferry.")
    };
    for (int I=0;I<8;++I)
    {
        const int D=Targets[I];
        const FVector Feet(166.+I*1170.,I%2 ? 747. : -747.,13.);
        const auto Id=Names[I].ToLower();
        auto* Body=MeridianPeople::Spawn(this,Id,Feet);
        if (Body) Body->SetRelativeRotation(FRotator(0,180,0));
        Stops.Add({Names[I],Lines[I],TEXT("Deliver to ")+Stops[D].Label+TEXT("  +1 rep"),TEXT("Maybe later"),Feet,D,Body});
        Routes.Add(Feet);
    }
}

void AMeridianCity::BuildCar(int32 Side, float X, bool Moving)
{
    const int Direction=Side;
    auto* Body=Part<USceneComponent>(this,RootComponent,{X,Side*(Moving?211.:435.),3});
    Body->SetRelativeRotation(FRotator(0,Direction>0 ? 0 : 180,0));
    if (Moving) Cars.Add(Body);
    auto Panel=[&](FVector At,FVector Dim,FLinearColor Tint,bool Solid=false)
    {
        auto* Mesh=Part<UStaticMeshComponent>(this,Body,At);
        Mesh->SetStaticMesh(Cube);
        Mesh->SetRelativeScale3D(Dim/100.);
        Mesh->SetCollisionProfileName(Solid && !Moving ? TEXT("BlockAll") : TEXT("NoCollision"));
        auto* Paint=UMaterialInstanceDynamic::Create(Shape,this);
        Paint->SetVectorParameterValue(TEXT("Color"),Tint);
        Mesh->SetMaterial(0,Paint);
    };
    const auto Paint=Side>0 ? FLinearColor(.14f,.26f,.29f) : FLinearColor(.48f,.12f,.045f);
    Panel({0,0,57},{424,176,66},Paint,true);
    auto* Glass=Part<UStaticMeshComponent>(this,Body,{-22,0,114});
    Glass->SetStaticMesh(Cube);
    Glass->SetRelativeScale3D(FVector(2.26,1.56,.53));
    Glass->SetCollisionProfileName(Moving ? TEXT("NoCollision") : TEXT("BlockAll"));
    Glass->SetMaterial(0,Batch(TEXT("Glass"),Steel,false)->GetMaterial(0));
    Panel({73,0,98},{36,146,16},Coal);
    Panel({0,0,98},{98,21,24},Coal);
    Panel({-22,0,143},{222,165,8},Paint);
    Panel({198,0,36},{37,178,13},Steel);
    for (int S : {-1,1})
    {
        Panel({0,S*79.,116},{9,9,55},Steel);
        for (int Pillar : {-1,1}) Panel({-22.+Pillar*113,S*79.,116},{9,9,55},Paint);
        Panel({-18,S*38.,111},{16,53,37},Slate);
        Panel({-18,S*38.,132},{14,27,11},Slate);
        Panel({-101,S*38.,108},{18,64,36},Slate);
        Panel({215,S*61.,70},{7,49,16},Pearl);
        Panel({-214,S*61.,70},{7,42,16},FLinearColor::Red);
        for (int Axis : {-1,1})
        {
            for (int Ring=0;Ring<2;++Ring)
            {
                auto* Wheel=Part<UStaticMeshComponent>(this,Body,{139.*Axis,S*(85.+Ring*11.),32});
                Wheel->SetStaticMesh(Cylinder);
                Wheel->SetRelativeRotation(FRotator(0,0,90));
                Wheel->SetRelativeScale3D(Ring ? FVector(.4,.4,.025) : FVector(.64,.64,.22));
                Wheel->SetCollisionProfileName(TEXT("NoCollision"));
                Wheel->SetMaterial(0,Batch(TEXT("Flat"),Ring ? Steel : FLinearColor(.009f,.01f,.015f),false)->GetMaterial(0));
            }
        }
    }
    auto* Beam=Part<USpotLightComponent>(this,Body,{224,0,69});
    Beam->SetRelativeRotation(FRotator(-6,0,0));
    Beam->SetIntensityUnits(ELightUnits::Lumens);
    Beam->SetIntensity(2600);
    Beam->SetAttenuationRadius(1950);
    Beam->SetOuterConeAngle(24);
    Beam->SetInnerConeAngle(11);
    Beam->SetCastShadows(false);
}

void AMeridianCity::AnimateTraffic(float Seconds, FVector Viewer)
{
    for (auto& Car : Cars)
    {
        auto At=Car->GetRelativeLocation();
        const float Dir=At.Y>0 ? 1.f : -1.f;
        const float Ahead=(Viewer.X-At.X)*Dir;
        const bool Yield=FMath::Abs(Viewer.Y-At.Y)<172 && Ahead>0 && Ahead<435;
        if (!Yield) At.X+=Dir*715*Seconds;
        if (At.X>StreetEnd) At.X=StreetStart;
        if (At.X<StreetStart) At.X=StreetEnd;
        Car->SetRelativeLocation(At);
    }
}

void AMeridianCity::BuildAtmosphere()
{
    Part<USkyAtmosphereComponent>(this,RootComponent,FVector::ZeroVector);
    Sun=Part<UDirectionalLightComponent>(this,RootComponent,{0,0,5000});
    Sun->SetAtmosphereSunLight(true);
    Sun->SetLightSourceAngle(2.3f);
    Sky=Part<USkyLightComponent>(this,RootComponent,FVector::ZeroVector);
    Sky->SetRealTimeCaptureEnabled(true);
    Sky->SetIntensity(.8f);
    Fog=Part<UExponentialHeightFogComponent>(this,RootComponent,FVector::ZeroVector);
    Fog->SetVolumetricFog(true);
    Fog->SetVolumetricFogScatteringDistribution(.57f);
    Rain=Batch(TEXT("Rain"),FLinearColor(.32f,.45f,.52f),false);
    FRandomStream Random(241);
    for (int I=0;I<580;++I)
        Drops.Emplace(FRotator(0,0,8),FVector(Random.FRandRange(-1000,1000),Random.FRandRange(-1000,1000),Random.FRandRange(0,1000)),FVector(.002,.002,.152));
    Rain->AddInstances(Drops,false,false,false);
    Weather();
    AnimateWeather(0,FVector::ZeroVector);
}

void AMeridianCity::Weather()
{
    WeatherClock=0;
    bRain=!bRain;
    Fog->SetFogDensity(bRain ? .045f : .016f);
    Rain->SetVisibility(bRain);
    if (Asphalt) Asphalt->SetScalarParameterValue(TEXT("Wetness"),bRain ? .8f : .15f);
}

void AMeridianCity::AnimateWeather(float Seconds, FVector Viewer)
{
    WeatherClock+=Seconds;
    if (WeatherClock>=91) Weather();
    const float Dusk=.5f+.5f*FMath::Sin(Clock*.018f);
    Sun->SetRelativeRotation(FRotator(-16.f+19.f*Dusk,37.f+Clock*.045f,0));
    Sun->SetIntensity((bRain ? 5.f : 9.f)*(1.04f-Dusk));
    Sun->SetLightColor(FLinearColor(1,.83f-Dusk*.37f,.71f-Dusk*.51f));
    if (!bRain) return;
    const bool UnderRoof=FMath::Abs(Viewer.Y)>1090 && FMath::Abs(Viewer.Y)<2600 &&
        FMath::Abs(FMath::GridSnap(Viewer.X-1300.,2210.) - (Viewer.X-1300.))<910.;
    Rain->SetVisibility(!UnderRoof);
    if (UnderRoof) return;
    for (auto& Drop : Drops)
    {
        FVector L=Drop.GetLocation();
        L.Z=FMath::Fmod(L.Z+1000.-Seconds*1460.,1000.);
        Drop.SetLocation(L);
    }
    Rain->SetRelativeLocation(FVector(Viewer.X,Viewer.Y,0));
    Rain->BatchUpdateInstancesTransforms(0,Drops,false,true,true);
}

void AMeridianCity::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    const auto* Player=UGameplayStatics::GetPlayerPawn(this,0);
    if (!Player || Stops.Num()!=16) return;
    const float Seconds=FMath::Min(DeltaSeconds,.1f);
    Clock+=Seconds;
    MessageTime-=Seconds;
    const auto Viewer=Player->GetActorLocation();
    AnimateWeather(Seconds,Viewer);
    AnimateTraffic(Seconds,Viewer);
    Nearest=-1;
    double Best=262;
    for (int I=0;I<Stops.Num();++I)
    {
        auto& Stop=Stops[I];
        const FVector Toward=Viewer-Stop.Location;
        const double Distance=Toward.Size2D();
        if (Distance<Best)
        {
            Best=Distance;
            Nearest=I;
        }
        if (Ledger.Task==I && Distance<285 && Ledger.Deliver(I))
        {
            Show(TEXT("Delivery complete   /   +1 rep"));
            Save();
        }
        const bool Walking=I>=8 && Distance>340 && Speaking!=I;
        if (Walking)
        {
            const int SlotIndex=I-8;
            const auto Center=Routes[SlotIndex];
            const float Travel=FMath::Fmod(Clock*115+SlotIndex*41+320,1280.f);
            const float Aim=Travel<640 ? Travel-320 : 960-Travel;
            Stop.Location.X=FMath::FInterpConstantTo(static_cast<float>(Stop.Location.X),static_cast<float>(Center.X)+Aim,Seconds,115.f);
        }
        if (Stop.Body)
        {
            Stop.Body->SetRelativeLocation(Stop.Location);
            const float Yaw=Walking ? (FMath::Fmod(Clock*115+(I-8)*41+320,1280.f)<640 ? 0 : 180) :
                (Distance<340 ? Toward.Rotation().Yaw : (Stop.Location.Y>0 ? -90 : 90));
            Stop.Body->SetRelativeRotation(FMath::RInterpTo(Stop.Body->GetRelativeRotation(),FRotator(0,Yaw,0),Seconds,7));
            if (Distance<2600) MeridianPeople::Pose(Stop.Body,Clock,Speaking==I,Walking);
        }
    }
    if (Speaking>=0 && Speaking!=Nearest) Speaking=-1;
}
