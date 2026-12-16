#include "ValleyMovement.h"
#include "Components/SceneComponent.h"

void UValleyMovement::ResetPace()
{
    Pace={};
    bLookAtContact=false;
}

void UValleyMovement::FacePoint(FVector Target)
{
    if (!UpdatedComponent) return;
    ResetPace();
    const auto Toward=Target-UpdatedComponent->GetComponentLocation();
    if (Toward.SizeSquared2D()<1.) return;
    ConversationHeading=Toward.Rotation().Yaw;
    bLookAtContact=true;
}

void UValleyMovement::CalcVelocity(float DeltaTime,float Friction,bool bFluid,float BrakingDeceleration)
{
    if (!UpdatedComponent || bFluid || !IsMovingOnGround() || HasAnimRootMotion())
    {
        ResetPace();
        Super::CalcVelocity(DeltaTime,Friction,bFluid,BrakingDeceleration);
        return;
    }
    const double Power=FMath::Max(1.f,GetMaxAcceleration());
    const ValleyMotion::XY Stick{Acceleration.X/Power,Acceleration.Y/Power};
    if (Stick.Length()>.025) bLookAtContact=false;
    const double Yaw=UpdatedComponent->GetComponentRotation().Yaw;
    const auto Ground=Pace.Ground({Velocity.X,Velocity.Y},Stick,Yaw,GetMaxSpeed(),DeltaTime);
    Velocity.X=Ground.X;
    Velocity.Y=Ground.Y;
}

void UValleyMovement::PhysicsRotation(float DeltaTime)
{
    if (!UpdatedComponent || !IsMovingOnGround() || HasAnimRootMotion())
    {
        Super::PhysicsRotation(DeltaTime);
        return;
    }
    const double Yaw=UpdatedComponent->GetComponentRotation().Yaw;
    const bool Input=Acceleration.SizeSquared2D()>1.;
    if (Input) bLookAtContact=false;
    const double Target=Input ? Acceleration.Rotation().Yaw : bLookAtContact ? ConversationHeading :
                        Velocity.SizeSquared2D()>100. ? Velocity.Rotation().Yaw : Yaw;
    const double Facing=Pace.Face(Yaw,Target,Velocity.Size2D(),DeltaTime);
    if (FMath::Abs(ValleyMotion::Wrap(Facing-Yaw))>.0001)
        MoveUpdatedComponent(FVector::ZeroVector,FRotator(0.,Facing,0.).Quaternion(),true,nullptr,ETeleportType::None);
}
