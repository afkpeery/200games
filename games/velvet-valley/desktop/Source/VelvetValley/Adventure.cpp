#include "Valley.h"
#include "Script.h"
#include "SatinScript.h"
#include "ValleyArt.h"
#include "ValleyPeople.h"
#include "Components/AudioComponent.h"
#include "Components/BoxComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/Controller.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundWaveProcedural.h"

using namespace ValleyArt;

namespace
{
constexpr const TCHAR* Slot = TEXT("VelvetValley_1977_v1");

int32 Entrance(Valley::Point At)
{
    for (int32 I=0;I<7;++I)
        if (At.Distance(Valley::Lots[I].Door())<500.) return I;
    return -1;
}
}

Valley::Point AValleyCity::PersonLocation(int32 Index) const
{
    if (Index>=0 && Index<5) return Valley::Lots[Index].Contact();
    if (Index==5) return {-4260,1150};
    if (Index==6) return {-1530,-13140};
    if (Index>=7 && Index<14) return Valley::Lots[Index-7].Local(0,1087);
    if (Index>=Satin::FirstResident && Index<Satin::FirstResident+Satin::Count)
        return Club.InRoom(Index-Satin::FirstResident,Floor).At();
    return {};
}

Valley::Point AValleyCity::Destination() const
{
    if (Progress.Active>=0) return Valley::Lots[Progress.Active].Door();
    if (TrackingClub())
    {
        const auto Goal=Focus();
        if (Inside<0)
            return Valley::Lots[Goal.Venue].Local(0,-217.);
        if (Goal.Venue!=Inside) return Floor==1 ? Valley::Lots[Inside].Door() : Satin::Landing(Inside,Floor).At();
        if (Floor!=Goal.Floor) return Satin::Landing(Inside,Floor).At();
        return Goal.At();
    }
    return PersonLocation(Progress.Contact());
}

void AValleyCity::BeginPlay()
{
    Super::BeginPlay();
    if (UGameplayStatics::DoesSaveGameExist(Slot,0))
    {
        auto* Data=Cast<UValleySave>(UGameplayStatics::LoadGameFromSlot(Slot,0));
        Valley::Story::Record Snapshot{};
        if (Data && Data->Record.Num()==static_cast<int32>(Snapshot.size()))
        {
            std::copy_n(Data->Record.GetData(),Snapshot.size(),Snapshot.data());
            if (!Progress.Restore(Snapshot)) Show(TEXT("That save was invalid. Starting a new story."));
            else if (Data->ClubRecord.Num()>0)
            {
                Satin::Campaign::Record JournalData{};
                const bool RightSize=Data->ClubRecord.Num()==static_cast<int32>(JournalData.size());
                if (RightSize) std::copy_n(Data->ClubRecord.GetData(),JournalData.size(),JournalData.data());
                if (!RightSize || !Club.Restore(JournalData)) Show(TEXT("Club record damaged. Film story restored."));
                else if (Club.Request>=0) Tracking=Satin::Track::Request;
                else if (Club.Booking>=0) Tracking=Satin::Track::Booked;
                else if (Club.Signed()>0) Tracking=Satin::Track::Club;
            }
        }
        else Show(TEXT("Could not read the old save. Starting a new story."));
    }
    BuildGrid();
    BuildTraffic();
    for (int32 I=0;I<14;++I)
    {
        const auto* Model=I<7 ? Valley::Locals[I].Rig : Valley::Venues[I-7].Rig;
        auto* Person=ValleyPeople::Spawn(this,Model,World(PersonLocation(I),I<7 ? 1. : 8.));
        if (Person)
        {
            const int Side=I<5 ? Valley::Lots[I].Side : I>=7 ? Valley::Lots[I-7].Side : I==5 ? 1 : -1;
            Person->SetRelativeRotation(FRotator(0,-90.*Side,0));
        }
        Residents.Add(Person);
    }
    StaffFloors();
    for (int32 I=0;I<15;++I)
    {
        const FVector Origin(-17400.+(I/5)*12000.,(I%5-2)*12000.+(I%2 ? -1. : 1.)*1175.,1.);
        auto* Root=ValleyPeople::Spawn(this,Valley::Bodies[I%4],Origin);
        if (Root) Extras.Add({Root,Origin,I*1.747f});
    }
    auto Piece=[&](USceneComponent* Parent,FVector At,FVector Dim,UMaterialInstanceDynamic* Coat)
    {
        auto* Component=Attach<UStaticMeshComponent>(this,Parent,At);
        Component->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Component->SetStaticMesh(Cube);
        Component->SetRelativeScale3D(Dim*.01);
        Component->SetMaterial(0,Coat);
        return Component;
    };
    auto* Gold=Material(TEXT("Glow"),Amber);
    auto* Trim=Material(TEXT("Chrome"),Flax);
    Beacon=Attach<USceneComponent>(this,RootComponent,FVector::ZeroVector);
    Piece(Beacon,{0,0,0},{33,33,33},Gold)->SetRelativeRotation(FRotator(45,0,35));
    for (int32 I=0;I<3;++I)
    {
        auto* Item=Attach<USceneComponent>(this,RootComponent,FVector::ZeroVector);
        Piece(Item,{0,0,0},{66,27,47},Gold);
        for (int Side : {-1,1})
        {
            Piece(Item,{Side*23.,0,0},{4,29,49},Trim);
            Piece(Item,{Side*10.,0,27},{3,5,10},Trim);
        }
        Piece(Item,{0,0,31},{23,6,4},Trim);
        Cases.Add(Item);
    }
    UpdateCases();
    BuildSky();
    bReady=true;
}

void AValleyCity::AnimatePeople(float Seconds,FVector Viewer)
{
    auto Face=[&](USceneComponent* Person,FVector At,double Yaw,bool Talking,bool Walking)
    {
        const double D=FVector::DistSquared2D(At,Viewer);
        const bool Visible=D<13000.*13000.;
        if (Person->IsVisible()!=Visible) Person->SetVisibility(Visible);
        if (!Visible) return;
        if (D<660.*660. && !Walking) Yaw=(Viewer-At).Rotation().Yaw;
        const FRotator Desired(0,Yaw,0);
        Person->SetRelativeRotation(Walking ? Desired : FMath::RInterpTo(Person->GetRelativeRotation(),Desired,Seconds,5.f));
        if (Walking || D<4700.*4700.) ValleyPeople::Pose(Person,Time,Talking,Walking);
    };
    UpdateStaff(Seconds,Viewer);
    for (int32 I=0;I<Satin::FirstResident;++I)
    {
        auto* Person=Residents[I].Get();
        if (Person) Face(Person,Person->GetRelativeLocation(),Person->GetRelativeRotation().Yaw,Speaker==I,false);
    }
    for (auto& Walker : Extras)
    {
        const auto Walk=ValleyMotion::Patrol::Sample(Time+Walker.Phase*300./ValleyMotion::Patrol::Speed);
        const FVector At=Walker.Origin+FVector(Walk.Position,0,0);
        Walker.Root->SetRelativeLocation(At);
        Face(Walker.Root,At,Walk.Yaw,false,true);
    }
}

void AValleyCity::UpdateCases()
{
    for (int32 I=0;I<Cases.Num();++I)
    {
        const bool Visible=Progress.Active>=0 && !(Progress.Cases&(1<<I));
        Cases[I]->SetVisibility(Visible,true);
        if (!Visible) continue;
        const auto P=Valley::CaseLocations[I];
        Cases[I]->SetRelativeLocation(Local(Progress.Active,P.X,P.Y,42));
    }
}

void AValleyCity::Tick(float Seconds)
{
    Super::Tick(Seconds);
    auto* Lead=Cast<AValleyDriver>(UGameplayStatics::GetPlayerPawn(this,0));
    if (!bReady || bMenu || !Lead) return;
    Time+=Seconds;
    NoticeTime=FMath::Max(0.f,NoticeTime-Seconds);
    LastSafe=Lead->GetActorLocation();
    const auto At=ToPoint(LastSafe);
    Inside=Valley::Interior(At);
    Floor=Satin::Level(Inside,LastSafe.Z);
    Nearby=-1;
    StageTick(Lead,Seconds);
    if (Progress.Active>=0)
    {
        const int32 Venue=Progress.Active;
        const auto Event=Progress.Tick(Seconds,At);
        if (Event!=Valley::JobEvent::None)
        {
            UpdateCases();
            if (Event==Valley::JobEvent::Paid)
            {
                Show(FString::Printf(TEXT("Job complete    +$%d"),Valley::Fees[Venue]));
                Save();
            }
            else Show(Event==Valley::JobEvent::LeftEarly ? TEXT("Missing cases. Go back inside and try again.") :
                      TEXT("Out of time. You can try the job again."));
        }
    }
    else if (!Lead->bRiding && Floor>1 && !Club.Set.Live() && !Personal.Open())
    {
        const int32 Who=Club.Nearest(Inside,Floor,At);
        if (Who>=0) Nearby=Satin::FirstResident+Who;
    }
    else if (!Lead->bRiding && Floor==1)
    {
        double Best=500.;
        for (int32 I=Inside<0 ? 0 : Inside+7; I<(Inside<0 ? 7 : Inside+8); ++I)
        {
            const double Gap=At.Distance(PersonLocation(I));
            if (Gap<Best) { Best=Gap; Nearby=I; }
        }
    }
    AnimateStreet(Seconds,LastSafe);
    if (bRadio && !Club.Set.Live() && !Personal.Open()) AudioTick();
}

void AValleyCity::Show(const FString& Message)
{
    Notice=Message;
    NoticeTime=3.7f;
}

void AValleyCity::Save()
{
    auto* Data=CastChecked<UValleySave>(UGameplayStatics::CreateSaveGameObject(UValleySave::StaticClass()));
    const auto Snapshot=Progress.Save();
    Data->Record.Append(Snapshot.data(),static_cast<int32>(Snapshot.size()));
    const auto Ledger=Club.Save();
    Data->ClubRecord.Append(Ledger.data(),static_cast<int32>(Ledger.size()));
    if (!UGameplayStatics::SaveGameToSlot(Data,Slot,0)) Show(TEXT("Save failed. Your current session is still active."));
}

FString AValleyCity::Hint(const AValleyDriver* Lead) const
{
    if (Lead->bRiding)
        return Palomino.Parked() ? TEXT("F  Step out of the Palomino") : TEXT("Space  Brake    /    F  Get out after stopping");
    const auto At=ToPoint(Lead->GetActorLocation());
    if (Progress.Active>=0 && Progress.Cases!=7) return TEXT("E  Collect a gold case");
    FString Prompt;
    if (Floor>1)
    {
        if (Nearby>=Satin::FirstResident)
        {
            const int Who=Nearby-Satin::FirstResident;
            Prompt=FString::Printf(TEXT("E  Talk to %s"),Satin::Cast[Who].Name);
            if (Inside==0 && Floor==2 && Who<=Satin::Kit) Prompt+=TEXT("    /    Chat or free solo");
        }
        if (Club.AtConsole(Inside,Floor,At)) Prompt+=TEXT("    H  Run booked set");
        if (Satin::AtLift(Inside,At))
        {
            if (Floor<Satin::TopFloor(Inside)) Prompt+=TEXT("    Q  Green Room");
            Prompt+=TEXT("    Z  Lift down");
        }
        if (Prompt.IsEmpty()) Prompt=TEXT("Find the blue mat at the lift.    Z  Down     J  Journal");
        return Prompt.TrimStartAndEnd();
    }
    if (Nearby>=0)
        Prompt=FString::Printf(TEXT("E  Talk to %s"), Nearby<7 ? Valley::Locals[Nearby].Name : Valley::Venues[Nearby-7].Host);
    if (Inside>=0 && Progress.Active<0 && Valley::Fees[Inside] && !(Progress.Jobs&(1<<Inside)))
        Prompt+=FString::Printf(TEXT("    H  %s   $%d"),Valley::Venues[Inside].Job,Valley::Fees[Inside]);
    if (Inside>=0 && Progress.Active<0 && Satin::AtLift(Inside,At))
        Prompt+=FString::Printf(TEXT("    Q  Lift to %s"),Satin::Room(Inside,2));
    const int32 I=Entrance(At);
    if (I>=0) Prompt+=Inside>=0 ? FString(TEXT("    B  Step outside")) : FString::Printf(TEXT("    B  Enter %s"),Valley::Venues[I].Sign);
    if (Inside<0 && Palomino.Nearby(At)) Prompt+=TEXT("    F  Drive the Palomino");
    return Prompt.TrimStartAndEnd();
}

void AValleyCity::Interact(AValleyDriver* Lead)
{
    if (bMenu || bEdit || bJournal || bEnding || Club.Set.Live() || Lead->bRiding) return;
    if (Personal.Open()) { ReturnFromVisit(Lead,false); return; }
    if (Speaker>=0) { FinishConversation(); return; }
    if (Progress.Active>=0)
    {
        if (Progress.Take(ToPoint(Lead->GetActorLocation())))
        {
            UpdateCases();
            Show(Progress.Cases==7 ? TEXT("All three! Take them 100 m from the door.") : TEXT("Case collected."));
        }
        else if (Progress.Cases!=7) Show(TEXT("Move closer to a gold case."));
        return;
    }
    if (Nearby<0) { Show(TEXT("Walk up to a contact or the lobby desk.")); return; }
    Speaker=Nearby;
    bChapter=Speaker==Progress.Contact();
    bAdvice=false;
    Lead->StopToFace(World(PersonLocation(Speaker)));
}

void AValleyCity::FinishConversation()
{
    if (Speaker<0) return;
    if (bChapter)
    {
        const int32 Amount=Progress.Complete(Speaker,true);
        Show(FString::Printf(TEXT("%s    +$%d"),Progress.Stage==8 ? TEXT("Premiere night! Story complete.") : TEXT("Chapter complete"),Amount));
        Save();
    }
    Speaker=-1;
    bAdvice=bChapter=false;
}

void AValleyCity::Door(AValleyDriver* Lead)
{
    if (Locked() || Lead->bRiding) return;
    if (Floor>1) { Show(TEXT("Use Z at the lift to return to the lobby.")); return; }
    const int32 I=Entrance(ToPoint(Lead->GetActorLocation()));
    if (I<0) { Show(TEXT("Walk to a marquee entrance first.")); return; }
    if (Inside>=0 && Progress.Active>=0 && Progress.Cases!=7)
    {
        Show(TEXT("Collect all three cases before leaving."));
        return;
    }
    const FRotator Facing(0,(Inside>=0 ? -90. : 90.)*Valley::Lots[I].Side,0);
    Lead->GetCharacterMovement()->StopMovementImmediately();
    if (Lead->TeleportTo(Local(I,0,Inside>=0 ? -197 : 220,111),Facing))
    {
        Lead->ResetMotion();
        if (auto* Controller=Lead->GetController()) Controller->SetControlRotation(Facing);
        Inside=Valley::Interior(ToPoint(Lead->GetActorLocation()));
        Nearby=-1;
    }
}

void AValleyCity::Job(AValleyDriver* Lead)
{
    if (Lead->bRiding || bMenu || bEdit || bJournal || bEnding || Club.Set.Live() ||
        Progress.Active>=0 || (Speaker>=0 && Speaker<7)) return;
    if (Floor>1)
    {
        if (Inside==0 && Floor==2) PlaySet(Lead);
        else Show(TEXT("Visit Starlight 2F for stage shifts. Courier jobs start in the lobby."));
        return;
    }
    if (Inside>=0 && Progress.Begin(Inside))
    {
        Speaker=-1;
        bAdvice=bChapter=false;
        Show(TEXT("90 seconds. Collect three cases and travel 100 m."));
        UpdateCases();
    }
    else Show(TEXT("Look inside the club, studio, motel or bank for a new job."));
}

void AValleyCity::Style(AValleyDriver* Lead)
{
    if (Locked() || Lead->bRiding || Progress.Active>=0 || Lead->GetCharacterMovement()->IsFalling()) return;
    PreviousStyle=Progress.Style;
    Lead->GetCharacterMovement()->StopMovementImmediately();
    Lead->Preview(true);
    bEdit=true;
}

void AValleyCity::ChangeCostume(AValleyDriver* Lead)
{
    Lead->SetOutfit(Progress);
    if (Finish) Finish->SetVectorParameterValue(TEXT("Color"),Valley::Paints[Progress.Style[4]]);
}

void AValleyCity::Choice(AValleyDriver* Lead,int32 Index)
{
    if (Club.Set.Live() || Speaker>=Satin::FirstResident) { NightChoice(Lead,Index); return; }
    if (bEdit && Index>=0 && Index<6)
    {
        int& Item=Progress.Style[Index];
        Item=(Item+1)%Valley::Story::Varieties[Index];
        ChangeCostume(Lead);
    }
    else if (Speaker>=0)
    {
        if (Index==1 && Speaker<7 && !bChapter) bAdvice=true;
        else if (Index==0) FinishConversation();
    }
}

void AValleyCity::Accept(AValleyDriver* Lead)
{
    if (bMenu)
    {
        if (bConfirmReset)
        {
            if (Club.Set.Live()) ResetStage(Lead);
            Club={};
            Floor=1;
            Tracking=Satin::Track::Film;
            bJournal=bEnding=false;
            Progress={};
            Palomino={};
            Lead->ReturnHome();
            Parked->SetCollisionProfileName(TEXT("BlockAll"));
            Parked->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
            UpdateCarTransform();
            ChangeCostume(Lead);
            UpdateCases();
            Inside=Nearby=-1;
            bConfirmReset=false;
            Show(TEXT("A new summer in the Valley."));
            Save();
        }
        Back(Lead);
    }
    else if (Personal.Open()) ReturnFromVisit(Lead,false);
    else if (bJournal || bEnding) bJournal=bEnding=false;
    else if (bEdit)
    {
        bEdit=false;
        Lead->Preview(false);
        Save();
    }
    else if (Speaker>=0) FinishConversation();
}

void AValleyCity::Back(AValleyDriver* Lead)
{
    if (Personal.Open()) ReturnFromVisit(Lead,true);
    else if (bJournal || bEnding) bJournal=bEnding=false;
    else if (bEdit)
    {
        Progress.Style=PreviousStyle;
        ChangeCostume(Lead);
        bEdit=false;
        Lead->Preview(false);
    }
    else if (Speaker>=0)
    {
        Speaker=-1;
        bAdvice=bChapter=false;
    }
    else if (bConfirmReset) bConfirmReset=false;
    else
    {
        bMenu=!bMenu;
        UGameplayStatics::SetGamePaused(this,bMenu);
    }
}

void AValleyCity::Restart(AValleyDriver* Lead)
{
    if (bMenu) bConfirmReset=true;
}

void AValleyCity::Radio()
{
    if (bMenu || Club.Set.Live() || Personal.Open()) return;
    bRadio=!bRadio;
    if (!bRadio)
    {
        if (Tuner) Tuner->Stop();
        if (Station) Station->ResetAudio();
        Show(TEXT("Radio off"));
        return;
    }
    if (!Station)
    {
        Station=NewObject<USoundWaveProcedural>(this);
        Station->SetSampleRate(22050);
        Station->NumChannels=1;
        Station->Duration=INDEFINITELY_LOOPING_DURATION;
        Tuner=Attach<UAudioComponent>(this,RootComponent,FVector::ZeroVector);
        Tuner->SetSound(Station);
        Tuner->SetVolumeMultiplier(.45f);
    }
    AudioTick();
    Tuner->Play();
    Show(TEXT("97.7 FM    /    Sunset Electric"));
}

void AValleyCity::AudioTick()
{
    if (!Station || Station->GetAvailableAudioByteCount()>22050) return;
    // An original eight-bar electric-piano progression. Queue one bar ahead.
    constexpr int32 Beat=13230;
    constexpr double Hz=22050.;
    constexpr int32 Chords[8][5]={
        {41,57,60,64,67},{40,55,59,62,67},{38,53,57,60,64},{43,53,59,62,69},
        {36,55,59,64,67},{33,55,60,64,69},{38,53,57,60,65},{43,53,59,62,67}
    };
    const auto& Notes=Chords[MusicBar];
    double Freq[5];
    for (int32 N=0;N<5;++N) Freq[N]=2.*Valley::Pi*440.*std::pow(2.,(Notes[N]-69.)/12.);
    TArray<int16> Samples;
    Samples.SetNumUninitialized(4*Beat);
    for (int32 I=0;I<Samples.Num();++I)
    {
        const double T=I/Hz;
        const double B=(I%Beat)/Hz;
        const double Attack=std::min(1.,B*160.);
        const double Bass=Freq[0]*B*(I/Beat==2 ? 1.5 : 1.);
        double Signal=(std::sin(Bass)+.20*std::sin(Bass*2))*std::exp(-6.*B)*Attack;
        for (int32 N=1;N<5;++N)
        {
            const double Phase=T*Freq[N];
            const double Env=std::min(1.,T*80.)*std::exp(-2.*T);
            Signal+=.26*Env*std::sin(Phase+.23*std::sin(2.*Phase));
        }
        Signal+=.22*std::sin(Freq[1+I/Beat]*B*2.)*std::exp(-8.*B)*Attack;
        Samples[I]=static_cast<int16>(Signal*8500.*std::min(1.,(Samples.Num()-I)*.006));
    }
    Station->QueueAudio(reinterpret_cast<const uint8*>(Samples.GetData()),Samples.Num()*sizeof(int16));
    MusicBar=(MusicBar+1)%8;
}
