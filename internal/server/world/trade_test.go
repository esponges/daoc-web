package world

import (
	"strings"
	"testing"

	"daocweb/internal/server/protocol"
)

// tradeRig is a zone with two players of one realm, close together, who each
// hold something to trade.
func tradeRig(t *testing.T) (*rig, *Player, *Player) {
	r := newRig(t)
	a := r.player("Thora", 10, 30000, 30000, false)
	b := r.player("Bjorn", 10, 30200, 30000, false)
	r.give(a, 0, "axe", 1)
	r.give(b, 0, "pelt", 3)
	a.Char.Money, b.Char.Money = 500, 100
	return r, a, b
}

// tradeOp sends a trade request. An accept is sent as a player who has looked
// the offer over would: once the accept wait is over.
func tradeOp(r *rig, p *Player, op string, slot int, copper int64) {
	if op == "accept" && p.trade != nil && r.z.now < p.trade.waitUntil {
		r.z.now = p.trade.waitUntil
	}
	r.z.TradeOp(p, &protocol.TradeOp{Op: op, Slot: slot, Copper: copper})
}

func openTrade(t *testing.T, r *rig, a, b *Player) {
	t.Helper()
	a.target = b.ID
	r.z.TradeOp(a, &protocol.TradeOp{Op: "open"})
	if a.trade == nil || a.trade != b.trade {
		t.Fatal("the trade did not open")
	}
}

func TestTradeOpensWithEmptyOffers(t *testing.T) {
	r, a, b := tradeRig(t)
	lines(a)
	openTrade(t, r, a, b)
	var seen int
	for _, p := range []*Player{a, b} {
		for _, m := range sentOf[protocol.Trade](p, protocol.TTrade) {
			seen++
			if len(m.Mine.Items) != 0 || len(m.Theirs.Items) != 0 {
				t.Errorf("a new trade shows offers: %+v", m)
			}
		}
	}
	if seen != 2 {
		t.Errorf("both players should see the trade window, %d did", seen)
	}
}

func TestTradeRefusedWhenTooFar(t *testing.T) {
	r, a, b := tradeRig(t)
	b.Body.X = a.Body.X + 1000
	a.target = b.ID
	lines(a)
	r.z.TradeOp(a, &protocol.TradeOp{Op: "open"})
	if a.trade != nil || !containsLine(lines(a), "too far away to trade") {
		t.Error("a trade 1000 units away was not refused")
	}
}

func containsLine(ls []string, sub string) bool {
	for _, l := range ls {
		if strings.Contains(l, sub) {
			return true
		}
	}
	return false
}

func TestChangedOfferClearsBothAccepts(t *testing.T) {
	r, a, b := tradeRig(t)
	openTrade(t, r, a, b)
	tradeOp(r, a, "add", 0, 0)
	tradeOp(r, a, "accept", 0, 0)
	tradeOp(r, b, "accept", 0, 0) // would complete: the axe for nothing
	if a.trade != nil {
		t.Fatal("two accepts of one offer did not complete it")
	}
	// Again: Thora accepts, then Bjorn changes his offer.
	r, a, b = tradeRig(t)
	openTrade(t, r, a, b)
	tradeOp(r, a, "add", 0, 0)
	tradeOp(r, a, "accept", 0, 0)
	if !a.trade.side[0].ok {
		t.Fatal("the accept was not kept")
	}
	tradeOp(r, b, "add", 0, 0)
	if a.trade.side[0].ok || a.trade.side[1].ok {
		t.Error("a change to Bjorn's offer left an accept standing")
	}
}

func TestCompletedTradeMovesItemsAndMoney(t *testing.T) {
	r, a, b := tradeRig(t)
	openTrade(t, r, a, b)
	tradeOp(r, a, "add", 0, 0)
	tradeOp(r, b, "money", 0, 60)
	tradeOp(r, a, "accept", 0, 0)
	tradeOp(r, b, "accept", 0, 0)
	if a.trade != nil || b.trade != nil {
		t.Fatal("the trade did not close")
	}
	if a.inv[0] != nil && a.inv[0].ID == "axe" {
		t.Error("Thora still has the axe")
	}
	got := false
	for _, it := range b.inv {
		if it.ID == "axe" {
			got = true
		}
	}
	if !got {
		t.Error("Bjorn did not receive the axe")
	}
	if a.Char.Money != 560 || b.Char.Money != 40 {
		t.Errorf("money after the trade: Thora %d, Bjorn %d, want 560 and 40", a.Char.Money, b.Char.Money)
	}
	// It was written, not only held in memory.
	st, err := r.st.Items(b.Char.ID)
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, row := range st {
		if row.ItemID == "axe" {
			found = true
		}
	}
	if !found {
		t.Error("the axe is not in Bjorn's saved items")
	}
}

func TestTradeWithNoRoomMovesNothing(t *testing.T) {
	r, a, b := tradeRig(t)
	for s := 1; s < PackSize; s++ { // Bjorn's pack is full
		r.give(b, s, "pelt", 1)
	}
	openTrade(t, r, a, b)
	tradeOp(r, a, "add", 0, 0)
	tradeOp(r, a, "accept", 0, 0)
	lines(b)
	tradeOp(r, b, "accept", 0, 0)
	if a.inv[0] == nil || a.inv[0].ID != "axe" {
		t.Error("the axe left Thora though the trade could not complete")
	}
	if !containsLine(lines(b), "not enough room") {
		t.Error("Bjorn was not told there was no room")
	}
}

func TestWalkingAwayCancelsATrade(t *testing.T) {
	r, a, b := tradeRig(t)
	openTrade(t, r, a, b)
	tradeOp(r, a, "add", 0, 0)
	b.Body.X = a.Body.X + 2000
	r.ticks(2)
	if a.trade != nil || b.trade != nil {
		t.Error("the trade survived a walk out of range")
	}
	if a.inv[0] == nil || a.inv[0].ID != "axe" {
		t.Error("something moved in a cancelled trade")
	}
}

func TestAcceptDuringTheWaitIsRefused(t *testing.T) {
	r, a, b := tradeRig(t)
	openTrade(t, r, a, b)
	tradeOp(r, b, "add", 0, 0)
	r.z.now += 1
	lines(a)
	r.z.TradeOp(a, &protocol.TradeOp{Op: "accept"})
	if a.trade.side[0].ok {
		t.Error("an accept one second after a change was kept")
	}
	if !containsLine(lines(a), "Look it over before accepting") {
		t.Error("Thora was not told why her accept was refused")
	}
}

func TestAcceptAfterTheWaitGoesThrough(t *testing.T) {
	r, a, b := tradeRig(t)
	openTrade(t, r, a, b)
	tradeOp(r, a, "add", 0, 0)
	r.z.now += TradeWait
	r.z.TradeOp(a, &protocol.TradeOp{Op: "accept"})
	r.z.TradeOp(b, &protocol.TradeOp{Op: "accept"})
	if a.trade != nil {
		t.Error("two accepts after the wait did not complete the trade")
	}
}

func TestAChangeRestartsTheWait(t *testing.T) {
	r, a, b := tradeRig(t)
	openTrade(t, r, a, b)
	tradeOp(r, b, "add", 0, 0)
	r.z.now += 2
	tradeOp(r, a, "money", 0, 50)
	if got := a.trade.waitUntil - r.z.now; got != TradeWait {
		t.Errorf("after a change the wait has %.1f s left, want %.1f", got, TradeWait)
	}
	ms := sentOf[protocol.Trade](b, protocol.TTrade)
	if len(ms) == 0 || ms[len(ms)-1].Wait != int64(TradeWait*1000) {
		t.Errorf("the trade message does not carry the restarted wait: %+v", ms)
	}
}

func TestTheLightComesOnOnceTheWaitIsOver(t *testing.T) {
	r, a, b := tradeRig(t)
	openTrade(t, r, a, b)
	sentOf[protocol.Trade](a, protocol.TTrade) // drain what the opening sent
	r.ticks(int(TradeWait/TickDT) + 2)
	ms := sentOf[protocol.Trade](a, protocol.TTrade)
	if len(ms) != 1 || ms[0].Wait != 0 {
		t.Errorf("at the end of the wait Thora got %+v, want one trade with no wait", ms)
	}
	r.ticks(5)
	if again := sentOf[protocol.Trade](a, protocol.TTrade); len(again) != 0 {
		t.Errorf("the end of the wait was sent again: %+v", again)
	}
}

func TestMoneyIsOnlyAdded(t *testing.T) {
	r, a, b := tradeRig(t)
	openTrade(t, r, a, b)
	tradeOp(r, a, "money", 0, 200)
	lines(a)
	tradeOp(r, a, "money", 0, 100)
	if a.trade.side[0].money != 200 || !containsLine(lines(a), "cannot take money back") {
		t.Errorf("lowering the offer was not refused: %d", a.trade.side[0].money)
	}
	tradeOp(r, a, "money", 0, 250)
	if a.trade.side[0].money != 250 {
		t.Errorf("adding to the offer left it at %d, want 250", a.trade.side[0].money)
	}
}

func TestDelvingTheOtherSidesOffer(t *testing.T) {
	r, a, b := tradeRig(t)
	openTrade(t, r, a, b)
	tradeOp(r, b, "add", 0, 0)
	sentOf[protocol.DelveInfo](a, protocol.TDelveInfo)
	r.z.Delve(a, &protocol.Delve{From: "trade", ID: "theirs", Slot: 0})
	if got := sentOf[protocol.DelveInfo](a, protocol.TDelveInfo); len(got) != 1 {
		t.Fatalf("delving Bjorn's offered pelt gave %d answers, want 1", len(got))
	}
	// Thora's own axe is not offered, so it cannot be delved as a trade item.
	lines(a)
	r.z.Delve(a, &protocol.Delve{From: "trade", ID: "mine", Slot: 0})
	if !containsLine(lines(a), "nothing to see there") {
		t.Error("an item not in the offer was described")
	}
}

func TestDelvingATradeItemWithNoTrade(t *testing.T) {
	r, a, _ := tradeRig(t)
	lines(a)
	r.z.Delve(a, &protocol.Delve{From: "trade", ID: "theirs", Slot: 0})
	if !containsLine(lines(a), "nothing to see there") {
		t.Error("a trade item was described with no trade open")
	}
}
