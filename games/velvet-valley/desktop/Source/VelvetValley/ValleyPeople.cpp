#include "ValleyPeople.h"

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
    Phase = float(GetTypeHash(Id) % 1024) * .006135923f;
    Parts.SetNum(PartCount);
    UMaterialInterface* Surface = LoadObject<UMaterialInterface>(
        nullptr, TEXT("/Game/Materials/M_Resident.M_Resident"));
    UMaterialInterface* SkinMaterial = LoadObject<UMaterialInterface>(
        nullptr, TEXT("/Game/Materials/M_Skin.M_Skin"));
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
                UMaterialInstanceDynamic* Instance = UMaterialInstanceDynamic::Create(Section==5 && SkinMaterial ? SkinMaterial : Surface, this);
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

void UValleyResidentMesh::Dye(int32 Section, FLinearColor Tone)
{
    if (auto* Material=Cast<UMaterialInstanceDynamic>(GetMaterial(Section)))
        Material->SetVectorParameterValue(TEXT("Tint"),Tone);
}

void UValleyResidentMesh::Animate(float Seconds, bool bTalking, float Speed, bool bCrouched, bool bAirborne)
{
    const bool bWalking=Speed>3.f && !bAirborne;
    const float Elapsed = Seconds - LastUpdate;
    if (Elapsed >= 0.f && Elapsed < (bTalking || bWalking || bAirborne ? .024f : .09f)) return;
    LastUpdate = Seconds;
    TalkAmount = FMath::FInterpTo(TalkAmount, bTalking ? 1.f : 0.f, FMath::Abs(Elapsed), 8.f);
    WalkAmount = FMath::FInterpTo(WalkAmount, bWalking ? 1.f : 0.f, FMath::Abs(Elapsed), 9.f);
    const float Beat = Seconds + Phase;
    const float Nod = TalkAmount * FMath::Sin(Beat * 5.1f);
    const float BlendTime=FMath::Clamp(Elapsed,0.f,.1f);
    Squat=FMath::FInterpTo(Squat,bCrouched ? 1.f : 0.f,BlendTime,13.f);
    Flight=FMath::FInterpTo(Flight,bAirborne ? 1.f : 0.f,BlendTime,13.f);
    const float Run=FMath::Clamp((Speed-165.f)/340.f,0.f,1.f);
    // Use the traveled distance to drive heel strike. In a sprint the trailing
    // leg lifts earlier, leaving a short flight phase between contacts.
    Stride=FMath::Frac(Stride+BlendTime*FMath::Min(2.85f,Speed/(110.f+100.f*Run)));
    const double Cycle=Stride;
    const double Sway = FMath::Cos(2. * PI * Cycle);
    const FVector Drop(0., 0., -WalkAmount * (1.5 + 5.7 * Sway * Sway) - 34.*Squat);
    const FVector Breath(0., 0., .35 * FMath::Sin(Beat * 2.1f));
    FTransform Bones[15];
    auto Joint = [&](int32 Index, const FVector& NewPivot, const FQuat& Rotation)
    {
        Bones[Index] = FTransform(Rotation, NewPivot - Rotation.RotateVector(Pivots[Index]));
    };
    Joint(0, Pivots[0] + Drop, FQuat::Identity);
    Joint(1, Pivots[1] + Drop + Breath, FRotator(-15.*Squat-8.*Run, -5. * Sway * WalkAmount, 0.).Quaternion());
    Joint(2, Bones[1].TransformPosition(Pivots[2]), FRotator(
        1.4f * FMath::Sin(Beat * 1.8f) + Nod * 4.f,
        (1.f - TalkAmount) * 11.f * FMath::Sin(Beat * .65f), 1.f).Quaternion());

    for (int32 Side = 0; Side < 2; ++Side)
    {
        const int32 Arm = 3 + Side * 6;
        const double Swing = (Side ? 1. : -1.) * (23.+24.*Run) * Sway * WalkAmount;
        Joint(Arm, Bones[1].TransformPosition(Pivots[Arm]), FRotator(Swing, 0., 0.).Quaternion());
        const double Lift = Side ? 0. : TalkAmount * (44. + 12. * FMath::Sin(Beat * 3.1f));
        Joint(Arm+1, Bones[Arm].TransformPosition(Pivots[Arm+1]),
            FRotator(Swing + Lift + Run*47. + Flight*32., 0., 0.).Quaternion());
        Bones[Arm+2] = Bones[Arm+1];

        // Plant for half a stride, then swing forward with a smooth toe lift.
        const double T = FMath::Frac(Cycle + Side * .5);
        const double U = FMath::Max(0., T * 2. - 1.);
        const double Offset = T <= .5 ? .5 - 2. * T : U*U*(3. - 2.*U) + U*(1.-U)*(2.*U-1.) - .5;
        const double Height = FMath::Sin(PI * U);
        const int32 Hip = Arm + 3;
        const FVector Start = Pivots[Hip] + Drop;
        const FVector Goal = Pivots[Hip+2] +
            FVector((55.+17.*Run) * Offset, 0., (11.+13.*Run)*Height*Height + Run*6.)*WalkAmount +
            FVector(Side ? 12. : -9.,0.,Side ? 31. : 21.)*Flight;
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
        FValleyBodyPart& Part = Parts[S];
        for (int32 I = 0; I < Part.RestPositions.Num(); ++I)
        {
            const FValleyInfluence& Skin = Part.Skin[I];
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
