#include "LastTake.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "GameFramework/PlayerController.h"

namespace
{
const TCHAR* EndReason(Backlot::Result Result)
{
    switch(Result)
    {
        case Backlot::Result::MissedLeft: return TEXT("Missed the left turn");
        case Backlot::Result::MissedRight: return TEXT("Missed the right turn");
        case Backlot::Result::Fell: return TEXT("Fell through the set");
        default: return TEXT("Caught by the stunt enforcer");
    }
}
FString Objective(const Backlot::Chase& C)
{
    if(C.CDs<18) return FString::Printf(TEXT("Find 18 CDs    %d / 18     +125"),C.CDs);
    if(C.Tapes<3) return FString::Printf(TEXT("Catch VHS tapes    %d / 3     +250"),C.Tapes);
    if(C.Stunts<5) return FString::Printf(TEXT("Clear stunts    %d / 5     +350"),C.Stunts);
    return TEXT("All three objectives complete");
}
}

void ATakeHUD::DrawHUD()
{
    Super::DrawHUD();
    const auto* P=PlayerOwner ? Cast<ATakePawn>(PlayerOwner->GetPawn()) : nullptr;
    if(!P || !Canvas || !GEngine || !P->Scores) return;
    const auto& C=P->Run;
    const float S=FMath::Min(Canvas->ClipX/1200.f,Canvas->ClipY/680.f);
    if(S<=0) return;
    const float W=Canvas->ClipX/S,H=Canvas->ClipY/S,Mid=W*.5f;
    const FLinearColor Back(.009f,.012f,.015f,.89f), Sand(1,.57f,.18f), Silver(.74f,.81f,.82f);
    const FLinearColor Mint(.24f,1.f,.9f), Paper(.99f,.95f,.8f), Danger(1.f,.12f,.05f), Black(.01f,.012f,.012f);
    auto Rect=[&](FLinearColor Color,float X,float Y,float Width,float Height)
    {
        DrawRect(Color,S*X,S*Y,S*Width,S*Height);
    };
    auto Text=[&](const FString& Line,float X,float Y,FLinearColor Color,float Scale=1.f,float Width=0.f)
    {
        float Measured=0, LineHeight=0;
        GetTextSize(Line,Measured,LineHeight,GEngine->GetMediumFont(),Scale);
        if(Width>0 && Measured>Width) Scale*=Width/Measured;
        DrawText(Line,Color,S*X,S*Y,GEngine->GetMediumFont(),S*Scale,false);
    };
    auto Banner=[&](const FString& Line,FLinearColor Color)
    {
        float Width=0,Height=0;
        GetTextSize(Line,Width,Height,GEngine->GetMediumFont(),1.25f);
        Width=FMath::Min(Width,W-130);
        Rect(Back,Mid-Width*.5f-28,H-131,Width+56,50);
        Rect(Color,Mid-Width*.5f-28,H-131,5,50);
        Text(Line,Mid-Width*.5f,H-118,Color,1.25f,Width);
    };
    const bool Tour=P->Scene==ETakeScene::Backlot;
    const bool Slate=P->Scene==ETakeScene::Slate;
    const bool Wrap=P->Scene==ETakeScene::Wrap;
    if(Slate || Wrap)
    {
        const float Y=H*.5f-295;
        Rect(Back,46,Y,522,590);
        for(int I=0;I<15;++I) Rect(I%2?Paper:Sand,46+35*I,Y,31,9);
        Text(Slate?TEXT("200 GAMES     /     BACKLOT RUNNER"):TEXT("TAKE COMPLETE"),78,Y+39,Sand,1.08f);
        Text(Slate?TEXT("LAST TAKE"):TEXT("THAT'S A WRAP"),76,Y+87,Paper,3.85f,455);
        if(Slate)
        {
            Text(TEXT("Outrun the enforcer across five film sets."),78,Y+183,Paper,1.2f,457);
            Text(TEXT("A / D     Change lanes"),78,Y+229,Silver,1.1f);
            Text(TEXT("LEFT / RIGHT     Turn at arrow gates"),78,Y+258,Silver,1.1f);
            Text(TEXT("SPACE     Jump      DOWN     Slide"),78,Y+287,Silver,1.1f);
            const int Best=P->Scores->Meters.Num()?P->Scores->Meters[0]:0;
            Text(FString::Printf(TEXT("Best endless take     %d m"),Best),78,Y+337,Mint,1.15f);
        }
        else
        {
            Text(FString::Printf(TEXT("%s    /    %d m    /    %d pts"),EndReason(C.Outcome),int(C.Distance),C.Score()),78,Y+167,Paper,1.15f,450);
            Text(FString::Printf(TEXT("CDs %d    VHS %d    Stunts %d    Best streak %d"),C.CDs,C.Tapes,C.Stunts,C.Best),78,Y+201,Silver,1.f,452);
            Text(P->Daily?TEXT("DAILY   /   ")+P->Day:TEXT("ENDLESS   /   BEST TAKES"),78,Y+241,Mint);
            for(int I=0;I<P->Scores->Meters.Num(); ++I)
            {
                Text(FString::Printf(TEXT("%02d          %d m          %d pts"),I+1,P->Scores->Meters[I],P->Scores->Points[I]),
                     78,Y+268+I*21,Silver);
            }
        }
        Rect(Sand,78,Y+389,452,50);
        Text(Wrap?TEXT("R      Run this mode again"):TEXT("ENTER      Start endless run"),98,Y+402,Black,1.3f,416);
        Text(TEXT("Y      Daily route   /   ")+P->Day,78,Y+464,Paper,1.15f);
        Text(TEXT("B      Walk the backlot and meet the crew"),78,Y+500,Paper,1.15f,458);
        Text(Wrap?TEXT("TAB    Main menu"):TEXT("Q    Quit      M    Audio      H    Reduce motion"),78,Y+552,Silver,.95f);
        if(Wrap && P->MessageTime>0) Text(P->Message,595,Y+30,Danger,1.3f,W-630);
        return;
    }
    Rect(Back,25,22,358,100);
    Rect(Sand,25,22,6,100);
    Text(P->SetName(P->SetIndex()),46,39,Sand,1.35f,322);
    Text(Tour?FString::Printf(TEXT("Crew calls    %d / 5"),P->Lot.Jobs.Total()):Objective(C),46,83,Paper,1.12f,320);
    Rect(Back,0,H-46,W,46);
    Text(Tour ? TEXT("WASD   Move     Mouse   Look     Shift   Sprint     Space   Jump     C   Crouch / slide     E   Talk") :
         TEXT("A / D   Lanes     Left / Right   Corners     Space   Jump     Down   Slide"),
         24,H-32,Paper,1.f,W-399);
    Text(TEXT("P   Pause       TAB   Main menu"),W-299,H-32,Sand);
    if(P->Held)
    {
        Rect(Back,Mid-234,H*.5f-128,468,256);
        Text(TEXT("ON HOLD"),Mid-191,H*.5f-92,Sand,2.45f);
        Text(Tour?TEXT("P   Resume walk"):TEXT("P   Resume run     R   Retry"),Mid-191,H*.5f-22,Paper,1.13f);
        Text(P->Silent?TEXT("M   Audio off"):TEXT("M   Audio on"),Mid-191,H*.5f+22,Silver);
        Text(P->Calm?TEXT("H   Reduced motion"):TEXT("H   Full motion"),Mid-191,H*.5f+54,Silver);
        return;
    }
    if(Tour)
    {
        const auto& Jobs=P->Lot.Jobs;
        const int Target=Jobs.Source<0?-1:Backlot::Calls::Destination(Jobs.Source);
        if(Target>=0)
        {
            const auto Goal=Backlot::CrewSpot(Target);
            Rect(Back,W-436,22,410,100);
            Text(TEXT("DELIVER   /   ")+P->CrewName(Target),W-414,40,Mint,1.14f,377);
            Text(FString::Printf(TEXT("%s    %d m"),*P->SetName(Target),
                  int(std::ceil(std::hypot(Goal.X-P->Lot.X, Goal.Y-P->Lot.Y)))),W-414,78,Paper,1.08f,368);
        }
        // Map strip uses the backlot's west-to-east order, independent of camera yaw.
        Rect(Back,Mid-198,22,342,70);
        for(int I=0;I<5;++I)
        {
            Rect(I==Target?Mint:Jobs.Done(I)?Silver:Sand,Mid-184+63*I,46,59,5);
            Text(FString::Printf(TEXT("%d"),I+1),Mid-161+63*I,59,Paper,.89f);
        }
        Rect(Paper,Mid-186+3.15f*float(P->Lot.X),35,5,24);
        if(P->Speaking>=0)
        {
            const int I=P->Speaking;
            const bool Give=Target==I;
            const bool Offer=Target<0&&!Jobs.Done(I);
            Rect(Back,Mid-440,H-255,880,176);
            Text(P->CrewName(I),Mid-410,H-232,Sand,1.38f);
            FString Line=P->Brief(I);
            if(Give) Line=TEXT("That's the piece I need. Can I take it now?");
            else if(Jobs.Done(I)) Line=TEXT("Thanks for covering my call. Want a stunt tip?");
            else if(!Offer) Line=TEXT("Finish your other call first. I'll be right here.");
            Text(Line,Mid-410,H-181,Paper,1.19f,810);
            Text(Give?TEXT("1    Hand over"):Offer?TEXT("1    Accept call"):TEXT(""),Mid-410,H-122,Mint,1.14f);
            Text(TEXT("2    Stunt tip          3    Leave"),Mid-126,H-122,Silver,1.14f);
        }
        else if(P->MessageTime>0) Banner(P->Message,Paper);
        else if(P->Lot.Nearest()>=0) Banner(TEXT("E     Talk to ")+P->CrewName(P->Lot.Nearest()),Mint);
        return;
    }

    Rect(Back,W-373,22,347,100);
    Text(FString::Printf(TEXT("%d m    /    %d pts"),int(C.Distance),C.Score()),W-352,37,Paper,1.45f,315);
    Text(FString::Printf(TEXT("CD %d     VHS %d     Streak %d"),C.CDs,C.Tapes,C.Streak),W-352,81,Mint,1.f,316);
    Rect(Back,Mid-145,22,290,61);
    Text(P->Daily?TEXT("DAILY    /    PURSUIT"):TEXT("ENFORCER"),Mid-129,32,Silver,.95f);
    Rect(Black,Mid-129,60,258,10);
    Rect(C.Pressure>.72?Danger:Sand,Mid-129,60,float(C.Pressure)*258,10);
    if(const auto* Next=C.Upcoming(); Next && C.CanTurn(*Next))
    {
        const bool Ready=C.Buffered==Next->Turn && C.Expires>C.Time;
        const auto Color=Ready?Mint:Sand;
        Rect(Back,Mid-174,118,348,80);
        Text(FString::Printf(TEXT("%s     %s   %d m"),Next->Turn<0?TEXT("< LEFT"):TEXT("RIGHT >"),
              Ready?TEXT("READY"):TEXT("TURN"),int(std::ceil(Next->Start()+10.-C.Distance))),Mid-152,143,Color,1.7f,306);
    }
    if(C.Boost<=0)
    {
        // Warn only for the target lane. Keep the center of the frame clear.
        for(int I=int(C.Distance/10.); I<=int(C.Distance/10.)+3; ++I)
        {
            const auto& Piece=C.Road.Row(I);
            const double Ahead=Piece.Contact(C.Distance)-C.Distance;
            if(Piece.Hazard==Backlot::Threat::Clear || Piece.Passed || Piece.Blocked!=C.Lane ||
               Ahead<=0 || Ahead>C.Speed*.86) continue;
            const bool Jump=Backlot::Jumpable(Piece.Hazard);
            const bool Duck=Backlot::Low(Piece.Hazard);
            const TCHAR* Hint=Jump?TEXT("JUMP"):Duck?TEXT("SLIDE"):TEXT("CHANGE LANE");
            Rect(Back,25,129,239,47);
            Text(FString::Printf(TEXT("%s    %d m"),Hint,int(std::ceil(Ahead))),46,141,
                 Jump?Sand:Duck?Mint:Danger,1.14f,200);
            break;
        }
    }
    FString Powers;
    if(C.Magnet>0) Powers+=FString::Printf(TEXT("MAGNET %ds    "),int(std::ceil(C.Magnet)));
    if(C.Boost>0) Powers+=FString::Printf(TEXT("BOOST %ds    "),int(std::ceil(C.Boost)));
    if(C.Twice>0) Powers+=FString::Printf(TEXT("2X %ds"),int(std::ceil(C.Twice)));
    if(!Powers.IsEmpty())
    {
        Rect(Back,W-373,128,347,39);
        Text(Powers,W-352,138,Mint,1.f,306);
    }
    if(P->MessageTime>0) Banner(P->Message,Sand);
    else if(C.Cue==Backlot::Signal::Hit) Banner(TEXT("STUMBLE    /    The enforcer is gaining"),Danger);
    else if(C.Cue==Backlot::Signal::Objective) Banner(TEXT("OBJECTIVE COMPLETE"),Mint);
    else if(C.Cue==Backlot::Signal::Stunt) Banner(TEXT("CLEAN STUNT"),Mint);
    else if(C.Cue==Backlot::Signal::Power) Banner(TEXT("POWER UP"),Mint);
    else if(C.Cue==Backlot::Signal::Turn) Banner(TEXT("CORNER CLEARED"),Mint);
}
