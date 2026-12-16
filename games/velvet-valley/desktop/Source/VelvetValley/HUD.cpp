#include "Valley.h"
#include "ValleyArt.h"
#include "Script.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerController.h"

using namespace ValleyArt;

void AValleyHUD::DrawHUD()
{
    Super::DrawHUD();
    if (!Canvas || !PlayerOwner || !GEngine) return;
    auto* Lead=Cast<AValleyDriver>(PlayerOwner->GetPawn());
    AValleyCity* City=nullptr;
    for (TActorIterator<AValleyCity> It(GetWorld());It;++It) { City=*It; break; }
    if (!Lead || !City || !City->bReady) return;
    const auto& Story=City->Progress;
    const auto Active=Story.Active;
    const bool Mission=Story.Stage<8;
    const auto At=ToPoint(Lead->GetActorLocation());
    const auto Target=City->Destination();
    const int32 Meters=FMath::RoundToInt(At.Distance(Target)*.01);
    const float Scale=FMath::Min(Canvas->SizeX/1280.f,Canvas->SizeY/720.f);
    if (Scale<=0) return;
    const float W=Canvas->SizeX/Scale;
    const float H=Canvas->SizeY/Scale;
    const float Mid=W*.5f;
    const FLinearColor Card(.012f,.025f,.036f,.91f);
    const FLinearColor Veil(.011f,.014f,.027f,.68f);
    const FLinearColor Cream(1.f,.932f,.78f);
    const FLinearColor Quiet(.65f,.73f,.77f);
    auto* Font=GEngine->GetMediumFont();
    auto Rect=[&](float X,float Y,float Width,float Height,FLinearColor Color)
    {
        DrawRect(Color,X*Scale,Y*Scale,Width*Scale,Height*Scale);
    };
    auto Line=[&](float X,float Y,float U,float V,FLinearColor Color,float LineWidth)
    {
        DrawLine(X*Scale,Y*Scale,U*Scale,V*Scale,Color,LineWidth*Scale);
    };
    auto Label=[&](const FString& Message,float X,float Y,float Height,FLinearColor Color,float MaxWidth)
    {
        float Width=0,Base=0;
        GetTextSize(Message,Width,Base,Font,1);
        if (Base<=0 || Width<=0) return;
        const float Zoom=FMath::Min(Height/Base,MaxWidth/Width);
        DrawText(Message,Color,X*Scale,Y*Scale,Font,Scale*Zoom,false);
    };
    auto Panel=[&](float X,float Y,float Width,float Height,FLinearColor Accent)
    {
        Rect(X,Y,Width,Height,Card);
        Rect(X,Y,4,Height,Accent);
    };
    auto Paragraph=[&](FString Copy,float X,float Y,float MaxWidth)
    {
        while (!Copy.IsEmpty())
        {
            int32 Cut=FMath::Min(Copy.Len(),77);
            if (Cut<Copy.Len())
                while (Cut>1 && Copy[Cut]!=' ') --Cut;
            Label(Copy.Left(Cut),X,Y,21,Cream,MaxWidth);
            Copy=Copy.Mid(Cut).TrimStart();
            Y+=25;
        }
    };

    Panel(26,26,492,104,Amber);
    if (Active>=0)
    {
        Label(FString::Printf(TEXT("SIDE JOB    /    %d s    /    %d OF 3 CASES"),FMath::CeilToInt(static_cast<float>(Story.Remaining)),Story.Count()),46,38,17,Story.Remaining<15 ? Rose : Amber,444);
        Label(Valley::Venues[Active].Job,46,60,29,Cream,444);
        Label(Story.Cases!=7 ? FString(TEXT("Collect each gold case with E.")) :
              FString::Printf(TEXT("Get 100 m from the door.    %d m to go"),FMath::Max(0,100-Meters)),46,97,18,Quiet,444);
        Rect(30,126,488.f*static_cast<float>(Story.Remaining/90.),4,Rose);
    }
    else if (Mission)
    {
        const auto& Chapter=Valley::Script[Story.Stage];
        Label(FString::Printf(TEXT("CHAPTER  %02d / 08      +$%d      %d m"),Story.Stage+1,Valley::Rewards[Story.Stage],Meters),46,38,17,Amber,444);
        Label(Chapter.Title,46,60,29,Cream,444);
        Label(Chapter.Objective,46,97,18,Quiet,444);
    }
    else
    {
        Label(TEXT("STORY COMPLETE"),46,38,17,Amber,444);
        Label(TEXT("A place in the picture"),46,60,29,Cream,444);
        Label(TEXT("Explore the Valley and visit the gold job locations."),46,97,18,Quiet,444);
    }
    Panel(W-284,26,258,104,Mint);
    Label(Valley::Drivers[Story.Style[5]],W-264,37,18,Quiet,214);
    Label(FString::Printf(TEXT("$%d"),Story.Cash),W-264,59,31,Mint,214);
    Label(Lead->bRiding ? FString::Printf(TEXT("PALOMINO   /   %d MPH"),FMath::RoundToInt(static_cast<float>(std::abs(City->Palomino.Speed)*.0223694))) :
          FString(City->Inside>=0 ? Valley::Venues[City->Inside].Sign : TEXT("LOS ANGELES    /    1977")),W-264,96,17,Cream,214);

    // Fixed north-up street grid. The arrow tracks the player's camera.
    if (City->Speaker<0 && !City->bEdit && !City->bMenu)
    {
        const float CX=123, CY=H-132, Unit=88.f/32000.f;
        Rect(CX-97,CY-97,194,194,Card);
        const auto Position=[&](Valley::Point P) { return FVector2D(CX+P.Y*Unit,CY-P.X*Unit); };
        const FLinearColor Road(.17f,.23f,.26f,.96f);
        for (int I=-2;I<=2;++I)
        {
            const float Grid=Unit*I*12000.f;
            Rect(CX-90,CY+Grid-2,180,4,Road);
            Rect(CX+Grid-2,CY-90,4,180,Road);
        }
        for (int I=0;I<7;++I)
        {
            const auto P=Position(Valley::Lots[I].Door());
            const bool HasJob=Valley::Fees[I] && !(Story.Jobs&(1<<I));
            Rect(P.X-3,P.Y-3,6,6,HasJob ? Amber : Quiet);
        }
        if (Active>=0 || Mission)
        {
            const auto P=Position(Target);
            Line(CX+(At.Y*Unit),CY-(At.X*Unit),P.X,P.Y,Amber,1.5f);
            Rect(P.X-6,P.Y-6,12,12,Rose);
            Rect(P.X-3,P.Y-3,6,6,Cream);
        }
        if (!Lead->bRiding)
        {
            const auto Car=Position(City->Palomino.Position);
            Rect(Car.X-6,Car.Y-4,12,8,Mint);
        }
        const auto Me=Position(At);
        const double Angle=FMath::DegreesToRadians(PlayerOwner->GetControlRotation().Yaw);
        const FVector2D Ahead(std::sin(Angle),-std::cos(Angle));
        const FVector2D Side(-Ahead.Y,Ahead.X);
        for (double Sign : {1.,-1.})
        {
            const auto Wing=Me-Ahead*5.+Side*(Sign*5.);
            const auto Tip=Me+Ahead*9.;
            Line(Wing.X,Wing.Y,Tip.X,Tip.Y,Cream,3.f);
        }
        Label(TEXT("N"),CX-5,CY-95,15,Cream,14);
        Rect(CX-97,CY+97,194,23,Card);
        Label(TEXT("CAR"),CX-88,CY+99,15,Mint,40);
        Label(TEXT("JOB"),CX-35,CY+99,15,Amber,40);
        Label(TEXT("TARGET"),CX+13,CY+99,15,Rose,70);

        const auto Prompt=City->Hint(Lead);
        if (!Prompt.IsEmpty())
        {
            Panel(Mid-350,H-107,700,46,Amber);
            Label(Prompt,Mid-331,H-96,22,Cream,660);
        }
        if (City->NoticeTime>0)
        {
            Panel(Mid-350,H-161,700,43,Mint);
            Label(City->Notice,Mid-331,H-150,19,Mint,660);
        }
        Rect(243,H-48,W-269,36,Card);
        Label(Lead->bRiding ? TEXT("W S  Accelerate or reverse     A D  Steer     Mouse  Look     Space  Brake     P  Pause") :
              TEXT("WASD  Move     Mouse  Look     Shift  Run     Space  Jump     Ctrl  Crouch     C  Style     P  Pause"),259,H-39,17,Cream,W-484);
        Label(City->bRadio ? TEXT("M   97.7 FM   /   ON") : TEXT("M   97.7 FM   /   OFF"),W-209,H-39,17,City->bRadio ? Mint : Quiet,164);
    }
    else if (City->Speaker>=0)
    {
        const auto I=City->Speaker;
        const bool Host=I>=7;
        const auto* Name=Host ? Valley::Venues[I-7].Host : Valley::Locals[I].Name;
        const auto* Dialogue=City->bChapter ? Valley::Script[Story.Stage].Dialogue :
            Host ? Valley::Venues[I-7].Line : City->bAdvice ? Valley::Locals[I].Advice : Valley::Locals[I].Hello;
        Panel(Mid-446,H-238,892,207,Amber);
        Label(Name,Mid-420,H-218,26,Amber,828);
        Paragraph(Dialogue,Mid-420,H-175,826);
        FString Prompt=City->bChapter ? TEXT("E  Finish chapter") : TEXT("E  Say goodbye");
        if (!Host && !City->bChapter && !City->bAdvice) Prompt+=TEXT("       2  Ask for a tip");
        if (Host && Valley::Fees[I-7] && !(Story.Jobs&(1<<(I-7)))) Prompt+=TEXT("       H  Start side job");
        Prompt+=TEXT("       P  Back");
        Label(Prompt,Mid-420,H-73,18,Mint,828);
    }
    else if (City->bEdit)
    {
        const float X=W-399,Y=H*.5f-196;
        Panel(X,Y,373,392,Amber);
        Label(TEXT("VENTURA OUTFITTERS"),X+24,Y+18,23,Amber,327);
        Label(TEXT("Press a number to cycle"),X+24,Y+52,18,Quiet,327);
        const TCHAR* Fields[]={TEXT("Figure"),TEXT("Outfit"),TEXT("Hair"),TEXT("Skin"),TEXT("Paint"),TEXT("Driver")};
        for (int I=0;I<6;++I)
        {
            const float Top=Y+100+I*36;
            const int32 N=Story.Style[I];
            Label(FString::Printf(TEXT("%d   %s"),I+1,Fields[I]),X+24,Top,20,Cream,137);
            Label(I==4 ? FString(Valley::PaintNames[N]) : I==5 ? FString(Valley::Drivers[N]) :
                  FString::Printf(TEXT("%d / %d"),N+1,Valley::Story::Varieties[I]),X+176,Top,20,Mint,162);
            if (I==4) Rect(X+307,Top,24,20,Valley::Paints[N]);
        }
        Label(TEXT("Enter  Save      P  Cancel"),X+24,Y+346,19,Amber,327);
    }
    else
    {
        Rect(0,0,W,H,Veil);
        const float X=Mid-312, Y=H*.5f-177;
        Panel(X,Y,624,354,Amber);
        Label(TEXT("VELVET VALLEY   /   1977"),X+34,Y+28,21,Amber,548);
        Label(City->bConfirmReset ? TEXT("Start over?") : TEXT("Intermission"),X+34,Y+75,40,Cream,548);
        if (City->bConfirmReset)
        {
            Paragraph(TEXT("Starting over replaces your saved story, cash, jobs and wardrobe."),X+34,Y+143,550);
            Label(TEXT("Enter  Restart       P  Cancel"),X+34,Y+293,21,Rose,550);
        }
        else
        {
            Label(TEXT("E  Talk or collect     F  Enter or exit the coupe"),X+34,Y+143,19,Quiet,548);
            Label(TEXT("B  Use a doorway     H  Take a job inside"),X+34,Y+178,19,Quiet,548);
            Label(TEXT("C  Wardrobe     M  Radio     2  Ask for advice"),X+34,Y+213,19,Quiet,548);
            Label(TEXT("P  Resume       R  New story"),X+34,Y+293,21,Mint,548);
        }
    }
}
