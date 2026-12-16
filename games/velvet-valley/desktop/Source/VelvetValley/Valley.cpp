#include "Valley.h"
#include "ValleyMovement.h"
#include "ValleyPeople.h"
#include "Script.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/InputComponent.h"
#include "Engine/Scene.h"
#include "Engine/World.h"
#include "InputCoreTypes.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/Controller.h"
#include "GameFramework/PlayerStart.h"
#include "GameFramework/SpringArmComponent.h"
#include "Modules/ModuleManager.h"

IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, VelvetValley, "VelvetValley");

namespace
{
const FVector Start(-5500,-670,112);
}

AValleyMode::AValleyMode()
{
    DefaultPawnClass=AValleyDriver::StaticClass();
    HUDClass=AValleyHUD::StaticClass();
}

AActor* AValleyMode::ChoosePlayerStart_Implementation(AController* Player)
{
    for (TActorIterator<APlayerStart> It(GetWorld());It;++It) return *It;
    return GetWorld()->SpawnActor<APlayerStart>(Start,FRotator(-12,0,0));
}

void AValleyMode::StartPlay()
{
    GetWorld()->SpawnActor<AValleyCity>();
    Super::StartPlay();
}

AValleyDriver::AValleyDriver(const FObjectInitializer& ObjectInitializer)
    : Super(ObjectInitializer.SetDefaultSubobjectClass<UValleyMovement>(ACharacter::CharacterMovementComponentName))
{
    PrimaryActorTick.bCanEverTick=true;
    GetCapsuleComponent()->InitCapsuleSize(36,90);
    bUseControllerRotationYaw=false;
    auto* Move=GetCharacterMovement();
    Move->bOrientRotationToMovement=false;
    Move->MaxWalkSpeed=ValleyMotion::WalkSpeed;
    Move->MaxWalkSpeedCrouched=ValleyMotion::LowSpeed;
    Move->GetNavAgentPropertiesRef().bCanCrouch=true;
    Move->MaxAcceleration=1500;
    Move->BrakingDecelerationWalking=935;
    Move->JumpZVelocity=486;
    Move->AirControl=.41;
    Boom=CreateDefaultSubobject<USpringArmComponent>(TEXT("Boom"));
    Boom->SetupAttachment(GetCapsuleComponent());
    Boom->bUsePawnControlRotation=true;
    Boom->TargetArmLength=420;
    Boom->TargetOffset=FVector(0,0,49);
    Boom->bEnableCameraLag=true;
    Boom->CameraLagSpeed=12;
    Boom->CameraLagMaxDistance=120;
    Boom->ProbeSize=16;
    Lens=CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
    Lens->SetupAttachment(Boom,USpringArmComponent::SocketName);
    Lens->FieldOfView=77;
    // Hold the ochre highlights and keep the dark upholstery legible at sunset.
    FPostProcessSettings& Film=Lens->PostProcessSettings;
    Film.bOverride_FilmShoulder=true;
    Film.FilmShoulder=.29f;
    Film.bOverride_FilmToe=true;
    Film.FilmToe=.49f;
    Film.bOverride_MotionBlurAmount=true;
    Film.MotionBlurAmount=.19f;
    Film.bOverride_BloomIntensity=true;
    Film.BloomIntensity=.39f;
    Film.bOverride_VignetteIntensity=true;
    Film.VignetteIntensity=.27f;
    Film.bOverride_AutoExposureSpeedUp=true;
    Film.AutoExposureSpeedUp=2.9f;
    Film.bOverride_AutoExposureSpeedDown=true;
    Film.AutoExposureSpeedDown=2.2f;
}

void AValleyDriver::SetOutfit(const Valley::Story& Progress)
{
    const auto& Look=Progress.Style;
    if (!Body || Figure!=Look[0])
    {
        if (Body) Body->DestroyComponent();
        Figure=Look[0];
        Body=Cast<UValleyResidentMesh>(ValleyPeople::Spawn(this,Valley::Bodies[Figure],FVector(0,0,-90)));
    }
    if (!Body) return;
    Body->Dye(0,Valley::Clothes[Look[1]]);
    Body->Dye(3,Valley::Hair[Look[2]]);
    Body->Dye(5,Valley::Skin[Look[3]]);
    Body->SetVisibility(!bRiding);
}

void AValleyDriver::SetRiding(bool Value,FVector At)
{
    ResetMotion();
    bRiding=Value;
    bBraking=false;
    auto* Move=GetCharacterMovement();
    Move->StopMovementImmediately();
    if (Value) Move->DisableMovement();
    GetCapsuleComponent()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    SetActorLocation(At,false,nullptr,ETeleportType::TeleportPhysics);
    if (!Value)
    {
        GetCapsuleComponent()->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
        Move->SetMovementMode(MOVE_Walking);
    }
    if (Body) Body->SetVisibility(!Value);
    Boom->TargetArmLength=Value ? 826 : 420;
    Boom->TargetOffset.Z=Value ? 82 : 49;
    LookTimer=0;
}

void AValleyDriver::StopToFace(FVector Point)
{
    GetCharacterMovement()->StopMovementImmediately();
    CastChecked<UValleyMovement>(GetCharacterMovement())->FacePoint(Point);
}

void AValleyDriver::ResetMotion()
{
    CastChecked<UValleyMovement>(GetCharacterMovement())->ResetPace();
    if (Body) Body->ResetSteps();
}

void AValleyDriver::ReturnHome()
{
    SetRiding(false,Start);
    SetActorRotation(FRotator::ZeroRotator);
    if (Controller) Controller->SetControlRotation(FRotator(-12,0,0));
}

void AValleyDriver::SetAudience(bool Watching)
{
    if (Body) Body->SetVisibility(!Watching && !bRiding);
}

void AValleyDriver::Preview(bool Enabled)
{
    Boom->bUsePawnControlRotation=!Enabled;
    Boom->TargetArmLength=Enabled ? 282 : 420;
    Boom->TargetOffset.Z=Enabled ? 11 : 49;
    if (Enabled) Boom->SetWorldRotation(FRotator(-4,GetActorRotation().Yaw+180,0));
}

void AValleyDriver::Tick(float Seconds)
{
    Super::Tick(Seconds);
    if (!City)
    {
        for (TActorIterator<AValleyCity> It(GetWorld());It;++It)
        {
            if (!It->bReady) continue;
            City=*It;
            SetOutfit(City->Progress);
            if (Controller) Controller->SetControlRotation(FRotator(-12,0,0));
            break;
        }
    }
    if (!City || !Controller) return;
    if (bRiding && !City->Locked())
    {
        City->StepVehicle(this,Seconds);
        LookTimer-=Seconds;
        if (LookTimer<=0)
        {
            const auto Ahead=FRotator(-14,FMath::RadiansToDegrees(City->Palomino.Heading),0);
            Controller->SetControlRotation(FMath::RInterpTo(Controller->GetControlRotation(),Ahead,Seconds,6));
        }
    }
    else if (Body && !bRiding && !City->bMenu)
    {
        Body->SetRelativeLocation(FVector(0,0,-GetCapsuleComponent()->GetUnscaledCapsuleHalfHeight()));
        Body->Animate(City->Time,City->Speaker>=0,GetVelocity().Size2D(),bIsCrouched,GetCharacterMovement()->IsFalling(),true);
    }
    const float Goal=bRiding ? 80.f+FMath::Abs(static_cast<float>(City->Palomino.Speed))*.0022f : 77.f;
    Lens->SetFieldOfView(FMath::FInterpTo(Lens->FieldOfView,Goal,Seconds,3.f));
}

void AValleyDriver::Throttle(float V)
{
    Pedal=V;
    if (City && !City->Locked() && !bRiding && Controller)
        AddMovementInput(FRotator(0,Controller->GetControlRotation().Yaw,0).Vector(),V);
}
void AValleyDriver::Steer(float V)
{
    Wheel=V;
    if (City && !City->Locked() && !bRiding && Controller)
        AddMovementInput(FRotator(0,Controller->GetControlRotation().Yaw+90,0).Vector(),V);
}
void AValleyDriver::YawMouse(float V)
{
    if (City && !City->Locked() && V!=0) { AddControllerYawInput(V); LookTimer=1.6f; }
}
void AValleyDriver::PitchMouse(float V)
{
    if (City && !City->Locked() && V!=0) { AddControllerPitchInput(V); LookTimer=1.6f; }
}
void AValleyDriver::Fast() { GetCharacterMovement()->MaxWalkSpeed=ValleyMotion::SprintSpeed; }
void AValleyDriver::Slow() { GetCharacterMovement()->MaxWalkSpeed=ValleyMotion::WalkSpeed; }
void AValleyDriver::Brake()
{
    if (!City || City->Locked()) return;
    if (bRiding) bBraking=true;
    else Jump();
}
void AValleyDriver::Release() { bBraking=false; StopJumping(); }
void AValleyDriver::Low() { if (City && !City->Locked() && !bRiding) Crouch(); }
void AValleyDriver::Stand() { UnCrouch(); }
void AValleyDriver::Travel() { if (City) City->SwitchRide(this); }
void AValleyDriver::Talk() { if (City) City->Interact(this); }
void AValleyDriver::Enter() { if (City) City->Door(this); }
void AValleyDriver::Job() { if (City) City->Job(this); }
void AValleyDriver::Wardrobe() { if (City) City->Style(this); }
void AValleyDriver::Confirm() { if (City) City->Accept(this); }
void AValleyDriver::Cancel() { if (City) City->Back(this); }
void AValleyDriver::AskReset() { if (City) City->Restart(this); }
void AValleyDriver::Music() { if (City) City->Radio(); }
void AValleyDriver::Ascend() { if (City) City->Lift(this,1); }
void AValleyDriver::Descend() { if (City) City->Lift(this,-1); }
void AValleyDriver::Journal() { if (City) City->Journal(); }
void AValleyDriver::Track() { if (City) City->Track(); }
void AValleyDriver::One() { if (City) City->Choice(this,0); }
void AValleyDriver::Two() { if (City) City->Choice(this,1); }
void AValleyDriver::Three() { if (City) City->Choice(this,2); }
void AValleyDriver::Four() { if (City) City->Choice(this,3); }
void AValleyDriver::Five() { if (City) City->Choice(this,4); }
void AValleyDriver::Six() { if (City) City->Choice(this,5); }

void AValleyDriver::SetupPlayerInputComponent(UInputComponent* Input)
{
    Super::SetupPlayerInputComponent(Input);
    Input->BindAxis(TEXT("North"),this,&AValleyDriver::Throttle);
    Input->BindAxis(TEXT("East"),this,&AValleyDriver::Steer);
    Input->BindAxis(TEXT("ViewYaw"),this,&AValleyDriver::YawMouse);
    Input->BindAxis(TEXT("ViewPitch"),this,&AValleyDriver::PitchMouse);
    Input->BindKey(EKeys::LeftShift,IE_Pressed,this,&AValleyDriver::Fast);
    Input->BindKey(EKeys::LeftShift,IE_Released,this,&AValleyDriver::Slow).bExecuteWhenPaused=true;
    Input->BindKey(EKeys::SpaceBar,IE_Pressed,this,&AValleyDriver::Brake);
    Input->BindKey(EKeys::SpaceBar,IE_Released,this,&AValleyDriver::Release).bExecuteWhenPaused=true;
    Input->BindKey(EKeys::LeftControl,IE_Pressed,this,&AValleyDriver::Low);
    Input->BindKey(EKeys::LeftControl,IE_Released,this,&AValleyDriver::Stand).bExecuteWhenPaused=true;
    Input->BindKey(EKeys::F,IE_Pressed,this,&AValleyDriver::Travel);
    Input->BindKey(EKeys::E,IE_Pressed,this,&AValleyDriver::Talk);
    Input->BindKey(EKeys::B,IE_Pressed,this,&AValleyDriver::Enter);
    Input->BindKey(EKeys::H,IE_Pressed,this,&AValleyDriver::Job);
    Input->BindKey(EKeys::C,IE_Pressed,this,&AValleyDriver::Wardrobe);
    Input->BindKey(EKeys::Enter,IE_Pressed,this,&AValleyDriver::Confirm).bExecuteWhenPaused=true;
    Input->BindKey(EKeys::Escape,IE_Pressed,this,&AValleyDriver::Cancel).bExecuteWhenPaused=true;
    Input->BindKey(EKeys::P,IE_Pressed,this,&AValleyDriver::Cancel).bExecuteWhenPaused=true;
    Input->BindKey(EKeys::R,IE_Pressed,this,&AValleyDriver::AskReset).bExecuteWhenPaused=true;
    Input->BindKey(EKeys::M,IE_Pressed,this,&AValleyDriver::Music);
    Input->BindKey(EKeys::Q,IE_Pressed,this,&AValleyDriver::Ascend);
    Input->BindKey(EKeys::Z,IE_Pressed,this,&AValleyDriver::Descend);
    Input->BindKey(EKeys::J,IE_Pressed,this,&AValleyDriver::Journal);
    Input->BindKey(EKeys::T,IE_Pressed,this,&AValleyDriver::Track);
    Input->BindKey(EKeys::One,IE_Pressed,this,&AValleyDriver::One);
    Input->BindKey(EKeys::Two,IE_Pressed,this,&AValleyDriver::Two);
    Input->BindKey(EKeys::Three,IE_Pressed,this,&AValleyDriver::Three);
    Input->BindKey(EKeys::Four,IE_Pressed,this,&AValleyDriver::Four);
    Input->BindKey(EKeys::Five,IE_Pressed,this,&AValleyDriver::Five);
    Input->BindKey(EKeys::Six,IE_Pressed,this,&AValleyDriver::Six);
}
