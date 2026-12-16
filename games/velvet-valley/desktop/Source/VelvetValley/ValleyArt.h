#pragma once

#include "CoreMinimal.h"
#include "Components/SceneComponent.h"
#include "GameFramework/Actor.h"
#include "Story.h"

namespace ValleyArt
{
inline const FLinearColor Ink(.033f,.018f,.025f);
inline const FLinearColor Copper(.65f,.26f,.08f);
inline const FLinearColor Maroon(.35f,.035f,.06f);
inline const FLinearColor Flax(.86f,.74f,.53f);
inline const FLinearColor Sage(.12f,.24f,.21f);
inline const FLinearColor Pool(.063f,.58f,.63f);
inline const FLinearColor Silver(.69f,.72f,.71f);
inline const FLinearColor Amber(1.f,.53f,.16f);
inline const FLinearColor Rose(1.f,.18f,.25f);
inline const FLinearColor Mint(.4f,1.f,.8f);
inline const FLinearColor Stucco(.95f,.69f,.47f);
inline const FLinearColor Denim(.085f,.13f,.17f);

inline Valley::Point ToPoint(FVector V) { return {V.X,V.Y}; }
inline FVector World(Valley::Point P,double Heights=0) { return FVector(P.X,P.Y,Heights); }
inline FVector Local(int Venue,double Along,double Depth,double Z)
{
    return World(Valley::Lots[Venue].Local(Along,Depth),Z);
}

template<typename T>
T* Attach(AActor* Owner,USceneComponent* Parent,FVector At)
{
    T* Part=NewObject<T>(Owner);
    Part->SetupAttachment(Parent);
    Part->SetRelativeLocation(At);
    Part->SetMobility(EComponentMobility::Movable);
    Part->RegisterComponent();
    return Part;
}
}
