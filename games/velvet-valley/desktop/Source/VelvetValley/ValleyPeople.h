#pragma once

#include "CoreMinimal.h"
#include "ProceduralMeshComponent.h"
#include "ValleyPeople.generated.h"

struct FValleyInfluence
{
    uint8 Joints[4];
    uint8 Weights[4];
};

struct FValleyBodyPart
{
    TArray<FVector> RestPositions;
    TArray<FVector> RestNormals;
    TArray<FVector> Positions;
    TArray<FVector> Normals;
    TArray<FValleyInfluence> Skin;
};

UCLASS(Transient)
class UValleyResidentMesh final : public UProceduralMeshComponent
{
    GENERATED_BODY()

public:
    explicit UValleyResidentMesh(const FObjectInitializer& ObjectInitializer);
    bool ReadResident(const FString& Id);
    void Animate(float Seconds, bool bTalking, float Speed, bool bCrouched=false, bool bAirborne=false);
    void Dye(int32 Section, FLinearColor Tone);

private:
    FVector Pivots[15];
    TArray<FValleyBodyPart> Parts;
    float Phase = 0.f;
    float LastUpdate = -1.f;
    float TalkAmount = 0.f;
    float WalkAmount = 0.f;
    float Squat = 0.f;
    float Flight = 0.f;
    float Stride = 0.f;
};

namespace ValleyPeople
{
    // Feet is in the owner's local frame. Local +X is the forward direction.
    USceneComponent* Spawn(AActor* Owner, const FString& Id, FVector Feet);
    void Pose(USceneComponent* Person, float Seconds, bool bTalking, bool bWalking = false);
}
