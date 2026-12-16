#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "GameFramework/SaveGame.h"
#include "Story.h"
#include "Satin.h"
#include "Solo.h"
#include "Valley.generated.h"

class AValleyCity;
class ACameraActor;
class USpotLightComponent;
class UAudioComponent;
class UBoxComponent;
class UCameraComponent;
class UDirectionalLightComponent;
class UExponentialHeightFogComponent;
class UInstancedStaticMeshComponent;
class UMaterialInstanceDynamic;
class USoundWaveProcedural;
class USpringArmComponent;
class UStaticMesh;
class UStaticMeshComponent;
class UMaterialInterface;
class UValleyResidentMesh;

UCLASS()
class UValleySave : public USaveGame
{
    GENERATED_BODY()
public:
    UPROPERTY(SaveGame) TArray<int32> Record;
    UPROPERTY(SaveGame) TArray<int32> ClubRecord;
};

UCLASS()
class AValleyMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    AValleyMode();
    virtual AActor* ChoosePlayerStart_Implementation(AController* Player) override;
    virtual void StartPlay() override;
};

UCLASS()
class AValleyDriver : public ACharacter
{
    GENERATED_BODY()
public:
    explicit AValleyDriver(const FObjectInitializer& ObjectInitializer);
    void StopToFace(FVector Point);
    void ResetMotion();
    virtual void SetupPlayerInputComponent(UInputComponent* Input) override;
    virtual void Tick(float Seconds) override;
    void SetOutfit(const Valley::Story& Progress);
    void SetRiding(bool Value, FVector At);
    void Preview(bool Enabled);
    void SetAudience(bool Watching);
    void ReturnHome();
    bool bRiding=false;
    bool bBraking=false;
    float Pedal=0;
    float Wheel=0;

private:
    UPROPERTY() TObjectPtr<USpringArmComponent> Boom;
    UPROPERTY() TObjectPtr<UCameraComponent> Lens;
    UPROPERTY() TObjectPtr<UValleyResidentMesh> Body;
    UPROPERTY() TObjectPtr<AValleyCity> City;
    float LookTimer=0;
    int32 Figure=-1;
    void Throttle(float V);
    void Steer(float V);
    void YawMouse(float V);
    void PitchMouse(float V);
    void Fast();
    void Slow();
    void Brake();
    void Release();
    void Low();
    void Stand();
    void Travel();
    void Talk();
    void Enter();
    void Job();
    void Wardrobe();
    void Confirm();
    void Cancel();
    void AskReset();
    void Music();
    void Ascend();
    void Descend();
    void Journal();
    void Track();
    void One();
    void Two();
    void Three();
    void Four();
    void Five();
    void Six();
};

struct FValleyTraffic
{
    USceneComponent* Root=nullptr;
    FVector Direction=FVector::ForwardVector;
    double Speed=0;
};

struct FValleyWalker
{
    USceneComponent* Root=nullptr;
    FVector Origin=FVector::ZeroVector;
    float Phase=0;
};

UCLASS()
class AValleyCity : public AActor
{
    GENERATED_BODY()
public:
    AValleyCity();
    virtual void BeginPlay() override;
    virtual void Tick(float Seconds) override;

    Valley::Story Progress;
    Valley::Coupe Palomino;
    Satin::Campaign Club;
    Satin::Visit Personal;
    Satin::Track Tracking=Satin::Track::Film;
    int32 Floor=1;
    bool bJournal=false;
    bool bEnding=false;
    double CueFlash=0;
    int32 LastButton=-1;
    bool bCueMatched=false;
    Satin::Address Focus() const;
    bool TrackingClub() const { return Tracking!=Satin::Track::Film; }
    void Lift(AValleyDriver* Lead,int32 Step);
    void Journal();
    void Track();
    void NightChoice(AValleyDriver* Lead,int32 Button);
    bool bReady=false;
    bool bMenu=false;
    bool bEdit=false;
    bool bConfirmReset=false;
    bool bRadio=false;
    float Time=0;
    float NoticeTime=0;
    FString Notice;
    int32 Nearby=-1;
    int32 Inside=-1;
    int32 Speaker=-1;
    bool bChapter=false;
    bool bAdvice=false;

    bool Locked() const { return bMenu || bEdit || bJournal || bEnding || Speaker>=0 || Club.Set.Live() || Personal.Open(); }
    void StepVehicle(AValleyDriver* Lead,float Seconds);
    void SwitchRide(AValleyDriver* Lead);
    void Interact(AValleyDriver* Lead);
    void Door(AValleyDriver* Lead);
    void Job(AValleyDriver* Lead);
    void Style(AValleyDriver* Lead);
    void Choice(AValleyDriver* Lead, int32 Index);
    void Accept(AValleyDriver* Lead);
    void Back(AValleyDriver* Lead);
    void Restart(AValleyDriver* Lead);
    void Radio();
    Valley::Point PersonLocation(int32 Index) const;
    Valley::Point Destination() const;
    FString Hint(const AValleyDriver* Lead) const;

private:
    UPROPERTY() TObjectPtr<UStaticMesh> Cube;
    UPROPERTY() TObjectPtr<UStaticMesh> Cylinder;
    UPROPERTY() TObjectPtr<UStaticMesh> Sphere;
    UPROPERTY() TObjectPtr<UMaterialInterface> Basic;
    UPROPERTY() TMap<FString,TObjectPtr<UMaterialInstanceDynamic>> Paint;
    UPROPERTY() TMap<FString,TObjectPtr<UInstancedStaticMeshComponent>> Parts;
    UPROPERTY() TObjectPtr<UDirectionalLightComponent> Sun;
    UPROPERTY() TObjectPtr<UExponentialHeightFogComponent> Haze;
    UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> Signals;
    bool bNorthRed=false;
    UPROPERTY() TObjectPtr<USceneComponent> Coupe;
    UPROPERTY() TObjectPtr<UBoxComponent> Parked;
    UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> Finish;
    UPROPERTY() TArray<TObjectPtr<USceneComponent>> Wheels;
    UPROPERTY() TArray<TObjectPtr<USceneComponent>> Residents;
    UPROPERTY() TArray<TObjectPtr<USceneComponent>> Cases;
    UPROPERTY() TObjectPtr<USceneComponent> Beacon;
    UPROPERTY() TObjectPtr<UAudioComponent> Tuner;
    UPROPERTY() TObjectPtr<UAudioComponent> SetAudio;
    UPROPERTY() TObjectPtr<USoundWaveProcedural> Score;
    UPROPERTY() TArray<TObjectPtr<UAudioComponent>> CueAudio;
    UPROPERTY() TArray<TObjectPtr<USoundWaveProcedural>> Stings;
    UPROPERTY() TArray<TObjectPtr<USpotLightComponent>> StageLights;
    UPROPERTY() TArray<TObjectPtr<USceneComponent>> StageFans;
    UPROPERTY() TObjectPtr<USceneComponent> MirrorBall;
    UPROPERTY() TObjectPtr<ACameraActor> ShowCamera;
    UPROPERTY() TObjectPtr<ACameraActor> SoloCamera;
    UPROPERTY() TObjectPtr<ACameraActor> TalkCamera;
    void PersonalChoice(AValleyDriver* Lead,int32 Button);
    void ReturnFromVisit(AValleyDriver* Lead,bool Leave);
    void PersonalView(AValleyDriver* Lead);
    void FrameSolo(float Seconds=0.f);
    void BuildFloors(int32 Place);
    void StaffFloors();
    void UpdateStaff(float Seconds,FVector Viewer);
    void PlaySet(AValleyDriver* Lead);
    void StageTick(AValleyDriver* Lead,float Seconds);
    void SetMusic(int32 Artist,bool Alternate=false);
    void Accent(int32 Button);
    void ResetStage(AValleyDriver* Lead);
    UPROPERTY() TObjectPtr<USoundWaveProcedural> Station;
    TMap<FString,TArray<FTransform>> Layout;
    TArray<FValleyTraffic> Cars;
    TArray<FValleyWalker> Extras;
    std::array<int,6> PreviousStyle{};
    int32 MusicBar=0;
    FVector LastSafe=FVector::ZeroVector;
    void BuildGrid();
    void BuildVenue(int32 Place);
    void BuildTraffic();
    void BuildSky();
    void AnimateStreet(float Seconds, FVector Viewer);
    void AnimatePeople(float Seconds, FVector Viewer);
    void Palm(FVector At,float Height,float Heading);
    void Traffic(float Seconds);
    void Show(const FString& Text);
    void Save();
    void ChangeCostume(AValleyDriver* Lead);
    void UpdateCases();
    void FinishConversation();
    void AudioTick();
    void UpdateCarTransform();

    USceneComponent* MotorCar(FVector At,float Yaw,FLinearColor Color,bool Hero);
    UMaterialInstanceDynamic* Material(FString Kind,FLinearColor Color);
    void Primitive(UStaticMesh* Mesh,FVector At,FVector Dim,FRotator Tilt,FLinearColor Color,FString Kind,bool Solid);
    void Box(FVector At,FVector Dim,FLinearColor Color,FString Kind=TEXT("Flat"),bool Solid=false);
    void Neon(FVector At,float Yaw,FString Text,float Size,FLinearColor Color);
    void Lamp(FVector At,FLinearColor Color,float Lumens,float Reach);
};

UCLASS()
class AValleyHUD : public AHUD
{
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
};
