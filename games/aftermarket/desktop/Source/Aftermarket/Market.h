#pragma once
#include <algorithm>
#include <array>

// Native 12-close game. Keep the ledger portable so every legal transition can
// be exercised without the editor. Amounts are whole dollars.
namespace Meridian
{
enum class Action { Job, Fund, Borrow, Pay, Shortcut, Disclose, Rent, Buy, Ask, Tip, Close };
enum class Ending { Active, Exposed, Fallen, Tycoon, Broker };
struct Book
{
    static constexpr int Goal = 12000;
    static constexpr int Last = 12;
    int Day = 1, Cash = 0, Reputation = 50, Heat = 0;
    int Venture = 0, Debt = 0, Buildings = 0, Task = -1, Done = 0;
    int WorkDay = 0, TipDay = 0, CleanDay = 0;
    bool Closed = false;

    int Worth() const { return Cash + Venture + Buildings * 2800 - Debt; }
    int ReturnPercent() const
    {
        constexpr int Returns[6] = { 35, 55, -15, 40, 70, 10 };
        return Returns[(Day - 1) % 6];
    }
    Ending Result() const
    {
        if (Heat >= 100) return Ending::Exposed;
        if (!Closed) return Ending::Active;
        if (Worth() < Goal) return Ending::Fallen;
        return Reputation >= 75 && Heat < 35 ? Ending::Tycoon : Ending::Broker;
    }

    bool Deliver(int Desk)
    {
        if (Result() != Ending::Active || Desk < 0 || Desk >= 8 || Task != Desk) return false;
        Done |= 1 << Desk;
        Task = -1;
        Reputation = std::min(Reputation + 1, 100);
        return true;
    }

    bool Act(Action Choice, int Destination = -1)
    {
        if (Result() != Ending::Active) return false;
        switch (Choice)
        {
        case Action::Job:
            if (WorkDay == Day) return false;
            WorkDay = Day;
            Cash += 725 + 25 * (Day-1);
            Reputation += 4;
            break;
        case Action::Fund:
            if (Venture || Cash < 600) return false;
            Venture = std::min(Cash, 2500);
            Cash -= Venture;
            break;
        case Action::Borrow:
            if (Debt || Heat > 26 || Reputation < 56 || Day == Last) return false;
            Cash += 2300;
            Reputation += 2;
            Debt = 2530;
            break;
        case Action::Pay:
            if (!Debt || Cash < Debt) return false;
            Cash -= Debt;
            Reputation += 3;
            Debt = 0;
            break;
        case Action::Shortcut:
            if (WorkDay == Day) return false;
            WorkDay = Day;
            Heat += 17;
            Cash += 1150 + 25 * (Day-1);
            Reputation -= 7;
            break;
        case Action::Disclose:
            if (Heat < 8 || Cash < 425 || CleanDay == Day) return false;
            CleanDay = Day;
            Cash -= 425;
            Reputation += 8;
            Heat = std::max(0, Heat - 20);
            break;
        case Action::Rent:
            if (Buildings >= 3 || Cash < 2800) return false;
            Cash -= 2800;
            ++Buildings;
            break;
        case Action::Buy:
            if (!Buildings || Cash < 400 || Reputation >= 100) return false;
            Cash -= 400;
            Reputation += 2;
            break;
        case Action::Ask:
            if (Task != -1 || Destination < 0 || Destination >= 8 || (Done & (1 << Destination))) return false;
            Task = Destination;
            break;
        case Action::Tip:
            if (TipDay == Day) return false;
            TipDay = Day;
            break;
        case Action::Close:
            Cash += Venture * (100 + ReturnPercent()) / 100 + Buildings * 350;
            Venture = 0;
            Debt += Debt / 20;
            Heat = std::max(0, Heat - 5);
            if (Day == Last) Closed = true;
            else ++Day;
            break;
        }
        Reputation = std::clamp(Reputation, 0, 100);
        Heat = std::min(Heat, 100);
        return true;
    }

    using Snapshot = std::array<int, 14>;
    Snapshot Pack() const
    {
        return {1, Day, Cash, Reputation, Heat, Venture, Debt, Buildings, Task, Done, WorkDay, TipDay, CleanDay, Closed ? 1 : 0};
    }
    bool Restore(const Snapshot& S)
    {
        if (S[0] != 1 || S[1] < 1 || S[1] > Last || S[2] < 0 || S[2] > 1000000 ||
            S[3] < 0 || S[3] > 100 || S[4] < 0 || S[4] > 100 ||
            S[5] < 0 || S[5] > 2500 || S[6] < 0 || S[6] > 100000 ||
            S[7] < 0 || S[7] > 3 || S[8] < -1 || S[8] > 7 || S[9] < 0 || S[9] > 255 ||
            (S[8] >= 0 && (S[9] & (1 << S[8]))) || (S[13] != 0 && (S[13] != 1 || S[1] != Last))) return false;
        for (int i = 10; i <= 12; ++i) if (S[i] < 0 || S[i] > S[1]) return false;
        *this = Book{S[1], S[2], S[3], S[4], S[5], S[6], S[7], S[8], S[9], S[10], S[11], S[12], S[13] != 0};
        return true;
    }
};
}
