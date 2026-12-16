#include "Solo.h"
#include "Valley.h"
#include "ValleyArt.h"
#include "ValleyPeople.h"
#include "Camera/CameraActor.h"
#include "Components/AudioComponent.h"
#include "Components/SpotLightComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"

using namespace ValleyArt;

void AValleyCity::PersonalChoice(AValleyDriver* Lead,int32 Button)
{
    if (!Personal.Open())
    {
        const int Who=Speaker-Satin::FirstResident;
        if ((Button!=4 && Button!=5) || Progress.Active>=0 || Lead->bRiding ||
            Lead->GetCharacterMovement()->IsFalling() || !Personal.Begin(Club,Who,Inside,Floor)) return;
        NoticeTime=0;
        Lead->GetCharacterMovement()->StopMovementImmediately();
        Lead->SetAudience(true);
        if (bRadio && Tuner) Tuner->SetPaused(true);
        if (Button==5) Personal.Play();
        PersonalView(Lead);
        return;
    }
    if (Button>=0 && Button<4) Personal.Ask(Button);
    if (Button==4) Personal.More();
    if (Button==5 && Personal.Play()) PersonalView(Lead);
}

void AValleyCity::FrameSolo(float Seconds)
{
    if (!SoloCamera || !Personal.Dancing()) return;
    // Keep the complete figure, boots and feather tips in frame. Camera
    // changes stay on the audience side of the stage throughout the number.
    const double Pan=std::sin(Personal.Fraction()*2.*Valley::Pi);
    const double Offset=Personal.Wide ? 206. : (Personal.Alternate ? -96. : 96.)*Pan;
    const auto Seat=Local(0,Offset,Personal.Wide ? 541. : 655.,Satin::Base(2)+190.);
    const auto At=Seconds>0.f ? FMath::VInterpTo(SoloCamera->GetActorLocation(),Seat,Seconds,4.f) : Seat;
    const auto Center=World(Satin::Stage.At(),Satin::Base(2)+169.);
    SoloCamera->SetActorLocationAndRotation(At,(Center-At).Rotation());
}

void AValleyCity::PersonalView(AValleyDriver* Lead)
{
    auto* PC=Cast<APlayerController>(Lead->GetController());
    if (Personal.Dancing())
    {
        FrameSolo();
        if (PC && SoloCamera) PC->SetViewTargetWithBlend(SoloCamera,.36f);
        SetMusic(Personal.Artist,Personal.Alternate);
        return;
    }
    if (SetAudio) SetAudio->Stop();
    const int Index=Satin::FirstResident+Personal.Artist;
    if (Residents.IsValidIndex(Index))
        ValleyPeople::Perform(Residents[Index],0,-1,-1);
    const auto FocusPoint=World(Satin::Stage.At(),Satin::Base(2)+196.);
    for (int I=0;I<StageLights.Num();++I)
    {
        const auto* Component=StageLights[I].Get();
        StageLights[I]->SetWorldRotation((FocusPoint-Component->GetComponentLocation()).Rotation());
        StageLights[I]->SetIntensity(I ? 3400.f : 2100.f);
        StageLights[I]->SetLightColor(I ? Flax : Mint);
    }
    if (PC && TalkCamera) PC->SetViewTargetWithBlend(TalkCamera,.35f);
}

void AValleyCity::ReturnFromVisit(AValleyDriver* Lead,bool Leave)
{
    if (!Personal.Open()) return;
    if (!Leave && Personal.Dancing())
    {
        Personal.ReturnToTalk();
        PersonalView(Lead);
        return;
    }
    const int Index=Satin::FirstResident+Personal.Artist;
    if (Residents.IsValidIndex(Index))
        ValleyPeople::Perform(Residents[Index],0,-1,-1);
    Personal.Close();
    Lead->SetAudience(false);
    ResetStage(Lead);
    if (Leave) FinishConversation();
}
