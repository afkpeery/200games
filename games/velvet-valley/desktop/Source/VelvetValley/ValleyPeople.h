#pragma once

#include "CoreMinimal.h"
#include "ProceduralMeshComponent.h"
#include "Locomotion.h"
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

// Additional mesh sections share the performer's transform, materials and lifetime.
struct FValleyFanSurface
{
    TArray<FVector> Positions;
    TArray<FVector> Normals;
    TArray<int32> Indices;
    void Quad(const FVector& A, const FVector& B, const FVector& C, const FVector& D);
};

UCLASS(Transient)
class UValleyResidentMesh final : public UProceduralMeshComponent
{
    GENERATED_BODY()

public:
    explicit UValleyResidentMesh(const FObjectInitializer& ObjectInitializer);
    bool ReadResident(const FString& Id);
    void Animate(float Seconds, bool bTalking, float Speed, bool bCrouched=false, bool bAirborne=false, bool bPlayer=false);
    void ResetSteps();
    void Perform(float Seconds, int32 Artist, float Energy);
    void Dye(int32 Section, FLinearColor Tone);

private:
    void SkinPose(const FTransform* Bones);
    void PrepareHands();
    void BuildFan(const FVector& Grip, double Roll, double Spread, double Yaw);
    void UpdateFans();
    FValleyFanSurface Fans[3];
    TArray<FVector> GripPositions;
    TArray<FVector> GripNormals;
    int32 ShowArtist = INDEX_NONE;
    float ShowEnergy = 0.f;
    bool bFansBuilt = false;
    bool bSkirt = false;
    bool bStageWardrobe = false;
    ValleyMotion::Steps Gait;
    ValleyMotion::Sole Outsoles[2];
    float PelvisDrop=0.f;
    FVector Pivots[15];
    TArray<FValleyBodyPart> Parts;
    float Phase = 0.f;
    float LastUpdate = -1.f;
    float TalkAmount = 0.f;
};

namespace ValleyPeople
{
    // Feet is in the owner's local frame. Local +X is the forward direction.
    USceneComponent* Spawn(AActor* Owner, const FString& Id, FVector Feet);
    void Pose(USceneComponent* Person, float Seconds, bool bTalking, bool bWalking = false);
    // Use elapsed music time. Artists 0, 1 and 2 are Ruby, Pearl and Kit.
    // Negative Energy or Artist ends the act. Normal Pose also clears all props.
    void Perform(USceneComponent* Person, float Seconds, int32 Artist, float Energy);
}
