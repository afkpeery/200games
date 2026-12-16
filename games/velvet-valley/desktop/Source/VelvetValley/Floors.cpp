#include "Valley.h"
#include "ValleyArt.h"
#include "SatinScript.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/SpotLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Materials/MaterialInstanceDynamic.h"

using namespace ValleyArt;

void AValleyCity::BuildFloors(int32 Place)
{
    const int Sign=Valley::Lots[Place].Side;
    const FLinearColor Champagne(.89f,.54f,.24f);
    const FLinearColor Teal(.045f,.162f,.173f);
    const FLinearColor Plum(.28f,.024f,.088f);
    const FLinearColor Walnut(.193f,.077f,.037f);
    const FLinearColor Indigo(.12f,.10f,.35f);
    const FLinearColor Brass(.86f,.46f,.09f);
    const FLinearColor Tones[]={Plum,Teal,Sage,Denim,Copper,Sage,Maroon};
    const FLinearColor Trims[]={Rose,Mint,Amber,Amber,Pool,Mint,Rose};
    for (int FloorNo=1;FloorNo<=Satin::TopFloor(Place);++FloorNo)
    {
        const double H=Satin::Base(FloorNo);
        const auto Tone=FloorNo==3 ? Teal : Tones[Place];
        const auto Trim=FloorNo==3 ? Mint : Trims[Place];
        auto At=[=](double X,double Y,double Z) { return Local(Place,X,Y,H+Z); };
        auto Tile=[&](double X,double Y,double Z,FVector Size,FLinearColor Color,
                      const TCHAR* FinishType=TEXT("Flat"),bool Solid=false)
        {
            Box(At(X,Y,Z),Size,Color,FinishType,Solid);
        };
        auto Drum=[&](double X,double Y,double Z,double Diameter,double Height,FLinearColor Color,
                      const TCHAR* FinishType=TEXT("Flat"),bool Solid=false)
        {
            Primitive(Cylinder,At(X,Y,Z),{Diameter,Diameter,Height},FRotator::ZeroRotator,Color,FinishType,Solid);
        };
        auto Plaque=[&](double X,double Y,double Z,FString Text,float Size,FLinearColor Color)
        {
            Neon(At(X,Y,Z),-90*Sign,Text,Size,Color);
        };

        // Paired steel lift doors face into each room. Q/Z at the glowing mat.
        Tile(-440,41,145,{272,31,272},Ink);
        for (int Side : {-1,1})
        {
            Tile(-440+Side*61,58,144,{118,6,259},Silver,TEXT("Chrome"));
            Tile(-440+Side*132,64,145,{7,8,272},Mint,TEXT("Glow"));
        }
        Tile(-440,52,300,{275,14,43},Ink);
        Neon(At(-440,62,300),90*Sign,FString::Printf(TEXT("LIFT   /   %dF"),FloorNo),30,Mint);
        Tile(-440,220,8.45,{270,230,.6},Denim);
        Tile(-440,320,9,{268,7,1},Mint,TEXT("Glow"));
        const auto* Route=FloorNo==1 ? Satin::Room(Place,2) :
                          FloorNo==3 ? TEXT("2F   SATIN ROOM") : Place==0 ? TEXT("3F   GREEN ROOM") : TEXT("1F   LOBBY");
        Tile(-732,47,175,{268,15,125},Teal);
        Neon(At(-732,58,198),90*Sign,Route,18,Flax);
        Neon(At(-732,58,151),90*Sign,FloorNo==1 ? TEXT("Q   UP") :
             Place==0 && FloorNo==2 ? TEXT("Q   UP    /    Z   DOWN") : TEXT("Z   DOWN"),18,Mint);
        if (FloorNo==1)
        {
            if (Place==0)
            {
                Tile(585,-41,168,{596,11,106},Ink);
                Plaque(585,-49,189,TEXT("2F   THE SATIN ROOM"),36,Rose);
                Plaque(585,-49,146,TEXT("3F   GREEN ROOM"),27,Mint);
            }
            continue;
        }

        // The exterior and the traversable interior occupy the same world space.
        Tile(0,790,4,{2200,1580,8},Flax,TEXT("Concrete"),true);
        Tile(0,1575,230,{2200,35,460},Tone,TEXT("Plaster"),true);
        Tile(0,784,460,{2310,1670,45},Flax,TEXT("Concrete"),true);
        Tile(0,780,528,{2230,1640,96},Tone,TEXT("Plaster"));
        Tile(0,0,77,{2200,34,154},Tone,TEXT("Plaster"),true);
        Tile(0,0,234,{2200,12,162},Teal,TEXT("Glass"),true);
        Tile(0,0,385,{2200,34,145},Tone,TEXT("Plaster"),true);
        for (int Post=-5;Post<=5;++Post)
            Tile(Post*217,0,234,{15,49,168},Ink);
        Tile(0,-18,326,{2200,10,5},Trim,TEXT("Glow"));
        Tile(0,-20,397,{1310,15,85},Ink);
        Plaque(0,-29,397,Satin::Room(Place,FloorNo),54,Trim);
        for (int Side : {-1,1})
        {
            Tile(Side*1090,790,230,{36,1580,460},Tone,TEXT("Plaster"),true);
            Tile(Side*1066,790,88,{14,1570,159},Walnut);
            for (int Panel=0;Panel<14;++Panel)
                Tile(Side*1054,56+Panel*111,89,{13,7,155},Champagne);
            Tile(Side*1054,790,168,{23,1570,8},Brass,TEXT("Chrome"));
            Tile(Side*1060,790,395,{18,1570,8},Trim,TEXT("Glow"));
            for (int Position=0;Position<3;++Position)
            {
                const double Row=359.+Position*451.;
                Tile(Side*1040,Row,263,{58,62,84},Brass,TEXT("Chrome"));
                Primitive(Sphere,At(Side*1006,Row,264),{61,48,64},FRotator::ZeroRotator,
                          Flax,TEXT("Glow"),false);
            }
        }
        Lamp(At(0,575,354),FloorNo==2 && Place==0 ? Rose : Flax,4350,1565);
        Lamp(At(0,1220,340),FloorNo==2 && Place==0 ? Pool : Champagne,3800,1340);

        if (Place==0 && FloorNo==2)
        {
            // Blackout drapes keep the street's sunlight off the performers.
            for (int Fold=-7;Fold<=11;++Fold)
                Drum(211.+Fold*62.,26,225,78,409,Fold%2 ? Plum : Maroon*.56f);
            Tile(316,78,237,{820,9,74},Ink);
            Neon(At(316,85,235),90*Sign,TEXT("THE SATIN ROOM   /   ADULT REVUE"),31,Champagne);
            // Padded stage skirt, warm footlights, pleated velvet and an illuminated proscenium.
            Tile(0,1237,36,{1322,549,56},Plum,TEXT("Flat"),true);
            Tile(0,1237,64,{1334,556,6},Walnut,TEXT("Enamel"));
            Tile(0,958,52,{1330,8,5},Rose,TEXT("Glow"));
            for (int I=-12;I<=12;++I)
            {
                Tile(I*51,951,32,{7,12,48},Brass,TEXT("Chrome"));
                Primitive(Sphere,At(I*51,962,67),{13,17,14},FRotator::ZeroRotator,Amber,TEXT("Glow"),false);
            }
            for (int I=-28;I<=28;++I)
                Drum(I*36,1514,218,56,422,I%2 ? Plum : Maroon*.48f);
            Tile(0,1475,360,{999,12,84},Ink);
            Plaque(0,1466,359,TEXT("T H E   S A T I N   R O O M"),43,Champagne);
            Tile(0,1160,416,{1430,38,34},Ink);
            for (int Side : {-1,1})
            {
                Tile(Side*682,1237,214,{48,570,400},Maroon,TEXT("Plaster"),true);
                Tile(Side*682,948,227,{15,13,406},Amber,TEXT("Glow"));
                // Crescent of booths with a cocktail table, brass stem and glassware.
                for (int Index=0;Index<3;++Index)
                {
                    const double Depth=396.+Index*347.;
                    Tile(Side*949,Depth,55,{145,255,90},Plum,TEXT("Flat"),true);
                    Tile(Side*985,Depth,103,{61,259,122},Maroon);
                    Drum(Side*811,Depth,48,24,76,Brass,TEXT("Chrome"));
                    Drum(Side*811,Depth,91,112,11,Walnut,TEXT("Enamel"),true);
                    Drum(Side*805,Depth+17,111,15,31,Flax,TEXT("Glass"));
                    Drum(Side*817,Depth-21,110,16,29,Flax,TEXT("Glass"));
                }
                auto* Light=Attach<USpotLightComponent>(this,RootComponent,At(Side*279,789,406));
                Light->SetWorldRotation((At(0,1194,113)-Light->GetComponentLocation()).Rotation());
                Light->SetIntensityUnits(ELightUnits::Lumens);
                Light->SetAttenuationRadius(1200);
                Light->SetOuterConeAngle(32);
                Light->SetInnerConeAngle(18);
                Light->SetIntensity(2100);
                Light->SetLightColor(Side>0 ? Flax : Pool);
                Light->SetCastShadows(false);
                StageLights.Add(Light);
                // Working floor fans. The third cue accelerates the blades on stage.
                const auto Mount=At(Side*494,1360,148);
                Primitive(Cylinder,Mount+FVector(0,Sign*12,0),{147,147,24},FRotator(0,0,90),Ink,TEXT("Flat"),false);
                auto* Hub=Attach<USceneComponent>(this,RootComponent,Mount);
                for (int I=0;I<3;++I)
                {
                    auto* Blade=Attach<UStaticMeshComponent>(this,Hub,{0,0,0});
                    Blade->SetStaticMesh(Cube);
                    Blade->SetRelativeScale3D({1.29,.05,.16});
                    Blade->SetRelativeRotation(FRotator(I*60,0,0));
                    Blade->SetCollisionEnabled(ECollisionEnabled::NoCollision);
                    Blade->SetMaterial(0,Material(TEXT("Chrome"),Silver));
                }
                StageFans.Add(Hub);
            }
            // Small chrome facets turn across the stage lights independently of the lamps.
            Drum(-336,1314,402,5,71,Silver,TEXT("Chrome"));
            MirrorBall=Attach<USceneComponent>(this,RootComponent,At(-336,1314,324));
            auto* Core=Attach<UStaticMeshComponent>(this,MirrorBall,FVector::ZeroVector);
            Core->SetStaticMesh(Sphere);
            Core->SetRelativeScale3D(FVector(.999));
            Core->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            Core->SetMaterial(0,Material(TEXT("Chrome"),Silver));
            for (int Ring=-3;Ring<=3;++Ring)
            {
                const double Latitude=Ring*21.;
                const int Facets=16-2*FMath::Abs(Ring);
                for (int Sector=0;Sector<Facets;++Sector)
                {
                    const FRotator Out(Latitude,(Sector+.5*(Ring%2))*360./Facets,0.);
                    auto* Facet=Attach<UStaticMeshComponent>(this,MirrorBall,Out.Vector()*50.);
                    Facet->SetStaticMesh(Cube);
                    Facet->SetRelativeScale3D({.019,Ring==3 || Ring==-3 ? .135 : .173,.173});
                    Facet->SetRelativeRotation(Out);
                    Facet->SetCollisionEnabled(ECollisionEnabled::NoCollision);
                    Facet->SetCastShadow(false);
                    Facet->SetMaterial(0,Material(TEXT("Chrome"),Sector%3 ? Silver : Flax));
                }
            }
            // Physical cue console. The stage faces the player.
            Tile(0,204,64,{324,116,112},Ink,TEXT("Flat"),true);
            Tile(0,204,125,{335,126,14},Copper,TEXT("Enamel"),true);
            for (int I=-8;I<=8;++I)
            {
                Tile(I*17,202,135,{4,74,4},Ink);
                Tile(I*17,180+(I+9)%4*12,142,{11,15,14},I<0 ? Rose : Mint,TEXT("Glow"));
            }
            Neon(At(0,265,83),90*Sign,TEXT("H   /   CUE DESK"),28,Mint);
            const FVector View=At(159,654,188);
            ShowCamera=GetWorld()->SpawnActor<ACameraActor>(View,(At(0,1194,161)-View).Rotation());
            if (ShowCamera) ShowCamera->GetCameraComponent()->SetFieldOfView(59.f);
            const FVector Seat=At(8,925,218);
            TalkCamera=GetWorld()->SpawnActor<ACameraActor>(Seat,(At(0,1194,206)-Seat).Rotation());
            if (TalkCamera) TalkCamera->GetCameraComponent()->SetFieldOfView(45.f);
            SoloCamera=GetWorld()->SpawnActor<ACameraActor>(View,(At(0,1194,166)-View).Rotation());
            if (SoloCamera) SoloCamera->GetCameraComponent()->SetFieldOfView(60.f);
        }
        else if (Place==0 || Place==6)
        {
            // Dressing mirrors and a wardrobe rail.
            for (int Index=-1;Index<=1;++Index)
            {
                const double U=Index*587.;
                Tile(U,1418,62,{511,185,103},Walnut,TEXT("Flat"),true);
                Tile(U,1418,123,{530,191,17},Flax,TEXT("Enamel"));
                Tile(U,1513,238,{457,22,225},Brass,TEXT("Chrome"));
                Tile(U,1497,238,{423,15,191},Silver,TEXT("Chrome"));
                for (int I=-4;I<=4;++I)
                    Primitive(Sphere,At(U+54*I,1480,341),{22,18,22},FRotator::ZeroRotator,Flax,TEXT("Glow"),false);
                for (int I=0;I<5;++I) Drum(U-164+41*I,1391,150,19,37,Trim,TEXT("Enamel"));
                Drum(U,1193,49,86,82,Walnut,TEXT("Flat"),true);
                Drum(U,1193,97,95,17,Plum);
            }
            for (int I=-3;I<=3;++I)
            {
                Tile(888,638+I*88,227,{5,8,53},Brass,TEXT("Chrome"));
                Primitive(Sphere,At(888,638+I*88,159),{71,60,123},FRotator::ZeroRotator,
                          I%2 ? Plum : Indigo,TEXT("Flat"),false);
            }
            Tile(888,638,252,{12,618,12},Silver,TEXT("Chrome"));
            Tile(0,677,9,{980,540,2},Sage);
        }
        else if (Place==1 || Place==4)
        {
            Tile(0,1237,62,{1500,159,108},Walnut,TEXT("Flat"),true);
            Tile(0,1237,123,{1516,173,14},Ink,TEXT("Enamel"));
            for (int I=-2;I<=2;++I)
            {
                const double X=I*284.;
                Drum(X,1237,147,129,32,Silver,TEXT("Chrome"));
                Drum(X,1237,165,47,6,Ink);
                Tile(X,1483,238,{233,56,181},Ink);
                Tile(X,1451,238,{216,8,159},I%2 ? Flax : Pool,TEXT("Glow"));
                for (int Hole=-4;Hole<=4;++Hole)
                    Tile(X+Hole*22,1445,302,{11,4,15},Ink);
            }
            Tile(-920,711,145,{161,540,270},Denim,TEXT("Plaster"),true);
            for (int I=-3;I<=3;++I) Drum(-914,712+I*71,297,68,34,Silver,TEXT("Chrome"));
        }
        else if (Place==2)
        {
            Tile(-617,1241,59,{576,484,103},Walnut,TEXT("Flat"),true);
            Tile(-617,1241,113,{566,479,42},Flax);
            Tile(-617,1179,140,{565,343,19},Pool);
            Tile(-617,1410,152,{404,99,42},Flax);
            Tile(427,1342,74,{715,230,131},Walnut,TEXT("Flat"),true);
            Tile(408,1351,213,{447,71,179},Ink);
            for (int I : {-1,1})
            {
                Primitive(Cylinder,At(408+I*105,1302,226),{141,141,32},FRotator(0,0,90),Silver,TEXT("Chrome"),false);
                Primitive(Cylinder,At(408+I*105,1283,226),{42,42,11},FRotator(0,0,90),Ink,TEXT("Flat"),false);
            }
            Plaque(-608,1548,262,TEXT("SUITE 12"),49,Flax);
        }
        else if (Place==3)
        {
            for (int I=-3;I<=3;++I)
            {
                const double X=I*244.;
                Drum(X,1336,117,13,214,Silver,TEXT("Chrome"));
                Primitive(Cylinder,At(X,1336,269),{152,152,168},FRotator(0,0,90),Ink,TEXT("Enamel"),false);
                Primitive(Cylinder,At(X,1248,269),{122,122,11},FRotator(0,0,90),
                          I%3 ? (I%2 ? Amber : Pool) : Rose,TEXT("Glow"),false);
            }
        }
        else
        {
            for (int I=-5;I<=5;++I) for (int Drawer=0;Drawer<5;++Drawer)
            {
                const double X=175.*I, Z=52.+Drawer*84.;
                Tile(X,1435,Z,{168,185,81},Sage,TEXT("Enamel"),true);
                Tile(X,1337,Z,{75,14,21},Flax);
                Tile(X,1323,Z-21,{61,7,7},Brass,TEXT("Chrome"));
            }
            Tile(0,652,61,{742,211,107},Walnut,TEXT("Flat"),true);
            for (int I=-3;I<=3;++I) Tile(I*94,651,135,{65,95,40},Flax);
        }
    }
}
