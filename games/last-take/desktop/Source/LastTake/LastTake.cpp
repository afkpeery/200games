#include "LastTake.h"
#include "Camera/CameraComponent.h"
#include "Components/AudioComponent.h"
#include "Components/InputComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/PlayerStart.h"
#include "InputCoreTypes.h"
#include "Kismet/GameplayStatics.h"
#include "Kismet/KismetSystemLibrary.h"
#include "Materials/MaterialInterface.h"
#include "Modules/ModuleManager.h"
#include "Sound/SoundWaveProcedural.h"
#include "UObject/ConstructorHelpers.h"

IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, LastTake, "LastTake");

namespace
{
constexpr TCHAR JobsSlot[] = TEXT("LastTake_Backlot_V1");
constexpr TCHAR EndlessSlot[] = TEXT("LastTake_Endless_V1");

// Match the browser daily reset in New York under the post-2007 DST rule.
FString ProductionDate()
{
    const FDateTime Now = FDateTime::UtcNow();
    const int32 Year = Now.GetYear();
    auto Sunday = [Year](int Month, int Week, int Hour)
    {
        const auto First = FDateTime(Year, Month, 1, Hour);
        const int ToSunday = (7 + int(EDayOfWeek::Sunday) - int(First.GetDayOfWeek())) % 7;
        return First + FTimespan::FromDays(ToSunday + (Week-1)*7);
    };
    const bool Summer = Now >= Sunday(3,2,7) && Now < Sunday(11,1,6);
    return (Now - FTimespan::FromHours(Summer ? 4 : 5)).ToString(TEXT("%Y-%m-%d"));
}
}

ATakeMode::ATakeMode()
{
    DefaultPawnClass = ATakePawn::StaticClass();
    HUDClass = ATakeHUD::StaticClass();
}

AActor* ATakeMode::ChoosePlayerStart_Implementation(AController* Player)
{
    for (TActorIterator<APlayerStart> It(GetWorld()); It; ++It) return *It;
    return GetWorld()->SpawnActor<APlayerStart>(FVector::ZeroVector, FRotator::ZeroRotator);
}

ATakePawn::ATakePawn()
{
    PrimaryActorTick.bCanEverTick = true;
    SetRootComponent(CreateDefaultSubobject<USceneComponent>(TEXT("Backlot")));
    View = CreateDefaultSubobject<UCameraComponent>(TEXT("ChaseCamera"));
    View->SetupAttachment(RootComponent);
    View->bUsePawnControlRotation = false;
    bUseControllerRotationYaw = false;
    bUseControllerRotationPitch = false;
    static ConstructorHelpers::FObjectFinder<UStaticMesh> BlockAsset(TEXT("/Engine/BasicShapes/Cube.Cube"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> CylinderAsset(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> SphereAsset(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> ColorAsset(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    Cube=BlockAsset.Object;
    Drum=CylinderAsset.Object;
    Orb=SphereAsset.Object;
    Paint=ColorAsset.Object;
}

void ATakePawn::BeginPlay()
{
    Super::BeginPlay();
    SetActorLocationAndRotation(FVector::ZeroVector,FRotator::ZeroRotator);
    SetUpStage();
    Title();
}

void ATakePawn::SetupPlayerInputComponent(UInputComponent* Input)
{
    Super::SetupPlayerInputComponent(Input);
    auto Key = [&](FKey Code, void (ATakePawn::*Fn)()) { Input->BindKey(Code,IE_Pressed,this,Fn); };
    Key(EKeys::Enter,&ATakePawn::Endless);
    Key(EKeys::Y,&ATakePawn::DailyRun);
    Key(EKeys::B,&ATakePawn::Explore);
    Key(EKeys::Tab,&ATakePawn::Title);
    Key(EKeys::R,&ATakePawn::Retry);
    Key(EKeys::P,&ATakePawn::PauseRun);
    Key(EKeys::Escape,&ATakePawn::PauseRun);
    Key(EKeys::M,&ATakePawn::Mute);
    Key(EKeys::H,&ATakePawn::Motion);
    Key(EKeys::Q,&ATakePawn::Exit);
    Key(EKeys::A,&ATakePawn::LeftLane);
    Key(EKeys::D,&ATakePawn::RightLane);
    Key(EKeys::Left,&ATakePawn::TurnLeft);
    Key(EKeys::Right,&ATakePawn::TurnRight);
    Key(EKeys::SpaceBar,&ATakePawn::JumpNow);
    Key(EKeys::Up,&ATakePawn::JumpNow);
    Key(EKeys::Down,&ATakePawn::DuckNow);
    Key(EKeys::C,&ATakePawn::DuckNow);
    Key(EKeys::E,&ATakePawn::Chat);
    Key(EKeys::One,&ATakePawn::Accept);
    Key(EKeys::Two,&ATakePawn::Ask);
    Key(EKeys::Three,&ATakePawn::Leave);
}

void ATakePawn::ReadScores(const FString& Slot)
{
    SaveSlot=Slot;
    Scores=Cast<UTakeRecords>(UGameplayStatics::LoadGameFromSlot(Slot,0));
    if(!Scores || Scores->Meters.Num()!=Scores->Points.Num()) Scores=NewObject<UTakeRecords>(this);
}

void ATakePawn::Start(bool IsDaily)
{
    Silence();
    Scene=ETakeScene::Chase;
    Daily=IsDaily;
    Day=ProductionDate();
    Held=false;
    Speaking=-1;
    Pending=Clock=FootTime=0;
    ReadScores(Daily ? TEXT("LastTake_Daily_")+Day : FString(EndlessSlot));
    Run.Reset(Daily ? Backlot::DailySeed(TCHAR_TO_ANSI(*Day)) : uint32(FPlatformTime::Cycles()));
    MessageFor(TEXT("ACTION"),1.f);
    Cue(880.,.18);
    Present(0,true);
}

void ATakePawn::Endless()
{
    if(Scene==ETakeScene::Slate || Scene==ETakeScene::Wrap) Start(false);
    else if(Held) PauseRun();
}
void ATakePawn::DailyRun()
{
    if(Scene==ETakeScene::Slate || Scene==ETakeScene::Wrap) Start(true);
}
void ATakePawn::Retry()
{
    if(Scene==ETakeScene::Wrap || (Scene==ETakeScene::Chase && Held)) Start(Daily);
}
void ATakePawn::Title()
{
    Scene=ETakeScene::Slate;
    Speaking=-1;
    Pending=Clock=MessageTime=0;
    Held=Daily=false;
    ReadScores(EndlessSlot);
    Day=ProductionDate();
    Run.Reset(200);
    Silence();
    Present(0,true);
}
void ATakePawn::Explore()
{
    if(Scene==ETakeScene::Backlot) return;
    Silence();
    Scene=ETakeScene::Backlot;
    Pending=Clock=FootTime=Yaw=0;
    Pitch=-10;
    Held=Daily=false;
    Speaking=-1;
    Lot=Backlot::Lot{};
    ReadScores(JobsSlot);
    Lot.Jobs.Delivered=Scores->Completed & 31;
    if(Scores->Assignment>=0 && Scores->Assignment<5 && !Lot.Jobs.Done(Scores->Assignment))
        Lot.Jobs.Source=Scores->Assignment;
    MessageFor(TEXT("Walk the backlot. E to greet the crew."),3.f);
    Present(0,true);
}
void ATakePawn::PauseRun()
{
    if(Speaking>=0) { Leave(); return; }
    if(Scene==ETakeScene::Backlot || Scene==ETakeScene::Chase) Held=!Held;
    if(Held) Silence();
}
void ATakePawn::Exit()
{
    if(Scene==ETakeScene::Slate)
        UKismetSystemLibrary::QuitGame(this,Cast<APlayerController>(GetController()),EQuitPreference::Quit,false);
}
void ATakePawn::Mute(){ Silent=!Silent; if(Silent) Silence(); else Cue(660.); }
void ATakePawn::Motion(){ Calm=!Calm; }
void ATakePawn::LeftLane(){ if(Scene==ETakeScene::Chase && !Held) Run.Shift(-1); }
void ATakePawn::RightLane(){ if(Scene==ETakeScene::Chase && !Held) Run.Shift(1); }
void ATakePawn::TurnLeft(){ if(Scene==ETakeScene::Chase && !Held) Run.Turn(-1); }
void ATakePawn::TurnRight(){ if(Scene==ETakeScene::Chase && !Held) Run.Turn(1); }
void ATakePawn::JumpNow()
{
    if(Held || Speaking>=0) return;
    if(Scene==ETakeScene::Chase) Run.Jump();
    if(Scene==ETakeScene::Backlot) Lot.Jump();
}
void ATakePawn::DuckNow()
{
    if(Held || Speaking>=0) return;
    if(Scene==ETakeScene::Chase) Run.Duck();
    if(Scene==ETakeScene::Backlot) Lot.Skid();
}

FString ATakePawn::SetName(int32 Index) const
{
    const TCHAR* Labels[] = {TEXT("OLD WEST STREET"),TEXT("FILM NOIR ALLEY"),TEXT("SPACESHIP INTERIOR"),
                             TEXT("MEDIEVAL CASTLE"),TEXT("SOUNDSTAGE ROOFTOP")};
    return Labels[FMath::Clamp(Index,0,4)];
}
int32 ATakePawn::SetIndex() const
{
    return Scene==ETakeScene::Backlot ? int32(Lot.X/20.) : Run.Road.At(Run.Distance).Set;
}

FString ATakePawn::CrewName(int32 Index) const
{
    const TCHAR* CrewNames[] = {TEXT("Nia   /   Props"), TEXT("Sol   /   Camera"), TEXT("Kit   /   Wardrobe"),
                                TEXT("Edie   /   Set design"),TEXT("Lou   /   Rigging")};
    return CrewNames[Index];
}
FString ATakePawn::Brief(int32 Index) const
{
    const TCHAR* Lines[] = {
        TEXT("Kit left a silver belt in the saloon. Take it to wardrobe?"),
        TEXT("Edie needs the castle lens before the fog lifts. Can you run it over?"),
        TEXT("The rooftop double tore a seam. Take Lou this harness patch."),
        TEXT("These rubber horseshoes belong in props. Nia is waiting."),
        TEXT("Sol wants the final crane shot. Drop this reel at camera.")};
    return Lines[Index];
}

void ATakePawn::SaveJobs()
{
    Scores->Completed=Lot.Jobs.Delivered;
    Scores->Assignment=Lot.Jobs.Source;
    if(!UGameplayStatics::SaveGameToSlot(Scores,SaveSlot,0)) MessageFor(TEXT("Progress could not be saved."));
}
void ATakePawn::Chat()
{
    if(Held || Scene!=ETakeScene::Backlot) return;
    if(Speaking>=0) { Leave(); return; }
    Speaking=Lot.Nearest();
    if(Speaking<0) { MessageFor(TEXT("Step closer to a crew member.")); return; }
    MessageTime=0;
    Cue(390.);
}
void ATakePawn::Accept()
{
    if(Speaking<0 || Held) return;
    if(Lot.Jobs.HandOff(Speaking))
    {
        MessageFor(Lot.Jobs.Total()==5 ? TEXT("All five calls done. The crew salutes you.") : TEXT("Delivery signed off. One more credit."),3.f);
        Cue(1046.,.3);
    }
    else if(Lot.Jobs.Offer(Speaking)) { MessageFor(TEXT("Call accepted. Follow your new destination.")); Cue(660.); }
    else { MessageFor(TEXT("No new job available here.")); }
    Leave();
    SaveJobs();
}
void ATakePawn::Ask()
{
    if(Speaking<0 || Held) return;
    const TCHAR* Advice[]={
        TEXT("Jump the low stands and cables. A tape above a gap is worth 25."),
        TEXT("Use A and D for lanes. Save the arrows for corners."),
        TEXT("The blue boost protects you, even over a missing floor."),
        TEXT("Crouch under hanging rigs, boom mics and scaffold decks."),
        TEXT("Go around the dollies, fire jets and breakaway walls.")};
    MessageFor(Advice[Speaking],4.f);
    Leave();
}
void ATakePawn::Leave() { Speaking=-1; }

void ATakePawn::Finish()
{
    Scene=ETakeScene::Wrap;
    MessageTime=0;
    int32 Index=0;
    const int32 Distance=int32(Run.Distance);
    while(Index<Scores->Meters.Num() && (Scores->Meters[Index]>Distance ||
          (Scores->Meters[Index]==Distance && Scores->Points[Index]>=Run.Score()))) ++Index;
    Scores->Meters.Insert(Distance,Index);
    Scores->Points.Insert(Run.Score(),Index);
    Scores->Meters.SetNum(FMath::Min(5,Scores->Meters.Num()));
    Scores->Points.SetNum(Scores->Meters.Num());
    if(!UGameplayStatics::SaveGameToSlot(Scores,SaveSlot,0)) MessageFor(TEXT("Record could not be saved."));
    Cue(93.,.45);
}

void ATakePawn::MessageFor(const FString& Text, float Duration) { Message=Text; MessageTime=Duration; }

void ATakePawn::Cue(double Frequency, double Duration, double Volume)
{
    if(Silent || Voices.Num()>=6) return;
    constexpr int32 Rate=22050;
    auto* Sound=NewObject<USoundWaveProcedural>(this);
    Sound->SetSampleRate(Rate);
    Sound->NumChannels=1;
    Sound->Duration=float(Duration);
    TArray<int16> PCM;
    const int32 Count=int32(Duration*Rate);
    PCM.Reserve(Count);
    for(int32 I=0; I<Count; ++I)
    {
        const double T=double(I)/Rate;
        const double Envelope=FMath::Min(1.,T*240.)*FMath::Square(1.-T/Duration);
        const double Angle=2.*PI*Frequency*T;
        PCM.Add(int16(24000.*Volume*Envelope*(FMath::Sin(Angle)+.22*FMath::Sin(2.*Angle))));
    }
    Sound->QueueAudio(reinterpret_cast<const uint8*>(PCM.GetData()),Count*sizeof(int16));
    if(auto* Audio=UGameplayStatics::SpawnSound2D(this,Sound,1.f,1.f,0.f,nullptr,false,false))
    {
        Voices.Add(Audio);
        VoiceEnds.Add(float(GetWorld()->GetTimeSeconds()+Duration+.08));
    }
}
void ATakePawn::Silence()
{
    for(UAudioComponent* Audio : Voices) if(IsValid(Audio)) { Audio->Stop(); Audio->DestroyComponent(); }
    Voices.Reset();
    VoiceEnds.Reset();
}

void ATakePawn::MoveLot(double DT, APlayerController* PC)
{
    if(!PC || Speaking>=0) return;
    auto Press = [PC](FKey Key) { return double(PC->IsInputKeyDown(Key)); };
    Lot.Move(DT, Press(EKeys::W)-Press(EKeys::S), Press(EKeys::D)-Press(EKeys::A),
             FMath::DegreesToRadians(Yaw), Press(EKeys::LeftShift)>0, Press(EKeys::C)>0);
}

void ATakePawn::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    for(int32 I=Voices.Num()-1; I>=0; --I)
    {
        if(VoiceEnds[I]<=GetWorld()->GetTimeSeconds())
        {
            if(IsValid(Voices[I])) { Voices[I]->Stop(); Voices[I]->DestroyComponent(); }
            Voices.RemoveAtSwap(I);
            VoiceEnds.RemoveAtSwap(I);
        }
    }
    if(Held || Scene==ETakeScene::Wrap) return;
    auto* PC=Cast<APlayerController>(GetController());
    if(Scene==ETakeScene::Backlot && PC && Speaking<0)
    {
        float DX=0,DY=0;
        PC->GetInputMouseDelta(DX,DY);
        Yaw+=DX*.14f+DeltaSeconds*112.f*(int(PC->IsInputKeyDown(EKeys::Right))-int(PC->IsInputKeyDown(EKeys::Left)));
        Pitch=FMath::Clamp(Pitch+DY*.12f,-38.f,20.f);
    }
    MessageTime=FMath::Max(0.f,MessageTime-DeltaSeconds);
    Pending+=FMath::Min(.25f,DeltaSeconds);
    while(Pending>=Backlot::FixedStep)
    {
        Pending-=Backlot::FixedStep;
        Clock+=float(Backlot::FixedStep);
        if(Scene==ETakeScene::Backlot) MoveLot(Backlot::FixedStep,PC);
        if(Scene!=ETakeScene::Chase) continue;
        const int PrevPoints=Run.Points;
        const double PrevGrace=Run.Grace;
        const int PrevStunts=Run.Stunts;
        Run.Tick(Backlot::FixedStep);
        if(Run.Outcome!=Backlot::Result::Active) { Finish(); break; }
        if(Run.Grace>PrevGrace) Cue(130.,.17);
        else if(Run.Stunts>PrevStunts) Cue(990.,.23);
        else if(Run.Points>PrevPoints) Cue(518.+(Run.Streak%8)*64.,.08,.11);
        if(Run.Height<=0 && Run.Slide<=0 && Clock>FootTime)
        {
            Cue(79.,.06,.075);
            FootTime=Clock+.31f-float(Run.Speed-13.)*.0044f;
        }
    }
    Present(DeltaSeconds);
}
