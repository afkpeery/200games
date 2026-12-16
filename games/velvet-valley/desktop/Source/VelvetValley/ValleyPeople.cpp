#include "ValleyPeople.h"
#include "Satin.h"

#include "Engine/Texture2D.h"
#include "Engine/World.h"
#include "CollisionQueryParams.h"
#include "GameFramework/Actor.h"
#include "Kismet/KismetRenderingLibrary.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/MemoryReader.h"
#include <cmath>

namespace
{
    constexpr int32 PartCount = 6;
    constexpr float Roughness[PartCount] = { .84f, .52f, .24f, .58f, .78f, .56f };

    FVector ReadPoint(FMemoryReader& Reader)
    {
        float X = 0, Y = 0, Z = 0;
        Reader << X << Y << Z;
        return FVector(X, Y, Z);
    }

    UTexture2D* LoadResidentTexture(UObject* Context, const FString& Path)
    {
        // Dynamic material instances retain their own strong texture references.
        static TMap<FString, TWeakObjectPtr<UTexture2D>> Cache;
        TWeakObjectPtr<UTexture2D>& Entry = Cache.FindOrAdd(Path);
        if (!Entry.IsValid())
        {
            Entry = UKismetRenderingLibrary::ImportFileAsTexture2D(Context, Path);
        }
        return Entry.Get();
    }
}

UValleyResidentMesh::UValleyResidentMesh(const FObjectInitializer& ObjectInitializer)
    : Super(ObjectInitializer)
{
}

bool UValleyResidentMesh::ReadResident(const FString& Id)
{
    const FString Directory = FPaths::ProjectContentDir() / TEXT("Valley/People");
    TArray<uint8> Bytes;
    if (Id.IsEmpty() || FPaths::GetCleanFilename(Id) != Id ||
        !FFileHelper::LoadFileToArray(Bytes, *(Directory / (Id + TEXT(".rig")))) ||
        Bytes.Num() < 184 || FMemory::Memcmp(Bytes.GetData(), "MRP2", 4) != 0)
    {
        return false;
    }

    FMemoryReader Reader(Bytes, true);
    Reader.Seek(4);
    for (FVector& Pivot : Pivots) Pivot = ReadPoint(Reader);
    bStageWardrobe=Id.StartsWith(TEXT("satin_"));
    Phase = float(GetTypeHash(Id) % 1024) * .006135923f;
    Parts.SetNum(PartCount);
    UMaterialInterface* Surface = LoadObject<UMaterialInterface>(
        nullptr, TEXT("/Game/Materials/M_Resident.M_Resident"));
    UMaterialInterface* SkinMaterial = LoadObject<UMaterialInterface>(
        nullptr, TEXT("/Game/Materials/M_Skin.M_Skin"));
    UMaterialInterface* StageMaterial = bStageWardrobe ? LoadObject<UMaterialInterface>(
        nullptr, TEXT("/Game/Materials/M_SatinStage.M_SatinStage")) : nullptr;
    // A first editor run can precede material generation. Keep the geometry visible.
    UMaterialInterface* VertexPreview = nullptr;
    const TArray<FProcMeshTangent> Tangents;
    for (int32 Section = 0; Section < PartCount; ++Section)
    {
        if (Reader.TotalSize() - Reader.Tell() < 72) return false;
        ANSICHAR Filename[65] = {};
        Reader.Serialize(Filename, 64);
        const FString MapName(ANSI_TO_TCHAR(Filename));
        int32 Count = 0, NumIndices = 0;
        Reader << Count << NumIndices;
        if (Count <= 0 || Count >= 65536 || NumIndices <= 0 || NumIndices >= 500000 ||
            NumIndices % 3 || MapName.IsEmpty() || FPaths::GetCleanFilename(MapName) != MapName ||
            Reader.TotalSize() - Reader.Tell() < 44 * Count + 2 * NumIndices)
        {
            return false;
        }

        if (Section == 0) bSkirt = MapName == TEXT("female_elegantsuit01.jpg");
        FValleyBodyPart& Part = Parts[Section];
        Part.RestPositions.SetNumUninitialized(Count);
        Part.RestNormals.SetNumUninitialized(Count);
        Part.Skin.SetNumUninitialized(Count);
        TArray<FVector2D> UV;
        UV.SetNumUninitialized(Count);
        for (int32 I = 0; I < Count; ++I)
        {
            Part.RestPositions[I] = ReadPoint(Reader);
            Part.RestNormals[I] = ReadPoint(Reader);
            float U = 0, V = 0;
            Reader << U << V;
            UV[I] = FVector2D(U, V);
        }
        static_assert(sizeof(FValleyInfluence) == 8);
        Reader.Serialize(Part.Skin.GetData(), Count * sizeof(FValleyInfluence));
        for (const FValleyInfluence& Influence : Part.Skin)
        {
            for (uint8 Bone : Influence.Joints) if (Bone >= 15) return false;
        }
        Part.Positions = Part.RestPositions;
        Part.Normals = Part.RestNormals;
        TArray<FColor> Colors;
        Colors.Reserve(Count);
        for (int32 I = 0; I < Count; ++I)
        {
            uint8 RGBA[4];
            Reader.Serialize(RGBA, 4);
            Colors.Emplace(RGBA[0], RGBA[1], RGBA[2], RGBA[3]);
        }
        TArray<int32> Triangles;
        Triangles.Reserve(NumIndices);
        for (int32 I = 0; I < NumIndices; ++I)
        {
            uint16 Index = 0;
            Reader << Index;
            if (Index >= Count) return false;
            Triangles.Add(Index);
        }

        CreateMeshSection(Section, Part.Positions, Triangles, Part.Normals, UV, Colors, Tangents, false);
        if (Surface)
        {
            if (UTexture2D* Map = LoadResidentTexture(this, Directory / MapName))
            {
                UMaterialInterface* Base = Section==5 && SkinMaterial ? SkinMaterial :
                                           Section<=1 && StageMaterial ? StageMaterial : Surface;
                UMaterialInstanceDynamic* Instance = UMaterialInstanceDynamic::Create(Base, this);
                Instance->SetTextureParameterValue(TEXT("BaseMap"), Map);
                if (Section<=1 && StageMaterial)
                    if (auto* FinishMap=LoadResidentTexture(this,Directory/(Id+TEXT("_finish.png"))))
                        Instance->SetTextureParameterValue(TEXT("StageFinish"),FinishMap);
                Instance->SetScalarParameterValue(TEXT("SurfaceRoughness"), bStageWardrobe && Section<=1 ?
                    (Section==0 ? .37f : .42f) : Roughness[Section]);
                SetMaterial(Section, Instance);
                continue;
            }
        }
        if (!VertexPreview)
        {
            VertexPreview = LoadObject<UMaterialInterface>(nullptr,
                TEXT("/Engine/EngineDebugMaterials/VertexColorViewMode_ColorOnly.VertexColorViewMode_ColorOnly"));
        }
        if (VertexPreview) SetMaterial(Section, VertexPreview);
    }
    for (int Side=0;Side<2;++Side)
    {
        const FVector Ankle=Pivots[8+Side*6];
        Outsoles[Side].Build([&](double Sin,double Cos)
        {
            double Depth=0.;
            for (const FVector& V : Parts[1].RestPositions)
                if ((V.Y>0.)==(Side!=0))
                    Depth=FMath::Max(Depth,(Ankle.X-V.X)*Sin+(Ankle.Z-V.Z)*Cos);
            return Depth;
        });
    }
    return !Reader.IsError() && Reader.AtEnd();
}

void UValleyResidentMesh::Dye(int32 Section, FLinearColor Tone)
{
    if (auto* Material=Cast<UMaterialInstanceDynamic>(GetMaterial(Section)))
        Material->SetVectorParameterValue(TEXT("Tint"),Tone);
}

void UValleyResidentMesh::ResetSteps()
{
    Gait.Reset();
    LastUpdate=-1.f;
    PelvisDrop=0.f;
}

void UValleyResidentMesh::Animate(float Seconds, bool bTalking, float Speed,
                                  bool bCrouched, bool bAirborne, bool bPlayer)
{
    if (ShowArtist!=INDEX_NONE)
    {
        if (ShowArtist==Satin::Ruby && bFansBuilt)
            for (int32 I=0;I<3;++I) SetMeshSectionVisible(PartCount+I,false);
        ShowArtist=INDEX_NONE;
        ResetSteps();
    }
    const float Elapsed=Seconds-LastUpdate;
    const bool Busy=bTalking || Gait.Active() || Speed>3.f || bAirborne;
    if (!bPlayer && Elapsed>=0.f && Elapsed<(Busy ? .016f : .085f)) return;
    if (Elapsed==0.f) return;
    LastUpdate=Seconds;
    const FVector Root=GetComponentLocation();
    const double Heading=GetComponentRotation().Yaw;
    const ValleyMotion::XY At{Root.X,Root.Y};
    const ValleyMotion::XY Rest[2]={{Pivots[8].X,Pivots[8].Y},{Pivots[14].X,Pivots[14].Y}};
    const auto& Pose=Gait.Update(Elapsed,At,Heading,Rest,(Pivots[6].Z-Pivots[8].Z)/83.,bCrouched,bAirborne);
    const double Delta=FMath::Clamp<double>(Elapsed,.0001,.125);
    // Extend the legs on descent, before restoring ground contact.
    const double TuckWeight=bAirborne ? Pose.Flight*ValleyMotion::Smooth((GetOwner()->GetVelocity().Z+410.)/350.) : 0.;
    TalkAmount=ValleyMotion::Follow(TalkAmount,bTalking ? 1. : 0.,9.,Delta);
    const float Beat=Seconds+Phase;
    const float Nod=TalkAmount*FMath::Sin(Beat*5.1f);
    const FVector Breath(0.,0.,.35*FMath::Sin(Beat*2.1f));

    FTransform Bones[15];
    auto Joint=[&](int32 Index,const FVector& Pivot,const FQuat& Rotation)
    {
        Bones[Index]=FTransform(Rotation,Pivot-Rotation.RotateVector(Pivots[Index]));
    };
    const FQuat Pelvis=FRotator(0.,-Pose.Twist,0.).Quaternion();
    const FVector Shift(-6.*Pose.Crouch,Pose.Sway,0.);
    FVector Targets[2];
    FQuat Soles[2];
    double Required=0.;
    for (int Side=0;Side<2;++Side)
    {
        const int Hip=6+Side*6;
        const auto& Foot=Pose.Shoes[Side];
        const auto Roll=Outsoles[Side].At(Foot.Pitch);
        const auto Offset=(Foot.Anchor-At+ValleyMotion::XY{Roll.Forward,0.}.Rotate(Foot.Yaw)).Rotate(-Heading);
        double Ground=0.;
        if (bPlayer && !bAirborne)
        {
            const FVector Probe(Foot.Anchor.X,Foot.Anchor.Y,Root.Z);
            FHitResult Surface;
            FCollisionQueryParams Query;
            Query.AddIgnoredActor(GetOwner());
            if (GetWorld()->LineTraceSingleByChannel(Surface,Probe+FVector(0.,0.,37.),
                Probe-FVector(0.,0.,45.),ECC_Visibility,Query) && Surface.ImpactNormal.Z>.62)
            {
                Ground=FMath::Clamp(Surface.ImpactPoint.Z-Root.Z,-37.,33.);
            }
        }
        const FVector Contact(Offset.X,Offset.Y,Ground+Foot.Lift+Roll.Height);
        const FVector Tuck=Pivots[Hip+2]+FVector(Side ? 12. : -9.,0.,Side ? 31. : 21.);
        Targets[Side]=Contact+(Tuck-Contact)*TuckWeight;
        Soles[Side]=FRotator(Foot.Pitch-TuckWeight*12.,ValleyMotion::Wrap(Foot.Yaw-Heading),0.).Quaternion();
        const FVector Pivot=Pivots[0]+Shift+Pelvis.RotateVector(Pivots[Hip]-Pivots[0]);
        const double Reach=(Pivots[Hip+1]-Pivots[Hip]).Size()+(Pivots[Hip+2]-Pivots[Hip+1]).Size();
        Required=FMath::Max(Required,ValleyMotion::RequiredDrop(Reach,
            (Pivot-Targets[Side]).SizeSquared2D(),Pivot.Z,Targets[Side].Z));
    }

    // Allow the pelvis to yield on a curb or a long step. Recovery is slower
    // than compression, so the planted ankle never has to chase the hips.
    const double Goal=FMath::Max(Required,Pose.Bob+34.*Pose.Crouch);
    PelvisDrop=FMath::Clamp(FMath::Max(Required,ValleyMotion::Follow(PelvisDrop,Goal,17.,Delta)),0.,44.);
    Joint(0,Pivots[0]+Shift-FVector(0.,0.,PelvisDrop),Pelvis);
    Joint(1,Bones[0].TransformPosition(Pivots[1])+Breath,
          FRotator(Pose.Lean-15.*Pose.Crouch,Pose.Twist+Pose.Look*.33,Pose.Bank).Quaternion());
    Joint(2,Bones[1].TransformPosition(Pivots[2]),FRotator(
          1.4f*FMath::Sin(Beat*1.8f)+Nod*4.f,
          Pose.Look+(1.f-TalkAmount)*(1.-Pose.Activity)*9.*FMath::Sin(Beat*.65f),Pose.Bank*.41).Quaternion());

    for (int Side=0;Side<2;++Side)
    {
        const int Arm=3+Side*6;
        const double Swing=(Side ? 1. : -1.)*Pose.Arm;
        const double Forearm=Pose.Run*43.+Pose.Flight*32.+(Side ? 0. : TalkAmount*(44.+12.*FMath::Sin(Beat*3.1f)));
        Joint(Arm,Bones[1].TransformPosition(Pivots[Arm]),
              FRotator(Swing,Pose.Twist,Pose.Bank*.6).Quaternion());
        Joint(Arm+1,Bones[Arm].TransformPosition(Pivots[Arm+1]),
              FRotator(Swing+Forearm,Pose.Twist,Pose.Bank*.6).Quaternion());
        Bones[Arm+2]=Bones[Arm+1];

        // Solve in the three-dimensional plane through the hip, ankle and
        // forward knee pole. The ankle has its own independent foot rotation.
        const int Hip=Arm+3;
        const FVector Start=Bones[0].TransformPosition(Pivots[Hip]);
        const FVector Thigh=Pivots[Hip+1]-Pivots[Hip];
        const FVector Shin=Pivots[Hip+2]-Pivots[Hip+1];
        const double A=Thigh.Size(),B=Shin.Size();
        const FVector Toward=Targets[Side]-Start;
        const double D=FMath::Clamp(Toward.Size(),FMath::Abs(A-B)+.01,A+B-.01);
        const FVector Axis=Toward.GetSafeNormal();
        const FVector Pole(1.,Side ? .09 : -.09,0.);
        const FVector Across=(Pole-Axis*FVector::DotProduct(Pole,Axis)).GetSafeNormal();
        const double Along=(D*D+A*A-B*B)/(2.*D);
        const FVector Knee=Axis*Along+Across*FMath::Sqrt(FMath::Max(0.,A*A-Along*Along));
        const FVector End=Axis*D;
        Joint(Hip,Start,FQuat::FindBetweenNormals(Thigh.GetSafeNormal(),Knee.GetSafeNormal()));
        Joint(Hip+1,Start+Knee,FQuat::FindBetweenNormals(Shin.GetSafeNormal(),(End-Knee).GetSafeNormal()));
        Joint(Hip+2,Start+End,Soles[Side]);
    }
    SkinPose(Bones);
}

void UValleyResidentMesh::SkinPose(const FTransform* Bones)
{
    const TArray<FVector2D> SameUV;
    const TArray<FColor> SameColors;
    const TArray<FProcMeshTangent> SameTangents;
    for (int32 S = 0; S < Parts.Num(); ++S)
    {
        FValleyBodyPart& Part = Parts[S];
        const bool bGrip = (ShowArtist == Satin::Ruby || ShowArtist == Satin::Kit) && S == (bStageWardrobe ? 0 : 5);
        const auto& Positions = bGrip ? GripPositions : Part.RestPositions;
        const auto& Normals = bGrip ? GripNormals : Part.RestNormals;
        for (int32 I = 0; I < Part.RestPositions.Num(); ++I)
        {
            const FValleyInfluence& Skin = Part.Skin[I];
            FVector Position = FVector::ZeroVector, Normal = FVector::ZeroVector;
            for (int32 K = 0; K < 4; ++K)
            {
                if (!Skin.Weights[K]) continue;
                const double Weight = Skin.Weights[K] / 255.;
                const FTransform& Bone = Bones[Skin.Joints[K]];
                Position += Bone.TransformPosition(Positions[I]) * Weight;
                Normal += Bone.TransformVectorNoScale(Normals[I]) * Weight;
            }
            if (S==1 && ShowArtist==INDEX_NONE)
            {
                // Preserve the shape of rigid soles. Blend back to the original
                // calf weights above the ankle for soft boot uppers.
                const int32 Ankle=Positions[I].Y>0. ? 14 : 8;
                const double Rigid=ValleyMotion::Smooth((Pivots[Ankle].Z+5.-Positions[I].Z)/6.);
                Position+=(Bones[Ankle].TransformPosition(Positions[I])-Position)*Rigid;
                Normal+=(Bones[Ankle].TransformVectorNoScale(Normals[I])-Normal)*Rigid;
            }
            // The formal skirt spans both legs. Let the hem drape across
            // the thighs during kicks instead of following one knee at a time.
            if (S == 0 && ShowArtist != INDEX_NONE && bSkirt && Positions[I].Z<Pivots[6].Z-1.)
            {
                const FVector& V = Positions[I];
                const double Fit = FMath::Clamp((Pivots[6].Z-1.-V.Z)/10.,0.,1.);
                const double Side = FMath::Clamp(.5+V.Y/13.,0.,1.);
                const FVector Cloth = V+FVector((V.X-2.)*.39, V.Y*.17, -5.);
                const FVector Hem = Bones[6].TransformPosition(Cloth)*(1.-Side) + Bones[12].TransformPosition(Cloth)*Side;
                Position += (Hem-Position)*Fit;
                const FVector Draped = Bones[6].TransformVectorNoScale(Normals[I])*(1.-Side)
                                     + Bones[12].TransformVectorNoScale(Normals[I])*Side;
                Normal += (Draped-Normal)*Fit;
            }
            Part.Positions[I] = Position;
            Part.Normals[I] = Normal.GetSafeNormal();
        }
        UpdateMeshSection(S, Part.Positions, Part.Normals, SameUV, SameColors, SameTangents);
    }
}

USceneComponent* ValleyPeople::Spawn(AActor* Owner, const FString& Id, FVector Feet)
{
    if (!Owner || !Owner->GetRootComponent()) return nullptr;
    auto* Resident = NewObject<UValleyResidentMesh>(Owner);
    Resident->SetupAttachment(Owner->GetRootComponent());
    Resident->SetRelativeLocation(Feet);
    Resident->SetMobility(EComponentMobility::Movable);
    Resident->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Resident->SetCanEverAffectNavigation(false);
    Resident->SetCastShadow(true);
    if (!Resident->ReadResident(Id))
    {
        UE_LOG(LogTemp, Warning, TEXT("Missing or invalid Valley character %s"), *Id);
        Resident->DestroyComponent();
        return nullptr;
    }
    Owner->AddInstanceComponent(Resident);
    Resident->RegisterComponent();
    return Resident;
}

void ValleyPeople::Pose(USceneComponent* Person, float Seconds, bool Talking, bool bWalking)
{
    if (auto* Resident = Cast<UValleyResidentMesh>(Person)) Resident->Animate(Seconds, Talking, bWalking ? 115.f : 0.f);
}

// Phase and target generation is independent of the renderer. Distances are in
// centimeters, joint rotations in degrees. Only the unweighted foot moves.
namespace ValleyDance
{
    constexpr double Pi = 3.141592653589793;
    using Satin::Tempo;

    struct Limb
    {
        double Step, Out, Lift, Toe, Turn;
        double Forward, Lateral, High, Reach, Wrist;
        double FanTilt = 0., Spread = 0., FanYaw = 0.;
    };

    struct Pose
    {
        double Shift, Drop, Twist, Tilt, Lean, Look, Nod;
        Limb Sides[2];
    };

    Pose Sample(double Seconds, int Artist, double Energy)
    {
        const double T = Seconds * Tempo[Artist] * Pi / 60.;
        const double Power = .64 + .36 * Energy;
        const double Pulse = .5 - .5 * std::cos(2. * T);
        const double Phrase = std::sin(.25 * T);
        const double Time = Artist == Satin::Ruby ? .5 * T : T;
        const double Weight = std::sin(Time);
        Pose P{};
        // Counterbalance the free foot. The supporting knee absorbs each beat.
        P.Shift = -Weight * Power * (Artist == Satin::Ruby ? 7. : 6.);
        P.Drop = 2.4 + (1.-Pulse) * Power * (Artist == Satin::Pearl ? 3.6 : 2.6);
        P.Twist = Power * (Artist == Satin::Kit ? -15. * Weight : 12. * std::cos(Time));
        P.Tilt = Power * (Artist == Satin::Ruby ? 4. * Phrase : 5. * Weight);
        P.Lean = Artist == Satin::Pearl ? -5. + 4. * std::cos(2.*T) : -2. * Pulse;
        P.Look = (Artist == Satin::Pearl ? -11. : 16.) * Phrase;
        P.Nod = (Artist == Satin::Ruby ? 3. * std::sin(T) : 4. * std::cos(2.*T)) * Power;
        for (int I=0; I<2; ++I)
        {
            const double S = I ? 1. : -1.;
            const double Free = S*Weight > 0 ? Weight*Weight : 0.;
            const double Step = Free * Power;
            Limb& L = P.Sides[I];
            if (Artist == Satin::Ruby)
            {
                // Ruby opens a pair of fans in an eight-count sweep. Opposed
                // arcs meet overhead, then separate into a low side flourish.
                const double Sweep = .5 + .5 * std::sin(.25*T + S*.95);
                const double Ripple = std::cos(T + S*.78);
                L.Step = 13. * Step * Phrase;
                L.Out = S * 8. * Step;
                L.Lift = 7. * Step;
                L.Toe = -10. * Step;
                L.Turn = S * 21. * Step;
                L.Forward = .54 + .2*Ripple;
                L.Lateral = S * (.72 + .15*std::sin(T));
                L.High = (-.83 + 2.25*Sweep + .1*Ripple)*Power;
                L.Reach = .79 + .16 * Sweep;
                L.Wrist = S * 10. * Ripple;
                L.FanTilt = S * (94. - 78.*Sweep + 9.*Ripple);
                L.Spread = 18. + (46.+10.*Energy)*(.5+.5*std::cos(T*.5+S*.82));
                L.FanYaw = S * (11. * std::sin(2.*T) + 15.*Phrase);
            }
            else if (Artist == Satin::Pearl)
            {
                // Pearl's four-count Charleston alternates a forward kick and
                // a bent-knee back step, with the opposite arm driving forward.
                const double Kick = std::cos(.5*T-(I ? .25 : .75)*Pi);
                L.Step = Step * (6.+25.*Kick);
                L.Out = S * 4. * Step;
                L.Lift = Step * (8.+5.*Kick*Kick);
                L.Toe = Step * (23.*Kick - 4.);
                L.Turn = S * 18.*Step;
                L.Forward = .65 - .7*S*Weight;
                L.Lateral = S * (.55 + .12*std::cos(T));
                L.High = -.65 + .30*std::sin(2.*T) + .24*Phrase;
                L.Reach = .65 + .26*(1.-S*Weight)*.5;
                L.Wrist = 15.*std::cos(2.*T+S*.65);
            }
            else
            {
                // Kit alternates diagonal points and low returns, changing the
                // lead arm every two beats. The free heel turns on the pickup.
                const double Lead = .5 + .5*std::tanh(2.55*S*std::sin(.5*T));
                const double Point = std::tanh(1.53*std::sin(T+.48));
                L.Step = Step * (4.+12.*std::cos(T*.5));
                L.Out = S * 18.*Step;
                L.Lift = Step * (8.+4.*Pulse);
                L.Toe = 12.*Step*Point;
                L.Turn = S * 30.*Step;
                L.Forward = .61 + .26*Lead;
                L.Lateral = S * (.12 + .76*Lead);
                L.High = -.81 + Lead * (.98 + 1.36*Point*Power);
                L.Reach = .52 + .47*Lead;
                L.Wrist = S * 6. * Point;
            }
        }
        return P;
    }
}

void UValleyResidentMesh::PrepareHands()
{
    // The lightweight skeleton ends at the wrist. Pre-bend the fingers in
    // wrist space once per act, leaving the shared skin and clothing untouched.
    const FValleyBodyPart& Hands = Parts[bStageWardrobe ? 0 : 5];
    GripPositions = Hands.RestPositions;
    GripNormals = Hands.RestNormals;
    for (int32 I=0; I<GripPositions.Num(); ++I)
    {
        const auto& Weights = Hands.Skin[I];
        for (int32 K=0; K<4; ++K)
        {
            const int32 Hand = Weights.Joints[K];
            if ((Hand != 5 && Hand != 11) || Weights.Weights[K]<220) continue;
            const double In = Hand==5 ? 1. : -1.;
            const double Scale = (Pivots[Hand]-Pivots[Hand-1]).Size()/22.;
            const FVector V = (GripPositions[I]-Pivots[Hand])/Scale;
            const double Depth = -V.Z-9.;
            if (Depth <= 0.) break;
            // Plane through the web of the index finger in local hand space.
            if (ShowArtist == Satin::Kit && V.X+.48*V.Y*In+.39*(V.Z+12.) > 6.) break;
            const double Radius = ShowArtist == Satin::Ruby ? 3.9 : 3.05;
            const double Bend = Depth/Radius;
            GripPositions[I] += FVector(0., In*Radius*(1.-FMath::Cos(Bend)), Depth-Radius*FMath::Sin(Bend))*Scale;
            GripNormals[I] = FQuat(FVector::ForwardVector,In*Bend).RotateVector(GripNormals[I]);
            break;
        }
    }
}

void FValleyFanSurface::Quad(const FVector& A, const FVector& B, const FVector& C, const FVector& D)
{
    const int32 First = Positions.Num();
    const FVector Normal = FVector::CrossProduct(C-A, B-A).GetSafeNormal();
    Positions.Add(A);
    Positions.Add(B);
    Positions.Add(C);
    Positions.Add(D);
    for (int32 I=0; I<4; ++I) Normals.Add(Normal);
    for (int32 Corner : {0,1,2,0,2,3}) Indices.Add(First+Corner);
}

void UValleyResidentMesh::BuildFan(const FVector& Grip, double Roll, double Spread, double Yaw)
{
    // Each leaf has a real fold. Its depth, opening angle and world-space
    // specular highlight change as Ruby opens the fan around its brass pin.
    const FQuat Facing(FVector::UpVector, FMath::DegreesToRadians(Yaw));
    const FVector Across = Facing.RotateVector(FVector::RightVector);
    const FVector Out = Facing.RotateVector(FVector::ForwardVector);
    auto At = [&](double Degrees, double Radius, double Depth)
    {
        const double Angle = FMath::DegreesToRadians(Roll+Degrees);
        return Grip + (Across*FMath::Sin(Angle)+FVector::UpVector*FMath::Cos(Angle))*Radius + Out*Depth;
    };
    constexpr int32 Folds = 12;
    const double Width = Spread/Folds;
    const double Depth = 2.15 - Spread*.012;
    for (int32 I=0; I<2*Folds; ++I)
    {
        const double A = Width*(I-Folds);
        const double B = A+Width;
        const double RA = I%2 ? 40. : 42.;
        const double RB = I%2 ? 42. : 40.;
        const double DA = I%2 ? -Depth : Depth;
        const double DB = -DA;
        Fans[I%2].Quad(At(A,9.,DA*.22),At(A,RA,DA),At(B,RB,DB),At(B,9.,DB*.22));
        // Follow each pleat on both decorative bands to keep the trim attached.
        for (double Fraction : {.66,.95})
        {
            const double Band = Fraction==.66 ? .016 : .051;
            auto Edge = [&](double Angle, double Radius, double Offset, double Alpha)
            {
                return At(Angle,Radius*Alpha,.12+Offset*Alpha);
            };
            Fans[2].Quad(Edge(A,RA,DA,Fraction),Edge(A,RA,DA,Fraction+Band),
                         Edge(B,RB,DB,Fraction+Band),Edge(B,RB,DB,Fraction));
        }
    }
    for (int32 I=-Folds; I<=Folds; I+=2)
    {
        const double A = I*Width;
        const double Radius = FMath::Abs(I)==Folds ? 42.5 : 16.;
        const double Tip = .17+Depth*Radius/42.;
        Fans[2].Quad(At(A-2.,.9,.18),At(A-.52,Radius,Tip),At(A+.52,Radius,Tip),At(A+2.,.9,.18));
    }
    Fans[2].Quad(At(-11.,-8.,.06),At(11.,3.,.06),At(-11.,3.,.06),At(11.,-8.,.06));
    for (int32 I=0; I<12; ++I)
    {
        const double A = I*30.;
        Fans[2].Quad(At(A,.35,.67),At(A,2.1,.45),At(A+30.,2.1,.45),At(A+30.,.35,.67));
    }
}

void UValleyResidentMesh::UpdateFans()
{
    const TArray<FVector2D> UV;
    const TArray<FProcMeshTangent> Tangents;
    const TArray<FColor> Colors;
    UMaterialInterface* Surface = nullptr;
    if (!bFansBuilt)
    {
        Surface = LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Materials/M_Enamel.M_Enamel"));
        if (!Surface)
            Surface = LoadObject<UMaterialInterface>(nullptr,TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    }
    for (int32 I=0; I<3; ++I)
    {
        FValleyFanSurface& Mesh = Fans[I];
        const int32 Section = PartCount+I;
        if (!bFansBuilt)
        {
            CreateMeshSection(Section,Mesh.Positions,Mesh.Indices,Mesh.Normals,UV,Colors,Tangents,false);
            if (Surface)
            {
                const FLinearColor DyeColors[] = {
                    {.71f,.016f,.061f}, {.26f,.003f,.029f}, {.98f,.57f,.105f}};
                auto* Material=UMaterialInstanceDynamic::Create(Surface,this);
                Material->SetVectorParameterValue(TEXT("Color"),DyeColors[I]);
                SetMaterial(Section, Material);
            }
        }
        else
        {
            UpdateMeshSection(Section,Mesh.Positions,Mesh.Normals,UV,Colors,Tangents);
        }
        Mesh.Positions.Reset();
        Mesh.Normals.Reset();
        Mesh.Indices.Reset();
    }
    bFansBuilt = true;
}

void UValleyResidentMesh::Perform(float Seconds, int32 Artist, float Energy)
{
    if (Artist < Satin::Ruby || Artist > Satin::Kit || Energy<0.f || !FMath::IsFinite(Energy) || !FMath::IsFinite(Seconds))
    {
        Animate(FMath::IsFinite(Seconds) ? Seconds : 0.f,false,0.f);
        return;
    }
    const float TargetEnergy = FMath::Clamp(Energy,0.f,1.f);
    if (Artist != ShowArtist)
    {
        if (bFansBuilt)
            for (int32 I=0; I<3; ++I) SetMeshSectionVisible(PartCount+I, Artist == Satin::Ruby);
        ShowArtist = Artist;
        ShowEnergy = TargetEnergy;
        if (Artist == Satin::Ruby || Artist == Satin::Kit) PrepareHands();
        TalkAmount=0.f;
        Gait.Reset();
    }
    else
    {
        const float Delta = Seconds-LastUpdate;
        if (Delta>=0.f && Delta<.015f) return;
        // Ease the audience cue response without shifting the musical clock.
        ShowEnergy = Delta<0.f ? TargetEnergy : FMath::FInterpTo(ShowEnergy,TargetEnergy,Delta,12.f);
    }
    LastUpdate = Seconds;
    const auto P = ValleyDance::Sample(Seconds,Artist,ShowEnergy);
    FTransform Bones[15];
    auto Joint = [&](int32 Index, const FVector& Pivot, const FQuat& Rotation)
    {
        Bones[Index] = FTransform(Rotation, Pivot-Rotation.RotateVector(Pivots[Index]));
    };
    // Solve in the plane defined by the target and a knee or elbow pole.
    // Principal joints keep their measured lengths even at the reach limit.
    auto Solve = [&](int32 First, const FVector& Base, const FVector& Target, const FVector& Pole)
    {
        const FVector Upper = Pivots[First+1]-Pivots[First];
        const FVector Lower = Pivots[First+2]-Pivots[First+1];
        const double A = Upper.Size(), B = Lower.Size();
        const FVector Axis = (Target-Base).GetSafeNormal();
        const double D = FMath::Clamp((Target-Base).Size(), FMath::Abs(A-B)+.01, A+B-.01);
        const FVector Across = (Pole-Axis*FVector::DotProduct(Pole,Axis)).GetSafeNormal();
        const double Along = (D*D + A*A - B*B)/(2.*D);
        const FVector Bend = Axis*Along + Across*FMath::Sqrt(FMath::Max(0.,A*A-Along*Along));
        const FVector End = Axis*D;
        Joint(First,Base,FQuat::FindBetweenNormals(Upper.GetSafeNormal(),Bend.GetSafeNormal()));
        Joint(First+1,Base+Bend,FQuat::FindBetweenNormals(Lower.GetSafeNormal(),(End-Bend).GetSafeNormal()));
        return Base+End;
    };

    Joint(0,Pivots[0]+FVector(0.,P.Shift,-P.Drop),FRotator(0.,P.Twist*.32,0.).Quaternion());
    Joint(1,Bones[0].TransformPosition(Pivots[1]),FRotator(P.Lean,P.Twist,P.Tilt).Quaternion());
    Joint(2,Bones[1].TransformPosition(Pivots[2]),FRotator(P.Nod,P.Look,P.Tilt*.4).Quaternion());
    for (int32 Side=0; Side<2; ++Side)
    {
        const double S = Side ? 1. : -1.;
        const auto& L = P.Sides[Side];
        const int32 Shoulder = 3+Side*6;
        const int32 Hand = Shoulder+2;
        const int32 Hip = Shoulder+3;
        const FVector Start = Bones[0].TransformPosition(Pivots[Hip]);
        const FVector Foot = Pivots[Hip+2] + FVector(L.Step,L.Out,L.Lift);
        const FVector Ankle = Solve(Hip,Start,Foot,FVector(1.,S*.15,0.));
        Joint(Hip+2, Ankle, FRotator(L.Toe,L.Turn,0.).Quaternion());

        const FVector Origin = Bones[1].TransformPosition(Pivots[Shoulder]);
        const double Forearm = (Pivots[Hand]-Pivots[Hand-1]).Size();
        const double Length = (Pivots[Shoulder+1]-Pivots[Shoulder]).Size()+Forearm;
        const FVector Direction = FVector(L.Forward,L.Lateral,L.High).GetSafeNormal();
        const FVector Goal = Origin + Direction*(Length*L.Reach);
        const FVector Wrist = Solve(Shoulder,Origin,Goal,FVector(-.59,S*.7,-1.));
        FQuat HandRotation = Bones[Hand-1].GetRotation();
        if (Artist == Satin::Kit)
        {
            const FVector Index = FVector(7.8,-S*3.2,-14.8).GetSafeNormal();
            HandRotation = FQuat::FindBetweenNormals(HandRotation.RotateVector(Index),Direction)*HandRotation;
        }
        Joint(Hand,Wrist,FQuat(Direction,FMath::DegreesToRadians(L.Wrist))*HandRotation);
        if (Artist == Satin::Ruby)
        {
            const FVector Grip = Pivots[Hand]+FVector(3.9,-S*3.2,-8.5)*(Forearm/22.);
            BuildFan(Bones[Hand].TransformPosition(Grip),L.FanTilt,L.Spread,L.FanYaw);
        }
    }
    SkinPose(Bones);
    if (Artist == Satin::Ruby) UpdateFans();
}

void ValleyPeople::Perform(USceneComponent* Person, float Seconds, int32 Artist, float Energy)
{
    if (auto* Resident = Cast<UValleyResidentMesh>(Person)) Resident->Perform(Seconds,Artist,Energy);
}
