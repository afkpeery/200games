#pragma once

#include "CoreMinimal.h"
#include "ProceduralMeshComponent.h"
#include "TakeCast.generated.h"

struct FBacklotInfluence
{
    uint8 Joints[4];
    uint8 Weights[4];
};

struct FBacklotBodyPart
{
    TArray<FVector> RestPositions;
    TArray<FVector> RestNormals;
    TArray<FVector> Positions;
    TArray<FVector> Normals;
    TArray<FBacklotInfluence> Skin;
};

UCLASS(Transient)
class UBacklotPerformerMesh final : public UProceduralMeshComponent
{
    GENERATED_BODY()

public:
    explicit UBacklotPerformerMesh(const FObjectInitializer& ObjectInitializer);
    bool ReadPerformer(const FString& Id);
    void Animate(float Seconds, bool bTalking, bool bWalking, bool bAirborne, float Duck);

private:
    FVector Pivots[15];
    TArray<FBacklotBodyPart> Parts;
    float Phase = 0.f;
    float LastUpdate = -1.f;
    float TalkAmount = 0.f;
    float WalkAmount = 0.f;
    float TuckAmount = 0.f;
    float SlideAmount = 0.f;
};

namespace TakeCast
{
    // Feet is in the owner's local frame. Local +X is the forward direction.
    USceneComponent* Spawn(AActor* Owner, const FString& Id, FVector Feet);
    void Pose(USceneComponent* Person, float Seconds, bool bTalking, bool bWalking = false, bool bAirborne = false, float Duck = 0.f);
}
