#pragma once

#include "CoreMinimal.h"
#include "ProceduralMeshComponent.h"
#include "MeridianPeople.generated.h"

struct FMeridianInfluence
{
    uint8 Joints[4];
    uint8 Weights[4];
};

struct FMeridianBodyPart
{
    TArray<FVector> RestPositions;
    TArray<FVector> RestNormals;
    TArray<FVector> Positions;
    TArray<FVector> Normals;
    TArray<FMeridianInfluence> Skin;
};

UCLASS(Transient)
class UMeridianResidentMesh final : public UProceduralMeshComponent
{
    GENERATED_BODY()

public:
    explicit UMeridianResidentMesh(const FObjectInitializer& ObjectInitializer);
    bool ReadResident(const FString& Id);
    void Animate(float Seconds, bool bTalking, bool bWalking);

private:
    FVector Pivots[15];
    TArray<FMeridianBodyPart> Parts;
    float Phase = 0.f;
    float LastUpdate = -1.f;
    float TalkAmount = 0.f;
    float WalkAmount = 0.f;
};

namespace MeridianPeople
{
    // Feet is in the owner's local frame. Local +X is the forward direction.
    USceneComponent* Spawn(AActor* Owner, const FString& Id, FVector Feet);
    void Pose(USceneComponent* Person, float Seconds, bool bTalking, bool bWalking = false);
}
