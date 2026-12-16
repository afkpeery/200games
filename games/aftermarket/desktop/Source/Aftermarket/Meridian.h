#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "GameFramework/SaveGame.h"
#include "Market.h"
#include "Meridian.generated.h"

class UInstancedStaticMeshComponent;
class UDirectionalLightComponent;
class UExponentialHeightFogComponent;
class USkyLightComponent;
class UMaterialInterface;
class UMaterialInstanceDynamic;

UCLASS()
class UMeridianSave : public USaveGame
{
    GENERATED_BODY()
public:
    UPROPERTY(SaveGame) TArray<int32> MarketState;
};

UCLASS()
class AMeridianMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    AMeridianMode();
    virtual AActor* ChoosePlayerStart_Implementation(AController* Player) override;
    virtual void StartPlay() override;
};

struct FMeridianStop
{
    FString Label;
    FString Line;
    FString Offer1;
    FString Offer2;
    FVector Location = FVector::ZeroVector;
    int32 Target = -1;
    USceneComponent* Body = nullptr;
};

UCLASS()
class AMeridianCity : public AActor
{
    GENERATED_BODY()
public:
    AMeridianCity();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;

    Meridian::Book Ledger;
    TArray<FMeridianStop> Stops;
    FString Message;
    int32 Nearest = -1;
    int32 Speaking = -1;
    float MessageTime = 0;
    bool bRain = false;

    void Interact();
    void Pick(int32 Option);
    void EndDay();
    void NewRun();
    void Weather();

private:
    UPROPERTY() TObjectPtr<UStaticMesh> Cube;
    UPROPERTY() TObjectPtr<UStaticMesh> Cylinder;
    UPROPERTY() TObjectPtr<UMaterialInterface> Shape;
    UPROPERTY() TObjectPtr<UDirectionalLightComponent> Sun;
    UPROPERTY() TObjectPtr<UExponentialHeightFogComponent> Fog;
    UPROPERTY() TObjectPtr<USkyLightComponent> Sky;
    UPROPERTY() TObjectPtr<UInstancedStaticMeshComponent> Rain;
    UPROPERTY() TArray<TObjectPtr<USceneComponent>> Cars;
    UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> Asphalt;
    UPROPERTY() TMap<FString, TObjectPtr<UInstancedStaticMeshComponent>> Batches;
    TArray<FTransform> Drops;
    TArray<FVector> Routes;
    float Clock = 0, WeatherClock = 0;
    void BuildStreet();
    void BuildAtmosphere();
    void BuildVisitors();
    void BuildCar(int32 Side, float X, bool Moving);
    void AnimateTraffic(float Seconds, FVector Viewer);
    void AnimateWeather(float Seconds, FVector Viewer);
    UInstancedStaticMeshComponent* Batch(const FString& Kind, const FLinearColor& Color, bool Solid);
    void Box(FVector At, FVector Dimensions, const FLinearColor& Color, const FString& Kind = TEXT("Flat"), bool Solid = false);
    void Light(FVector At, FLinearColor Color, float Lumens, float Radius, USceneComponent* Parent = nullptr);
    void Store(int32 Index, int32 Side, float X);
    void Show(const FString& Text);
    void Save();
};

UCLASS()
class AMeridianPlayer : public ACharacter
{
    GENERATED_BODY()
public:
    AMeridianPlayer();
    virtual void SetupPlayerInputComponent(UInputComponent* Input) override;
private:
    void Forward(float Value);
    void Right(float Value);
    void Turn(float Value);
    void Look(float Value);
    void Run();
    void Walk();
    void Low();
    void Stand();
    void Talk();
    void One();
    void Two();
    void CloseDay();
    void Restart();
    void ToggleRain();
};

UCLASS()
class AMeridianHUD : public AHUD
{
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
};
