#include "Meridian.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/InputComponent.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/PlayerStart.h"
#include "Kismet/GameplayStatics.h"
#include "Modules/ModuleManager.h"

IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, Aftermarket, "Aftermarket");

namespace
{
constexpr TCHAR Slot[] = TEXT("Aftermarket_Meridian_v1");

AMeridianCity* City(UWorld* World)
{
    TActorIterator<AMeridianCity> It(World);
    return It ? *It : nullptr;
}

FString Outcome(Meridian::Ending Ending)
{
    switch (Ending)
    {
    case Meridian::Ending::Exposed: return TEXT("EXPOSED   /   The district froze your accounts.");
    case Meridian::Ending::Fallen: return TEXT("FALLEN EMPIRE   /   You missed the $12,000 target.");
    case Meridian::Ending::Tycoon: return TEXT("RESPECTED TYCOON   /   You earned Meridian's trust.");
    case Meridian::Ending::Broker: return TEXT("MIDNIGHT BROKER   /   You reached $12,000.");
    default: return FString();
    }
}
}

AMeridianMode::AMeridianMode()
{
    DefaultPawnClass = AMeridianPlayer::StaticClass();
    HUDClass = AMeridianHUD::StaticClass();
}

AActor* AMeridianMode::ChoosePlayerStart_Implementation(AController* Player)
{
    for (TActorIterator<APlayerStart> It(GetWorld()); It; ++It) return *It;
    return GetWorld()->SpawnActor<APlayerStart>(FVector(0,-650,125), FRotator::ZeroRotator);
}

void AMeridianMode::StartPlay()
{
    if (!City(GetWorld())) GetWorld()->SpawnActor<AMeridianCity>();
    Super::StartPlay();
}

AMeridianPlayer::AMeridianPlayer()
{
    GetCapsuleComponent()->InitCapsuleSize(36, 90);
    auto* View = CreateDefaultSubobject<UCameraComponent>(TEXT("FirstPerson"));
    View->SetupAttachment(GetCapsuleComponent());
    View->SetRelativeLocation(FVector(0, 0, 72));
    View->bUsePawnControlRotation = true;
    View->FieldOfView = 87;
    bUseControllerRotationYaw = true;
    auto* Move = GetCharacterMovement();
    Move->GetNavAgentPropertiesRef().bCanCrouch = true;
    Move->MaxWalkSpeed = 455;
    Move->MaxWalkSpeedCrouched = 180;
    Move->MaxAcceleration = 2800;
    Move->BrakingDecelerationWalking = 2400;
    Move->AirControl = .38f;
    Move->JumpZVelocity = 495;
}

void AMeridianPlayer::SetupPlayerInputComponent(UInputComponent* Input)
{
    Super::SetupPlayerInputComponent(Input);
    Input->BindAxis(TEXT("North"), this, &AMeridianPlayer::Forward);
    Input->BindAxis(TEXT("East"), this, &AMeridianPlayer::Right);
    Input->BindAxis(TEXT("ViewYaw"), this, &AMeridianPlayer::Turn);
    Input->BindAxis(TEXT("ViewPitch"), this, &AMeridianPlayer::Look);
    Input->BindKey(EKeys::SpaceBar, IE_Pressed, static_cast<ACharacter*>(this), &ACharacter::Jump);
    Input->BindKey(EKeys::SpaceBar, IE_Released, static_cast<ACharacter*>(this), &ACharacter::StopJumping);
    Input->BindKey(EKeys::LeftShift, IE_Pressed, this, &AMeridianPlayer::Run);
    Input->BindKey(EKeys::LeftShift, IE_Released, this, &AMeridianPlayer::Walk);
    Input->BindKey(EKeys::C, IE_Pressed, this, &AMeridianPlayer::Low);
    Input->BindKey(EKeys::C, IE_Released, this, &AMeridianPlayer::Stand);
    Input->BindKey(EKeys::E, IE_Pressed, this, &AMeridianPlayer::Talk);
    Input->BindKey(EKeys::One, IE_Pressed, this, &AMeridianPlayer::One);
    Input->BindKey(EKeys::Two, IE_Pressed, this, &AMeridianPlayer::Two);
    Input->BindKey(EKeys::N, IE_Pressed, this, &AMeridianPlayer::CloseDay);
    Input->BindKey(EKeys::R, IE_Pressed, this, &AMeridianPlayer::Restart);
    Input->BindKey(EKeys::T, IE_Pressed, this, &AMeridianPlayer::ToggleRain);
}

void AMeridianPlayer::Forward(float V) { AddMovementInput(GetActorForwardVector(), V); }
void AMeridianPlayer::Right(float V) { AddMovementInput(GetActorRightVector(), V); }
void AMeridianPlayer::Turn(float V) { AddControllerYawInput(V); }
void AMeridianPlayer::Look(float V) { AddControllerPitchInput(V); }
void AMeridianPlayer::Run() { GetCharacterMovement()->MaxWalkSpeed = 830; }
void AMeridianPlayer::Walk() { GetCharacterMovement()->MaxWalkSpeed = 455; }
void AMeridianPlayer::Low() { Crouch(); }
void AMeridianPlayer::Stand() { UnCrouch(); }
void AMeridianPlayer::Talk() { if (auto* C = City(GetWorld())) C->Interact(); }
void AMeridianPlayer::One() { if (auto* C = City(GetWorld())) C->Pick(1); }
void AMeridianPlayer::Two() { if (auto* C = City(GetWorld())) C->Pick(2); }
void AMeridianPlayer::CloseDay() { if (auto* C = City(GetWorld())) C->EndDay(); }
void AMeridianPlayer::Restart() { if (auto* C = City(GetWorld())) C->NewRun(); }
void AMeridianPlayer::ToggleRain() { if (auto* C = City(GetWorld())) C->Weather(); }

void AMeridianCity::BeginPlay()
{
    Super::BeginPlay();
    BuildStreet();
    BuildVisitors();
    BuildAtmosphere();
    if (const auto* Data = Cast<UMeridianSave>(UGameplayStatics::LoadGameFromSlot(Slot,0)))
    {
        Meridian::Book::Snapshot State{};
        if (Data->MarketState.Num() == static_cast<int32>(State.size()))
        {
            FMemory::Memcpy(State.data(),Data->MarketState.GetData(),sizeof(State));
            if (Ledger.Restore(State)) Show(TEXT("Meridian ledger restored."));
        }
    }
}

void AMeridianCity::Save()
{
    auto* Data = NewObject<UMeridianSave>();
    const auto State = Ledger.Pack();
    Data->MarketState.Append(State.data(),static_cast<int32>(State.size()));
    if (!UGameplayStatics::SaveGameToSlot(Data,Slot,0)) Show(TEXT("This run could not be saved."));
}

void AMeridianCity::Show(const FString& Text)
{
    Message = Text;
    MessageTime = 4.5f;
}

void AMeridianCity::NewRun()
{
    if (Ledger.Result() == Meridian::Ending::Active) return;
    Ledger = {};
    Speaking = -1;
    if (auto* Pawn = UGameplayStatics::GetPlayerPawn(this,0))
    {
        Pawn->TeleportTo(FVector(0,-650,125), FRotator::ZeroRotator);
        if (auto* Controller = Pawn->GetController()) Controller->SetControlRotation(FRotator::ZeroRotator);
    }
    Show(TEXT("A new market opens."));
    Save();
}

void AMeridianCity::Interact()
{
    if (Ledger.Result() != Meridian::Ending::Active) return;
    if (Speaking >= 0) { Speaking = -1; return; }
    if (!Stops.IsValidIndex(Nearest)) { Show(TEXT("Move closer to a neighbor or service counter.")); return; }
    Speaking = Nearest;
    MessageTime = 0;
}

void AMeridianCity::Pick(int32 Option)
{
    if (!Stops.IsValidIndex(Speaking)) return;
    using Meridian::Action;
    const FMeridianStop& Stop = Stops[Speaking];
    const bool Second = Option == 2;
    const int32 Before = Ledger.Cash;
    bool Applied = false;
    switch (Speaking)
    {
    case 0: Applied = Ledger.Act(Second ? Action::Fund : Action::Job); break;
    case 1: Applied = Ledger.Act(Second ? Action::Pay : Action::Borrow); break;
    case 2: Applied = Ledger.Act(Second ? Action::Disclose : Action::Shortcut); break;
    case 3: Applied = Ledger.Act(Second ? Action::Job : Action::Tip); break;
    case 4: Applied = Ledger.Act(Second ? Action::Buy : Action::Rent); break;
    case 5: Applied = Ledger.Act(Second ? Action::Rent : Action::Job); break;
    case 6: Applied = Ledger.Act(Second ? Action::Job : Action::Buy); break;
    case 7: Applied = Ledger.Act(Second ? Action::Fund : Action::Tip); break;
    default:
        if (Second) { Speaking = -1; return; }
        Applied = Ledger.Act(Action::Ask, Stop.Target);
    }
    if (Applied)
    {
        if (Stop.Target >= 0) Show(TEXT("Take the delivery to ") + Stops[Stop.Target].Label);
        else if (Ledger.Cash == Before) Show(FString::Printf(TEXT("Tonight's market forecast  %+d%%"),Ledger.ReturnPercent()));
        else Show(FString::Printf(TEXT("Recorded   /   Cash change  $%+d"),Ledger.Cash - Before));
        Save();
    }
    else if (Stop.Target >= 0) Show(TEXT("Finish your current delivery first. Each neighbor needs one favor."));
    else Show(TEXT("Check your balance, active contracts and today's work limit."));
    Speaking = -1;
}

void AMeridianCity::EndDay()
{
    if (Speaking >= 0) { Show(TEXT("Leave the conversation with E before closing.")); return; }
    const int Rate = Ledger.ReturnPercent(), ChangeFrom = Ledger.Cash;
    if (!Ledger.Act(Meridian::Action::Close)) return;
    Show(FString::Printf(TEXT("Market closed  %+d%%   /   Cash change  $%+d"), Rate, Ledger.Cash-ChangeFrom));
    Save();
}

void AMeridianHUD::DrawHUD()
{
    Super::DrawHUD();
    const auto* C = City(GetWorld());
    if (!Canvas || !C || !PlayerOwner || !PlayerOwner->GetPawn() || C->Stops.Num() < 8) return;
    const auto& B = C->Ledger;
    const float W = Canvas->ClipX, H = Canvas->ClipY;
    const float Scale = FMath::Clamp(W / 1180.f,.6f,1.7f);
    const FLinearColor Back(.008f,.018f,.024f,.89f), Gold(1,.64f,.32f), Mint(.52f,.95f,.72f);
    auto Row = [&](const FString& Text, float X, float Y, FLinearColor Color, float Size=1.f)
    {
        DrawText(Text,Color,X,Y,GEngine->GetMediumFont(),Scale*Size,false);
    };
    DrawRect(Back,0,0,W,76*Scale);
    Row(TEXT("AFTERMARKET    /    MERIDIAN"),20*Scale,11*Scale,Mint,1.18f);
    Row(FString::Printf(TEXT("DAY %02d / 12      CASH $%d      NET $%d / 12000      REP %d      HEAT %d"),B.Day,B.Cash,B.Worth(),B.Reputation,B.Heat),20*Scale,43*Scale,FLinearColor::White);
    Row(FString::Printf(TEXT("FUNDED $%d      DEBT $%d      PROPERTIES %d"),B.Venture,B.Debt,B.Buildings),W-405*Scale,12*Scale,Gold);
    if (B.TipDay==B.Day) Row(FString::Printf(TEXT("FORECAST    %+d%%"),B.ReturnPercent()),W-205*Scale,43*Scale,Mint);
    if (B.Result() != Meridian::Ending::Active)
    {
        DrawRect(Back,0,H*.42f,W,108*Scale);
        Row(Outcome(B.Result()),30*Scale,H*.42f+20*Scale,Gold,1.4f);
        Row(TEXT("R    Start a new run"),30*Scale,H*.42f+64*Scale,Mint);
        return;
    }
    const int Target = B.Task >= 0 ? B.Task : (B.WorkDay != B.Day && B.Cash < 600 ? 0 : -1);
    if (Target>=0)
    {
        const FVector Delta = C->Stops[Target].Location - PlayerOwner->GetPawn()->GetActorLocation();
        const float Bearing = FRotator::NormalizeAxis(Delta.Rotation().Yaw - PlayerOwner->GetControlRotation().Yaw);
        const TCHAR* Direction = FMath::Abs(Bearing)<18.f ? TEXT("AHEAD") : Bearing<0.f ? TEXT("LEFT") : TEXT("RIGHT");
        DrawRect(Back,0,83*Scale,510*Scale,35*Scale);
        Row(FString::Printf(TEXT("%s    %s    %dm    %s"),B.Task>=0 ? TEXT("DELIVER") : TEXT("FIRST GIG"),*C->Stops[Target].Label,FMath::RoundToInt(Delta.Size2D()*.01),Direction),20*Scale,91*Scale,Gold);
    }
    DrawRect(Mint,W*.5f-1,H*.5f-1,3,3);
    DrawRect(Back,0,H-34*Scale,W,34*Scale);
    Row(TEXT("WASD   Move     SHIFT   Sprint     SPACE   Jump     C   Crouch     E   Talk / Leave     N   Close day     T   Weather"),20*Scale,H-27*Scale,FLinearColor::White);
    if (C->Stops.IsValidIndex(C->Speaking))
    {
        const auto& Stop=C->Stops[C->Speaking];
        DrawRect(Back,0,H-167*Scale,W,128*Scale);
        Row(Stop.Label,24*Scale,H-154*Scale,Gold,1.2f);
        Row(Stop.Line,24*Scale,H-123*Scale,FLinearColor::White);
        Row(TEXT("1    ")+Stop.Offer1,24*Scale,H-94*Scale,Mint);
        Row(TEXT("2    ")+Stop.Offer2,24*Scale,H-67*Scale,Mint);
    }
    else if (C->MessageTime>0 || C->Stops.IsValidIndex(C->Nearest))
    {
        DrawRect(Back,0,H-84*Scale,W,44*Scale);
        Row(C->MessageTime>0 ? C->Message : TEXT("E    ")+C->Stops[C->Nearest].Label,24*Scale,H-72*Scale,Mint);
    }
}
