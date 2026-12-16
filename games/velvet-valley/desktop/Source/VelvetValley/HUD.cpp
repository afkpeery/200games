#include "Valley.h"
#include "ValleyArt.h"
#include "Script.h"
#include "SatinScript.h"
#include "SoloScript.h"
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

    const auto& Club=City->Club;
    const int Fate=static_cast<int>(Club.Fate);
    const auto& End=Satin::Endings[Fate];
    const bool Requests=City->Tracking==Satin::Track::Request && Club.Request>=0;
    const bool Booked=City->Tracking==Satin::Track::Booked && Club.Booking>=0;
    const auto Destination=[&](int Who)
    {
        const auto Location=Club.Find(Who);
        return FString::Printf(TEXT("%s   /   %s   %dF"),Satin::Cast[Who].Name,
               Valley::Venues[Location.Venue].Sign,Location.Floor);
    };
    if (City->bEnding)
    {
        const float X=Mid-439,Y=H*.5f-206;
        Rect(0,0,W,H,Veil);
        Panel(X,Y,878,412,Rose);
        Label(TEXT("THE SATIN ROOM    /    THE VOTE"),X+37,Y+32,20,Rose,798);
        Label(End.Title,X+37,Y+77,40,Cream,799);
        Paragraph(End.Text,X+37,Y+147,799);
        Label(FString::Printf(TEXT("Reputation %d     /     Trust    Ruby %d   Pearl %d   Kit %d"),
            Club.Reputation(),Club.Trust(0),Club.Trust(1),Club.Trust(2)),X+37,Y+253,19,Quiet,787);
        Label(FString::Printf(TEXT("Final fee  $%d     /     Settlement  $%d"),
            Club.Deal(7).Pay,Satin::Dividends[Fate]),X+37,Y+293,22,Mint,788);
        Label(TEXT("Enter   Continue exploring"),X+37,Y+354,20,Amber,787);
        return;
    }

    if (City->bJournal)
    {
        Rect(0,0,W,H,Veil);
        const float X=Mid-550,Y=H*.5f-316;
        Panel(X,Y,1100,632,Rose);
        Label(TEXT("THE SATIN ROOM    /    1977"),X+31,Y+25,29,Cream,715);
        Label(FString::Printf(TEXT("REPUTATION   %d / 100       +$%d"),Club.Reputation(),Club.Earnings()),X+723,Y+32,19,Mint,349);
        Line(X+32,Y+77,X+1066,Y+77,Denim,2);
        Label(TEXT("CONTRACTS"),X+33,Y+96,18,Amber,205);
        Label(TEXT("TRUST"),X+352,Y+96,18,Quiet,103);
        Label(TEXT("SHOWS"),X+486,Y+96,18,Quiet,103);
        Label(TEXT("PAID TO ARTIST"),X+618,Y+96,18,Quiet,179);
        Label(TEXT("GUARANTEE"),X+874,Y+96,18,Quiet,178);
        for (int A=0;A<3;++A)
        {
            const float Row=Y+133+A*32;
            Label(FString::Printf(TEXT("%s    /    %s"),Satin::Cast[A].Name,Satin::ActNames[A]),X+33,Row,19,Cream,296);
            Label(FString::FromInt(Club.Trust(A)),X+352,Row,19,Mint,85);
            Label(FString::FromInt(Club.Shows[A]),X+486,Row,19,Cream,99);
            Label(FString::Printf(TEXT("$%d"),Club.Paid(A)),X+618,Row,19,Cream,181);
            Label(FString::Printf(TEXT("$%d"),Satin::Rates[A]),X+874,Row,19,Cream,135);
        }
        Line(X+32,Y+240,X+1066,Y+240,Denim,2);
        Label(FString::Printf(TEXT("FILM RIGHTS    /    %d OF 5 RECORDS"),Club.Proof()),X+33,Y+259,18,Amber,489);
        for (int I=0;I<8;++I)
        {
            const bool Signed=I<Club.Signed();
            const auto& Scene=Satin::Scenes[I];
            const TCHAR* Detail=Signed ? ((Club.Decisions&(1<<I)) ? Scene.ResultB : Scene.ResultA) :
                                 I==Club.Chapter ? Scene.Title : TEXT("Pending");
            Label(FString::Printf(TEXT("%02d     %s"),I+1,Detail),X+34,Y+293+I*30,18,
                  Signed ? Cream : I==Club.Chapter ? Rose : Quiet,497);
        }
        const float Right=X+571;
        Label(TEXT("NEXT CALL"),Right,Y+259,18,Amber,465);
        if (Club.Speaker()>=0) Label(Destination(Club.Speaker()),Right,Y+293,19,Cream,490);
        else if (Club.Opening) Label(TEXT("Complete a shift in the Satin Room."),Right,Y+293,19,Cream,487);
        else Label(End.Title,Right,Y+293,20,Mint,487);
        Label(Club.Booking>=0 ? FString::Printf(TEXT("Booked    /    %s    H at the 2F console"),Satin::Cast[Club.Booking].Name) :
            FString(TEXT("E  Speak to an artist, then 3 to book.")),Right,Y+329,18,Quiet,487);
        Label(FString::Printf(TEXT("REQUESTS    /    %d OF 5"),Club.CompletedCount()),Right,Y+383,18,Amber,483);
        if (Club.Request>=0)
        {
            Label(FString::Printf(TEXT("%s %s"),Club.Carrying ? TEXT("Return") : TEXT("Collect"),Satin::Items[Club.Request]),Right,Y+418,19,Cream,477);
            Label(Destination(Club.RequestTarget()),Right,Y+450,19,Quiet,482);
        }
        else
        {
            Label(TEXT("Ask Ruby, Pearl, Kit, Ivy or Dot."),Right,Y+418,19,Cream,480);
            Label(TEXT("Use 4 to accept, collect and deliver."),Right,Y+450,19,Quiet,480);
        }
        const TCHAR* Route=Requests ? TEXT("Request") : Booked ? TEXT("Booking") :
                           City->TrackingClub() ? TEXT("Satin Room") : TEXT("Film crew");
        Label(FString::Printf(TEXT("T  Switch route    /    %s"),Route),Right,Y+510,19,Mint,490);
        Line(X+32,Y+557,X+1066,Y+557,Denim,2);
        Label(TEXT("Use Q and Z on the blue lift mat to change floors.     J  Close journal"),X+32,Y+585,19,Cream,1025);
        return;
    }

    const auto& Visit=City->Personal;
    if (Visit.Open())
    {
        const auto& Artist=Satin::Cast[Visit.Artist];
        const auto& Interview=Satin::Interviews[Visit.Artist];
        const auto* Title=Interview.Solos[Visit.Alternate ? 1 : 0];
        if (Visit.Dancing())
        {
            Panel(26,24,356,85,Rose);
            Label(Title,47,35,26,Cream,315);
            Label(FString::Printf(TEXT("%s    /    %s"),Artist.Name,Satin::ActNames[Visit.Artist]),47,75,17,Rose,315);
            Panel(W-262,24,236,51,Mint);
            Label(FString::Printf(TEXT("%s    /    %d BPM"),Visit.Alternate ? TEXT("ENCORE") : TEXT("SOLO"),
                  Satin::Tempo[Visit.Artist]),W-242,39,19,Mint,195);
            const float X=Mid-288,Y=H-73;
            Panel(X,Y,576,50,Mint);
            Label(Visit.Wide ? TEXT("5   Front view") : TEXT("5   Aisle view"),X+22,Y+14,18,Cream,185);
            Label(TEXT("E   Return to chat"),X+211,Y+14,18,Cream,206);
            Label(TEXT("P   Leave"),X+460,Y+14,18,Cream,103);
            Rect(X+4,Y+47,572*static_cast<float>(Visit.Fraction()),3,Mint);
        }
        else
        {
            const float X=Mid-515,Y=H-252;
            Panel(X,Y,1030,229,Rose);
            Label(Artist.Name,X+27,Y+14,28,Rose,410);
            Label(Visit.Finished() ? TEXT("AFTER THE SHOW") : TEXT("ONE ON ONE"),X+818,Y+20,17,Quiet,187);
            const TCHAR* Reply=Visit.Finished() ? Interview.Curtain : Interview.Greeting;
            if (Visit.Topic>=0 && !Visit.Finished())
            {
                const auto& Topic=Interview.Topics[Visit.Topic];
                Reply=Visit.FollowUp ? Topic.More : Topic.Reply;
            }
            Paragraph(Reply,X+27,Y+57,973);
            for (int I=0;I<4;++I)
            {
                const bool Selected=I==Visit.Topic && !Visit.Finished();
                const float Left=X+28+I*245;
                Label(FString::Printf(TEXT("%d   %s"),I+1,Interview.Topics[I].Question),
                    Left,Y+131,18,Selected ? Mint : Cream,227);
                Rect(Left,Y+159,224,2,Selected ? Mint : Denim);
            }
            if (Visit.Finished()) Label(TEXT("5   Chat"),X+28,Y+184,18,Quiet,223);
            else if (Visit.Topic>=0)
                Label(Visit.FollowUp ? TEXT("5   First answer") : TEXT("5   Tell me more"),X+28,Y+184,18,Mint,223);
            else Label(TEXT("1-4   Ask a question"),X+28,Y+184,18,Quiet,223);
            Label(FString::Printf(TEXT("6   %s    /    %s"),Visit.Finished() || Visit.Alternate ? TEXT("Encore") :
                  TEXT("Free solo"),Title),X+273,Y+184,18,Amber,405);
            Label(TEXT("E   Back"),X+744,Y+184,18,Quiet,107);
            Label(TEXT("P   Leave"),X+897,Y+184,18,Quiet,110);
        }
        return;
    }

    if (Club.Set.Live() && !City->bMenu)
    {
        const auto& Set=Club.Set;
        const int Current=Set.Beat();
        const auto& Artist=Satin::Cast[Set.Artist];
        Panel(26,24,436,92,Rose);
        Label(Artist.Name,47,37,26,Cream,391);
        Label(Artist.Job,47,78,16,Quiet,394);
        Panel(W-291,24,265,92,Mint);
        Label(FString::Printf(TEXT("%d / 3   CUES"),Set.Score()),W-269,38,22,Mint,217);
        Label(FString::Printf(TEXT("%d BPM   /   P  Pause"),Satin::Tempo[Set.Artist]),W-269,78,17,Cream,220);
        const float X=Mid-333,Y=H-140;
        Panel(X,Y,666,115,Rose);
        Label(Current<0 ? TEXT("Count-in    /    Press the lit key once per cue") :
            (Set.Played&(1<<Current)) ? (City->bCueMatched ? TEXT("On cue") : TEXT("Missed cue")) :
            TEXT("Press the highlighted number"),X+23,Y+14,19,Cream,616);
        for (int I=0;I<3;++I)
        {
            const float Left=X+24+I*209;
            const FLinearColor Lit=(Set.Hits&(1<<I)) ? Mint : (Set.Played&(1<<I)) || Current>I ? Rose :
                                    Current==I ? Amber : Denim;
            Rect(Left,Y+47,195,42,Lit);
            Label(Satin::ButtonNames[Set.Want(I)],Left+25,Y+57,20,I>Current ? Cream : Ink,149);
        }
        const float Remaining=static_cast<float>(FMath::Clamp(Current+2.-Set.Elapsed/Set.Bar(),0.,1.));
        Rect(X+24,Y+97,613*Remaining,5,Current<0 ? Quiet : Mint);
        return;
    }

    Panel(26,26,492,104,Amber);
    if (Active>=0)
    {
        Label(FString::Printf(TEXT("SIDE JOB    /    %d s    /    %d OF 3 CASES"),FMath::CeilToInt(static_cast<float>(Story.Remaining)),Story.Count()),46,38,17,Story.Remaining<15 ? Rose : Amber,444);
        Label(Valley::Venues[Active].Job,46,60,29,Cream,444);
        Label(Story.Cases!=7 ? FString(TEXT("Collect each gold case with E.")) :
              FString::Printf(TEXT("Get 100 m from the door.    %d m to go"),FMath::Max(0,100-Meters)),46,97,18,Quiet,444);
        Rect(30,126,488.f*static_cast<float>(Story.Remaining/90.),4,Rose);
    }
    else if (City->TrackingClub())
    {
        const auto Goal=City->Focus();
        const int Floor=Goal.Floor;
        FString Title, Next;
        if (Requests)
        {
            Title=FString::Printf(TEXT("%s %s"),Club.Carrying ? TEXT("Return") : TEXT("Collect"),Satin::Items[Club.Request]);
            Next=Destination(Club.RequestTarget());
        }
        else if (Booked || Club.Opening || Club.Chapter==8)
        {
            Title=Club.Chapter==8 && !Booked ? FString(End.Title) : FString(TEXT("The stage is yours"));
            Next=Club.Booking>=0 ? FString::Printf(TEXT("H at the 2F cue desk    /    %s"),Satin::Cast[Club.Booking].Name)
                 : FString(TEXT("E  Artist    3  Book a shift at Starlight 2F"));
        }
        else
        {
            Title=Satin::Scenes[Club.Chapter].Title;
            Next=Destination(Club.Speaker());
        }
        if (City->Inside==Goal.Venue && City->Floor!=Floor)
            Next=FString::Printf(TEXT("%s at lift    /    %s    %dF"),City->Floor<Floor ? TEXT("Q") : TEXT("Z"),
                Satin::Room(Goal.Venue,Floor),Floor);
        Label(FString::Printf(TEXT("SATIN ROOM    %02d / 08     REP  %d     %d m"),
              FMath::Min(Club.Chapter+1,8),Club.Reputation(),Meters),46,38,17,Rose,444);
        Label(Title,46,60,27,Cream,444);
        Label(Next,46,97,18,Quiet,444);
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
    Label(FString::Printf(TEXT("$%d"),Story.Cash+Club.Earnings()),W-264,59,31,Mint,214);
    if (City->Floor>1)
        Label(FString::Printf(TEXT("%dF    /    %s"),City->Floor,Satin::Room(City->Inside,City->Floor)),W-264,96,17,Cream,214);
    else Label(Lead->bRiding ? FString::Printf(TEXT("PALOMINO   /   %d MPH"),FMath::RoundToInt(static_cast<float>(std::abs(City->Palomino.Speed)*.0223694))) :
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
        if (Active>=0 || Mission || City->TrackingClub())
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

        if (Active<0)
        {
            Rect(26,135,492,32,Card);
            Label(City->Inside==0 && City->Floor==2 ? TEXT("E  Meet an artist      5  Personal chat      6  Free solo") :
                  City->TrackingClub() ? TEXT("T  Switch route      J  Contracts and requests") :
                  TEXT("T  The Satin Room at Starlight 2F      J  Journal"),44,141,17,Rose,452);
        }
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
    else if (City->Speaker>=Satin::FirstResident)
    {
        const int Actor=City->Speaker-Satin::FirstResident;
        const auto& Person=Satin::Cast[Actor];
        const bool Chapter=Club.Meeting(Actor,City->Inside,City->Floor);
        const int Task=Club.RequestFor(Actor);
        const bool Artist=Actor<=Satin::Kit;
        const float X=Mid-510,Y=H-(Chapter ? 341.f : 268.f);
        Panel(X,Y,1020,H-Y-24,Rose);
        Label(Person.Name,X+28,Y+17,28,Rose,410);
        Label(Person.Job,X+333,Y+24,18,Quiet,656);
        if (Chapter)
        {
            const auto& Scene=Satin::Scenes[Club.Chapter];
            Paragraph(Scene.Line,X+29,Y+64,954);
            Label(FString::Printf(TEXT("1     %s    +$%d"),Scene.First,Satin::UnionTerms[Club.Chapter].Pay),
                X+29,Y+155,20,Mint,949);
            Label(FString::Printf(TEXT("2     %s    +$%d"),Scene.Second,Satin::HouseTerms[Club.Chapter].Pay),
                X+29,Y+186,20,Amber,949);
        }
        else
        {
            const auto* Reply=Artist && Club.Trust(Actor)>=65 ? Satin::Trusted[Actor] :
                              Artist && Club.Trust(Actor)<25 ? Satin::Guarded[Actor] : Person.Terms;
            Paragraph(Reply,X+29,Y+65,952);
        }
        const float Choices=H-118;
        if (Artist)
            Label(FString::Printf(TEXT("3   Book   /   Guarantee $%d    Trust %d"),Satin::Rates[Actor],Club.Trust(Actor)),X+29,Choices,18,Mint,425);
        if (Task>=0)
        {
            const auto* Verb=Club.Request<0 ? TEXT("Request") : Club.Carrying ? TEXT("Return") : TEXT("Collect");
            Label(FString::Printf(TEXT("4   %s   /   %s    +$%d"),Verb,Satin::Items[Task],Satin::Favors[Task].Pay),
                  X+(Artist ? 483 : 29),Choices,18,Amber,Artist ? 510 : 929);
        }
        if (Artist && City->Floor==2)
        {
            Label(TEXT("5   Personal chat"),X+29,H-74,19,Cream,379);
            Label(TEXT("6   Free solo"),X+483,H-74,19,Rose,264);
            Label(TEXT("E   Leave"),X+855,H-74,17,Quiet,141);
        }
        else Label(Artist ? TEXT("E   Leave    /    Meet me on 2F for a personal chat or free solo.") :
                   TEXT("E   Leave conversation"),X+29,H-74,17,Quiet,914);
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
            Paragraph(TEXT("Starting over replaces both stories, contracts, requests, cash, jobs and wardrobe."),X+34,Y+143,550);
            Label(TEXT("Enter  Restart       P  Cancel"),X+34,Y+293,21,Rose,550);
        }
        else
        {
            Label(TEXT("E  Talk or collect     F  Enter or exit the coupe"),X+34,Y+143,19,Quiet,548);
            Label(TEXT("B  Use a doorway     H  Take a job inside"),X+34,Y+178,19,Quiet,548);
            Label(TEXT("Q Z  Lift     T  Switch route     J  Journal     M  Radio"),X+34,Y+213,19,Quiet,548);
            Label(TEXT("P  Resume       R  New story"),X+34,Y+293,21,Mint,548);
        }
    }
}
