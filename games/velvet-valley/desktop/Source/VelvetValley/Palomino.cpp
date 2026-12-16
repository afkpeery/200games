#include "Valley.h"
#include "ValleyArt.h"
#include "Script.h"
#include "Camera/CameraComponent.h"
#include "Components/BoxComponent.h"
#include "CollisionShape.h"
#include "Materials/Material.h"
#include "Components/CapsuleComponent.h"
#include "Components/SpotLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "ProceduralMeshComponent.h"

using namespace ValleyArt;

namespace
{
struct FPanel
{
    double X, Width, Bottom, Shoulder, Top;
};

// Extrude individually rounded fenders, the trunk and the long hood through
// the body stations. The wheelbase matches the handling code in Story.h.
void Coachwork(UProceduralMeshComponent* Surface,UMaterialInterface* Paint)
{
    constexpr FPanel Sections[]={
        {-247,83,42,73,85},{-229,91,33,84,94},{-197,97,29,88,97},
        {-152,100,27,91,98},{-104,99,24,87,91},{-48,96,22,84,89},
        {51,96,22,84,89},{115,99,24,85,88},{145,100,29,84,89},
        {190,98,32,81,86},{231,93,38,76,82},{247,84,42,71,75}
    };
    TArray<FVector> Vertices, Normals;
    TArray<FVector2D> UV;
    TArray<int32> Indices;
    const TArray<FColor> Colors;
    const TArray<FProcMeshTangent> Tangents;
    constexpr int Count=12;
    for (const auto& Ring : Sections)
    {
        const double Y=Ring.Width, Lo=Ring.Bottom, Hi=Ring.Shoulder, Cap=Ring.Top;
        const FVector2D Shape[Count]={
            {-Y*.80,Lo},{-Y*.97,Lo+9},{-Y,Hi-11},{-Y*.99,Hi-3},{-Y*.92,Hi+2},{-Y*.67,Cap},
            {Y*.67,Cap},{Y*.92,Hi+2},{Y*.99,Hi-3},{Y,Hi-11},{Y*.97,Lo+9},{Y*.8,Lo}
        };
        const int Row=Vertices.Num();
        for (int I=0;I<Count;++I)
        {
            Vertices.Emplace(Ring.X,Shape[I].X,Shape[I].Y);
            const auto Edge=Shape[(I+1)%Count]-Shape[(I+Count-1)%Count];
            Normals.Add(FVector(0,-Edge.Y,Edge.X).GetSafeNormal());
            UV.Emplace((Ring.X+247.)/494.,I/static_cast<double>(Count));
            if (!Row) continue;
            const int A=Row+I, B=Row+(I+1)%Count;
            Indices.Append({A-Count,B-Count,B,A-Count,B,A});
        }
    }
    const int Last=Vertices.Num()-Count;
    for (int I=1;I<Count-1;++I)
        Indices.Append({0,I+1,I,Last,Last+I,Last+I+1});
    Surface->CreateMeshSection(0,Vertices,Indices,Normals,UV,Colors,Tangents,false);
    Surface->SetMaterial(0,Paint);
}

bool OccupiedByCar(Valley::Point Center,double Facing,Valley::Point Obstacle)
{
    const Valley::Point Axis=Valley::Coupe::Forward(Facing);
    const auto Delta=Obstacle-Center;
    return std::abs(Axis.X*Delta.X+Axis.Y*Delta.Y)<502. &&
           std::abs(-Axis.Y*Delta.X+Axis.X*Delta.Y)<213.;
}
}

USceneComponent* AValleyCity::MotorCar(FVector At,float Yaw,FLinearColor Color,bool Hero)
{
    auto* Group=Attach<USceneComponent>(this,RootComponent,At);
    Group->SetRelativeRotation(FRotator(0,Yaw,0));
    const auto Piece=[&](USceneComponent* Parent,UStaticMesh* Mesh,FVector P,FVector Dim,
                         UMaterialInterface* Surface,FRotator Turn=FRotator::ZeroRotator)
    {
        auto* Object=Attach<UStaticMeshComponent>(this,Parent,P);
        Object->SetStaticMesh(Mesh);
        Object->SetRelativeScale3D(Dim*.01);
        Object->SetRelativeRotation(Turn);
        Object->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Object->SetMaterial(0,Surface);
        return Object;
    };
    auto* Enamel=Material(TEXT("Enamel"),Color);
    if (Hero)
    {
        Finish=UMaterialInstanceDynamic::Create(Enamel->GetMaterial(),this);
        Finish->SetVectorParameterValue(TEXT("Color"),Color);
        Enamel=Finish;
        Parked=Attach<UBoxComponent>(this,Group,{0,0,77});
        Parked->SetBoxExtent({246,98,68});
        Parked->SetCollisionProfileName(TEXT("BlockAll"));
    }
    auto* Chrome=Material(TEXT("Chrome"),Silver);
    auto* Trim=Material(TEXT("Flat"),Ink);
    auto* Window=Material(TEXT("Glass"),Denim);
    auto* LampFace=Material(TEXT("Glow"),Flax);
    auto* Stop=Material(TEXT("Glow"),Rose);
    auto* Vinyl=Material(TEXT("Flat"),Copper);
    auto* Shell=Attach<UProceduralMeshComponent>(this,Group,FVector::ZeroVector);
    Shell->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Coachwork(Shell,Enamel);

    // Sloped front and rear windshields, hard top and sculpted bumpers.
    Piece(Group,Cube,{-27,0,140},{176,166,10},Hero ? Material(TEXT("Enamel"),Flax) : Enamel);
    Piece(Group,Cube,{-27,0,134},{180,169,4},Chrome);
    Piece(Group,Cube,{91,0,111},{85,159,4},Window,FRotator(-34,0,0));
    Piece(Group,Cube,{-144,0,112},{75,157,4},Window,FRotator(35,0,0));
    Piece(Group,Cube,{246,0,51},{22,184,13},Chrome);
    Piece(Group,Cube,{-245,0,51},{19,186,15},Chrome);
    Piece(Group,Cube,{248,0,66},{8,107,24},Trim);
    Piece(Group,Cube,{-249,0,77},{6,71,20},Chrome);
    for (int Side : {-1,1})
    {
        Piece(Group,Cube,{-21,Side*82.,111},{207,3,48},Window);
        Piece(Group,Cube,{91,Side*82.,111},{87,6,7},Chrome,FRotator(-34,0,0));
        Piece(Group,Cube,{-141,Side*82.,111},{75,13,14},Enamel,FRotator(35,0,0));
        Piece(Group,Cube,{-54,Side*82.,111},{8,6,52},Trim);
        Piece(Group,Cube,{-12,Side*97.,72},{253,3,4},Chrome);
        Piece(Group,Cube,{-37,Side*98.,80},{25,3,4},Chrome);
        Piece(Group,Cube,{-248,Side*65.,73},{9,45,13},Stop);
        Piece(Group,Cylinder,{247,Side*77.,66},{19,19,12},LampFace,FRotator(90,0,0));
        if (Hero)
        {
            Piece(Group,Cylinder,{247,Side*56.,66},{16,16,11},LampFace,FRotator(90,0,0));
            Piece(Group,Cube,{66,Side*102.,98},{12,18,10},Chrome);
            Piece(Group,Cube,{-15,Side*39.,109},{16,55,40},Vinyl,FRotator(-8,0,0));
            Piece(Group,Cube,{-20,Side*39.,132},{11,34,11},Vinyl);
            Piece(Group,Cube,{-96,Side*39.,99},{14,62,30},Vinyl);
            auto* Headlight=Attach<USpotLightComponent>(this,Group,{262,Side*72.,67});
            Headlight->SetRelativeRotation(FRotator(-5,Side*4,0));
            Headlight->SetIntensityUnits(ELightUnits::Lumens);
            Headlight->SetIntensity(3200);
            Headlight->SetAttenuationRadius(2990);
            Headlight->SetOuterConeAngle(22);
            Headlight->SetInnerConeAngle(12);
            Headlight->SetLightColor(Flax);
            Headlight->SetCastShadows(false);
        }
        for (int Axle : {1,-1})
        {
            auto* Wheel=Attach<USceneComponent>(this,Group,{147.5*Axle,Side*94.,34});
            if (Hero) Wheels.Add(Wheel);
            const FRotator Upright(0,0,90);
            Piece(Wheel,Cylinder,{0,0,0},{68,68,24},Trim,Upright);
            Piece(Wheel,Cylinder,{0,Side*12.,0},{46,46,2},Chrome,Upright);
            if (Hero)
            {
                Piece(Wheel,Cylinder,{0,Side*14.,0},{32,32,3},Trim,Upright);
                for (int Spoke=0;Spoke<5;++Spoke)
                    Piece(Wheel,Cube,{0,Side*16.,0},{39,2,3},Chrome,FRotator(Spoke*36,0,0));
                Piece(Wheel,Cylinder,{0,Side*17.,0},{12,12,4},Chrome,Upright);
            }
        }
    }
    if (Hero)
    {
        Piece(Group,Cube,{72,0,97},{34,159,17},Trim);
        Piece(Group,Cylinder,{52,-37,109},{35,35,4},Trim,FRotator(75,0,0));
        Piece(Group,Cube,{45,-37,106},{5,26,4},Chrome);
        for (int I=-6;I<=6;++I) Piece(Group,Cube,{254,I*7.,66},{4,2,20},Chrome);
        Piece(Group,Cube,{-253,0,74},{4,34,16},Material(TEXT("Enamel"),Amber));
    }
    return Group;
}

void AValleyCity::BuildTraffic()
{
    Coupe=MotorCar(World(Palomino.Position,3),0,Valley::Paints[Progress.Style[4]],true);
    FRandomStream Random(1972);
    for (int I=0;I<15;++I)
    {
        const bool North=(I%2)==0;
        const double Sign=I%3 ? 1. : -1.;
        const double Lane=(I%5-2.)*12000.+Sign*(North ? 364. : -364.);
        const double Along=-28900.+I*3720.;
        const FVector Heading=North ? FVector(Sign,0,0) : FVector(0,Sign,0);
        auto* Root=MotorCar(North ? FVector(Along,Lane,3) : FVector(Lane,Along,3),
                            Heading.Rotation().Yaw,Valley::Paints[I%6],false);
        Cars.Add({Root,Heading,Random.FRandRange(710,1190)});
    }
}

void AValleyCity::UpdateCarTransform()
{
    Coupe->SetRelativeLocationAndRotation(World(Palomino.Position,3),FRotator(0,FMath::RadiansToDegrees(Palomino.Heading),0));
    const double Spin=FMath::RadiansToDegrees(-Palomino.Travel/34.);
    for (int I=0;I<Wheels.Num();++I)
        Wheels[I]->SetRelativeRotation(FRotator(Spin,I%2 ? 0. : FMath::RadiansToDegrees(Palomino.Steer),0));
}

void AValleyCity::Traffic(float Seconds)
{
    const FVector Driver=World(Palomino.Position);
    for (auto& Car : Cars)
    {
        auto Position=Car.Root->GetRelativeLocation();
        const bool North=Car.Direction.X!=0;
        const double Along=North ? Position.X : Position.Y;
        const double Intersection=std::remainder(Along,12000.)*(North ? Car.Direction.X : Car.Direction.Y);
        const bool Red=bNorthRed==North;
        const bool Stop=Red && Intersection<-1230. && Intersection>-1430.;
        auto InWay=[&](FVector Obstacle,double Length,double Width)
        {
            const FVector D=Obstacle-Position;
            const double Ahead=FVector::DotProduct(D,Car.Direction);
            const double Across=FMath::Abs(D.X*Car.Direction.Y-D.Y*Car.Direction.X);
            return Ahead>0 && Ahead<Length && Across<Width;
        };
        bool Blocked=Stop || InWay(Driver,882,318) || InWay(LastSafe,640,179);
        for (const auto& Other : Cars)
            if (Other.Root!=Car.Root && InWay(Other.Root->GetRelativeLocation(),651,204)) Blocked=true;
        if (!Blocked)
        {
            Position+=Car.Direction*Car.Speed*Seconds;
            if (FMath::Abs(Position.X)>30900 || FMath::Abs(Position.Y)>30900) Position-=Car.Direction*61750.;
            Car.Root->SetRelativeLocation(Position);
        }
        const bool Visible=FVector::DistSquared2D(Position,LastSafe)<18000.*18000.;
        if (Visible!=Car.Root->IsVisible()) Car.Root->SetVisibility(Visible,true);
    }
}

void AValleyCity::StepVehicle(AValleyDriver* Lead,float Seconds)
{
    const bool Contact=Palomino.Drive(Seconds,Lead->Pedal,Lead->Wheel,Lead->bBraking,[&](auto At,double Facing)
    {
        for (const auto& Car : Cars)
            if (OccupiedByCar(At,Facing,ToPoint(Car.Root->GetRelativeLocation()))) return true;
        return false;
    });
    UpdateCarTransform();
    Lead->SetActorLocationAndRotation(World(Palomino.Position,97),Coupe->GetComponentRotation());
    if (Contact && NoticeTime<=0) Show(TEXT("Reverse a little and turn back onto the street."));
}

void AValleyCity::SwitchRide(AValleyDriver* Lead)
{
    if (Locked()) return;
    if (Lead->bRiding)
    {
        if (!Palomino.Parked()) { Show(TEXT("Brake before stepping out.")); return; }
        for (int Side : {-1,1})
        {
            const auto DoorPoint=Palomino.Door(Side);
            const FVector Exit=World(DoorPoint,116);
            bool Clear=true;
            for (const auto& Car : Cars)
                if (OccupiedByCar(ToPoint(Car.Root->GetRelativeLocation()),Car.Root->GetRelativeRotation().Yaw*Valley::Pi/180.,DoorPoint))
                    Clear=false;
            if (!Clear || GetWorld()->OverlapBlockingTestByChannel(Exit,FQuat::Identity,ECC_Pawn,FCollisionShape::MakeCapsule(40,92))) continue;
            Palomino.Speed=0;
            Lead->SetRiding(false,Exit);
            Parked->SetCollisionProfileName(TEXT("BlockAll"));
            Parked->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
            Show(TEXT("On foot. Follow the gold marker and talk with E."));
            return;
        }
        Show(TEXT("Both doors are blocked. Move the car a little."));
        return;
    }
    if (Inside>=0 || !Palomino.Nearby(ToPoint(Lead->GetActorLocation())))
    {
        Show(TEXT("Walk over to the Palomino first. It's marked on the map."));
        return;
    }
    if (Lead->GetCharacterMovement()->IsFalling() || Lead->bIsCrouched) { Show(TEXT("Stand beside the coupe.")); return; }
    Parked->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Lead->SetRiding(true,World(Palomino.Position,97));
    Show(TEXT("1972 Palomino    /    W S accelerate or reverse    Space brakes"));
}
