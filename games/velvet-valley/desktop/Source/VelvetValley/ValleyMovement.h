#pragma once

#include "CoreMinimal.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Locomotion.h"
#include "ValleyMovement.generated.h"

// Replace just the single-player ground velocity and yaw integration. The
// character component retains floor finding, collision, steps and jump physics.
UCLASS()
class UValleyMovement final : public UCharacterMovementComponent
{
    GENERATED_BODY()
public:
    virtual void CalcVelocity(float DeltaTime,float Friction,bool bFluid,float BrakingDeceleration) override;
    virtual void PhysicsRotation(float DeltaTime) override;
    void ResetPace();
    void FacePoint(FVector Target);
private:
    ValleyMotion::Drive Pace;
    bool bLookAtContact=false;
    double ConversationHeading=0.;
};
