#include "Valley.h"
#include "ValleyArt.h"
#include "ValleyPeople.h"
#include "SatinScript.h"
#include "Camera/CameraActor.h"
#include "Components/AudioComponent.h"
#include "Components/SpotLightComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"

using namespace ValleyArt;

Satin::Address AValleyCity::Focus() const
{
    if (Tracking==Satin::Track::Booked) return Satin::Booth;
    if (Tracking==Satin::Track::Request && Club.RequestTarget()>=0)
        return Club.Find(Club.RequestTarget());
    return Club.ClubTarget();
}

void AValleyCity::StaffFloors()
{
    const FLinearColor Suits[]={Rose,Mint,Amber,Flax,Silver,Pool,Stucco,Sage,Copper,Denim,Flax};
    for (int32 I=0;I<Satin::Count;++I)
    {
        const auto Address=Club.Find(I);
        auto* Person=ValleyPeople::Spawn(this,Satin::Cast[I].Model,World(Address.At(),Satin::Base(Address.Floor)+8.));
        if (Person)
        {
            Person->SetRelativeRotation(FRotator(0,-90.*Valley::Lots[Address.Venue].Side,0));
            if (I>Satin::Kit)
                if (auto* Model=Cast<UValleyResidentMesh>(Person)) Model->Dye(0,Suits[I]);
        }
        Residents.Add(Person);
    }
    check(Residents.Num()==Satin::FirstResident+Satin::Count);
}

void AValleyCity::UpdateStaff(float Seconds,FVector Viewer)
{
    for (int I=0;I<Satin::Count;++I)
    {
        const int Index=Satin::FirstResident+I;
        auto* Person=Residents[Index].Get();
        if (!Person) continue;
        const bool Visiting=Personal.Artist==I;
        const bool Performing=Club.Set.Artist==I || (Visiting && Personal.Dancing());
        const auto Address=(Performing || Visiting) ? Satin::Stage : Club.InRoom(I,Floor);
        const bool InRoom=Inside==Address.Venue && Floor==Address.Floor && (!Personal.Open() || Visiting);
        if (InRoom!=Person->IsVisible()) Person->SetVisibility(InRoom,true);
        if (!InRoom) continue;
        const FVector Feet=World(Address.At(),Satin::Base(Floor)+(Performing || Visiting ? 67. : 8.));
        Person->SetRelativeLocation(Feet);
        const double Home=-90.*Valley::Lots[Address.Venue].Side;
        if (Performing)
        {
            const float Energy=Visiting ? static_cast<float>(Personal.Energy()) :
                .35f+.12f*Club.Set.Score()+(bCueMatched && CueFlash>0 ? .25f : 0.f);
            const double ActSeconds=Visiting ? Personal.MotionTime() : Club.Set.Elapsed;
            Person->SetRelativeRotation(FRotator(0,Home,0));
            ValleyPeople::Perform(Person,static_cast<float>(ActSeconds),I,Energy);
        }
        else if (Visiting)
        {
            Person->SetRelativeRotation(FRotator(0,Home,0));
            ValleyPeople::Pose(Person,Time,true);
        }
        else
        {
            const double Angle=FVector::DistSquared2D(Feet,Viewer)<650.*650. ? (Viewer-Feet).Rotation().Yaw : Home;
            Person->SetRelativeRotation(FMath::RInterpTo(Person->GetRelativeRotation(),FRotator(0,Angle,0),Seconds,6.f));
            ValleyPeople::Pose(Person,Time,Speaker==Index);
        }
    }
}

void AValleyCity::Lift(AValleyDriver* Lead,int32 Step)
{
    if (Locked() || Lead->bRiding || Inside<0) return;
    if (Progress.Active>=0) { Show(TEXT("Finish the courier job before taking the lift.")); return; }
    if (!Satin::AtLift(Inside,ToPoint(Lead->GetActorLocation())))
    {
        Show(TEXT("Stand on the blue lift mat beside the street entrance."));
        return;
    }
    const int32 Next=Floor+Step;
    if (Next<1 || Next>Satin::TopFloor(Inside)) { Show(TEXT("No more floors in this direction.")); return; }
    const FRotator Facing(0,90.*Valley::Lots[Inside].Side,0);
    Lead->GetCharacterMovement()->StopMovementImmediately();
    const auto To=World(Satin::Landing(Inside,Next).At(),Satin::Base(Next)+111.);
    if (!Lead->TeleportTo(To,Facing)) { Show(TEXT("Step clear of the lift doors and try again.")); return; }
    Lead->ResetMotion();
    if (auto* Controller=Lead->GetController()) Controller->SetControlRotation(Facing);
    Floor=Next;
    Nearby=-1;
    if (Floor>1)
    {
        if (Inside==0 && Tracking==Satin::Track::Film) Tracking=Satin::Track::Club;
        Show(FString::Printf(TEXT("%dF    /    %s"),Floor,Satin::Room(Inside,Floor)));
    }
    else Show(TEXT("Lobby    /    B or walk through the door to leave."));
}

void AValleyCity::Track()
{
    if (bMenu || bEdit || bEnding || Speaker>=0 || Club.Set.Live() || Progress.Active>=0) return;
    if (Tracking==Satin::Track::Film) Tracking=Satin::Track::Club;
    else if (Tracking==Satin::Track::Club && Club.Booking>=0) Tracking=Satin::Track::Booked;
    else if (Tracking!=Satin::Track::Request && Club.Request>=0) Tracking=Satin::Track::Request;
    else Tracking=Satin::Track::Film;
}

void AValleyCity::Journal()
{
    if (bJournal) { bJournal=false; return; }
    if (Locked() || Progress.Active>=0) return;
    bJournal=true;
}

void AValleyCity::NightChoice(AValleyDriver* Lead,int32 Button)
{
    if (bMenu || bEdit || bJournal || bEnding) return;
    if (Club.Set.Live())
    {
        const auto Result=Club.Set.Press(Button);
        if (Result==Satin::CueResult::Locked) return;
        LastButton=Button;
        bCueMatched=Result==Satin::CueResult::Hit;
        CueFlash=.92;
        Accent(Button);
        return;
    }
    const int32 Who=Speaker-Satin::FirstResident;
    if (Who<0 || Who>=Satin::Count) return;
    if (Personal.Open() || Button==4 || Button==5)
    {
        PersonalChoice(Lead,Button);
        return;
    }
    if (Button==0 || Button==1)
    {
        if (!Club.Meeting(Who,Inside,Floor)) return;
        const int32 Index=Club.Chapter;
        if (!Club.Choose(Who,Button)) return;
        Tracking=Satin::Track::Club;
        bEnding=Club.Fate!=Satin::Ending::Open;
        const auto& Line=Satin::Scenes[Index];
        Show(FString::Printf(TEXT("%s    +$%d"),Button==0 ? Line.ResultA : Line.ResultB,Club.Deal(Index).Pay));
    }
    else if (Button==2 && Who<=Satin::Kit)
    {
        if (!Club.Book(Who)) return;
        Tracking=Satin::Track::Booked;
        Show(FString::Printf(TEXT("Booked %s. Go to the 2F cue desk and press H."),Satin::Cast[Who].Name));
    }
    else if (Button==3)
    {
        const int32 Id=Club.RequestFor(Who);
        if (Id<0) return;
        const auto Result=Club.Help(Who);
        if (Result==Satin::HandOff::None) return;
        if (Result==Satin::HandOff::Delivered)
        {
            Tracking=Satin::Track::Club;
            Show(FString::Printf(TEXT("Delivered %s.    +$%d    /    Reputation +3"),Satin::Items[Id],Satin::Favors[Id].Pay));
        }
        else
        {
            Tracking=Satin::Track::Request;
            Show(FString::Printf(TEXT("%s %s. Follow the request marker."),Club.Carrying ? TEXT("Return") : TEXT("Collect"),Satin::Items[Id]));
        }
    }
    else return;
    Speaker=Nearby=-1;
    bAdvice=bChapter=false;
    Save();
}

void AValleyCity::PlaySet(AValleyDriver* Lead)
{
    if (Locked() || Progress.Active>=0 || Inside!=0 || Floor!=2) return;
    if (Lead->GetCharacterMovement()->IsFalling()) { Show(TEXT("Stand at the console first.")); return; }
    if (Club.Booking<0) { Show(TEXT("Talk to an artist and press 3 to book a set.")); return; }
    if (!Club.Begin(Inside,Floor,ToPoint(Lead->GetActorLocation())))
    {
        Show(TEXT("Walk up to the cue desk across from the stage."));
        return;
    }
    Nearby=-1;
    NoticeTime=0;
    CueFlash=0;
    LastButton=-1;
    bCueMatched=false;
    Lead->GetCharacterMovement()->StopMovementImmediately();
    if (auto* PC=Cast<APlayerController>(Lead->GetController()))
        if (ShowCamera) PC->SetViewTargetWithBlend(ShowCamera,.48f);
    if (bRadio && Tuner) Tuner->SetPaused(true);
    SetMusic(Club.Set.Artist);
}

void AValleyCity::ResetStage(AValleyDriver* Lead)
{
    if (SetAudio) SetAudio->Stop();
    for (auto& Sound : CueAudio) Sound->Stop();
    if (bRadio && Tuner) Tuner->SetPaused(false);
    if (auto* PC=Cast<APlayerController>(Lead->GetController()))
        PC->SetViewTargetWithBlend(Lead,.36f);
    for (int I=0;I<StageLights.Num();++I)
    {
        const auto Target=World(Satin::Stage.At(),Satin::Base(2)+113.);
        StageLights[I]->SetWorldRotation((Target-StageLights[I]->GetComponentLocation()).Rotation());
        StageLights[I]->SetIntensity(2100);
        StageLights[I]->SetLightColor(I ? Flax : Pool);
    }
    CueFlash=0;
    LastButton=-1;
}

void AValleyCity::StageTick(AValleyDriver* Lead,float Seconds)
{
    const bool Solo=Personal.Dancing();
    if (MirrorBall && Inside==0 && Floor==2)
        MirrorBall->AddLocalRotation(FRotator(0,Seconds*(Club.Set.Live() || Solo ? 41. : 8.),0));
    if (Personal.Open())
    {
        if (Personal.Advance(Seconds)) PersonalView(Lead);
        if (!Personal.Dancing()) return;
        FrameSolo(Seconds);
    }
    if (!Solo && !Club.Set.Live()) return;
    const bool FirstShow=Club.Opening;
    const auto Paid=Solo ? Satin::Receipt{} : Club.Advance(Seconds);
    if (Paid.Artist>=0)
    {
        ValleyPeople::Perform(Residents[Satin::FirstResident+Paid.Artist],0,-1,-1);
        ResetStage(Lead);
        if (FirstShow || Tracking==Satin::Track::Booked) Tracking=Satin::Track::Club;
        Show(FString::Printf(TEXT("%s  $%d    /    %d of 3 cues    /    Your pay  +$%d"),
             Satin::Cast[Paid.Artist].Name,Paid.ArtistPay,Paid.Cues,Paid.CrewPay));
        NoticeTime=6;
        Save();
        return;
    }

    const int Artist=Solo ? Personal.Artist : Club.Set.Artist;
    const double Beats=Solo ? Personal.Elapsed/Personal.Beat() : Club.Set.Elapsed*4./Club.Set.Bar();
    const double Phase=Beats*2.*Valley::Pi;
    const FLinearColor Wash[]={Rose,Amber,Pool};
    const float Strength=static_cast<float>(CueFlash);
    CueFlash=FMath::Max(0.,CueFlash-Seconds);
    if (CueFlash<=0 && LastButton>=0)
    {
        for (auto& Sound : CueAudio) Sound->Stop();
        LastButton=-1;
    }
    for (int I=0;I<StageLights.Num();++I)
    {
        const bool Front=I==0;
        const auto Tint=Solo && Personal.Alternate ? (Front ? Flax : Wash[Artist]) :
            LastButton==1 ? (Front ? Amber : Mint) : (Front ? Wash[Artist] : Flax);
        const float Peak=Solo ? static_cast<float>(900.*Personal.Energy()) : LastButton==1 ? 3800.f*Strength : 0.f;
        StageLights[I]->SetLightColor(Tint);
        StageLights[I]->SetIntensity(4300.f+Peak+520.f*std::sin(Phase+I*1.57));
        const auto Aim=World(Satin::Stage.At(),Satin::Base(2)+157.)+FVector(std::sin(Phase*.25)*122.,0,0);
        StageLights[I]->SetWorldRotation((Aim-StageLights[I]->GetComponentLocation()).Rotation());
    }
    for (auto& Hub : StageFans)
        Hub->AddLocalRotation(FRotator((Solo ? 242. : LastButton==2 ? 780. : 86.)*Seconds,0,0));
}
