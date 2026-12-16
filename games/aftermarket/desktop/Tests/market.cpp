#include "../Source/Aftermarket/Market.h"
#include <cassert>
#include <cstdio>
using namespace Meridian;
int main()
{
    Book b;
    assert(!b.Act(Action::Fund) && !b.Act(Action::Pay));
    for (int desk = 0; desk < 8; ++desk)
    {
        assert(b.Act(Action::Ask, desk));
        assert(!b.Act(Action::Ask, desk) && !b.Deliver((desk+1)%8));
        Book copy;
        assert(copy.Restore(b.Pack()) && copy.Pack()==b.Pack());
        assert(b.Deliver(desk) && !b.Deliver(desk) && !b.Act(Action::Ask,desk));
    }
    assert(b.Worth() == 0 && b.Reputation == 58);
    assert(b.Act(Action::Job));
    assert(b.Act(Action::Close) && b.Act(Action::Job));
    assert(b.Act(Action::Borrow) && !b.Act(Action::Borrow));
    assert(b.Act(Action::Rent) && !b.Act(Action::Rent));
    assert(b.Act(Action::Buy));
    assert(b.Act(Action::Close) && b.Debt == 2656 && b.Day == 3);
    auto bad=b.Pack();
    bad[8]=200;
    assert(!b.Restore(bad));
    b = {};
    for (int d=1;d<=12;++d)
    {
        assert(b.Act(Action::Job) && !b.Act(Action::Shortcut));
        assert(b.Act(Action::Tip) && !b.Act(Action::Tip));
        if (b.ReturnPercent()>0) assert(b.Act(Action::Fund) && !b.Act(Action::Fund));
        assert(b.Act(Action::Close));
    }
    assert(b.Result()==Ending::Tycoon && !b.Act(Action::Close) && !b.Act(Action::Job));
    b={};
    for (int i=0;i<12;++i) assert(b.Act(Action::Close));
    assert(b.Result()==Ending::Fallen);
    b={};
    while (b.Result()==Ending::Active) { assert(b.Act(Action::Shortcut)); b.Act(Action::Close); }
    assert(b.Result()==Ending::Exposed && b.Day==8);
    std::puts("Market actions, saves, errands, restrictions and outcomes passed");
}
