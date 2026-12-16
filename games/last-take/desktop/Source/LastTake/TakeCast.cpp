#include "TakeCast.h"

#include "Engine/Texture2D.h"
#include "GameFramework/Actor.h"
#include "Kismet/KismetRenderingLibrary.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/MemoryReader.h"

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

    UTexture2D* LoadPerformerTexture(UObject* Context, const FString& Path)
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

UBacklotPerformerMesh::UBacklotPerformerMesh(const FObjectInitializer& ObjectInitializer)
    : Super(ObjectInitializer)
{
}

bool UBacklotPerformerMesh::ReadPerformer(const FString& Id)
{
    const FString Directory = FPaths::ProjectContentDir() / TEXT("Backlot/People");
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
    Phase = float(GetTypeHash(Id) % 1024) * .006135923f;
    Parts.SetNum(PartCount);
    UMaterialInterface* Surface = LoadObject<UMaterialInterface>(
        nullptr, TEXT("/Game/Materials/M_Performer.M_Performer"));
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

        FBacklotBodyPart& Part = Parts[Section];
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
        static_assert(sizeof(FBacklotInfluence) == 8);
        Reader.Serialize(Part.Skin.GetData(), Count * sizeof(FBacklotInfluence));
        for (const FBacklotInfluence& Influence : Part.Skin)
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
            if (UTexture2D* Map = LoadPerformerTexture(this, Directory / MapName))
            {
                UMaterialInstanceDynamic* Instance = UMaterialInstanceDynamic::Create(Surface, this);
                Instance->SetTextureParameterValue(TEXT("BaseMap"), Map);
                Instance->SetScalarParameterValue(TEXT("SurfaceRoughness"), Roughness[Section]);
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
    return !Reader.IsError() && Reader.AtEnd();
}

void UBacklotPerformerMesh::Animate(float Seconds, bool bTalking, bool bWalking, bool bAirborne, float Duck)
{
    const float Elapsed = Seconds - LastUpdate;
    if (Elapsed >= 0.f && Elapsed < (bTalking || bWalking || bAirborne || Duck > 0 ? .024f : .09f)) return;
    LastUpdate = Seconds;
    TalkAmount = FMath::FInterpTo(TalkAmount, bTalking ? 1.f : 0.f, FMath::Abs(Elapsed), 8.f);
    WalkAmount = FMath::FInterpTo(WalkAmount, bWalking ? 1.f : 0.f, FMath::Abs(Elapsed), 9.f);
    TuckAmount = FMath::FInterpTo(TuckAmount, bAirborne ? 1.f : 0.f, FMath::Abs(Elapsed), 16.f);
    SlideAmount = FMath::FInterpTo(SlideAmount, Duck, FMath::Abs(Elapsed), 23.f);
    const double Running = WalkAmount * (1.-TuckAmount) * (1.-SlideAmount);
    const float Beat = Seconds + Phase;
    const float Nod = TalkAmount * FMath::Sin(Beat * 5.1f);
    const double Cycle = FMath::Frac(Beat * 1.88);
    const double Sway = FMath::Cos(2. * PI * Cycle);
    const FVector Drop(0., 0., -Running*(3. + 9.*Sway*Sway)-56.*SlideAmount-8.*TuckAmount);
    const FVector Breath(0., 0., .35 * FMath::Sin(Beat * 2.1f));
    FTransform Bones[15];
    auto Joint = [&](int32 Index, const FVector& NewPivot, const FQuat& Rotation)
    {
        Bones[Index] = FTransform(Rotation, NewPivot - Rotation.RotateVector(Pivots[Index]));
    };
    Joint(0, Pivots[0] + Drop, FQuat::Identity);
    Joint(1, Pivots[1] + Drop + Breath, FRotator(-14.*Running-49.*SlideAmount-18.*TuckAmount, -9.*Sway*Running, 0.).Quaternion());
    Joint(2, Bones[1].TransformPosition(Pivots[2]), FRotator(
        1.4f * FMath::Sin(Beat * 1.8f) + Nod * 4.f - 12.*SlideAmount,
        (1.f - TalkAmount) * 11.f * FMath::Sin(Beat * .65f), 1.f).Quaternion());

    for (int32 Side = 0; Side < 2; ++Side)
    {
        const int32 Arm = 3 + Side * 6;
        const double Swing = (Side ? 1. : -1.) * (44.*Sway*Running + 24.*TuckAmount)
            - 26.*SlideAmount;
        Joint(Arm, Bones[1].TransformPosition(Pivots[Arm]), FRotator(Swing, 0., 0.).Quaternion());
        const double Lift = (Side ? 0. : TalkAmount * (44. + 12. * FMath::Sin(Beat * 3.1f)))
            + 49.*Running + 37.*TuckAmount + 68.*SlideAmount;
        Joint(Arm+1, Bones[Arm].TransformPosition(Pivots[Arm+1]),
            FRotator(Swing + Lift, 0., 0.).Quaternion());
        Bones[Arm+2] = Bones[Arm+1];

        // Plant for half a stride, then swing forward with a smooth toe lift.
        const double T = FMath::Frac(Cycle + Side * .5);
        const double U = FMath::Max(0., T * 2. - 1.);
        const double Offset = T <= .5 ? .5 - 2. * T : U*U*(3. - 2.*U) + U*(1.-U)*(2.*U-1.) - .5;
        const double Height = FMath::Sin(PI * U);
        const int32 Hip = Arm + 3;
        const FVector Start = Pivots[Hip] + Drop;
        const FVector Goal = Pivots[Hip+2]
            + FVector(74.*Offset, 0., 28.*Height*Height) * Running
            + FVector(Side ? -17. : 27., 0., Side ? 16. : 28.) * TuckAmount
            + FVector(Side ? -5. : 42., 0., 0.) * SlideAmount;
        const FVector Thigh = Pivots[Hip+1] - Pivots[Hip];
        const FVector Calf = Pivots[Hip+2] - Pivots[Hip+1];
        auto Length = [](const FVector& V) { return FMath::Sqrt(V.X*V.X + V.Z*V.Z); };
        auto Angle = [](const FVector& V) { return FMath::Atan2(V.X, -V.Z); };
        const double A = Length(Thigh), B = Length(Calf), D = Length(Goal - Start);
        const double Toward = Angle(Goal - Start);
        const double Bend = FMath::Acos(FMath::Clamp((D*D+A*A-B*B)/(2.*D*A), -1., 1.));
        const double Shin = FMath::Acos(FMath::Clamp((D*D+B*B-A*A)/(2.*D*B), -1., 1.));
        const FQuat Upper = FRotator(FMath::RadiansToDegrees(Toward + Bend - Angle(Thigh)), 0., 0.).Quaternion();
        const FQuat Lower = FRotator(FMath::RadiansToDegrees(Toward - Shin - Angle(Calf)), 0., 0.).Quaternion();
        Joint(Hip, Start, Upper);
        Joint(Hip+1, Start + Upper.RotateVector(Thigh), Lower);
        Joint(Hip+2, Goal, FQuat::Identity);
    }

    const TArray<FVector2D> SameUV;
    const TArray<FColor> SameColors;
    const TArray<FProcMeshTangent> SameTangents;
    for (int32 S = 0; S < Parts.Num(); ++S)
    {
        FBacklotBodyPart& Part = Parts[S];
        for (int32 I = 0; I < Part.RestPositions.Num(); ++I)
        {
            const FBacklotInfluence& Skin = Part.Skin[I];
            FVector Position = FVector::ZeroVector, Normal = FVector::ZeroVector;
            for (int32 K = 0; K < 4; ++K)
            {
                if (!Skin.Weights[K]) continue;
                const double Weight = Skin.Weights[K] / 255.;
                const FTransform& Bone = Bones[Skin.Joints[K]];
                Position += Bone.TransformPosition(Part.RestPositions[I]) * Weight;
                Normal += Bone.TransformVectorNoScale(Part.RestNormals[I]) * Weight;
            }
            Part.Positions[I] = Position;
            Part.Normals[I] = Normal.GetSafeNormal();
        }
        UpdateMeshSection(S, Part.Positions, Part.Normals, SameUV, SameColors, SameTangents);
    }
}

USceneComponent* TakeCast::Spawn(AActor* Owner, const FString& Id, FVector Feet)
{
    if (!Owner || !Owner->GetRootComponent()) return nullptr;
    auto* Performer = NewObject<UBacklotPerformerMesh>(Owner);
    Performer->SetupAttachment(Owner->GetRootComponent());
    Performer->SetRelativeLocation(Feet);
    Performer->SetMobility(EComponentMobility::Movable);
    Performer->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Performer->SetCanEverAffectNavigation(false);
    Performer->SetCastShadow(true);
    if (!Performer->ReadPerformer(Id))
    {
        UE_LOG(LogTemp, Warning, TEXT("Missing or invalid Backlot character %s"), *Id);
        Performer->DestroyComponent();
        return nullptr;
    }
    Owner->AddInstanceComponent(Performer);
    Performer->RegisterComponent();
    return Performer;
}

void TakeCast::Pose(USceneComponent* Person, float Seconds, bool Talking, bool bWalking, bool bAirborne, float Duck)
{
    if (auto* Performer = Cast<UBacklotPerformerMesh>(Person)) Performer->Animate(Seconds, Talking, bWalking, bAirborne, Duck);
}
