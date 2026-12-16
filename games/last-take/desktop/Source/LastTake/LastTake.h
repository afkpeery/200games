#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/SaveGame.h"
#include "Lot.h"
#include "LastTake.generated.h"

class UAudioComponent;
class UCameraComponent;
class UDirectionalLightComponent;
class UExponentialHeightFogComponent;
class UInstancedStaticMeshComponent;
class UMaterialInterface;
class UPointLightComponent;
class UStaticMesh;
class UTextRenderComponent;

UCLASS()
class UTakeRecords : public USaveGame
{
    GENERATED_BODY()
public:
    UPROPERTY(SaveGame) TArray<int32> Meters;
    UPROPERTY(SaveGame) TArray<int32> Points;
    UPROPERTY(SaveGame) int32 Completed = 0;
    UPROPERTY(SaveGame) int32 Assignment = -1;
};

UCLASS()
class ATakeMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    ATakeMode();
    virtual AActor* ChoosePlayerStart_Implementation(AController* Player) override;
};

enum class ETakeScene { Slate, Chase, Backlot, Wrap };

struct FTakeBatch
{
    UInstancedStaticMeshComponent* Group = nullptr;
    TArray<FTransform> Instances;
    bool Dynamic = false;
};

UCLASS()
class ATakePawn : public APawn
{
    GENERATED_BODY()
public:
    ATakePawn();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    virtual void SetupPlayerInputComponent(UInputComponent* Input) override;

    ETakeScene Scene = ETakeScene::Slate;
    Backlot::Chase Run;
    Backlot::Lot Lot;
    bool Daily = false, Held = false, Silent = false, Calm = false;
    FString Day;
    int32 Speaking = -1;
    FString Message;
    float MessageTime = 0;
    UPROPERTY() TObjectPtr<UTakeRecords> Scores;
    int32 SetIndex() const;
    FString SetName(int32 Index) const;
    FString CrewName(int32 Index) const;
    FString Brief(int32 Index) const;

private:
    UPROPERTY() TObjectPtr<UCameraComponent> View;
    UPROPERTY() TObjectPtr<UStaticMesh> Cube;
    UPROPERTY() TObjectPtr<UStaticMesh> Drum;
    UPROPERTY() TObjectPtr<UStaticMesh> Orb;
    UPROPERTY() TObjectPtr<UMaterialInterface> Paint;
    UPROPERTY() TObjectPtr<UDirectionalLightComponent> KeyLight;
    UPROPERTY() TObjectPtr<UExponentialHeightFogComponent> Fog;
    UPROPERTY() TObjectPtr<UPointLightComponent> Fill;
    UPROPERTY() TObjectPtr<USceneComponent> Hero;
    UPROPERTY() TObjectPtr<USceneComponent> Enforcer;
    UPROPERTY() TArray<TObjectPtr<USceneComponent>> Crew;
    UPROPERTY() TArray<TObjectPtr<UTextRenderComponent>> SignPool;
    UPROPERTY() TMap<FString,TObjectPtr<UMaterialInterface>> Surfaces;
    UPROPERTY() TArray<TObjectPtr<UAudioComponent>> Voices;
    TArray<float> VoiceEnds;
    TMap<FString,FTakeBatch> Batches;
    int32 SignCount = 0, BuiltTile = -999, LastSet = -1;
    bool DynamicPass = false;
    float Clock = 0, Yaw = 0, Pitch = -10, ChaseYaw = 0, FootTime = 0;
    double Pending = 0;
    FString SaveSlot;

    void Start(bool IsDaily);
    void Endless();
    void DailyRun();
    void Retry();
    void Title();
    void Explore();
    void PauseRun();
    void Mute();
    void Motion();
    void LeftLane();
    void RightLane();
    void TurnLeft();
    void TurnRight();
    void JumpNow();
    void DuckNow();
    void Chat();
    void Accept();
    void Ask();
    void Leave();
    void Exit();
    void Finish();
    void ReadScores(const FString& Slot);
    void SaveJobs();
    void MessageFor(const FString& Text, float Duration=2.5f);
    void Cue(double Frequency, double Duration=.09, double Volume=.18);
    void Silence();
    void MoveLot(double DT, APlayerController* PC);
    void SetUpStage();
    void Present(float DT, bool Reset=false);
    void Dress(const Backlot::Tile& T);
    void Action(const Backlot::Tile& T);
    void Lighting(int32 Set);
    void Shape(UStaticMesh* Mesh, const FString& Material, FLinearColor Tint,
               FVector At, FVector Size, FRotator Rotation=FRotator::ZeroRotator);
    void Sign(const FString& Text, FVector At, double Direction, float Height, FLinearColor Color);
    void Flush();
};

UCLASS()
class ATakeHUD : public AHUD
{
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
};
